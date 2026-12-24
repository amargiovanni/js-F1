import fs from 'fs';
const d = new URL('../public/', import.meta.url).pathname;
const load = (f) => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(d + 'js/' + f)).toString('base64'));
const { Track } = await load('track.js'),
  { Car, P, drive } = await load('physics.js');
const tr = new Track(JSON.parse(fs.readFileSync(d + 'world.json')));
const prof = tr.profile(P, 0.95);
const bad = {};
let n = 0;
const nr = (x, z, s) => {
  let b = 1e9,
    bi = 0;
  for (let i = 0; i < tr.N; i++) {
    const q = (x - tr.x[i]) ** 2 + (z - tr.z[i]) ** 2;
    if (q < b) {
      b = q;
      bi = i;
    }
  }
  return [Math.sqrt(b), bi];
};
for (let run = 0; run < 700; run++) {
  const zone = run < 450 ? 370 + Math.random() * 110 : Math.random() * tr.N;
  const c = new Car(tr);
  c.assist = run % 3 > 0;
  c.place(zone * tr.ds, (Math.random() - 0.5) * 6, 5 + Math.random() * 50);
  let st = 0,
    tt = 0,
    ps = c.s;
  for (let t = 0; t < 240 * 7; t++) {
    if (run % 2) {
      if (tt-- < 0) {
        st = [-1, 1, 0, -1, 1][(Math.random() * 5) | 0];
        tt = 60 + Math.random() * 240;
      }
      c.ctl.delta = null;
      c.ctl.st = st;
      c.ctl.th = Math.random() < 0.9 ? 1 : 0;
      c.ctl.br = 0;
    } else {
      drive(c, prof);
      if (t % 400 > 250) {
        c.ctl.delta = null;
        c.ctl.st = run % 4 ? 1 : -1;
        c.ctl.th = 1;
        c.ctl.br = 0;
      }
    }
    const x0 = c.x,
      z0 = c.z;
    c.step(1 / 240);
    let ds = c.s - ps;
    if (ds > tr.L / 2) ds -= tr.L;
    if (ds < -tr.L / 2) ds += tr.L;
    ps = c.s;
    n++;
    const [dd, bi] = nr(c.x, c.z);
    const w = Math.max(tr.wall[0][c.hint], tr.wall[1][c.hint]);
    let k = null;
    if (Math.abs(ds) > 4) k = 'salto-s';
    if (Math.hypot(c.x - x0, c.z - z0) > 1.2) k = 'teletrasporto';
    if (c.e > tr.wall[1][c.hint] + 0.05 || c.e < -tr.wall[0][c.hint] - 0.05) k = 'fuori-muro';
    let di = Math.abs(bi - c.hint);
    di = Math.min(di, tr.N - di);
    if (di > 12) k = 'altro-tratto';
    if (!isFinite(c.x)) k = 'NaN';
    if (k) {
      const q = k + ' ' + Math.round(c.hint / 5) * 5;
      bad[q] = (bad[q] || 0) + 1;
      if (k != 'salto-s') break;
    }
  }
}
console.log(
  n,
  'passi',
  Object.entries(bad)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map((e) => e.join(': '))
    .join(' | ') || 'nessuna anomalia',
);
if (Object.keys(bad).length) process.exitCode = 1;
