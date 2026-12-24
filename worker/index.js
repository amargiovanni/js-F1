// API di Giro di Monaco: fantasmi, sfida del giorno, leghe. Nessun nome scritto da chi gioca, nessun IP salvato.
// Si nega tutto per difetto: si scrive solo con un identificativo, dalla stessa origine, e solo sulla propria riga.
import { DAILY_ATTEMPTS, dailyCorner, gameDay, isoWeek, pilotName, streak } from '../public/js/logic.js';

const MAX_BODY = 80_000,
  // tetti che tengono il database piccolo anche sotto abuso
  MAX_GHOSTS = { player: 5, total: 5000 },
  MAX_LEAGUES = 5000,
  DAY = 864e5,
  KEEP = { daily: 30, ghosts: 90, leagues: 90 },
  LAP = [65_000, 300_000],
  CORNER = [3_000, 60_000],
  CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  ID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

class Fail extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const random = (alphabet, n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => alphabet[b % alphabet.length]).join('');
const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Impronta di chi chiama, o 401. */
async function player(req) {
  const id = req.headers.get('x-player') || '';
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Fail(401, 'identificativo mancante');
  return hash(id);
}
async function body(req) {
  if (Number(req.headers.get('content-length')) > MAX_BODY) throw new Fail(413, 'troppo grande');
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Fail(413, 'troppo grande');
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object') return data;
  } catch {}
  throw new Fail(400, 'richiesta non valida');
}
function time(value, [min, max]) {
  if (!Number.isInteger(value) || value < min || value > max) throw new Fail(400, 'tempo non valido');
  return value;
}
/** Traiettoria a 10 Hz: [posizione sul giro in decimetri, scostamento in cm, angolo in centesimi di radiante]. */
function ghostData(data, ms) {
  const ok =
    Array.isArray(data) &&
    Math.abs(data.length - ms / 100) <= ms / 1000 + 5 &&
    data.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isInteger) && p[0] >= 0 && p[0] < 34_000 && Math.abs(p[1]) <= 1500 && Math.abs(p[2]) <= 315);
  if (!ok) throw new Fail(400, 'traiettoria non valida');
  return JSON.stringify(data);
}

async function daily(env, me) {
  const day = gameDay();
  const { results } = await env.DB.prepare('SELECT player, best_ms FROM daily WHERE day = ?1 AND best_ms IS NOT NULL ORDER BY best_ms LIMIT 20').bind(day).all();
  const mine = await env.DB.prepare('SELECT attempts, best_ms FROM daily WHERE day = ?1 AND player = ?2').bind(day, me).first();
  const days = (await env.DB.prepare('SELECT day FROM daily WHERE player = ?1 AND best_ms IS NOT NULL').bind(me).all()).results.map((r) => r.day);
  return {
    day,
    corner: dailyCorner(day),
    attempts: DAILY_ATTEMPTS,
    board: results.map((r) => ({ name: pilotName(r.player), time: r.best_ms, me: r.player === me })),
    mine: { name: pilotName(me), attempts: mine?.attempts ?? 0, best: mine?.best_ms ?? null, streak: streak(days, day) },
  };
}
async function league(env, code, me) {
  if (!(await env.DB.prepare('SELECT 1 FROM leagues WHERE code = ?1').bind(code).first())) throw new Fail(404, 'lega inesistente');
  const week = isoWeek(gameDay());
  const { results } = await env.DB.prepare('SELECT player, best_ms FROM league_times WHERE code = ?1 AND week = ?2 ORDER BY best_ms LIMIT 50').bind(code, week).all();
  return { code, week, board: results.map((r) => ({ name: pilotName(r.player), time: r.best_ms, me: r.player === me })) };
}

