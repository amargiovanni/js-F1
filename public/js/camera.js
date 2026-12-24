// Telecamere e copertina
import * as THREE from 'three';
import { inn as inCab } from './car.js';
import { SUN } from './world.js';
import { $, Q, calm, cl, lerp, opt, tvs, app } from './state.js';
import { gapTo } from './race.js';
import { vA, vB } from './pose.js';

// ------- telecamere
export function tvCam(s) {
  if (!tvs.length)
    for (const i of [...Array(33).keys()]
      .map((q) => 18 + q * 34)
      .filter((i) => i < 366 || i > 452)
      .concat(372, 408, 441)) {
      const tn = app.tr.inTunnel(i, 4),
        sd = i > 366 && i < 452 ? (i === 441 ? -1 : 1) : ((i / 34) | 0) % 2 ? 1 : -1,
        w = app.tr.wall[sd > 0 ? 1 : 0][i],
        p = app.tr.at(i * app.tr.ds, sd * (tn ? w - 0.5 : w + 0.25));
      tvs.push({ s: i * app.tr.ds, p: new THREE.Vector3(p.x, p.y + (tn ? 3.6 : [2.3, 4.6, 7][i % 3]), p.z) });
    }
  let b = tvs[0],
    bd = 1e9;
  for (const c of tvs) {
    const d = Math.abs(gapTo(c.s, s + 22));
    if (d < bd) {
      bd = d;
      b = c;
    }
  }
  return b;
}
export const HERO = { a: 0.5, d: 5.9 };
export function title(on) {
  if (!app.word) {
    if (!on) return;
    const c = document.createElement('canvas'),
      x = c.getContext('2d'),
      tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    const paint = () => {
      const F = 'italic 800 600px "Saira Condensed","Arial Narrow",Arial,sans-serif';
      x.font = F;
      const w = Math.ceil(x.measureText('MONACO').width) + 70;
      if (c.width !== w) {
        c.width = w;
        c.height = 590;
      }
      x.clearRect(0, 0, w, 590);
      x.fillStyle = '#fff';
      x.font = F;
      x.fillText('MONACO', 14, 570);
      x.font = F.replace('600px', '132px');
      x.fillText('Giro di', 104, 104);
      tx.dispose();
      tx.needsUpdate = true;
      app.word && (app.word.userData.r = c.width / c.height);
    };
    paint();
    app.word = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.55, 1.55, 1.55), alphaTest: 0.5, alphaToCoverage: true, fog: false, depthFunc: THREE.AlwaysDepth }),
    );
    app.word.userData.r = c.width / c.height;
    app.word.renderOrder = 1;
    app.word.frustumCulled = false;
    app.word.layers.set(1);
    app.cam.layers.enable(1);
    app.cam.add(app.word);
    document.fonts
      .load('italic 800 40px "Saira Condensed"')
      .then(paint)
      .catch(() => {});
    app.view.root.traverse((o) => {
      if (o.isMesh && ![o.material].flat().some((q) => q.transparent)) o.renderOrder = 2;
    });
  }
  app.word.visible = on || app.G.fly < 0.22;
  if (!app.word.visible) return;
  const up = on ? 0 : (app.G.fly / 0.22) ** 2 * 1.4,
    D = HERO.d + 2.6,
    H = 2 * D * Math.tan((app.cam.fov * Math.PI) / 360),
    w = H * app.cam.aspect,
    pt = app.cam.aspect < 1,
    k = Math.min(w * (pt ? 0.94 : 0.86), H * 0.5 * app.word.userData.r);
  app.word.scale.set(k, k / app.word.userData.r, 1);
  app.word.position.set(0, H * (pt ? 0.17 : 0.115) + up * H, -D);
}
export function hero(p, S, C, t) {
  const pt = app.cam.aspect < 1,
    q = calm ? 0 : t,
    a = 0.5 + Math.sin(q * 0.16) * 0.16,
    d = (HERO.d = pt ? 8.6 : innerHeight < 480 ? 6.6 : 5.9),
    y = (pt ? 0.95 : 0.62) + Math.sin(q * 0.11) * 0.12;
  HERO.a = a;
  const f = Math.cos(a) * d,
    r = -Math.sin(a) * d;
  app.cam.position.set(p.x + S * f - C * r, p.gy + y, p.z + C * f + S * r);
  app.cam.fov = app.cs.fov = pt ? 52 : 40;
  app.cam.lookAt(p.x, p.gy + (pt ? (innerHeight < 700 ? -0.5 : 0.1) : 0.78), p.z);
  app.hv.y = y;
}
export const qA = new THREE.Quaternion(),
  pA = new THREE.Vector3();
