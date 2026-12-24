// Cruscotto, minimappa e suono
import { $, LAPS, cl, fmt, lerp, opt, snd, app } from './state.js';
import { gapTo } from './race.js';
import { hudChallenge } from './challenge.js';

export function hud(dt) {
  const p = app.player,
    km = Math.abs(Math.round(p.u * 3.6)),
    ge = p.u < -0.3 ? 'R' : app.G.st === 'grid' ? 'N' : p.gear;
  $('kmh').textContent = String(km);
  $('gear').textContent = ge;
  const n = Math.round(cl((p.rpm - 6500) / 5400, 0, 1) * 15);
  [...$('leds').children].forEach((e, i) => (e.className = i < n ? (i < 6 ? 'g' : i < 11 ? 'r' : 'b') : ''));
  $('th').style.height = p.ctl.th * 100 + '%';
  $('br').style.height = p.ctl.br * 100 + '%';
  $('ers').style.width = p.ersE * 100 + '%';
  $('ersb').classList.toggle('on', !!p.boosting);
  app.hudT -= dt;
  if (app.hudT > 0) return;
  app.hudT = 0.08;
  if (app.camMode === 2) app.cockpit.draw(ge, km, p.rpm, Math.round(p.ersE * 100), app.G.lap ? fmt(app.G.lapT) : '');
  $('lapn').textContent = opt.mode === 'race' ? `Giro ${cl(app.G.lap, 1, LAPS)}/${LAPS}` : app.G.lap ? `Giro ${app.G.lap}` : 'Lancio';
  $('cur').textContent = app.G.lap ? fmt(app.G.lapT) : '0:00.000';
  $('last').textContent = fmt(app.G.last);
  $('best').textContent = fmt(app.G.best);
  const q = Math.floor((app.G.prog - (app.G.lap - 1) * app.tr.L) / 30),
    rf = app.G.ref && app.G.ref[q],
    de = $('delta');
  if (rf && app.G.rec[q] && app.G.lap > 0) {
    const d = app.G.rec[q] - rf;
    de.textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2);
    de.className = d < 0 ? 'up' : 'down';
  } else de.textContent = '';
  const broken = [p.dead && 'Auto distrutta', !p.wing && 'Ala persa', p.bent && 'Sospensione piegata', p.flat >= 0 && 'Foratura'].filter(Boolean);
  $('dmg').textContent = broken.length ? broken.join(' · ') : p.dmg > 0.08 ? `Ala ${Math.round(100 - p.dmg * 100)}%` : '';
  p.W.forEach((w, i) => {
    const e = $('tyres').children[i],
      h = cl((w.T - 55) / 80, 0, 1);
    e.style.background = `hsl(${lerp(210, 0, h)} 78% ${lerp(62, 50, h)}%)`;
  });
  let cn = null;
  for (const [nm, i] of app.W.corners) {
    const d = gapTo(i * app.tr.ds, p.s);
    if (d > -18 && d < 55) cn = nm;
  }
  if (cn !== app.G.cn) {
    app.G.cn = cn;
    const c = $('corner');
    if (cn) c.textContent = cn;
    c.classList.toggle('on', !!cn);
  }
  if (opt.mode === 'race') {
    const all = /** @type {any[]} */ ([{ n: 'Tu', p: app.G.prog, v: p.u, c: '#c4101f', me: 1 }, ...app.rivals.map((r) => ({ n: r.t.n, p: r.prog, v: r.v, c: r.t.a }))]).sort(
      (a, b) => b.p - a.p,
    );
    app.G.pos = all.findIndex((a) => a.me) + 1;
    const T = $('tower');
    if (T.children.length !== 8)
      T.replaceChildren(
        ...all.map(() => {
          const l = document.createElement('li');
          l.append(...['i', 'b', 'span'].map((t) => document.createElement(t)));
          return l;
        }),
      );
    all.forEach((a, i) => {
      const l = T.children[i],
        [c, b, s] = l.children;
      l.className = a.me ? 'me' : '';
      c.style.background = a.c;
      b.textContent = a.n;
      s.textContent = i ? '+' + ((all[0].p - a.p) / Math.max(25, (a.v + 50) / 2)).toFixed(1) : 'Leader';
    });
    $('pos').textContent = app.G.pos + '°';
  } else $('pos').textContent = '';
  hudChallenge();
  minimap();
}
export function minimap() {
  const c = $('map'),
    w = c.width,
    h = c.height,
    x = c.getContext('2d');
  if (!app.mapBase) {
    const x0 = Math.min(...app.tr.x),
      x1 = Math.max(...app.tr.x),
      z0 = Math.min(...app.tr.z),
      z1 = Math.max(...app.tr.z),
      s = Math.min((w - 36) / (x1 - x0), (h - 36) / (z1 - z0)),
      f = /** @type {(a: number, b: number) => [number, number]} */ ((a, b) => [18 + (a - x0) * s, 18 + (b - z0) * s]);
    const o = document.createElement('canvas');
    o.width = w;
    o.height = h;
    const y = o.getContext('2d');
    y.lineJoin = 'round';
    for (const [q, k] of /** @type {[number, string][]} */ ([
      [13, 'rgba(6,16,30,.65)'],
      [6, '#fff'],
    ])) {
      y.lineWidth = q;
      y.strokeStyle = k;
      y.beginPath();
      for (let i = 0; i <= app.tr.N; i++) y[i ? 'lineTo' : 'moveTo'](...f(app.tr.x[i % app.tr.N], app.tr.z[i % app.tr.N]));
      y.stroke();
    }
    const g = f(app.tr.x[0], app.tr.z[0]);
    y.fillStyle = '#c4101f';
    y.fillRect(g[0] - 9, g[1] - 2, 18, 4);
    app.mapBase = { o, f };
  }
  x.clearRect(0, 0, w, h);
  x.drawImage(app.mapBase.o, 0, 0);
  const dot = (a, b, r, k) => {
    const q = app.mapBase.f(a, b);
    x.beginPath();
    x.arc(q[0], q[1], r, 0, 7);
    x.fillStyle = k;
    x.fill();
    x.lineWidth = 2.5;
    x.strokeStyle = '#06101e';
    x.stroke();
  };
  if (opt.mode === 'race')
    for (const r of app.rivals) {
      const a = app.tr.at(r.s);
      dot(a.x, a.z, 6.5, r.t.a);
    }
  dot(app.player.x, app.player.z, 9, '#ff2338');
}
export function sound() {
  const p = app.player,
    cp = app.cam.position,
    mn = app.G.st === 'menu';
  const o = app.rivals
    .filter((r) => r.m.root.visible && r.pa)
    .map((r) => {
      const dx = r.pa.x - cp.x,
        dz = r.pa.z - cp.z,
        d = Math.hypot(dx, dz),
        e = app.cam.matrixWorld.elements,
        a = r.dd == null ? 0 : d - r.dd;
      r.dd = d;
      return { d, rpm: r.rpm, th: r.ax > 0 ? 0.9 : 0.2, pan: cl((dx * e[0] + dz * e[2]) / Math.max(d, 3), -1, 1) * 0.8, dop: cl(1 - ((a * 60) / 340) * 0.6, 0.8, 1.2) };
    })
    .sort((a, b) => a.d - b.d);
  let cr = 0;
  for (const [i] of app.W.stands) {
    const d = Math.abs(gapTo(i * app.tr.ds, p.s));
    if (d < 60) cr += 0.12 * (1 - d / 60);
  }
  snd.update({
    rpm: p.rpm,
    th: p.ctl.th,
    v: p.u,
    slip: app.G.slip || 0,
    kerb: p.kerb && p.u > 10,
    tun: app.tr.inTunnel(p.hint, -2),
    crowd: Math.min(1, cr),
    others: [o[0], o[1]],
    cut: p.shiftT > 0 || (app.G.st === 'grid' && app.G.lim > 0),
    lock: (app.G.lk = lerp(app.G.lk || 0, p.lock > 0.3 ? 1 : 0, 0.35)),
    dist: app.camMode === 4 || mn || app.G.st === 'end' || app.G.st === 'replay' ? cp.distanceTo(app.view.root.position) : null,
  });
}
