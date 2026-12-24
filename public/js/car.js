import * as THREE from 'three';
import { Geo } from './world.js';
import * as T from './tex.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  col = (s) => new THREE.Color(s);
// interpola sezioni {z, ...} con Catmull-Rom monotona semplice
function interp(S, n) {
  const out = [],
    K = Object.keys(S[0]);
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * (S.length - 1),
      a = Math.min(S.length - 2, Math.floor(f)),
      t = f - a,
      o = {};
    const p = (q) => S[Math.max(0, Math.min(S.length - 1, q))];
    for (const k of K) {
      const p0 = p(a - 1)[k],
        p1 = p(a)[k],
        p2 = p(a + 1)[k],
        p3 = p(a + 2)[k];
      let m1 = (p2 - p0) / 2,
        m2 = (p3 - p1) / 2;
      if ((p2 - p1) * m1 <= 0) m1 = 0;
      if ((p2 - p1) * m2 <= 0) m2 = 0;
      const L = 3 * Math.abs(p2 - p1);
      m1 = Math.max(-L, Math.min(L, m1));
      m2 = Math.max(-L, Math.min(L, m2));
      const t2 = t * t,
        t3 = t2 * t;
      o[k] = (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
    }
    out.push(o);
  }
  return out;
}
function loft(g, S, n, m, paint, dip) {
  const R = interp(S, n),
    b = g.p.length / 3;
  R.forEach((s, i) => {
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2,
        c = Math.cos(a),
        q = Math.sin(a),
        e = 2 / s.n;
      let x = Math.sign(c) * Math.abs(c) ** e * s.w,
        y = (s.y0 + s.y1) / 2 + (Math.sign(q) * Math.abs(q) ** e * (s.y1 - s.y0)) / 2;
      let k = paint(x, y, s.z, s);
      if (dip) {
        const d = dip(x, y, s.z, s);
        if (d) {
          y = d;
          k = col('#08090a');
        }
      }
      g.v((s.x || 0) + x, y, s.z, j / m, i / n, k);
    }
  });
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = b + i * (m + 1) + j;
      g.quad(a, a + 1, a + m + 2, a + m + 1);
    }
  for (const [i, f] of [
    [0, 1],
    [n, 0],
  ]) {
    const s = R[i],
      c = g.v(s.x || 0, (s.y0 + s.y1) / 2, s.z, 0.5, 0.5, paint(0, 0, s.z, s));
    for (let j = 0; j < m; j++) {
      const a = b + i * (m + 1) + j;
      f ? g.tri(c, a + 1, a) : g.tri(c, a, a + 1);
    }
  }
}
export const carMats = () => mats(),
  paints = [];
