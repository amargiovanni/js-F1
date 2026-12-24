// Prove su strada: accelerazione, frenata, appoggio in curva, stabilita' da fermo
import fs from 'fs';
const d = new URL('../public', import.meta.url).pathname + '/',
  load = (f) => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(d + 'js/' + f)).toString('base64'));
const { Track } = await load('track.js'),
  { Car, P } = await load('physics.js');
const N = 1200,
  z = Array(N).fill(0);
// pista di prova: rettilineo larghissimo
const mk = () => {
  const t = new Track({ N, L: N * 3, x: z.map((_, i) => 0), z: z.map((_, i) => i * 3), h: z, hw: z.map(() => 400), off: z, k: z, tunnel: [0, 0] });
  t.tx.fill(0);
  t.tz.fill(1);
  t.kc.fill(0);
  t.wall = [z.map(() => 900), z.map(() => 900)];
  t.hw = [z.map(() => 899), z.map(() => 899)];
  return t;
};
const tr = mk(),
  h = 1 / 240;
for (const as of [true, false]) {
  const c = new Car(tr);
  c.assist = as;
  c.place(30, 0, 0);
  const o = { assist: as };
  for (let i = 0; i < 480; i++) c.step(h);
  o.fermo = [c.u, c.v, c.r].map((q) => +q.toFixed(4)).join();
  o.carichi = c.W.map((w) => Math.round(w.Fz)).join();
  c.ctl.th = 1;
  let t = 0;
  while (t < 14) {
    c.step(h);
    t += h;
    for (const v of [100, 200, 300]) if (!o['0-' + v] && c.u * 3.6 > v) o['0-' + v] = +t.toFixed(2);
  }
  o.vmax = Math.round(c.u * 3.6);
  o.assetto = Math.round(c.sus.h * 1000) + 'mm';
  o.gomme = c.W.map((w) => Math.round(w.T)).join();
  c.place(300, 0, 200 / 3.6);
  c.ctl.th = 0;
  c.ctl.br = 1;
  const s0 = c.z;
  t = 0;
  let g = 0;
  while (c.u > 0.5 && t < 8) {
    c.step(h);
    t += h;
    g = Math.min(g, c.ax);
  }
  o.freno200 = `${(c.z - s0).toFixed(0)}m ${t.toFixed(2)}s ${(-g / 9.81).toFixed(1)}g`;
  o.becch = c.lock;
  for (const v of [80, 150, 250]) {
    c.place(600, 0, v / 3.6);
    c.ctl.br = 0;
    let m = 0,
      sw = 0,
      roll = 0;
    for (let i = 0; i < 480; i++) {
      c.ctl.st = Math.min(1, i / 60);
      c.ctl.th = Math.max(0, Math.min(1, (v / 3.6 - c.u) * 0.5 + 0.2));
      c.step(h);
      if (i > 240) {
        m += c.ay / 240;
        sw = Math.max(sw, Math.abs(Math.atan2(c.v, c.u)) * 57.3);
        roll = c.sus.r * 57.3;
      }
    }
    o['curva' + v] = `${(m / 9.81).toFixed(2)}g deriva ${sw.toFixed(1)} rollio ${roll.toFixed(2)} rag ${(c.u / c.r).toFixed(0)}m`;
  }
  console.log(JSON.stringify(o));
}