export function swoopCam(dt, p, S, C) {
  app.G.fly = Math.min(1, app.G.fly + dt / 2.1);
  const e = app.G.fly < 0.5 ? 4 * app.G.fly ** 3 : 1 - (2 - 2 * app.G.fly) ** 3 / 2;
  qA.copy(app.cam.quaternion);
  pA.copy(app.cam.position);
  const dx = pA.x - p.x,
    dz = pA.z - p.z,
    a = lerp(HERO.a, Math.PI, e),
    d = lerp(HERO.d, Math.hypot(dx, dz), e) - Math.sin(e * Math.PI) * 0.9,
    f = Math.cos(a) * d,
    r = -Math.sin(a) * d;
  app.cam.position.set(p.x + S * f - C * r, lerp(p.gy + app.hv.y, pA.y, e) + Math.sin(e * Math.PI) * 0.5, p.z + C * f + S * r);
  if (app.G.fly > 0.97) app.cam.position.lerp(pA, (app.G.fly - 0.97) / 0.03);
  app.cam.lookAt(p.x, p.gy + 0.7, p.z);
  app.cam.quaternion.slerp(qA, e ** 3);
  app.cam.fov = lerp(app.cam.aspect < 1 ? 52 : 40, app.cam.fov, e);
  app.cam.updateProjectionMatrix();
  app.cam.updateMatrixWorld();
  title(false);
  $('hud').style.opacity = cl(e * 3 - 2, 0, 1);
}
/** Assi della luce del sole, per allineare le ombre alla griglia dei texel. @type {{ x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3 } | null} */
let basis = null;
function sunBasis() {
  if (basis) return basis;
  const z = SUN.clone(),
    x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  return (basis = { x, y: z.clone().cross(x), z });
}
export function camera(dt, t) {
  const p = app.player,
    S = Math.sin(p.psi),
    C = Math.cos(p.psi);
  let m = app.G.st === 'replay' ? app.G.rcam : app.G.st === 'menu' ? 7 : app.G.st === 'end' ? [4, 5, 0, 6][Math.floor((app.G.camT = (app.G.camT || 0) + dt) / 7) % 4] : app.camMode;
  if (m !== app.cs.m) {
    app.cs.m = m;
    app.snap = true;
  }
  let fov = 60;
  const sp = Math.abs(p.u);
  app.view.helm.visible = m !== 2;
  app.cockpit.g.visible = m === 2;
  inCab.value = m === 2 ? 1 : 0;
  app.cam.up.set(0, 1, 0);
  app.cam.near = m === 2 ? 0.06 : 0.14;
  const ride = (/** @type {[number, number, number]} */ o, /** @type {[number, number, number]} */ l, /** @type {number} */ f) => {
    app.view.root.updateMatrixWorld(true);
    app.cam.position.copy(app.view.body.localToWorld(vA.set(...o)));
    app.cam.up
      .set(0, 1, 0)
      .applyQuaternion(app.view.root.quaternion)
      .lerp(vB.set(0, 1, 0), 0.5)
      .normalize();
    app.cam.lookAt(app.view.body.localToWorld(vB.set(...l)));
    fov = f;
  };
  if (m === 0) {
    const vd = sp > 4 ? p.psi - Math.atan2(p.v, Math.max(p.u, 4)) * 0.7 : p.psi;
    app.cs.psi = app.snap ? vd : app.cs.psi + Math.atan2(Math.sin(vd - app.cs.psi), Math.cos(vd - app.cs.psi)) * Math.min(1, dt * 6.5);
    const d = 5.7 + sp * 0.012 - p.ax * 0.012,
      s = Math.sin(app.cs.psi),
      c = Math.cos(app.cs.psi);
    let x = p.x - s * d,
      z = p.z - c * d;
    const q = app.tr.project(x, z, p.hint, (app.cs.q = app.cs.q || {})),
      lm = q.e > 0 ? app.tr.wall[1][q.hint] - 0.35 : app.tr.wall[0][q.hint] - 0.35;
    if (Math.abs(q.e) > lm) {
      const o = q.e - Math.sign(q.e) * lm;
      x += q.tz * o;
      z -= q.tx * o;
    }
    const y = Math.max(q.y, p.y - 2) + 1.62;
    app.cs.y = app.snap ? y : lerp(app.cs.y, y, Math.min(1, dt * 9));
    app.cam.position.set(x, app.cs.y, z);
    const ah = app.tr.at(p.s + 9, 0);
    app.cam.lookAt(p.x + S * 4.2, lerp(p.y, ah.y, 0.5) + 0.82, p.z + C * 4.2);
    app.cam.rotateZ(cl(p.r * sp * 0.0009, -0.035, 0.035));
    fov = 58 + sp * 0.22;
  } else if (m === 1) ride([0, 1.09, 0.2], [-p.delta * 0.9, 0.66, 5], 66 + sp * 0.12);
  else if (m === 2) {
    ride([0, 0.875, 0.03], [-p.delta * 1.5, 0.68, 5], 74 + sp * 0.06);
  } else if (m === 3) ride([0, 0.72, 1.42], [0, 0.56, 8], 72 + sp * 0.16);
  else if (m === 7) hero(p, S, C, t);
  else if (m === 5) {
    const a = t * 0.13;
    app.cam.position.set(p.x + Math.sin(p.psi + 2.5 + Math.sin(a) * 0.5) * 6.2, p.y + 1.1, p.z + Math.cos(p.psi + 2.5 + Math.sin(a) * 0.5) * 6.2);
    app.cam.lookAt(p.x, p.y + 0.55, p.z);
    fov = 46;
  } else if (m === 6) {
    const q = app.tr.at(p.s - 34, 0);
    app.cs.v = app.snap ? new THREE.Vector3(q.x, q.y + 17, q.z) : app.cs.v.lerp(vA.set(q.x, q.y + 17, q.z), Math.min(1, dt * 3));
    app.cam.position.copy(app.cs.v);
    if (app.tr.inTunnel(p.hint, 14)) app.cam.position.set(q.x, q.y + 3.8, q.z);
    app.cam.lookAt(p.x + S * 14, p.y, p.z + C * 14);
    fov = 52;
  } else if (m === 8) {
    // teleobiettivo: dalla postazione TV, stretto sull'auto
    const c = tvCam(p.s);
    app.cam.position.copy(c.p);
    app.cam.lookAt(vA.set(p.x, p.y + 0.55, p.z));
    fov = cl(2 * Math.atan(2.5 / c.p.distanceTo(vA)) * 57.3, 3.5, 40);
  } else if (m === 9) {
    const a = t * 0.07;
    app.cam.position.set(p.x - S * 26 + Math.sin(a) * 14, p.y + 34, p.z - C * 26 + Math.cos(a) * 14);
    app.cam.lookAt(p.x + S * 6, p.y, p.z + C * 6);
    fov = 36;
  } else {
    const c = tvCam(p.s);
    app.cam.position.copy(c.p);
    const d = c.p.distanceTo(vA.set(p.x, p.y + 0.5, p.z));
    app.cam.lookAt(vA);
    app.cam.rotateX(Math.sin(t * 1.7) * 0.0015);
    fov = cl(2 * Math.atan(5.6 / d) * 57.3, 9, 62);
  }
  app.shake = Math.max(0, app.shake - dt * 2.4);
  const k = app.shake * app.shake * 0.03 + (m && m < 4 ? 0.0009 * (sp / 80) ** 2 + (p.kerb ? 0.0025 : 0) : 0);
  if (k) {
    app.cam.rotateX((Math.random() - 0.5) * k);
    app.cam.rotateY((Math.random() - 0.5) * k);
  }
  app.cs.fov = app.snap ? fov : lerp(app.cs.fov, fov, Math.min(1, dt * 5));
  app.cam.fov = m >= 4 ? fov : app.cs.fov;
  const pt = !app.G.clipSize && innerWidth < innerHeight;
  if (pt && m !== 7) app.cam.fov = Math.min(84, 2 * Math.atan(Math.tan((app.cam.fov * Math.PI) / 360) * Math.min(1.75, 0.92 / app.cam.aspect)) * 57.2958);
  if (app.G.st === 'end' && innerWidth > 900) app.cam.setViewOffset(innerWidth, innerHeight, -215, 0, innerWidth, innerHeight);
  else if (pt && app.G.st !== 'menu' && app.G.st !== 'end') app.cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.1, innerWidth, innerHeight);
  else if (app.cam.view) app.cam.clearViewOffset();
  app.cam.updateProjectionMatrix();
  app.cam.updateMatrixWorld();
  app.snap = false;
  title(m === 7);
  if (app.G.fly < 1) swoopCam(dt, p, S, C);
  vB.set(0, 0, -1).applyQuaternion(app.cam.quaternion);
  const E = Q[opt.q].ext,
    f = vA.copy(m >= 4 ? app.view.root.position : app.cam.position).addScaledVector(vB, m >= 4 ? 0 : E * 0.62),
    q = (E * 2) / Q[opt.q].sh;
  const B = sunBasis();
  const a = Math.round(f.dot(B.x) / q) * q,
    b = Math.round(f.dot(B.y) / q) * q,
    d = f.dot(B.z);
  app.sun.target.position.set(0, 0, 0).addScaledVector(B.x, a).addScaledVector(B.y, b).addScaledVector(B.z, d);
  app.sun.position.copy(app.sun.target.position).addScaledVector(SUN, 420);
  app.sun.target.updateMatrixWorld();
  const ci = app.tr.project(app.cam.position.x, app.cam.position.z, m < 4 ? p.hint : null, (app.cs.c = app.cs.c || {})),
    inn = app.tr.inTunnel(ci.hint, 0) && Math.abs(ci.e) < 9 && app.cam.position.y < ci.y + 6 ? 1 : 0;
  app.tun = lerp(app.tun, inn, 1 - Math.exp(-dt * 3.2));
  app.scene.environmentIntensity = lerp(0.82, 0.34, app.tun);
  app.G.ex = lerp(app.G.ex ?? 0.56, app.G.st === 'menu' ? 0.56 : 0.9, Math.min(1, dt * 2));
  app.R.toneMappingExposure = lerp(app.G.ex, 1.15, app.tun);
  app.env.dome.position.copy(app.cam.position);
  app.fx.uniforms.k.value = m === 4 || m === 5 || m === 6 || m > 7 ? 0 : cl((sp - 14) / 80, 0, 1) * (m === 0 ? 0.085 : m === 2 ? 0.045 : 0.11);
  app.fx.uniforms.t.value = t % 7;
  app.fx.uniforms.hit.value = app.shake * 0.6;
}
