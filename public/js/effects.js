// Particelle, sgommate ed effetti dell’auto
import * as THREE from 'three';
import { pads } from './input.js';
import { cl, lerp, snd, app } from './state.js';
import { toast } from './race.js';

// ------- particelle e sgommate
export function mkFx() {
  const n = 500,
    g = new THREE.BufferGeometry(),
    a = new Float32Array(n * 3),
    b = new Float32Array(n * 4),
    z = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('col', new THREE.BufferAttribute(b, 4));
  g.setAttribute('sz', new THREE.BufferAttribute(z, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { h: { value: 800 } },
    vertexShader:
      'attribute vec4 col;attribute float sz;varying vec4 c;uniform float h;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(sz*h/max(.3,-p.z),420.);}',
    fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,r)*c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb,a);}',
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  app.scene.add(o);
  app.parts = { o, n, i: 0, p: Array.from({ length: n }, () => ({ l: 0 })) };
  const S = 900,
    sg = new THREE.BufferGeometry(),
    sp = new Float32Array(S * 12),
    sc = new Float32Array(S * 16),
    id = [];
  for (let i = 0; i < S; i++) id.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 4));
  sg.setIndex(id);
  const sm = new THREE.Mesh(
    sg,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }),
  );
  sm.frustumCulled = false;
  app.scene.add(sm);
  app.skid = { g: sg, S, i: 0, last: {} };
}
export function emit(x, y, z, vx, vy, vz, life, size, r, g, b, a, grav = 0, grow = 0) {
  const q = app.parts.p[(app.parts.i = (app.parts.i + 1) % app.parts.n)];
  Object.assign(q, { x, y, z, vx, vy, vz, l: life, L: life, s: size, r, g, b, a, grav, grow });
}
export function runParts(dt) {
  const A = app.parts.o.geometry.attributes;
  app.parts.p.forEach((q, i) => {
    if (q.l > 0) {
      q.l -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.vy -= q.grav * dt;
      q.s += q.grow * dt;
      const f = Math.max(0, q.l / q.L);
      A.position.setXYZ(i, q.x, q.y, q.z);
      A.col.setXYZW(i, q.r, q.g, q.b, q.a * f);
      A.sz.setX(i, q.s);
    } else {
      A.col.setW(i, 0);
      A.sz.setX(i, 0);
    }
  });
  A.position.needsUpdate = A.col.needsUpdate = A.sz.needsUpdate = true;
  app.parts.o.material.uniforms.h.value = app.R.domElement.height;
}
export function mark(k, x, y, z, nx, nz, a) {
  const L = app.skid.last[k],
    w = 0.14,
    c = [x + nx * w, y + 0.02, z + nz * w, x - nx * w, y + 0.02, z - nz * w];
  if (a > 0.05 && L && Math.hypot(L[0] - c[0], L[2] - c[2]) < 3) {
    if (Math.hypot(L[0] - c[0], L[2] - c[2]) < 0.25) return;
    const i = (app.skid.i = (app.skid.i + 1) % app.skid.S),
      p = app.skid.g.attributes.position,
      q = app.skid.g.attributes.color;
    p.setXYZ(i * 4, L[0], L[1], L[2]);
    p.setXYZ(i * 4 + 1, L[3], L[4], L[5]);
    p.setXYZ(i * 4 + 2, c[3], c[4], c[5]);
    p.setXYZ(i * 4 + 3, c[0], c[1], c[2]);
    for (let j = 0; j < 4; j++) q.setXYZW(i * 4 + j, 0.01, 0.01, 0.012, a * 0.5);
    p.needsUpdate = q.needsUpdate = true;
  }
  app.skid.last[k] = a > 0.05 ? c : null;
}
// ------- effetti dell'auto
export function effects(dt) {
  if ((app.G.st === 'race' || app.G.st === 'grid') && !app.G.auto)
    pads.feel(
      {
        v: app.player.u,
        kerb: app.player.kerb && app.player.u > 6,
        slip: cl(app.player.slipF - 1.05, 0, 1),
        spin: app.player.u > 2 ? app.player.wsp : 0,
        lock: app.player.u > 6 ? app.player.lock : 0,
        hit: app.player.hit,
        shift: app.player.shifted,
        boost: app.player.boosting,
      },
      dt,
    );
  else pads.quiet();
  const p = app.player,
    S = Math.sin(p.psi),
    C = Math.cos(p.psi),
    at = (x, z) => [p.x + S * z - C * x, p.z + C * z + S * x]; // x a destra
  if (p.hit > 0.8) {
    app.shake = Math.min(1, app.shake + p.hit * 0.09);
    snd.hit(p.hit);
    const [x, z] = at((p.hitSide || 1) * 0.9, 1.2);
    for (let i = 0; i < Math.min(40, p.hit * 5); i++)
      emit(
        x,
        p.y + 0.3 + Math.random() * 0.4,
        z,
        S * p.u * 0.6 + (Math.random() - 0.5) * 7,
        Math.random() * 4,
        C * p.u * 0.6 + (Math.random() - 0.5) * 7,
        0.3 + Math.random() * 0.4,
        0.035,
        6,
        3.2,
        1,
        1,
        9.8,
      );
    if (p.hit > 5) toast(p.dmg > 0.55 ? 'Ala anteriore persa: ripara per tornare al massimo' : 'Contatto!');
  }
  p.hit = 0;
  const sl = cl((Math.max(p.slipF - 1.15, (p.slipR - 1.25) * 1.2) + (p.lock > 0.9 ? 0.8 : 0) + p.wsp * 0.5) * 1.1, 0, 1) * (p.u > 6 ? 1 : 0);
  app.G.slip = lerp(app.G.slip || 0, sl, 0.3);
  [
    [-0.78, -1.62, 0],
    [0.78, -1.62, 1],
    [-0.8, 1.78, 2],
    [0.8, 1.78, 3],
  ].forEach(([x, z, k]) => {
    const [X, Z] = at(x, z),
      a = k < 2 ? cl(p.slipR - 1.3 + p.wsp * 0.6, 0, 1) : cl(p.lock > 0.9 ? 1 : 0, 0, 1);
    mark(k, X, p.y, Z, -C, S, p.u > 5 ? a : 0);
    if (a > 0.25 && p.u > 5 && Math.random() < a * 0.7)
      emit(X, p.y + 0.15, Z, S * p.u * 0.25 + (Math.random() - 0.5), 0.7 + Math.random(), C * p.u * 0.25 + (Math.random() - 0.5), 1.1, 0.5, 0.82, 0.82, 0.84, 0.2, -0.2, 2.2);
  });
  if (p.u > 58 && Math.random() < 0.1 + (p.kerb ? 0.5 : 0)) {
    const [x, z] = at((Math.random() - 0.5) * 0.5, -1.8);
    for (let i = 0; i < 5; i++)
      emit(
        x,
        p.y + 0.05,
        z,
        S * p.u * 0.55 + (Math.random() - 0.5) * 3,
        0.8 + Math.random() * 2.2,
        C * p.u * 0.55 + (Math.random() - 0.5) * 3,
        0.25 + Math.random() * 0.35,
        0.028,
        7,
        3.4,
        0.9,
        1,
        9.8,
      );
  }
  if (p.shifted) snd.pop();
}
