// Verifica la fisica: autopilota con la stessa auto del giocatore. node test/lap_test.mjs
import fs from 'fs';
const d = new URL('../public', import.meta.url).pathname + '/';
const load = (f) => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(d + 'js/' + f)).toString('base64'));
const { Track } = await load('track.js'),
  { Car, P, drive, GEARS } = await load('physics.js');
const W = JSON.parse(fs.readFileSync(d + 'world.json')),
  tr = new Track(W);
console.log('off min/max', Math.min(...tr.off).toFixed(2), Math.max(...tr.off).toFixed(2), 'wall min', Math.min(...tr.wall[0]).toFixed(2), Math.min(...tr.wall[1]).toFixed(2));
for (const grip of [0.8, 0.88, 0.94])
  for (const assist of [true, false]) {
    const prof = tr.profile(P, grip),
      c = new Car(tr);
    c.assist = assist;
    c.place(0, tr.off[0], 0);
    let t = 0,
      T0 = 0,
      laps = [],
      ls = c.s,
      vm = 0,
      hits = [],
      ds = 0,
      e2 = 0,
      n = 0,
      cs = {};
    const dt = 1 / 240;
    while (t < 260 && laps.length < 2) {
      drive(c, prof);
      c.step(dt);
      t += dt;
      let d = c.s - ls;
      if (d < -tr.L / 2) {
        d += tr.L;
        laps.push(+(t - T0).toFixed(2));
        T0 = t;
      }
      ls = c.s;
      vm = Math.max(vm, c.u);
      if (c.hit > 0.3) {
        hits.push([c.hint, +c.hit.toFixed(1)]);
      }
      c.hit = 0;
      const o = c.e - tr.lerp(tr.off, c.s);
      e2 = Math.max(e2, Math.abs(o));
      n++;
      for (const [nm, i] of W.corners) if (Math.abs(c.hint - i) < 9) cs[nm] = Math.min(cs[nm] ?? 999, (c.u * 3.6) | 0);
    }
    let th = 0;
    for (let i = 0; i < tr.N; i++) th += tr.ds / prof[i];
    console.log(
      'grip',
      grip,
      'assist',
      assist,
      'giri',
      laps,
      'teorico',
      th.toFixed(1),
      'vmax',
      (vm * 3.6).toFixed(0),
      'urti',
      hits.length,
      JSON.stringify(hits.slice(0, 4)),
      'dev',
      e2.toFixed(2),
    );
    if (grip === 0.88 && assist) console.log(JSON.stringify(cs));
  }
