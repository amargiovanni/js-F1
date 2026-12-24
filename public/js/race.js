// Flusso di gara, giri e avversari
import { P, GEARS } from './physics.js';
import { $, LAPS, calm, cl, fmt, isTrial, opt, snd, store, app } from './state.js';
import { pads } from './input.js';
import { hitRival, resetCrash } from './crash.js';
import { resetReplay } from './replay.js';
import { resetGhostLap } from './online.js';
import { addStats, armNemesis, challengeLap, challengeStep, resetChallenge, startTrial, summary } from './challenge.js';

// ------- flusso di gioco
export function reset(st) {
  Object.assign(app.G, {
    st,
    t: 0,
    lap: 0,
    lapT: 0,
    prog: 0,
    last: null,
    best: store.get('best.' + (opt.assist ? 'a' : 'n'), null),
    lapBest: null,
    ref: store.get('ref', null),
    rec: [],
    clean: true,
    pos: 1,
    lightsT: 0,
    out: 0,
    sec: 0,
  });
  app.player.assist = opt.assist;
  app.player.auto = opt.auto;
  app.player.ersE = 1;
  app.player.dmg = 0;
  app.stS = app.thS = app.brS = 0;
  app.snap = true;
  app.skid.last = {};
  app.G.trial = null;
  resetCrash();
  resetReplay();
  resetGhostLap();
  app.G.ps = null;
  resetChallenge();
}
export function place(i) {
  const s = -9 - 8 * i - 2.9;
  return [s, i % 2 ? 2.7 : -2.7];
}
export function grid(pp) {
  let k = 0;
  const p = place(pp);
  app.player.place(p[0], p[1], 0);
  app.G.prog = p[0];
  app.G.lap = 0;
  app.rivals.forEach((r, i) => {
    if (k === pp) k++;
    const [s, e] = place(k++);
    r.m.root.visible = true;
    Object.assign(r, {
      s: app.tr.mod(s),
      prog: s,
      e,
      dev: e - app.tr.lerp(app.tr.off, s),
      v: 0,
      dv: 0,
      go: 0.12 + Math.random() * 0.22,
      sk: 1 - i * 0.008 + Math.random() * 0.004,
      fin: null,
      psi: null,
    });
  });
}
export function toMenu() {
  reset('menu');
  grid(7);
  app.player.assist = true;
  app.G.fly = 1;
  show('menu');
  app.G.camT = 0;
  app.ui_?.hint();
}
export function start() {
  const swoop = app.G.st === 'menu' && opt.mode === 'race' && !calm;
  snd.start();
  store.set('opt', opt);
  reset(opt.mode === 'race' ? 'grid' : 'race');
  if (opt.mode === 'race') {
    grid(7);
    armNemesis();
  } else if (isTrial()) {
    app.rivals.forEach((r) => (r.m.root.visible = false));
    startTrial();
  } else {
    app.rivals.forEach((r) => (r.m.root.visible = false));
    app.player.place(-230, app.tr.lerp(app.tr.off, -230), 48);
    app.player.gear = 4;
    app.G.prog = -230;
    toast('Giro lanciato: il cronometro parte sul traguardo');
  }
  app.camMode = store.get('cam', 0);
  show('hud');
  $('tower').hidden = opt.mode !== 'race';
  app.G.lightsT = swoop ? -1.4 : 0;
  app.G.fly = swoop ? 0 : 1;
  $('hud').style.opacity = swoop ? 0 : 1;
  app.G.hold = 0.6 + Math.random() * 1.6;
  app.world.lights.flat().forEach((m) => m.color.set('#2a0505'));
}
export function pause(only) {
  if (app.G.st === 'race' || app.G.st === 'grid') {
    app.G.was = app.G.st;
    app.G.st = 'pause';
    show('pause');
    snd.pause(true);
    pads.quiet();
  } else if (app.G.st === 'pause' && only !== true) {
    app.G.st = app.G.was;
    show('hud');
    snd.pause(false);
    app.last = performance.now();
  }
}
export function show(id) {
  for (const k of ['menu', 'pause', 'end', 'replay']) $(k).hidden = k !== id;
  $('hud').hidden = !(id === 'hud' || id === 'pause');
  // la sfida del giorno non si ricomincia: un tentativo vale un giro
  $('again').hidden = opt.mode === 'daily';
  $('touch').hidden = !(id === 'hud' && matchMedia('(pointer:coarse)').matches);
  if (id !== 'menu') /** @type {HTMLElement} */ (document.querySelector(`#${id} .go`))?.focus({ preventScroll: true });
  else /** @type {HTMLElement} */ (document.activeElement)?.blur?.();
}
export const toast = (m) => {
  const t = $('toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(app.toT);
  app.toT = setTimeout(() => t.classList.remove('on'), 1900);
};
export function finish() {
  app.G.st = 'end';
  app.player.ctl.boost = false;
  $('next').hidden = true;
  $('rematch').textContent = 'Rivincita';
  const mine = app.G.prog - app.G.penalty * 48,
    all = /** @type {any[]} */ ([{ n: 'Tu', p: mine, me: 1 }, ...app.rivals.map((r) => ({ n: r.t.n, out: r.out, p: r.out ? r.prog - 1e5 : r.prog, v: r.v, c: r.t.a }))]).sort(
      (a, b) => b.p - a.p,
    ),
    pos = all.findIndex((a) => a.me) + 1;
  $('res').textContent = pos === 1 ? 'Hai vinto a Monte Carlo' : pos <= 3 ? `Podio: ${pos}° posto` : `${pos}° al traguardo`;
  $('resb').textContent = `Tempo totale ${fmt(app.G.t)}. Miglior giro ${fmt(app.G.lapBest)}.`;
  $('list').replaceChildren(
    ...all.map((a, i) => {
      const l = document.createElement('li'),
        b = document.createElement('b'),
        s = document.createElement('span');
      b.textContent = a.n;
      s.textContent = a.me
        ? app.G.penalty
          ? `${app.G.penalty} s di penalità`
          : ''
        : a.out
          ? 'ritirato'
          : (mine - a.p > 0 ? '+' : '−') + Math.abs((mine - a.p) / 48).toFixed(1) + ' s';
      l.append(b, s);
      if (a.me) l.className = 'me';
      return l;
    }),
  );
  if (pos === 1) addStats({ wins: 1 });
  $('extra').textContent = summary();
  setTimeout(() => show('end'), 1600);
}
export function lapLogic(dt) {
  let d = app.player.s - app.G.ps;
  if (app.G.ps == null) d = 0;
  if (d < -app.tr.L / 2) d += app.tr.L;
  if (d > app.tr.L / 2) d -= app.tr.L;
  app.G.ps = app.player.s;
  const b = app.G.prog;
  app.G.prog += d;
  app.G.max = Math.max(app.G.max ?? -1e9, app.G.prog);
  if (app.G.st !== 'race') return;
  if (!app.G.auto) challengeStep(dt, d);
  if (isTrial()) return;
  if (app.G.prog >= 0 || opt.mode === 'race') app.G.t += dt;
  if (app.G.lap > 0) {
    app.G.lapT += dt;
    const q = Math.floor((app.G.prog - (app.G.lap - 1) * app.tr.L) / 30);
    if (q >= 0 && q > app.G.rec.length - 1) app.G.rec[q] = app.G.lapT;
  }
  if (app.G.prog >= app.G.lap * app.tr.L && b < app.G.lap * app.tr.L) {
    if (app.G.lap > 0) {
      const t = app.G.lapT;
      app.G.last = t;
      if (!app.G.lapBest || t < app.G.lapBest) app.G.lapBest = t;
      if (!app.G.best || t < app.G.best) {
        app.G.best = t;
        app.G.ref = app.G.rec;
        store.set('best.' + (opt.assist ? 'a' : 'n'), t);
        store.set(
          'ref',
          app.G.rec.map((x) => +(x || 0).toFixed(2)),
        );
        toast('Nuovo record personale: ' + fmt(t));
      } else toast('Giro ' + fmt(t));
      if (!app.G.auto) challengeLap(t);
    }
    app.G.lap++;
    app.G.lapT = 0;
    app.G.rec = [];
    if (opt.mode === 'race' && app.G.lap > LAPS) {
      app.G.lap = LAPS;
      finish();
    } else if (opt.mode === 'race' && app.G.lap === LAPS && LAPS > 1) toast('Ultimo giro');
  }
  if (app.player.u > 5 && Math.cos(app.player.rel) < -0.3) {
    app.G.wrong = (app.G.wrong || 0) + dt;
  } else app.G.wrong = 0;
  $('wrong').hidden = !(app.G.wrong > 0.7);
}
// ------- avversari: seguono la traiettoria e si scansano
export const gapTo = (a, b) => {
  let d = a - b;
  if (d > app.tr.L / 2) d -= app.tr.L;
  if (d < -app.tr.L / 2) d += app.tr.L;
  return d;
};
export function runRivals(dt) {
  const pf = app.prof[opt.diff],
    all = [...app.rivals, { s: app.player.s, e: app.player.e, v: app.player.u, me: 1 }];
  for (const r of app.rivals) {
    if (!r.m.root.visible) continue;
    if (r.out) {
      // ritirato: accostato al guard rail
      r.v = r.lat = r.ax = 0;
      r.e += (app.tr.wall[1][Math.floor(r.s / app.tr.ds) % app.tr.N] - 1.3 - r.e) * Math.min(1, dt);
      continue;
    }
    if (app.G.st === 'grid' || app.G.st === 'menu') {
      r.v = 0;
      r.rpm = 4250 + r.i * 45 + (Math.sin(app.T0 * (0.7 + r.i * 0.13)) + Math.sin(app.T0 * (1.9 + r.i * 0.21) + r.i)) * 90;
      continue;
    }
    if (r.go > 0) {
      r.go -= dt;
      continue;
    }
    let vt = app.tr.lerp(pf, r.s + r.v * 0.06) * r.sk,
      dt_ = 0;
    const i = Math.floor(r.s / app.tr.ds) % app.tr.N,
      o = app.tr.lerp(app.tr.off, r.s),
      hl = app.tr.wall[0][i] - 1.35,
      hr = app.tr.wall[1][i] - 1.35;
    if (app.sc) {
      // in regime di safety car: in fila, senza sorpassare
      vt = Math.min(vt, app.sc.v + 10);
      for (const q of [app.sc, ...all]) {
        const g = gapTo(q.s, r.s);
        if (q !== r && !q.out && g > 0 && g < 30) vt = Math.min(vt, Math.max(0, q.v + (g - 10) * 0.9));
      }
    }
    for (const q of all) {
      if (q === r || (q.me && opt.mode !== 'race' && app.G.st !== 'menu')) continue;
      const g = gapTo(q.s, r.s),
        le = q.e - r.e,
        cs = Math.max(0, r.v - q.v);
      if (g > 0 && g < 8 + cs * 1.1 + r.v * 0.12) {
        if (Math.abs(le) < 2.35) {
          const rt = hr - q.e,
            lt = q.e + hl,
            sd = Math.abs(le) > 0.8 ? -Math.sign(le) : rt > lt ? 1 : -1,
            room = sd > 0 ? rt : lt;
          if (room > 2.3 && (!app.sc || q.out) && Math.abs(app.tr.kc[(i + 8) % app.tr.N]) < 1 / 60) dt_ = q.e + sd * 2.6 - o;
          if (g < 6.2 + cs * 0.55 + 1.2) vt = Math.min(vt, Math.max(0, q.v + (g - 6.4) * 1.6));
        }
      } else if (Math.abs(g) <= 5.8 && Math.abs(le) < 2.5) {
        dt_ = q.e - Math.sign(le || 1) * 2.6 - o;
      }
    }
    const a = cl(vt - r.v, -46 * dt, Math.min(12.5, P.power / P.m / Math.max(r.v, 9) - (P.drag * r.v * r.v) / P.m) * dt);
    r.v = Math.max(0, r.v + a);
    r.ax += (a / dt - r.ax) * Math.min(1, dt * 8);
    r.dv += (cl((dt_ - r.dev) * 1.6, -3.4, 3.4) * cl(r.v / 18, 0, 1) - r.dv) * Math.min(1, dt * 5);
    r.dev += r.dv * dt;
    const e0 = r.e;
    r.e = cl(o + r.dev, -hl, hr);
    r.dev = r.e - o;
    r.lat = (r.e - e0) / dt;
    r.s = app.tr.mod(r.s + (r.v * dt) / Math.max(0.6, 1 - app.tr.kc[i] * r.e));
    r.prog += (r.v * dt) / Math.max(0.6, 1 - app.tr.kc[i] * r.e);
    let g = 1;
    while (g < 8 && (r.v / GEARS[g]) * 12000 > 11700) g++;
    r.gear = g;
    r.rpm += (Math.max(5000, (r.v / GEARS[g]) * 12000) - r.rpm) * Math.min(1, dt * 20);
    r.wf += (r.v / 0.355) * dt;
  }
  // contatti con il giocatore
  if (opt.mode === 'race' && app.G.st !== 'menu')
    for (const r of app.rivals) {
      const g = gapTo(r.s, app.player.s);
      if (Math.abs(g) > 7 || r.psi == null) continue;
      const p = app.tr.at(r.s, r.e),
        S = Math.sin(app.player.psi),
        C = Math.cos(app.player.psi),
        S2 = Math.sin(r.psi),
        C2 = Math.cos(r.psi);
      let done = false;
      for (const a of [1.75, 0, -1.75]) {
        for (const b of [1.75, 0, -1.75]) {
          const dx = p.x + S2 * b - app.player.x - S * a,
            dz = p.z + C2 * b - app.player.z - C * a,
            d = Math.hypot(dx, dz);
          if (d < 1.9 && d > 0.01) {
            const nx = dx / d,
              nz = dz / d,
              o = 1.9 - d;
            app.player.x -= nx * o * 0.6;
            app.player.z -= nz * o * 0.6;
            const vx = S * app.player.u - C * app.player.v,
              vz = C * app.player.u + S * app.player.v,
              wx = p.tx * r.v - p.tz * r.lat,
              wz = p.tz * r.v + p.tx * r.lat,
              vn = (vx - wx) * nx + (vz - wz) * nz;
            r.dev += (-nx * p.tz + nz * p.tx) * o * 0.6;
            if (vn > 0) {
              const j = vn * 0.6,
                X = vx - nx * j,
                Z = vz - nz * j;
              app.player.u = S * X + C * Z;
              app.player.v = -C * X + S * Z;
              app.player.r += cl(a * (-C * nx + S * nz) * -vn * 0.12, -0.8, 0.8);
              r.v = Math.max(0, r.v + (nx * p.tx + nz * p.tz) * j);
              r.dv += (-nx * p.tz + nz * p.tx) * j;
              hitRival(r, vn);
              if (vn > 1.5) {
                if (vn > 3 && !app.player.cool) {
                  app.player.dmg = Math.min(1, app.player.dmg + (vn - 2.5) * (opt.assist ? 0.01 : 0.025));
                  app.player.cool = 0.5;
                }
                app.player.hit = Math.max(app.player.hit, vn * 0.6);
              }
            }
            done = true;
            break;
          }
        }
        if (done) break;
      }
    }
}
// scia: chi precede entro 45 m toglie resistenza e un po' di carico
export function slip() {
  let t = 0;
  for (const r of app.rivals) {
    const g = gapTo(r.s, app.player.s);
    if (g > 4 && g < 45) t = Math.max(t, (1 - g / 45) * cl(1.6 - Math.abs(r.e - app.player.e), 0, 1) * cl(app.player.u / 40, 0, 1));
  }
  return t;
}