async function api(req, env, url) {
  const route = url.pathname.slice(4),
    write = req.method !== 'GET';
  if (write && req.headers.get('origin') !== url.origin) throw new Fail(403, 'origine non ammessa');
  // l'indirizzo serve solo a contare le richieste nel minuto: non viene salvato
  const { success } = await (write ? env.RL : env.RL_READ).limit({ key: req.headers.get('cf-connecting-ip') || 'locale' });
  if (!success) throw new Fail(429, 'troppe richieste, aspetta un minuto');
  let m;
  if (route === '/ghost' && req.method === 'POST') {
    const me = await player(req),
      data = await body(req),
      ms = time(data.time, LAP),
      id = random(ID, 12);
    await env.DB.prepare('INSERT INTO ghosts VALUES (?1, ?2, ?3, ?4, ?5)').bind(id, me, ms, ghostData(data.data, ms), Date.now()).run();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM ghosts WHERE id IN (SELECT id FROM ghosts WHERE player = ?1 ORDER BY created DESC, rowid DESC LIMIT -1 OFFSET ?2)').bind(me, MAX_GHOSTS.player),
      env.DB.prepare('DELETE FROM ghosts WHERE id IN (SELECT id FROM ghosts ORDER BY created DESC, rowid DESC LIMIT -1 OFFSET ?1)').bind(MAX_GHOSTS.total),
    ]);
    return json({ id, name: pilotName(me) }, 201);
  }
  if ((m = route.match(/^\/ghost\/([A-Za-z0-9]{12})$/)) && req.method === 'GET') {
    const row = await env.DB.prepare('SELECT player, time_ms, data FROM ghosts WHERE id = ?1').bind(m[1]).first();
    if (!row) throw new Fail(404, 'fantasma scaduto o inesistente');
    return json({ name: pilotName(row.player), time: row.time_ms, data: JSON.parse(row.data) });
  }
  if (route === '/daily' && req.method === 'GET') return json(await daily(env, await player(req)));
  if (route === '/daily/start' && req.method === 'POST') {
    const me = await player(req),
      day = gameDay();
    // il tentativo si consuma alla partenza; il limite è nella stessa istruzione
    const row = await env.DB.prepare(
      'INSERT INTO daily VALUES (?1, ?2, 1, 1, NULL) ON CONFLICT (day, player) DO UPDATE SET attempts = attempts + 1, open = 1 WHERE attempts < ?3 RETURNING attempts',
    )
      .bind(day, me, DAILY_ATTEMPTS)
      .first();
    if (!row) throw new Fail(409, 'tentativi di oggi finiti');
    return json({ attempt: row.attempts, day, corner: dailyCorner(day) });
  }
  if (route === '/daily' && req.method === 'POST') {
    const me = await player(req),
      ms = time((await body(req)).time, CORNER);
    const row = await env.DB.prepare('UPDATE daily SET open = 0, best_ms = MIN(COALESCE(best_ms, ?3), ?3) WHERE day = ?1 AND player = ?2 AND open = 1 RETURNING best_ms')
      .bind(gameDay(), me, ms)
      .first();
    if (!row) throw new Fail(409, 'nessun tentativo aperto');
    return json(await daily(env, me));
  }
  if (route === '/league' && req.method === 'POST') {
    await player(req);
    const code = random(CODE, 10);
    if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM leagues').first()).n >= MAX_LEAGUES) throw new Fail(503, 'troppe leghe aperte, riprova tra qualche giorno');
    await env.DB.prepare('INSERT INTO leagues VALUES (?1, ?2)').bind(code, Date.now()).run();
    return json({ code }, 201);
  }
  if ((m = route.match(/^\/league\/([A-Z2-9]{10})$/))) {
    if (req.method === 'GET') return json(await league(env, m[1], req.headers.get('x-player') ? await player(req) : ''));
    if (req.method === 'POST') {
      const me = await player(req),
        ms = time((await body(req)).time, LAP);
      await league(env, m[1], me);
      await env.DB.prepare('INSERT INTO league_times VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (code, week, player) DO UPDATE SET best_ms = MIN(best_ms, ?4), updated = ?5')
        .bind(m[1], isoWeek(gameDay()), me, ms, Date.now())
        .run();
      return json(await league(env, m[1], me));
    }
  }
  if (route === '/me' && req.method === 'DELETE') {
    const me = await player(req);
    await env.DB.batch(['ghosts', 'daily', 'league_times'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE player = ?1`).bind(me)));
    return json({ deleted: true });
  }
  throw new Fail(404, 'non trovato');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error('api', e.name); // mai dati di chi gioca nei log
      return json({ error: 'errore interno' }, 500);
    }
  },
  /** Ogni notte: cancella ciò che ha superato il tempo di conservazione. */
  async scheduled(_event, env) {
    const before = (days) => Date.now() - days * DAY;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM daily WHERE day < ?1').bind(gameDay(new Date(before(KEEP.daily)))),
      env.DB.prepare('DELETE FROM ghosts WHERE created < ?1').bind(before(KEEP.ghosts)),
      env.DB.prepare('DELETE FROM league_times WHERE updated < ?1').bind(before(KEEP.leagues)),
      env.DB.prepare('DELETE FROM leagues WHERE created < ?1 AND code NOT IN (SELECT code FROM league_times)').bind(before(KEEP.leagues)),
    ]);
  },
};
