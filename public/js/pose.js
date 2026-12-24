// Posa delle auto sul terreno
import * as THREE from 'three';
import { cl, lerp, app } from './state.js';

// ------- posa delle auto
// quota e assetto dal terreno sotto le quattro ruote
export const gq = {};
export function ground(o, x, z, psi, hint) {
  const S = Math.sin(psi),
    C = Math.cos(psi),
    h = (a, b) => app.tr.project(x + S * a - C * b, z + C * a + S * b, hint, gq).y,
    f = h(1.78, 0),
    r = h(-1.62, 0),
    R_ = h(0, 0.8),
    L_ = h(0, -0.8);
  o.gy = Math.max((f + r) / 2, (R_ + L_) / 2 - 0.03);
  o.gp = Math.atan((f - r) / 3.4);
  o.gb = Math.atan((L_ - R_) / 1.6);
  return o;
}
export const vA = new THREE.Vector3(),
  vB = new THREE.Vector3(),
  eu = new THREE.Euler(0, 0, 0, 'YXZ');
export function poseCar(m, x, y, z, psi, pitch, bank, ax, ay, de, wf, wr, br, v, t) {
  m.root.position.set(x, y, z);
  m.root.rotation.set(-pitch, psi, bank, 'YXZ');
  const pc = m === app.view ? app.player : null;
  const sq = cl(v / 80, 0, 1);
  m.body.position.y = -0.012 * sq + Math.sin(t * 61 + x) * 0.0016 * sq;
  m.body.rotation.x = cl(-ax * 0.0011, -0.022, 0.022);
  m.body.rotation.z = cl(-ay * 0.0011, -0.03, 0.03);
  if (pc) {
    m.body.position.y = cl(pc.sus.h * 0.9, -0.05, 0.06);
    m.body.rotation.x = -pc.sus.p;
    m.body.rotation.z = pc.sus.r;
    m.wheels.forEach((w, i) => {
      const q = pc.W[i];
      w.sp.rotation.x = q.ang;
      w.st.position.y = (w.r ? 0.36 : 0.355) + q.bump;
      w.gl.material.color.r = lerp(w.gl.material.color.r, br * cl(v / 40, 0, 1) * 1.6, 0.06);
    });
  }
  for (const w of m.wheels) {
    if (!w.r) w.st.rotation.y = -de;
    if (!pc) w.sp.rotation.x = wf;
    const g = w.gl.material.color;
    g.r = lerp(g.r, br * cl(v / 40, 0, 1) * 1.6, 0.06);
    g.g = g.r * 0.22;
  }
  m.rl.material.color.setRGB(ax < -14 && v > 20 && Math.sin(t * 38) > 0 ? 9 : 0.5, 0, 0);
}
export function pose(t, dt) {
  const p = app.player;
  ground(p, p.x, p.z, p.psi, p.hint);
  p.pp = app.snap ? p.gp : lerp(p.pp || 0, p.gp, Math.min(1, dt * 18));
  p.pb = app.snap ? p.gb : lerp(p.pb || 0, p.gb, Math.min(1, dt * 18));
  poseCar(app.view, p.x, p.gy, p.z, p.psi, p.pp, p.pb, p.ax, p.ay, p.delta, p.wf, p.wr, p.ctl.br, p.u, t);
  app.view.fwg.visible = app.player.assist ? p.dmg < 0.55 : p.wing;
  app.view.fwg.rotation.z = p.dmg > 0.25 ? 0.05 : 0;
  app.view.helm.rotation.y = -cl(p.delta * 1.2, -0.4, 0.4);
  app.cockpit.steer(p.delta);
  for (const r of app.rivals)
    if (r.m.root.visible) {
      const a = app.tr.at(r.s, r.e, (r.pa = r.pa || {})),
        k = app.tr.lerp(app.tr.k, r.s),
        vq = Math.max(r.v, 6),
        ps = Math.atan2(a.tx, a.tz) - Math.atan2(r.v > 1 ? r.lat : 0, vq) - ((app.tr.lerp(app.tr.off, r.s + 2) - app.tr.lerp(app.tr.off, r.s - 2)) / 4) * 0;
      r.psi = r.psi == null ? ps : r.psi + Math.atan2(Math.sin(ps - r.psi), Math.cos(ps - r.psi)) * Math.min(1, dt * 16);
      ground(r, a.x, a.z, r.psi, a.i);
      poseCar(r.m, a.x, r.gy, a.z, r.psi, r.gp, r.gb, r.ax, r.v * r.v * k, cl(k * 3.6, -0.4, 0.4), r.wf, r.wf, r.ax < -9 ? 1 : 0, r.v, t);
    }
}
