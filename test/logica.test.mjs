// Logica di gioco pura: node --test test/logica.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newKiss,
  stepKiss,
  frameAt,
  bestWindow,
  sectorIndex,
  newSectors,
  closeSector,
  idealLap,
  CORNERS,
  medal,
  UNLOCKS,
  unlocked,
  nemesisSkill,
  brakeAdvice,
} from '../public/js/logic.js';
import { dailyCorner, gameDay, isoWeek, streak } from '../public/js/logic.js';

const run = (k, o, n = 60) => {
  for (let i = 0; i < n; i++) stepKiss(k, { dt: 1 / 60, hit: 0, ...o });
  return k;
};

test('bacio al muro: piu vicino e piu veloce vale di piu', () => {
  const vicino = run(newKiss(), { gap: 0.1, speed: 60 }),
    lontano = run(newKiss(), { gap: 0.9, speed: 60 }),
    lento = run(newKiss(), { gap: 0.1, speed: 30 });
  assert.ok(vicino.score > lontano.score && vicino.score > lento.score && lontano.score > 0);
  assert.equal(run(newKiss(), { gap: 3, speed: 60 }).score, 0);
});
test('il moltiplicatore sale a ogni bacio e un tocco azzera', () => {
  const k = newKiss();
  for (let i = 0; i < 3; i++) {
    run(k, { gap: 0.2, speed: 60 }, 10);
    run(k, { gap: 3, speed: 60 }, 30);
  }
  assert.equal(k.mult, 3);
  const best = k.best;
  stepKiss(k, { dt: 1 / 60, gap: 0, speed: 60, hit: 4 });
  assert.deepEqual([k.score, k.mult, k.best], [0, 1, best]);
});
test('settori: viola record, verde meglio del giro prima, tempo ideale', () => {
  assert.deepEqual([sectorIndex(10, 3000), sectorIndex(1500, 3000), sectorIndex(2999, 3000)], [0, 1, 2]);
  const s = newSectors();
  assert.equal(closeSector(s, 0, 30), 'viola');
  assert.equal(closeSector(s, 0, 32), 'giallo');
  assert.equal(closeSector(s, 0, 31), 'verde');
  assert.equal(idealLap(s), null);
  closeSector(s, 1, 25);
  closeSector(s, 2, 28);
  assert.equal(idealLap(s), 83);
});
test('19 curve in ordine di percorrenza, con medaglie', () => {
  assert.equal(CORNERS.length, 19);
  assert.ok(CORNERS.every((c, i) => !i || c.i > CORNERS[i - 1].i));
  assert.deepEqual([medal(9.9, 10), medal(10.3, 10), medal(10.9, 10), medal(11.5, 10)], ['oro', 'argento', 'bronzo', null]);
});
test('garage: si sblocca solo guidando', () => {
  const zero = unlocked({ km: 0, laps: 0, kiss: 0, medals: 0, wins: 0 });
  assert.ok(zero.length >= 1 && zero.length < UNLOCKS.length);
  assert.equal(unlocked({ km: 1e4, laps: 1e4, kiss: 1e7, medals: 57, wins: 100 }).length, UNLOCKS.length);
  assert.ok(UNLOCKS.every((u) => !('price' in u)));
});
test('nemesi appena sopra il giocatore', () => {
  assert.equal(nemesisSkill(null, 85), 1);
  const s = nemesisSkill(90, 85);
  assert.ok(s < 1 && s > 0.9);
  assert.ok(nemesisSkill(80, 85) > 1);
  assert.equal(nemesisSkill(300, 85), 0.85);
});
test('ingegnere: dice di quanti metri sbaglia la frenata', () => {
  assert.equal(brakeAdvice(92, 100, 'Rascasse'), 'Freni 8 metri prima del riferimento alla Rascasse.');
  assert.equal(brakeAdvice(109, 100, 'Tabac'), 'Freni 9 metri dopo il riferimento a Tabac.');
  assert.equal(brakeAdvice(101, 100, 'Tabac'), null);
  assert.equal(brakeAdvice(92, 100, 'Rascasse', 'Duval'), 'Freni 8 metri prima di Duval alla Rascasse.');
});
test('replay: interpola tra i fotogrammi e sceglie la finestra migliore', () => {
  const f = [{ t: 0 }, { t: 1 }, { t: 2 }];
  assert.deepEqual(frameAt(f, 1.5), [1, 2, 0.5]);
  assert.deepEqual(frameAt(f, 9), [1, 2, 1]);
  assert.deepEqual(bestWindow([0, 0, 5, 5, 0, 0], 2), [2, 3]);
  assert.deepEqual(bestWindow([1, 2], 10), [0, 1]);
});
test('online: giorno, curva del giorno, settimana e serie', () => {
  assert.equal(gameDay(new Date('2026-12-24T23:30:00Z')), '2026-12-25');
  assert.equal(dailyCorner('2026-12-24'), dailyCorner('2026-12-24'));
  assert.ok(dailyCorner('2026-12-24') >= 0 && dailyCorner('2026-12-24') < 19);
  assert.equal(isoWeek('2026-12-24'), '2026-W52');
  assert.equal(isoWeek('2027-01-01'), '2026-W53');
  assert.equal(streak(['2026-12-24', '2026-12-23', '2026-12-21'], '2026-12-24'), 2);
  assert.equal(streak(['2026-12-23', '2026-12-22'], '2026-12-24'), 2);
  assert.equal(streak(['2026-12-20'], '2026-12-24'), 0);
});

test('licenza MIT e attribuzioni dovute, nel repository e nel gioco', async () => {
  const { readFile } = await import('node:fs/promises'),
    read = (f) => readFile(new URL('../' + f, import.meta.url), 'utf8'),
    [licence, page, credits] = await Promise.all(['LICENSE', 'public/index.html', 'CREDITS.md'].map(read));
  assert.match(licence, /^MIT License/);
  for (const name of ['OpenStreetMap', 'EU-DEM', 'The_3D_Dude', 'evolveduk', 'Rocketbox', 'f1-circuits']) {
    assert.ok(page.includes(name), `gioco: ${name}`);
    assert.ok(credits.includes(name), `crediti: ${name}`);
  }
});