// Carrozzeria: "F1 2022 concept car" di The_3D_Dude (CC BY 4.0), adattata da tools/build_car.mjs
const CAR = {};
export async function loadCar(url) {
  const b64 = atob((await (await fetch(url)).json()).glb),
    by = new Uint8Array(b64.length);
  for (let i = 0; i < by.length; i++) by[i] = b64.charCodeAt(i);
  const g = await new GLTFLoader().parseAsync(by.buffer, '');
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((/** @type {any} */ o) => {
    if (!o.isMesh) return;
    const s = o.geometry,
      n = s.attributes.position.count,
      p = new Float32Array(n * 3),
      q = new Float32Array(n * 3),
      v = new THREE.Vector3(),
      N = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(s.attributes.position, i)
        .applyMatrix4(o.matrixWorld)
        .toArray(p, i * 3);
      v.fromBufferAttribute(s.attributes.normal, i)
        .applyMatrix3(N)
        .normalize()
        .toArray(q, i * 3);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(p, 3));
    b.setAttribute('normal', new THREE.BufferAttribute(q, 3));
    b.setAttribute('msk', s.attributes.color);
    b.setIndex(s.index);
    CAR[o.name || o.parent.name] = b;
  });
}
// Livrea dipinta su tre viste (fianco destro, sinistro, dall'alto) e proiettata sull'auto: z da -2.4 a 3.2
function livery(L, num, px) {
  const Z0 = -2.4,
    ZL = 5.6,
    U = px / ZL,
    H = Math.round(4.2 * U),
    sp = ['Volta', 'Marea', 'Lustro', 'Kestrel', 'Azurline'][num % 5],
    lum = (c) => {
      c = col(c);
      return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    },
    on = (c) => (lum(c) > 0.3 ? '#14181d' : '#f6f5f0');
  return T.tex(
    T.canvas(px, H, (x) => {
      const F = (t, X, Y, h, c, w = 9, st = 'italic 800') => {
        x.fillStyle = c;
        x.font = `${st} ${h}px "Saira Condensed",Arial Narrow,Arial`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(t, X, Y, w);
      };
      for (const right of [1, 0]) {
        x.save();
        if (!right) x.translate(0, 1.1 * U);
        const X = (z) => (right ? z - Z0 : ZL - (z - Z0)) * U,
          Y = (y) => (1.08 - y) * U,
          poly = (c, ...p) => {
            x.fillStyle = c;
            x.beginPath();
            p.forEach(([z, y], i) => (i ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y))));
            x.fill();
          };
        x.beginPath();
        x.rect(0, 0, px, 1.1 * U);
        x.clip();
        x.fillStyle = L.a;
        x.fillRect(0, 0, px, 1.1 * U);
        poly(L.b, [3.2, 0], [3.2, 0.5], [2.45, 0.5], [1.9, 0]);
        poly(L.b, [0.95, 0], [0.95, 0.3], [-0.2, 0.335], [-1.4, 0.47], [-2.0, 0.72], [-2.4, 0.8], [-2.4, 0]);
        poly(L.c, [0.95, 0.315], [0.95, 0.335], [-0.2, 0.37], [-1.4, 0.515], [-1.95, 0.78], [-1.86, 0.78], [-1.4, 0.545], [-0.2, 0.39]);
        poly(L.b, [-1.93, 1.1], [-2.4, 1.1], [-2.4, 0.62], [-1.93, 0.62]);
        F(sp, X(-0.28), Y(0.475), 0.185 * U, on(L.a), 1.25 * U);
        F('Bora Tyres', X(-0.05), Y(0.225), 0.085 * U, on(L.b), 0.8 * U);
        F(num, X(-0.98), Y(0.645), 0.17 * U, L.n || (lum(L.a) > 0.3 ? L.b : L.c), 0.4 * U, 'italic 900');
        F('Riviera Ore', X(1.62), Y(0.46), 0.075 * U, on(L.a), 0.5 * U);
        F('Marea', X(-2.14), Y(0.8), 0.085 * U, on(L.b), 0.28 * U);
        x.strokeStyle = 'rgba(8,10,14,.5)';
        x.lineWidth = Math.max(1, U * 0.004);
        const ln = (...p) => {
          x.beginPath();
          p.forEach(([z, y], i) => (i ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y))));
          x.stroke();
        };
        ln([2.33, 0], [2.33, 0.6]);
        ln([1.22, 0.1], [1.22, 0.7]);
        ln([-0.42, 0.2], [-0.36, 1.1]);
        ln([-1.5, 0.2], [-1.55, 1]);
        ln([-0.4, 0.62], [-1.52, 0.6]);
        x.fillStyle = 'rgba(8,10,14,.55)';
        for (let i = 0; i < 16; i++)
          for (const q of [
            [-0.45 - i * 0.068, 0.6],
            [1.24, 0.12 + i * 0.035],
            [2.35, 0.1 + i * 0.03],
          ]) {
            x.beginPath();
            x.arc(X(q[0]), Y(q[1]), U * 0.005, 0, 7);
            x.fill();
          }
        x.restore();
      }
      x.save();
      x.translate(0, 2.2 * U);
      const X = (z) => (z - Z0) * U,
        Y = (l) => (1 - l) * U,
        R = (c, z0, z1, a, b) => {
          x.fillStyle = c;
          x.fillRect(X(z0), Y(b), (z1 - z0) * U, (b - a) * U);
        };
      R(L.a, -2.4, 3.2, -1, 1);
      R(L.b, 2.3, 3.2, -1, 1);
      x.fillStyle = L.b;
      x.beginPath();
      x.moveTo(X(2.32), Y(0.2));
      x.lineTo(X(1.0), Y(0.06));
      x.lineTo(X(1.0), Y(-0.06));
      x.lineTo(X(2.32), Y(-0.2));
      x.fill();
      R(L.c, 1.0, 2.6, -0.018, 0.018);
      R(L.b, -2.4, -1.86, -1, 1);
      R(L.c, -1.9, -0.9, -0.03, 0.03);
      for (const l of [0.62, -0.62]) {
        x.save();
        x.translate(X(2.52), Y(l));
        x.rotate(-Math.PI / 2);
        F('Azurline', 0, 0, 0.11 * U, on(L.b), 0.5 * U);
        x.restore();
      }
      x.save();
      x.translate(X(-2.12), Y(0));
      x.rotate(-Math.PI / 2);
      F(sp.toUpperCase(), 0, 0, 0.2 * U, on(L.b), 0.86 * U);
      x.restore();
      x.save();
      x.translate(X(1.96), Y(0));
      x.rotate(-Math.PI / 2);
      F(num, 0, 0, 0.2 * U, on(L.b), 0.25 * U, 'italic 900');
      x.restore();
      x.strokeStyle = 'rgba(8,10,14,.5)';
      x.lineWidth = Math.max(1, U * 0.004);
      for (const z of [2.33, 1.22, -0.42]) {
        x.beginPath();
        x.moveTo(X(z), Y(0.5));
        x.lineTo(X(z), Y(-0.5));
        x.stroke();
      }
      x.restore();
    }),
    true,
    false,
  );
}
export const inn = { value: 0 }; // 1 = visuale abitacolo: toglie la chiusura interna del modello
// mk.r va limitato: sui triangoli visti di taglio la GPU lo estrapola ben oltre 1 e i riflessi finiscono fuori scala
function paint(tx, weave, me) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, side: 2, envMapIntensity: 1 });
  m.customProgramCacheKey = () => 'car' + !!me;
  m.onBeforeCompile = (s) => {
    s.uniforms.lv = { value: tx };
    s.uniforms.wv = { value: weave };
    s.uniforms.inn = inn;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 msk;varying vec4 mk;varying vec3 lp,ln;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nmk=msk;lp=position;ln=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 mk;varying vec3 lp,ln;uniform sampler2D lv,wv;uniform float inn;float cb;')
      .replace(
        '#include <map_fragment>',
        `vec3 an=abs(ln);float up=step(an.x*.95,max(an.y,an.z*.8)),lu=(lp.z+2.4)/5.6,sy=(1.08-lp.y)/4.2;vec2 su=(lp.z<-1.8?ln.x:lp.x)<0.?vec2(lu,1.-sy):vec2(1.-lu,1.-sy-1.1/4.2);vec3 L=texture2D(lv,mix(su,vec2(lu,1.-(3.2-lp.x*(ln.y<0.&&lp.z<-1.8?-1.:1.))/4.2),up)).rgb;
      cb=step(.5,mk.g);float fl=.135+.05*smoothstep(-.9,-2.,lp.z)+.13*smoothstep(.55,1.05,lp.z);cb=max(cb,step(lp.y,fl)*step(lp.z,1.45));cb=max(cb,step(.755,lp.y)*step(-.30,lp.z)*step(lp.z,1.15));cb=max(cb,step(.55,ln.y)*step(lp.y,.33)*step(lp.z,1.45));vec2 ck=vec2(lp.x/.225,(lp.z-.17)/.40);cb=max(cb,step(dot(ck,ck),1.)*step(.3,lp.y));cb=max(cb,step(.93,lp.y)*step(-.5,lp.z)*step(lp.z,.1));cb=max(cb,step(lp.y,.42)*step(lp.z,-1.86)*step(abs(lp.x),.45));
      vec3 K=texture2D(wv,(an.y>an.x?lp.xz:lp.zy)*9.).rgb*.9;if(!gl_FrontFacing&&abs(lp.x)<.5&&lp.z>-.4&&lp.z<1.2){cb=1.;K*=.5;}${me ? 'if(inn>.5&&dot(ck,ck)<1.&&lp.y>.45&&lp.y<.76)discard;' : ''}diffuseColor.rgb=mix(L,K,cb)*mix(.55,1.,clamp(mk.r,0.,1.));`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,cb);')
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\nmaterial.clearcoat*=mix(1.,.35,cb);material.clearcoatRoughness=mix(material.clearcoatRoughness,.22,cb);',
      )
      .replace(
        '#include <aomap_fragment>',
        'float ao_=clamp(mk.r,0.,1.);reflectedLight.indirectDiffuse*=ao_;reflectedLight.indirectSpecular*=ao_*ao_;clearcoatSpecularIndirect*=ao_*ao_;',
      );
  };
  paints.push(m);
  return m;
}
export const RF = 0.355,
  RR = 0.36,
  ZF = 1.78,
  ZR = -1.62,
  TF = 0.8,
  TRk = 0.765;
