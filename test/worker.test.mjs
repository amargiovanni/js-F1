// Il server: chi può scrivere cosa. Gira in Node con un D1 di prova (SQLite). node --test test/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../worker/index.js';
import { d1 } from './d1.mjs';
import { dailyCorner, gameDay } from '../public/js/logic.js';

const ORIGIN = 'https://monaco.example';
const ALICE = 'a'.repeat(32),
  BOB = 'b'.repeat(32);
function server(limit = () => true) {
  const env = { DB: d1(), RL: { limit: async () => ({ success: limit() }) }, RL_READ: { limit: async () => ({ success: limit() }) } };
  const call = async (method, path, { as, body, origin = ORIGIN, headers = {} } = {}) => {
    const h = { ...headers };
    if (as) h['x-player'] = as;
    if (origin) h.origin = origin;
    if (body !== undefined) h['content-type'] = 'application/json';
    const res = await worker.fetch(new Request(ORIGIN + path, { method, headers: h, body: typeof body === 'string' ? body : body && JSON.stringify(body) }), env);
    return { status: res.status, json: await res.json().catch(() => null), headers: res.headers };
  };
  return { env, call };
}
const lap = (ms = 80000) => ({ time: ms, data: Array.from({ length: Math.floor(ms / 100) }, (_, i) => [Math.round((i / (ms / 100)) * 33000), 120, -5]) });

