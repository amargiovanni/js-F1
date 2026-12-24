// Danni in modalità simulazione: node --test test/danni.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../public/js/track.js';
import { Car } from '../public/js/physics.js';

const tr = new Track(JSON.parse(fs.readFileSync(new URL('../public/world.json', import.meta.url))));
const S = 3100; // rettilineo dei box
/** Lancia l'auto contro il guard rail con un angolo (radianti) e una velocità (m/s). */
function crash(speed, angle, assist = false) {
  const c = new Car(tr);
  c.assist = assist;
  c.place(S, tr.lerp(tr.wall[1], S) - 4, speed);
  c.psi -= angle;
  for (let i = 0; i < 480 && !c.hit; i++) c.step(1 / 240);
  return c;
}

test('con gli aiuti le auto non si rompono a pezzi', () => {
  const c = crash(60, 0.5, true);
  assert.deepEqual([c.wing, c.bent, c.flat, c.dead, c.events.length], [true, 0, -1, false, 0]);
});
test('toccata leggera: nessun pezzo perso', () => {
  const c = crash(25, 0.12);
  assert.ok(c.wing && !c.bent && !c.dead);
});
test('urto medio: vola l’ala, poi la sospensione, l’urto violento ferma l’auto', () => {
  const a = crash(30, 0.3);
  assert.deepEqual([a.wing, a.bent !== 0, a.dead], [false, false, false]);
  assert.equal(a.events[0].type, 'wing');
  const b = crash(40, 0.38);
  assert.ok(!b.wing && b.bent !== 0 && !b.dead);
  const d = crash(70, 0.45);
  assert.ok(d.dead && d.events.some((e) => e.type === 'dead'));
});

/** Imbardata media in curva a volante fermo. */
function yaw(setup) {
  const c = new Car(tr);
  c.assist = false;
  c.place(S, 0, 55);
  setup(c);
  Object.assign(c.ctl, { delta: 0.04, th: 0.4 });
  let sum = 0;
  for (let i = 0; i < 120; i++) {
    c.step(1 / 240);
    if (i >= 60) sum += c.r / 60;
  }
  return { r: sum, c };
}
test('senza ala l’auto sottosterza', () => {
  assert.ok(Math.abs(yaw((c) => (c.wing = false)).r) < Math.abs(yaw(() => {}).r) * 0.85);
});
test('sospensione piegata: l’auto tira da un lato a volante dritto', () => {
  const c = new Car(tr);
  c.assist = false;
  c.place(S, 0, 40);
  c.bent = 1;
  c.ctl.delta = 0;
  for (let i = 0; i < 160; i++) c.step(1 / 240);
  assert.ok(Math.abs(c.r) > 0.05);
});
test('auto distrutta: il gas non risponde; la riparazione la rimette a nuovo', () => {
  const c = new Car(tr);
  c.assist = false;
  c.place(S, 0, 20);
  c.dead = true;
  c.ctl.th = 1;
  for (let i = 0; i < 480; i++) c.step(1 / 240);
  assert.ok(c.u < 5);
  c.place(S, 0, 0);
  assert.ok(!c.dead && c.wing);
});