let shared;
function mats() {
  if (shared) return shared;
  const weave = T.tex(
    T.canvas(64, 64, (x) => {
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          const g = (i + j) % 4 < 2 ? 34 : 21;
          x.fillStyle = `rgb(${g},${g + 1},${g + 3})`;
          x.fillRect(i * 8, j * 8, 8, 8);
        }
    }),
  );
  weave.repeat.set(14, 14);
  const tyre = (c) =>
    T.tex(
      T.canvas(1024, 256, (x, w, h) => {
        x.fillStyle = '#17181a';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 5000; i++) {
          x.fillStyle = `rgba(${T.rnd() < 0.5 ? '60,60,62' : '5,5,6'},.25)`;
          x.fillRect(T.rnd() * w, 90 + T.rnd() * 76, T.rr(3, 16), 1.5);
        }
        x.fillStyle = c;
        x.font = 'italic 800 30px Arial Narrow,Arial';
        x.textAlign = 'center';
        for (const y of [48, 208])
          for (let i = 0; i < 2; i++) {
            x.save();
            x.translate(256 + i * 512, y);
            if (y > 100) x.scale(1, -1);
            x.fillText('BORA TYRES', 0, 10);
            x.restore();
            x.fillRect(20 + i * 512, y - 2, 120, 5);
            x.fillRect(372 + i * 512, y - 2, 120, 5);
          }
      }),
      true,
      true,
    );
  const S = (o) => new THREE.MeshStandardMaterial(o);
  return (shared = {
    carbon: S({ map: weave, color: '#c8c8cc', roughness: 0.36, metalness: 0.35, side: 2 }),
    black1: S({ color: '#15171a', roughness: 0.5, metalness: 0.4 }),
    black: S({ vertexColors: true, roughness: 0.55, metalness: 0.3, side: 2 }),
    tyre: S({ map: tyre('#ffd21c'), roughness: 0.8 }),
    rim: S({ color: '#23262b', roughness: 0.3, metalness: 0.85, side: 2 }),
    rim2: S({ color: '#a8adb3', roughness: 0.3, metalness: 0.9 }),
    mirror: S({ color: '#dfe6ea', roughness: 0.02, metalness: 1 }),
    visor: S({ color: '#10141c', roughness: 0.05, metalness: 0.9 }),
    halo: S({ color: '#1a1c1f', roughness: 0.4, metalness: 0.5 }),
    blob: new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.01, 0, 0) }),
  });
}
function wheelGeos(w, R) {
  const p = [],
    r0 = R * 0.66;
  for (const [x, r] of [
    [-w / 2 + 0.02, r0],
    [-w / 2, r0 + 0.02],
    [-w / 2 - 0.006, R * 0.84],
    [-w / 2 + 0.012, R * 0.945],
    [-w / 2 + 0.04, R * 0.99],
    [-w * 0.2, R],
    [w * 0.2, R],
    [w / 2 - 0.04, R * 0.99],
    [w / 2 - 0.012, R * 0.945],
    [w / 2 + 0.006, R * 0.84],
    [w / 2, r0 + 0.02],
    [w / 2 - 0.02, r0],
  ])
    p.push(new THREE.Vector2(r, x));
  const tyre = new THREE.LatheGeometry(p, 56).rotateZ(Math.PI / 2);
  const uv = tyre.attributes.uv;
  const vv = [0, 0.06, 0.2, 0.3, 0.34, 0.42, 0.58, 0.66, 0.7, 0.8, 0.94, 1];
  for (let i = 0; i < uv.count; i++) uv.setY(i, vv[i % 12]);
  const g = new Geo(),
    n = 10,
    o = w / 2 - 0.015; // cerchio a razze
  for (const sd of [1, -1]) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 6.2832,
        b = ((i + 1) / 40) * 6.2832,
        q = (r, t, x) => [sd * x, Math.cos(t) * r, Math.sin(t) * r];
      g.q(q(r0, a, o), q(r0, b, o), q(r0 * 0.9, b, o - 0.02), q(r0 * 0.9, a, o - 0.02));
      g.q(q(r0 * 0.9, a, o - 0.02), q(r0 * 0.9, b, o - 0.02), q(r0 * 0.88, b, o - 0.12), q(r0 * 0.88, a, o - 0.12));
      g.q(q(r0 * 0.9, a, 0.01), q(r0 * 0.9, b, 0.01), q(0.0, b, 0.01), q(0.0, a, 0.01));
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        s = 0.13,
        q = (r, t, x) => [sd * x, Math.cos(t) * r, Math.sin(t) * r];
      g.q(q(0.045, a - 0.5, o - 0.05), q(0.045, a + 0.5, o - 0.05), q(r0 * 0.92, a + s, o - 0.015), q(r0 * 0.92, a - s, o - 0.015));
      g.q(q(0.045, a + 0.5, o - 0.05), q(0.045, a + 0.4, o - 0.1), q(r0 * 0.92, a + s * 0.7, o - 0.07), q(r0 * 0.92, a + s, o - 0.015));
    }
  }
  return { tyre, rim: g.build(), nut: new THREE.CylinderGeometry(0.042, 0.05, 0.05, 12).rotateZ(Math.PI / 2) };
}
let WG;
export function makeCar(L, num, me) {
  // L: {a,b,c} colori livrea
  const M = mats();
  WG = WG || [wheelGeos(0.32, RF), wheelGeos(0.4, RR)];
  const K = col('#101215'),
    root = new THREE.Group(),
    body = new THREE.Group(),
    bk = new Geo(),
    fwg = new THREE.Group(),
    q = me ? 'hi_' : 'lo_',
    pm = paint(livery(L, num, me ? 2048 : 1024), M.carbon.map, me);
  root.add(body);
  body.add(fwg);
  const part = (g, to) => {
    const m = new THREE.Mesh(g, pm);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
  };
  part(CAR[q + 'body'], body);
  part(CAR[q + 'wing'], fwg);
  // pilota, poggiatesta, spalle, specchi, luce posteriore
  const hc = L.h || L.c,
    helm = new THREE.Group(),
    hs = new THREE.Mesh(new THREE.SphereGeometry(0.125, 32, 24), new THREE.MeshPhysicalMaterial({ color: hc, roughness: 0.25, clearcoat: 1 }));
  hs.scale.set(0.93, 1.04, 1.14);
  const vs = new THREE.Mesh(new THREE.SphereGeometry(0.1285, 32, 12, Math.PI * 0.1, Math.PI * 0.8, 1.22, 0.5), M.visor);
  vs.scale.set(0.94, 1.04, 1.14);
  helm.add(hs, vs);
  helm.position.set(0, 0.765, 0.02);
  body.add(helm);
  loft(
    bk,
    [
      { z: -0.27, y0: 0.55, y1: 0.8, w: 0.21, n: 4 },
      { z: -0.19, y0: 0.55, y1: 0.79, w: 0.215, n: 4 },
      { z: -0.14, y0: 0.57, y1: 0.74, w: 0.2, n: 4 },
    ],
    4,
    20,
    () => col('#1b1c1f'),
  );
  loft(
    bk,
    [
      { z: 0.22, y0: 0.34, y1: 0.56, w: 0.17, n: 3 },
      { z: -0.16, y0: 0.34, y1: 0.66, w: 0.2, n: 3 },
    ],
    4,
    16,
    () => col('#4a4d54'),
  );
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.045), M.mirror);
    m.position.set(s * 0.385, 0.705, 0.762);
    m.rotation.y = Math.PI + s * 0.12;
    body.add(m);
  }
  for (const s of [1, -1])
    for (const [z, w] of [
      [ZF, 0.64],
      [ZR, 0.56],
    ]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.11, 28).rotateZ(Math.PI / 2), M.black1);
      c.position.set(s * w, 0.355, z);
      body.add(c);
    }
  const bm = new THREE.Mesh(bk.build(), M.black);
  bm.castShadow = bm.receiveShadow = true;
  body.add(bm);
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.02), M.glow.clone());
  rl.position.set(0, 0.375, -2.222);
  body.add(rl);
  // ruote
  const wheels = [];
  [
    [1, ZF, TF, 0],
    [-1, ZF, TF, 0],
    [1, ZR, TRk, 1],
    [-1, ZR, TRk, 1],
  ].forEach(([s, z, t, r]) => {
    const st = new THREE.Group(),
      sp = new THREE.Group(),
      g = WG[r];
    st.position.set(s * t, r ? RR : RF, z);
    const a = new THREE.Mesh(g.tyre, M.tyre),
      b = new THREE.Mesh(g.rim, M.rim),
      c = new THREE.Mesh(g.nut, M.rim2);
    c.position.x = s * (r ? 0.15 : 0.11);
    a.castShadow = true;
    sp.add(a, b, c);
    const gl = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.17, 24),
      new THREE.MeshBasicMaterial({ color: '#000', side: 2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    gl.rotation.y = Math.PI / 2;
    gl.position.x = s * 0.03;
    st.add(sp, gl);
    root.add(st);
    wheels.push({ st, sp, gl, s, r });
  });
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6).rotateX(-Math.PI / 2), M.blob);
  bl.position.set(0, 0.012, 0.1);
  root.add(bl);
  return { root, body, wheels, fwg, helm, rl };
}
// volante con display per la visuale abitacolo
const SUIT = ['#1b1d21', '#c4101f', '#e9e7e2'];
// guanto modellato attorno all'impugnatura verticale in c; s = +1 mano sinistra. Restituisce anche il punto del polso
function glove(s, c) {
  const g = new THREE.Group(),
    std = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.62, emissive: col, emissiveIntensity: 0.06 }),
    red = std(SUIT[1]),
    black = std('#26282d'),
    white = std(SUIT[2]);
  const P = (x, y, z) => new THREE.Vector3(c.x + s * x, c.y + y, c.z + z),
    ball = (p, r, m) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m);
      b.position.copy(p);
      g.add(b);
    };
  const limb = (pts, r, m) => {
    const k = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(k, 20, r, 12), m));
    ball(pts[0], r, m);
    ball(pts[pts.length - 1], r, m);
    return k;
  };
  const around = (a, y, R) => P(Math.cos(a) * R, y, Math.sin(a) * R);
  for (let i = 0; i < 4; i++) {
    // dita: dal dorso, attorno al lato esterno, fino davanti
    const y = 0.03 - i * 0.0205,
      len = i === 3 ? 0.82 : 1,
      k = limb(
        [-1.15, -0.35, 0.5, 1.35, 2.2].map((a, j) => around(-1.15 + (a + 1.15) * len, y - j * 0.0012, 0.03)),
        0.0098 - (i === 3 ? 0.0012 : 0),
        black,
      );
    ball(k.getPoint(0.2), 0.0112, white);
    ball(k.getPoint(0.52), 0.0103, black);
  }
  const wrist = P(0.04, -0.04, -0.072);
  limb([P(0.026, 0.02, -0.022), P(0.031, -0.008, -0.036), wrist], 0.0195, red);
  limb([P(0.024, -0.03, -0.024), P(0.031, -0.034, -0.044), wrist], 0.0185, red); // dorso e base del palmo
  limb([P(0.016, -0.04, -0.038), P(-0.01, -0.01, -0.032), P(-0.016, 0.026, -0.024), P(-0.013, 0.047, -0.004)], 0.0118, black);
  ball(P(-0.013, 0.047, -0.004), 0.0122, red); // pollice
  ball(wrist, 0.0225, white);
  return { g, wrist };
}
// manica conica da un'articolazione all'altra (asse Y), bianca con riga rossa e polsino scuro
function sleeve(len, r0, mat) {
  const r1 = r0 > 0.04 ? 0.036 : 0.025,
    g = new THREE.CylinderGeometry(r1, r0 > 0.04 ? r0 : 0.036, len, 24, 20, true).translate(0, len / 2, 0),
    p = g.attributes.position,
    col = SUIT.map((h) => new THREE.Color(h)),
    k = new Float32Array(p.count * 3);
  for (let j = 0; j < p.count; j++) {
    const t = p.getY(j) / len,
      cuff = r0 < 0.04 && t > 0.86,
      stripe = Math.abs(Math.atan2(p.getX(j), p.getZ(j)) - Math.PI) < 0.45 || Math.abs(Math.atan2(p.getX(j), p.getZ(j)) + Math.PI) < 0.45;
    col[cuff ? (t > 0.9 ? 0 : 1) : stripe ? 1 : 2].toArray(k, j * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return new THREE.Mesh(g, mat);
}
export function makeCockpit() {
  const g = new THREE.Group(),
    mount = new THREE.Group(),
    wheel = new THREE.Group(),
    M = mats(),
    c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sh = new THREE.Shape();
  sh.moveTo(-0.1, 0.062);
  sh.lineTo(0.1, 0.062);
  sh.quadraticCurveTo(0.145, 0.06, 0.145, 0.02);
  sh.lineTo(0.14, -0.05);
  sh.quadraticCurveTo(0.13, -0.085, 0.1, -0.08);
  sh.lineTo(0.075, -0.055);
  sh.lineTo(-0.075, -0.055);
  sh.lineTo(-0.1, -0.08);
  sh.quadraticCurveTo(-0.13, -0.085, -0.14, -0.05);
  sh.lineTo(-0.145, 0.02);
  sh.quadraticCurveTo(-0.145, 0.06, -0.1, 0.062);
  const w = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }), M.halo),
    d = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.0625), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  d.position.set(0, 0.014, -0.0062);
  d.rotation.y = Math.PI;
  wheel.add(w, d);
  mount.position.set(0, 0.678, 0.46);
  mount.rotation.x = 0.3;
  mount.add(wheel);
  g.add(mount);
  const bt = ['#c5122d', '#1173c7', '#f2c40f', '#2fae62', '#eee', '#ea7a28'];
  bt.forEach((k, i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: k, roughness: 0.4 }));
    b.position.set((i < 3 ? 1 : -1) * 0.087, 0.035 - (i % 3) * 0.026, -0.008);
    wheel.add(b);
  });
  // impugnature, guanti e braccia: i guanti girano col volante, le braccia li seguono (spalle fisse)
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: 2, emissive: '#101012' }),
    dark = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.7 });
  const arms = [1, -1].map((s) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.095, 14), dark);
    grip.position.set(s * 0.162, -0.006, 0.008);
    wheel.add(grip);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.018), dark);
    spoke.position.set(s * 0.146, 0.026, 0.01);
    const low = spoke.clone();
    low.position.y = -0.045;
    wheel.add(spoke, low);
    const gl = glove(s, grip.position),
      hand = gl.g;
    wheel.add(hand);
    const lu = 0.286,
      lf = 0.271,
      fore = sleeve(lf, 0.034, skin),
      upper = sleeve(lu, 0.05, skin),
      elbow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), new THREE.MeshStandardMaterial({ color: SUIT[2], roughness: 0.8 }));
    g.add(fore, upper, elbow);
    const n = new THREE.Vector3(-s, 0, 0);
    return { s, n, hand, wrist: gl.wrist, fore, upper, elbow, len: [lu, lf], sh: new THREE.Vector3(s * 0.33, 0.55, 0.11), W: new THREE.Vector3(), end: new THREE.Vector3() };
  });
  const d1 = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    x = new THREE.Vector3(),
    y = new THREE.Vector3(),
    z = new THREE.Vector3(),
    B = new THREE.Matrix4(),
    qw = new THREE.Quaternion();
  const aim = (m, from, to, n) => {
    y.subVectors(to, from).normalize();
    z.copy(n).addScaledVector(y, -n.dot(y)).normalize();
    x.crossVectors(y, z);
    m.position.copy(from);
    m.quaternion.setFromRotationMatrix(B.makeBasis(x, y, z));
  };
  function steer(delta) {
    wheel.rotation.z = Math.max(-1.3, Math.min(1.3, delta * 4.2));
    mount.updateMatrix();
    wheel.updateMatrix();
    const T = B.multiplyMatrices(mount.matrix, wheel.matrix).clone();
    qw.setFromRotationMatrix(T);
    for (const a of arms) {
      a.W.copy(a.wrist).applyMatrix4(T);
      d1.subVectors(a.W, a.sh);
      const [u, f] = a.len,
        D = Math.max(Math.abs(u - f) + 0.001, Math.min(u + f - 0.001, d1.length()));
      d1.normalize();
      const k = (u * u - f * f + D * D) / (2 * D),
        h = Math.sqrt(Math.max(0, u * u - k * k));
      pole.set(a.s, -0.3, -0.25).addScaledVector(d1, -pole.dot(d1)).normalize();
      a.elbow.position.copy(a.sh).addScaledVector(d1, k).addScaledVector(pole, h);
      const n = a.n.clone().applyQuaternion(qw);
      aim(a.upper, a.sh, a.elbow.position, n);
      aim(a.fore, a.elbow.position, a.W, n);
      a.end.set(0, f, 0).applyQuaternion(a.fore.quaternion).add(a.fore.position);
    }
  }
  steer(0);
  // specchietti: una sola camera posteriore, metà immagine per lato
  const rear = new THREE.PerspectiveCamera(16, 4.4, 0.5, 1500),
    rt = new THREE.WebGLRenderTarget(512, 116, { type: THREE.HalfFloatType });
  const mirrors = [1, -1].map((s) => {
    const geo = new THREE.PlaneGeometry(0.1, 0.045),
      uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (s > 0 ? 1 : 0.5) - uv.getX(i) * 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture })),
      frame = new THREE.Mesh(new THREE.PlaneGeometry(0.114, 0.057), dark);
    m.position.set(s * 0.385, 0.705, 0.759);
    frame.position.set(s * 0.385, 0.705, 0.7605);
    m.rotation.y = frame.rotation.y = Math.PI + s * 0.12;
    g.add(frame, m);
    return m;
  });
  const at = new THREE.Vector3();
  function reflect(R, scene, car) {
    car.updateMatrixWorld(true);
    rear.position.copy(car.localToWorld(at.set(0, 1.0, -0.3)));
    rear.lookAt(car.localToWorld(at.set(0, 0.7, -12)));
    const vis = car.visible,
      au = R.shadowMap.autoUpdate;
    car.visible = false;
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(rt);
    R.clear();
    R.render(scene, rear);
    R.setRenderTarget(null);
    car.visible = vis;
    R.shadowMap.autoUpdate = au;
  }
  const check = () => ({
    angle: +wheel.rotation.z.toFixed(2),
    hands: arms.filter((a) => a.hand.parent === wheel).length,
    gap: +Math.max(...arms.map((a) => a.end.distanceTo(a.W))).toFixed(4),
  });
  return {
    g,
    steer,
    reflect,
    check,
    mirrors,
    draw(gear, kmh, rpm, ers, last) {
      const x = c.getContext('2d');
      x.fillStyle = '#05070a';
      x.fillRect(0, 0, 512, 256);
      const n = Math.round(Math.max(0, (rpm - 7500) / 4300) * 15);
      for (let i = 0; i < 15; i++) {
        x.fillStyle = i < n ? (i < 5 ? '#27e06a' : i < 10 ? '#ff3030' : '#4a7dff') : '#1b2026';
        x.beginPath();
        x.arc(30 + i * 32.3, 24, 11, 0, 7);
        x.fill();
      }
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '900 150px Arial';
      x.fillText(gear, 256, 150);
      x.font = '700 58px Arial';
      x.fillText(kmh, 100, 110);
      x.fillStyle = '#ffd21c';
      x.fillText(ers + '%', 412, 110);
      x.fillStyle = '#8fb7c9';
      x.font = '600 34px Arial';
      x.fillText('km/h', 100, 160);
      x.fillText('ERS', 412, 160);
      x.fillText(last, 256, 236);
      t.needsUpdate = true;
    },
  };
}