test('fantasma: si salva, si rilegge per identificativo, senza esporre chi l’ha guidato', async () => {
  const { call, env } = server();
  const made = await call('POST', '/api/ghost', { as: ALICE, body: lap() });
  assert.equal(made.status, 201);
  assert.match(made.json.id, /^[A-Za-z0-9]{12}$/);
  const got = await call('GET', '/api/ghost/' + made.json.id);
  assert.equal(got.json.time, 80000);
  assert.equal(got.json.data.length, 800);
  assert.match(got.json.name, /^\p{L}+ \p{L}+ \d+$/u);
  assert.equal(got.json.player, undefined);
  assert.ok(!JSON.stringify(env.DB.all('SELECT * FROM ghosts')).includes(ALICE), 'il server conserva solo l’impronta');
  assert.equal((await call('GET', '/api/ghost/zzzzzzzzzzzz')).status, 404);
  assert.equal((await call('GET', '/api/ghost/x%27%20OR%201=1')).status, 404);
});
test('scritture rifiutate senza identità, da un altro sito o con dati non validi', async () => {
  const { call } = server();
  assert.equal((await call('POST', '/api/ghost', { body: lap() })).status, 401);
  assert.equal((await call('POST', '/api/ghost', { as: 'corto', body: lap() })).status, 401);
  assert.equal((await call('POST', '/api/ghost', { as: ALICE, body: lap(), origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('POST', '/api/ghost', { as: ALICE, body: lap(), origin: null })).status, 403);
  for (const bad of ['{', 'null', { time: 1, data: [] }, { time: 80000, data: [[1, 2]] }, { time: 80000, data: lap().data.map(() => [1e9, 0, 0]) }, { ...lap(), time: 'x' }])
    assert.equal((await call('POST', '/api/ghost', { as: ALICE, body: bad })).status, 400);
  assert.equal((await call('POST', '/api/ghost', { as: ALICE, body: 'x'.repeat(200000) })).status, 413);
  assert.equal((await call('GET', '/api/nulla')).status, 404);
});
test('troppe richieste vengono fermate', async () => {
  const { call } = server(() => false);
  assert.equal((await call('POST', '/api/ghost', { as: ALICE, body: lap() })).status, 429);
  assert.equal((await call('GET', '/api/daily', { as: ALICE })).status, 429, 'anche le letture hanno un limite');
});
test('sfida del giorno: tre tentativi a testa, e nessuno scrive senza averne aperto uno', async () => {
  const { call } = server();
  const day = gameDay();
  const ref = (await call('GET', '/api/daily', { as: ALICE })).json;
  assert.deepEqual([ref.day, ref.corner, ref.mine.attempts], [day, dailyCorner(day), 0]);
  assert.equal((await call('POST', '/api/daily', { as: ALICE, body: { time: 9000 } })).status, 409);
  for (let i = 1; i <= 3; i++) {
    assert.equal((await call('POST', '/api/daily/start', { as: ALICE })).json.attempt, i);
    assert.equal((await call('POST', '/api/daily', { as: ALICE, body: { time: 12000 - i * 500 } })).status, 200);
    assert.equal((await call('POST', '/api/daily', { as: ALICE, body: { time: 5000 } })).status, 409, 'un tentativo vale un tempo solo');
  }
  assert.equal((await call('POST', '/api/daily/start', { as: ALICE })).status, 409);
  await call('POST', '/api/daily/start', { as: BOB });
  assert.equal((await call('POST', '/api/daily', { as: BOB, body: { time: 1 } })).status, 400, 'tempo impossibile');
  await call('POST', '/api/daily', { as: BOB, body: { time: 9800 } });
  const board = (await call('GET', '/api/daily', { as: BOB })).json;
  assert.deepEqual(
    board.board.map((r) => [r.time, r.me]),
    [
      [9800, true],
      [10500, false],
    ],
  );
  assert.equal(board.mine.streak, 1);
});
test('lega: si vede solo col codice, ognuno scrive solo la propria riga', async () => {
  const { call } = server();
  const code = (await call('POST', '/api/league', { as: ALICE })).json.code;
  assert.match(code, /^[A-Z2-9]{10}$/);
  assert.equal((await call('POST', `/api/league/${code}`, { as: ALICE, body: { time: 82000 } })).status, 200);
  assert.equal((await call('POST', `/api/league/${code}`, { as: BOB, body: { time: 79000 } })).status, 200);
  // Bob non può toccare il tempo di Alice: scrive sempre e solo il proprio
  await call('POST', `/api/league/${code}`, { as: BOB, body: { time: 95000, player: 'alice' } });
  const board = (await call('GET', `/api/league/${code}`, { as: ALICE })).json.board;
  assert.deepEqual(
    board.map((r) => [r.time, r.me]),
    [
      [79000, false],
      [82000, true],
    ],
  );
  assert.equal((await call('GET', '/api/league/AAAAAAAAAA')).status, 404);
  assert.equal((await call('POST', '/api/league/AAAAAAAAAA', { as: BOB, body: { time: 80000 } })).status, 404);
  assert.equal((await call('POST', `/api/league/${code}`, { as: BOB, body: { time: 100 } })).status, 400);
});
test('cancella i miei dati: spariscono i propri, non quelli altrui', async () => {
  const { call, env } = server();
  const code = (await call('POST', '/api/league', { as: ALICE })).json.code;
  for (const as of [ALICE, BOB]) {
    await call('POST', '/api/ghost', { as, body: lap() });
    await call('POST', `/api/league/${code}`, { as, body: { time: 80000 } });
    await call('POST', '/api/daily/start', { as });
  }
  assert.equal((await call('DELETE', '/api/me')).status, 401);
  assert.equal((await call('DELETE', '/api/me', { as: ALICE })).status, 200);
  for (const t of ['ghosts', 'league_times', 'daily']) assert.equal(env.DB.all(`SELECT * FROM ${t}`).length, 1, t);
});
test('scadenza dei dati: la pulizia toglie il vecchio e tiene il recente', async () => {
  const { call, env } = server();
  await call('POST', '/api/ghost', { as: ALICE, body: lap() });
  await call('POST', '/api/daily/start', { as: ALICE });
  env.DB.exec(
    "INSERT INTO ghosts VALUES ('oldoldoldold','x',80000,'[]',0); INSERT INTO daily VALUES ('2020-01-01','x',1,0,NULL); INSERT INTO leagues VALUES ('OLDOLDOLD2',0); INSERT INTO league_times VALUES ('OLDOLDOLD2','2020-W01','x',80000,0)",
  );
  assert.equal((await call('GET', '/api/ghost/oldoldoldold')).status, 404, 'scaduto vuol dire non più leggibile');
  // un'istanza appena nata pulisce alla prima richiesta, senza cron
  const fresh = (await import('../worker/index.js?nuova')).default,
    jobs = [];
  await fresh.fetch(new Request(ORIGIN + '/api/nulla'), env, { waitUntil: (j) => jobs.push(j) });
  await Promise.all(jobs);
  assert.equal(jobs.length, 1);
  assert.deepEqual(
    ['ghosts', 'daily', 'leagues', 'league_times'].map((t) => env.DB.all(`SELECT * FROM ${t}`).length),
    [1, 1, 0, 0],
  );
});
test('le risposte non si mettono in cache e non si interpretano come altro', async () => {
  const { call } = server();
  const res = await call('GET', '/api/daily', { as: ALICE });
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});
test('migrazione reversibile: su, giù, di nuovo su', () => {
  const db = d1();
  db.down();
  assert.equal(db.all("SELECT name FROM sqlite_master WHERE type='table'").length, 0);
  db.up();
  assert.equal(db.all("SELECT name FROM sqlite_master WHERE type='table'").length, 4);
});
test('il database resta piccolo: cinque fantasmi a testa, i più recenti', async () => {
  const { call, env } = server();
  const ids = [];
  for (let i = 0; i < 7; i++) ids.push((await call('POST', '/api/ghost', { as: ALICE, body: lap() })).json.id);
  assert.equal(env.DB.all('SELECT * FROM ghosts').length, 5);
  assert.equal((await call('GET', '/api/ghost/' + ids[0])).status, 404);
  assert.equal((await call('GET', '/api/ghost/' + ids[6])).status, 200);
});
test('nessun log di invocazione: conterrebbe indirizzo IP e identificativo', () => {
  assert.match(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"observability": \{ "enabled": false \}/);
});
