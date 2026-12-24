import * as THREE from 'three';
import * as T from './tex.js';
import { people, forest, crowdStrip, natureTime } from './nature.js';
const { rnd, rr, pick } = T,
  C = new THREE.Color();
export class Geo {
  constructor() {
    this.p = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  v(x, y, z, u = 0, w = 0, c = null) {
    this.p.push(x, y, z);
    this.u.push(u, w);
    if (c) this.c.push(c.r, c.g, c.b);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
  // rettangolo con vertici propri (spigoli vivi)
  q(A, B, D, E, uv = [0, 0, 1, 0, 1, 1, 0, 1], c) {
    const a = this.v(...A, uv[0], uv[1], c),
      b = this.v(...B, uv[2], uv[3], c),
      d = this.v(...D, uv[4], uv[5], c),
      e = this.v(...E, uv[6], uv[7], c);
    this.quad(a, b, d, e);
  }
  box(x0, y0, z0, x1, y1, z1, c) {
    this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], undefined, c);
    this.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], undefined, c);
    this.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], undefined, c);
    this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], undefined, c);
    this.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], undefined, c);
    this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], undefined, c);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}
const std = (o) => new THREE.MeshStandardMaterial(o);

export const SUN = new THREE.Vector3(0.62, 0.955, 0.6).normalize(); // sole dove lo vede la foto del cielo (48 gradi). Mattina: luce da sud-est, entra in galleria dal mare
export function sky(renderer) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sun: { value: SUN }, env: { value: 0 }, ph: { value: T.ph.sky } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float env;uniform sampler2D ph;
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);
      vec2 q=vec2(atan(v.z,v.x)/6.283185+.4726,1.-(.5-asin(y)/3.14159265)/.52);vec3 e=texture2D(ph,q).rgb;e*=e;vec3 col=e/max(1.-e,.024)*1.22;   // fotografia del cielo, decodifica HDR
      if(env>.5)col=min(col,vec3(4.));else col=min(col,vec3(14.))+vec3(1.,.93,.8)*50.*smoothstep(.99993,.99997,dot(v,sun));
      col=mix(col,vec3(.78,.84,.89),exp(-y*15.)*.6);
      if(v.y<0.)col=mix(vec3(.74,.80,.84),env>.5?vec3(.27,.26,.24):vec3(.30,.42,.52),smoothstep(0.,-.12,v.y));
      if(env>.5)col=mix(col,vec3(dot(col,vec3(.3,.55,.15)))*vec3(1.05,1.,.95),.42);gl_FragColor=vec4(col,1.);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), m);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  const s = new THREE.Scene();
  s.add(dome);
  m.uniforms.env.value = 1;
  const pm = new THREE.PMREMGenerator(renderer),
    env = pm.fromScene(s, 0, 1, 20000).texture;
  m.uniforms.env.value = 0;
  s.remove(dome);
  return { dome, env };
}

function instanced(group, geo, mat, list, cell = 260, shadow = true, recv = true) {
  // list: [Matrix4, Color?]
  const m = new Map(),
    v = new THREE.Vector3();
  for (const e of list) {
    v.setFromMatrixPosition(e[0]);
    const k = Math.round(v.x / cell) + '|' + Math.round(v.z / cell);
    (m.get(k) || m.set(k, []).get(k)).push(e);
  }
  for (const l of m.values()) {
    const q = new THREE.InstancedMesh(geo, mat, l.length);
    l.forEach((e, i) => {
      q.setMatrixAt(i, e[0]);
      if (e[1]) q.setColorAt(i, e[1]);
    });
    q.castShadow = shadow;
    q.receiveShadow = recv;
    q.computeBoundingSphere();
    group.add(q);
  }
}
const M4 = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));

export async function buildWorld(scene, tr, W, step) {
  const N = tr.N,
    G = new THREE.Group();
  scene.add(G);
  const upd = [];
  const add = (geo, mat, cast = false, recv = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = recv;
    G.add(m);
    return m;
  };
  /** @type {(i: number, e: number, y?: number) => [number, number, number]} */
  const P = (i, e, y = 0) => {
    i = (i + N) % N;
    return [tr.x[i] - tr.tz[i] * e, tr.h[i] + y, tr.z[i] + tr.tx[i] * e];
  };
  // nastro generico lungo il tracciato: funzioni laterale/altezza a sinistra (a) e destra (b)
  const strip = (g, i0, i1, a, b, uv = (i, s) => [s, i * tr.ds], col) => {
    let L = -1,
      R = -1;
    for (let i = i0; i <= i1; i++) {
      const j = (i + N) % N,
        A = a(j, i),
        B = b(j, i);
      if (!A) {
        L = -1;
        continue;
      }
      const l = g.v(...P(j, A[0], A[1]), ...uv(i, 0), col),
        r = g.v(...P(j, B[0], B[1]), ...uv(i, 1), col);
      if (L >= 0) g.quad(L, R, r, l);
      L = l;
      R = r;
    }
  };

  await step(0.27, 'Stendo l’asfalto');
  const asp = T.asphalt(),
    road = new Geo(),
    F = [
      [0, -1],
      [0, 'w'],
      [0, 'h'],
      [0, 0.5],
      [2, 0],
      [1, 0.5],
      [1, 'h'],
      [1, 'w'],
      [1, -1],
    ];
  const cols = (/** @type {number} */ i) =>
    F.map(([s, f]) =>
      s === 2 ? 0 : (s ? 1 : -1) * /** @type {number} */ (f === -1 ? tr.edge[s][i] : f === 'w' ? tr.wall[s][i] : f === 'h' ? tr.hw[s][i] : tr.hw[s][i] * /** @type {number} */ (f)),
    );
  for (let i = 0; i <= N; i++) {
    const j = i % N;
    cols(j).forEach((e, q) => {
      const p = P(j, e),
        out = q < 2 || q > 6;
      C.setScalar(out ? 1.25 : 1);
      road.v(...p, e / 5, (i * tr.ds) / 5, C);
    });
    if (i)
      for (let q = 0; q < 8; q++) {
        const a = (i - 1) * 9 + q;
        road.quad(a, a + 1, a + 10, a + 9);
      }
  }
  T.ph.road_n.repeat.set(2.1, 2.1);
  const roadMat = std({ map: asp.map, normalMap: T.ph.road_n, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.82, vertexColors: true, envMapIntensity: 0.85 });
  roadMat.onBeforeCompile = (s) => {
    s.uniforms.rd = { value: T.ph.road_d };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D rd;')
      .replace(
        '#include <map_fragment>',
        `vec3 r1=texture2D(rd,vMapUv*2.1).rgb,r2=texture2D(rd,vMapUv.yx*.37+.31).rgb,r3=texture2D(rd,vMapUv*.083+.7).rgb;float cr=smoothstep(.02,.10,texture2D(map,vMapUv*.8).g);diffuseColor.rgb*=r1*vec3(.45,.463,.48)*(.62+r2.g*1.6)*(.72+r3.g*1.18)*mix(.62,1.,cr);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness-.22*smoothstep(.30,.05,r1.g);');
  };
  add(road.build(), roadMat);
  const flat = (o, k = 1) => std({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 2, ...o });
  // gommatura sulla traiettoria
  const rub = T.tex(
    T.canvas(256, 512, (x, w, h) => {
      for (let i = 0; i < 1500; i++) {
        const c = rnd() < 0.5 ? 88 : 168,
          X = c + (rnd() + rnd() + rnd() - 1.5) * 52,
          y = rnd() * h,
          l = rr(60, 300);
        x.fillStyle = `rgba(14,14,17,${rr(0.02, 0.09)})`;
        for (const o of [0, -h]) x.fillRect(X, y + o, rr(2, 9), l);
      }
    }),
  );
  const rg = new Geo();
  strip(
    rg,
    0,
    N,
    (j) => [tr.off[j] - 1.9, 0.008],
    (j) => [tr.off[j] + 1.9, 0.008],
    (i, s) => [s, (i * tr.ds) / 18],
  );
  add(rg.build(), flat({ map: rub, transparent: true, roughness: 0.55, depthWrite: false }, 1));
  // linee bianche, griglia
  const lg = new Geo(),
    wht = flat({ color: '#e9e9e4', roughness: 0.6 }, 2);
  for (const s of [0, 1]) {
    const g = s ? 1 : -1;
    strip(
      lg,
      0,
      N,
      (j) => [g * tr.hw[s][j] - 0.08, 0.012],
      (j) => [g * tr.hw[s][j] + 0.08, 0.012],
    );
  }
  const line = (s0, e0, s1, e1) => {
    const a = tr.at(s0, e0),
      b = tr.at(s0, e1),
      c = tr.at(s1, e1),
      d = tr.at(s1, e0),
      k = [a, b, c, d].map((p) => lg.v(p.x, p.y + 0.014, p.z));
    lg.quad(...k);
  };
  for (let i = 0; i < 20; i++) {
    const s = -9 - i * 8,
      e = i % 2 ? 2.7 : -2.7;
    line(s, e - 1.25, s + 0.16, e + 1.25);
    line(s - 0.9, e - 1.25, s, e - 1.1);
    line(s - 0.9, e + 1.1, s, e + 1.25);
  }
  add(lg.build(), wht);
  // strisce pedonali consumate, toppe e tombini: sono strade cittadine
  const zb = T.tex(
      T.canvas(512, 128, (x, w, h) => {
        for (let i = 0; i < 10; i++) {
          x.fillStyle = 'rgba(228,226,216,.62)';
          x.fillRect(i * 51 + 8, 6, 27, h - 12);
        }
        x.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9000; i++) {
          x.fillStyle = `rgba(0,0,0,${rr(0.1, 0.55)})`;
          x.beginPath();
          x.arc(rnd() * w, rnd() * h, rr(0.4, 1.5), 0, 7);
          x.fill();
        }
      }),
      true,
      false,
    ),
    pa = T.tex(
      T.canvas(256, 256, (x, w) => {
        x.fillStyle = 'rgba(28,28,31,.62)';
        x.fillRect(8, 8, 240, 240);
        x.strokeStyle = 'rgba(12,12,14,.85)';
        x.lineWidth = 6;
        x.strokeRect(8, 8, 240, 240);
      }),
      true,
      false,
    ),
    mh = T.tex(
      T.canvas(128, 128, (x) => {
        x.fillStyle = '#47484a';
        x.beginPath();
        x.arc(64, 64, 60, 0, 7);
        x.fill();
        x.strokeStyle = '#232426';
        x.lineWidth = 5;
        x.beginPath();
        x.arc(64, 64, 53, 0, 7);
        x.stroke();
        x.lineWidth = 3;
        for (let i = 0; i < 9; i++) {
          x.beginPath();
          x.moveTo(20 + i * 11, 26);
          x.lineTo(20 + i * 11, 102);
          x.stroke();
        }
      }),
      true,
      false,
    );
  const decals = (list, map, k) => {
    const g = new Geo();
    for (const [s, e, l, w] of list) {
      const n = Math.max(1, Math.round(l / 3));
      let L = null;
      for (let q = 0; q <= n; q++) {
        const u = q / n,
          a = tr.at(s + l * u, e - w / 2),
          b = tr.at(s + l * u, e + w / 2),
          A = g.v(a.x, a.y + 0.006 + k * 0.002, a.z, 0, u),
          B = g.v(b.x, b.y + 0.006 + k * 0.002, b.z, 1, u);
        if (L) g.quad(L[0], L[1], B, A);
        L = [A, B];
      }
    }
    add(g.build(), flat({ map, transparent: true, depthWrite: false, roughness: 0.75 }, k));
  };
  const zl = [],
    pl0 = [],
    ml = [];
  for (let i = 30; i < N; i += 1) {
    if (tr.inTunnel(i, 4)) continue;
    const st = Math.abs(tr.kc[i]) < 1 / 160;
    if (i % 92 === 40 && st) zl.push([i * tr.ds, 0, 4, 10.4]);
    if (rnd() < 0.07 && st) pl0.push([i * tr.ds, rr(-3.6, 3.6), rr(2, 9), rr(1.2, 2.8)]);
    if (rnd() < 0.05) ml.push([i * tr.ds, rr(-4, 4), 0.72, 0.72]);
  }
  decals(pl0, pa, 1);
  decals(zl, zb, 2);
  decals(ml, mh, 2);
  const chk = T.tex(
      T.canvas(256, 32, (x) => {
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 2; j++) {
            x.fillStyle = (i + j) % 2 ? '#111' : '#eee';
            x.fillRect(i * 16, j * 16, 16, 16);
          }
      }),
    ),
    cg = new Geo(),
    a0 = tr.at(-0.6, -6.2),
    a1 = tr.at(-0.6, 6.2),
    a2 = tr.at(0.6, 6.2),
    a3 = tr.at(0.6, -6.2);
  cg.q(...[a0, a1, a2, a3].map((p) => [p.x, p.y + 0.016, p.z]));
  add(cg.build(), flat({ map: chk, roughness: 0.7 }, 3));
  // cordoli
  const kt = T.tex(
      T.canvas(64, 128, (x) => {
        x.fillStyle = '#c4161c';
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = '#efeee9';
        x.fillRect(0, 64, 64, 64);
        x.fillStyle = 'rgba(20,20,20,.16)';
        for (let i = 0; i < 60; i++) x.fillRect(rnd() * 64, rnd() * 128, 3, 30);
      }),
    ),
    kg = new Geo();
  tr.kerb = [new Uint8Array(N), new Uint8Array(N)];
  for (let i = 0; i < N; i++) {
    const k = tr.kc[i];
    if (Math.abs(k) > 1 / 75) {
      const s = k > 0 ? 1 : 0;
      for (let d = -3; d <= 3; d++) tr.kerb[s][(i + d + N) % N] = 1;
    }
    const p = tr.kc[(i - 9 + N) % N];
    if (Math.abs(p) > 1 / 45 && Math.abs(k) < 1 / 90) tr.kerb[p > 0 ? 0 : 1][i] = 1;
  }
  for (const s of [0, 1]) {
    const g = s ? 1 : -1,
      w = (j) => tr.hw[s][j],
      uv = (i, q) => [q, (i * tr.ds) / 2.4];
    const A = (o, y) => (j) => (tr.kerb[s][j] ? [g * (w(j) + o), y] : null);
    const pr = [
      [-0.45, 0.012],
      [-0.05, 0.055],
      [0.45, 0.07],
      [0.52, 0.0],
    ];
    for (let q = 0; q < 3; q++) {
      const a = A(...pr[q]),
        b = A(...pr[q + 1]);
      s ? strip(kg, 0, N, a, b, uv) : strip(kg, 0, N, b, a, uv);
    }
  }
  add(kg.build(), flat({ map: kt, roughness: 0.55, side: 2 }, 2));

  await step(0.32, 'Monto guard rail e reti');
  // muretto + guard rail a tre onde
  const steel = std({ color: '#aeb4b8', metalness: 0.75, roughness: 0.42, side: 2, vertexColors: true }),
    ag = new Geo();
  const prof = [[0, 0.0]];
  for (let w = 0; w < 3; w++) {
    const y = 0.1 + w * 0.33;
    prof.push([0, y], [-0.055, y + 0.05], [-0.055, y + 0.1], [0, y + 0.155], [-0.055, y + 0.21], [-0.055, y + 0.26], [0, y + 0.31]);
  }
  prof.push([0.09, 1.1]);
  for (const s of [0, 1]) {
    const g = s ? 1 : -1;
    for (let i = 0; i <= N; i++) {
      const j = i % N;
      prof.forEach(([o, y], q) => {
        C.set(q === 0 ? '#777' : '#fff');
        if (q > 0) C.multiplyScalar(0.86 + 0.14 * Math.sin(i * 12.99));
        ag.v(...P(j, g * (tr.wall[s][j] + o), y), 0, 0, C);
      });
      if (i) {
        const n = prof.length,
          b = ag.p.length / 3 - 2 * n;
        for (let q = 0; q < n - 1; q++) s ? ag.quad(b + q, b + q + 1, b + n + q + 1, b + n + q) : ag.quad(b + n + q, b + n + q + 1, b + q + 1, b + q);
      }
    }
  }
  const rail = add(ag.build(), steel, true);
  // fascia rossa e bianca davanti alle curve + cartelli sponsor
  const adT = T.ads(),
    adG = new Geo(),
    tyG = new Geo();
  for (const s of [0, 1]) {
    const g = s ? 1 : -1;
    for (let i = 0; i < N; i += 8) {
      if (tr.inTunnel(i, 2)) continue;
      const br = Math.floor(rnd() * 8),
        v0 = 1 - (br + 1) / 8,
        v1 = 1 - br / 8;
      if (rnd() < 0.3) continue;
      const lo = (j) => [g * (tr.wall[s][j] + 0.03), 1.12],
        hi = (j) => [g * (tr.wall[s][j] + 0.03), 1.95];
      s ? strip(adG, i, i + 8, lo, hi, (q, r) => [1 - ((q - i) / 8) * 0.75, r ? v1 : v0]) : strip(adG, i, i + 8, hi, lo, (q, r) => [((q - i) / 8) * 0.75, r ? v0 : v1]);
    }
    let run = 0;
    for (let i = 0; i < N; i++) {
      const k = tr.kc[(i - 5 + N) % N] * g;
      tr.tec = tr.tec || [new Uint8Array(N), new Uint8Array(N)];
      if (k < -1 / 40) tr.tec[s][i] = 1;
    }
    const uv = (i, q) => [q, i * 1.0];
    strip(
      tyG,
      0,
      N,
      (j) => (tr.tec[s][j] ? [g * (tr.wall[s][j] - 0.12), s ? 0 : 1.05] : null),
      (j) => [g * (tr.wall[s][j] - 0.12), s ? 1.05 : 0],
      uv,
    );
  }
  const adM = std({ map: adT, roughness: 0.5, side: 2 });
  adM.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.42,.43,.44);');
  };
  add(adG.build(), adM, true);
  for (const s of [0, 1]) {
    const g = s ? 1 : -1;
    strip(
      tyG,
      0,
      N,
      (j) => (tr.tec[s][j] ? [g * (tr.wall[s][j] - 0.12), 1.05] : null),
      (j) => [g * (tr.wall[s][j] + 0.35), 1.05],
      (i, q) => [q * 0.3, i],
    );
  }
  add(
    tyG.build(),
    std({
      map: T.tex(
        T.canvas(64, 64, (x) => {
          x.fillStyle = '#c4161c';
          x.fillRect(0, 0, 64, 64);
          x.fillStyle = '#f2f1ec';
          x.fillRect(0, 32, 64, 32);
          x.fillStyle = 'rgba(0,0,0,.25)';
          x.fillRect(0, 0, 64, 2);
          x.fillRect(0, 31, 64, 2);
        }),
      ),
      roughness: 0.6,
      side: 2,
    }),
  );
  const fg = new Geo();
  for (const s of [0, 1]) {
    const g = s ? 1 : -1;
    strip(
      fg,
      0,
      N,
      (j) => (tr.inTunnel(j, 1) ? null : [g * (tr.wall[s][j] + 0.14), 1.05]),
      (j) => [g * (tr.wall[s][j] + (tr.edge[s][j] - tr.wall[s][j] > 0.5 ? 0.14 : 0.1)), 3.7],
      (i, q) => [(i * tr.ds) / 1.1, q * 2.4],
    );
  }
  add(fg.build(), new THREE.MeshLambertMaterial({ map: T.fence(), transparent: true, opacity: 0.55, side: 2, depthWrite: false }), false, false);
  const posts = [],
    pg = new THREE.CylinderGeometry(0.045, 0.045, 3.8, 6);
  pg.translate(0, 1.9, 0);
  for (let i = 0; i < N; i += 2) if (!tr.inTunnel(i, 1)) for (const s of [0, 1]) posts.push([M4(...P(i, (s ? 1 : -1) * (tr.wall[s][i] + 0.2)))]);
  instanced(G, pg, std({ color: '#8d9498', metalness: 0.7, roughness: 0.45 }), posts, 260, false);
  // muri di sostegno sotto al bordo
  const sk = new Geo(),
    conc = T.ph.conc;
  for (const s of [0, 1]) {
    const g = s ? 1 : -1,
      t = (j) => [g * tr.edge[s][j], 0],
      b = (j) => [g * tr.edge[s][j], -7];
    strip(sk, 0, N, s ? t : b, s ? b : t, (i, q) => [(i * tr.ds) / 6, q]);
  }
  const concM = std({ map: conc, color: '#f2ece4', roughness: 0.9, side: 2 });
  add(sk.build(), concM);

  await step(0.38, 'Modello terreno e costa');
  const tv = W.terrain.v,
    tg = new Geo();
  for (let i = 0; i < tv.length; i += 3) {
    const x = tv[i],
      y = tv[i + 1],
      z = tv[i + 2],
      n = Math.sin(x * 0.021) * Math.sin(z * 0.027 + 1) + 0.4 * Math.sin(x * 0.09 + z * 0.07);
    const g = Math.min(1, Math.max(0, (y - 62 + n * 14) / 50));
    C.set('#aaa69d').lerp(new THREE.Color('#69704a'), g * 0.9);
    if (z > 330 && x < 330 && y > 14) C.lerp(new THREE.Color('#6d7350'), 0.55);
    tg.v(x, y, z, x / 9, z / 9, C);
  }
  tg.i = W.terrain.i;
  const ter = tg.build(),
    tn = ter.attributes.normal,
    tc = ter.attributes.color,
    gr = new THREE.Color('#5d6a41'),
    st0 = new THREE.Color('#a89c86'),
    TC = new THREE.Color();
  for (let i = 0; i < tn.count; i++) {
    const sl = Math.min(1, Math.max(0, (0.93 - tn.getY(i)) / 0.16)),
      x = tv[i * 3],
      z = tv[i * 3 + 2];
    if (sl > 0) {
      TC.fromBufferAttribute(tc, i).lerp(Math.sin(x * 0.05) + Math.sin(z * 0.063) > -0.5 ? gr : st0, sl * 0.85);
      tc.setXYZ(i, TC.r, TC.g, TC.b);
    }
  }
  const tm = std({ map: T.ph.paving, vertexColors: true, roughness: 0.92 }),
    tU = { ts: { value: T.ph.stone }, tg: { value: T.ph.grass } };
  tm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, tU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;wN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;uniform sampler2D ts,tg;')
      .replace('#include <map_fragment>', '')
      .replace(
        '#include <color_fragment>',
        `vec3 nn=normalize(wN);float st=smoothstep(.95,.84,nn.y),gn=max(smoothstep(.015,.07,vColor.g-vColor.r+.035),smoothstep(.978,.945,nn.y)*(1.-st));
      vec3 pv=texture2D(map,wP.xz/2.4).rgb;pv=mix(vec3(dot(pv,vec3(.33))),pv,.55)*vec3(1.75,1.78,1.8)*(.55+2.6*texture2D(map,wP.zx/31.).g);vec3 rk=mix(texture2D(ts,wP.zy/3.1).rgb,texture2D(ts,wP.xy/3.1).rgb,smoothstep(.35,.65,abs(nn.z)/(abs(nn.x)+abs(nn.z)+.001)))*1.75;vec3 gs=mix(texture2D(tg,wP.xz/11.).rgb,texture2D(tg,wP.zx/47.).rgb,.45);gs=mix(vec3(dot(gs,vec3(.4,.5,.1))),gs,.62)*vec3(.82,1.02,.9);
      diffuseColor.rgb=mix(mix(pv*vec3(.86,.84,.80),rk*.86,st),gs,gn);`,
      );
  };
  add(ter, tm);
  const qg = new Geo();
  for (const r of W.coast)
    for (let i = 1, d = 0; i < r.length; i++) {
      const a = r[i - 1],
        b = r[i],
        l = Math.hypot(a[0] - b[0], a[1] - b[1]);
      qg.q([a[0], a[2] + 0.02, a[1]], [b[0], b[2] + 0.02, b[1]], [b[0], -4, b[1]], [a[0], -4, a[1]], [d / 6, 0, (d + l) / 6, 0, (d + l) / 6, 1, d / 6, 1]);
      d += l;
    }
  add(qg.build(), concM);
  const fr = W.far,
    fgeo = new THREE.PlaneGeometry(fr.s * 2, fr.s * 2, fr.n - 1, fr.n - 1);
  fgeo.rotateX(-Math.PI / 2);
  const fp = fgeo.attributes.position,
    fc = [];
  for (let i = 0; i < fp.count; i++) {
    const h = fr.h[i];
    fp.setY(i, h);
    C.set(h > 330 ? '#a39d8c' : '#5f6a48').lerp(new THREE.Color('#c9b79c'), h < 130 ? 0.45 : rnd() * 0.28);
    fc.push(C.r, C.g, C.b);
  }
  fgeo.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  fgeo.computeVertexNormals();
  const mm = std({ vertexColors: true, roughness: 1 });
  mm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, tU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;wN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;uniform sampler2D ts,tg;').replace(
      '#include <color_fragment>',
      `vec3 g1=texture2D(tg,wP.xz/260.).rgb,g2=texture2D(tg,wP.zx/71.).rgb,r1=texture2D(ts,vec2(wP.x+wP.z,wP.y*1.6)/190.).rgb;float n=g1.r*g2.r*9.,rk=smoothstep(.7,1.3,n+(wP.y-330.)/420.+(.86-normalize(wN).y)*1.6);
    diffuseColor.rgb=mix(vec3(.115,.15,.075)*(.45+g2.g*3.6),vec3(.25,.24,.21)*(.35+r1.g*3.6),rk);`,
    );
  };
  add(fgeo, mm, false, false);
  const wn = T.water(),
    wm = std({ color: '#0b4a63', roughness: 0.13, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.42, 0.42), envMapIntensity: 1.15 }),
    wt = { value: 0 };
  wm.onBeforeCompile = (s) => {
    s.uniforms.wt = wt;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float wt;')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 w1=texture2D(normalMap,wp.xz/13.+vec2(wt*.035,wt*.02)).xyz*2.-1.,w2=texture2D(normalMap,wp.zx/37.-vec2(wt*.017,-wt*.012)).xyz*2.-1.,w3=texture2D(normalMap,wp.xz/160.+wt*.004).xyz*2.-1.;float fd=1./(1.+length(vViewPosition)*.0035);vec2 ww=(w1.xy*.55*fd+w2.xy*.6*(.3+.7*fd)+w3.xy*.5)*normalScale;normal=normalize((viewMatrix*vec4(ww.x,1.,ww.y,0.)).xyz);`,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat hb=smoothstep(520.,150.,length(wp.xz-vec2(20.,200.)));diffuseColor.rgb=mix(diffuseColor.rgb*.75,vec3(.03,.27,.31),hb*.6);',
      );
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000, 24, 24).rotateX(-Math.PI / 2), wm);
  sea.receiveShadow = true;
  G.add(sea);
  upd.push((t) => (wt.value = t));

  await step(0.47, 'Costruisco 1.885 palazzi veri');
  const shop = new Geo(),
    irn = new Geo(),
    bal = new Geo(),
    bcr = new Geo(),
    awn = new Geo();
  const toTrack = (x, z) => {
    let b = 1e9,
      k = 0;
    for (let i = 0; i < N; i += 4) {
      const d = (tr.x[i] - x) ** 2 + (tr.z[i] - z) ** 2;
      if (d < b) {
        b = d;
        k = i;
      }
    }
    return [Math.sqrt(b), tr.x[k] - x, tr.z[k] - z, tr.h[k]];
  };
  const near = 95,
    chunks = new Map(),
    slab = new Geo(),
    glass = new Geo(),
    roofs = new Map();
  const tint = [
    ['#f2dcb4', '#eec9a0', '#f3e6cc', '#e9b99a', '#f6efe0', '#edd2a6', '#f0c9b6', '#e8dcc6'],
    ['#ffffff', '#f4efe4', '#efe3cf', '#f7f2ea', '#e6ddcf'],
    ['#dfe8ea', '#c8d8dc', '#eee6d6'],
  ];
  for (const [st, y0, y1, d, id, q] of W.bld) {
    const n = q.length / 2;
    let cx = 0,
      cz = 0;
    for (let i = 0; i < n; i++) {
      cx += q[2 * i] / n;
      cz += q[2 * i + 1] / n;
    }
    const key = Math.round(cx / 230) + '|' + Math.round(cz / 230) + '|' + st;
    let g = chunks.get(key);
    if (!g) chunks.set(key, (g = new Geo()));
    const col = new THREE.Color(tint[st][id % tint[st].length]).multiplyScalar(0.86 + (id % 13) / 90),
      par = st ? 0.9 : 0.35;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        ax = q[2 * i],
        az = q[2 * i + 1],
        bx = q[2 * j],
        bz = q[2 * j + 1],
        l = Math.hypot(bx - ax, bz - az);
      if (l < 0.05) continue;
      const bays = l < 2.2 ? 0 : Math.max(1, Math.round(l / 3.5)),
        u0 = (id % 4) / 4,
        u1 = bays ? u0 + bays / 4 : u0 + 0.012,
        v1 = (Math.floor(id / 4) % 4) / 4 + (par > 0.5 ? 0.02 : 0),
        v0 = v1 - (y1 - y0) / 12.8;
      g.q([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [u0, v0, u1, v0, u1, v1, u0, v1], col);
      const nx = -(bz - az) / l,
        nz = (bx - ax) / l,
        sg = 1; // esterno (anello antiorario in x,z)
      const ox = -nx * sg,
        oz = -nz * sg;
      // orlo del parapetto e cornicione
      const w = st ? 0.12 : 0.55,
        t0 = st ? y1 - 0.12 : y1 - 0.28,
        t1 = y1 + (st ? par : 0.1);
      if (d < 260) {
        const c2 = st ? C.set('#efece4') : C.set('#f5eee0');
        slab.q([ax + ox * w, t0, az + oz * w], [bx + ox * w, t0, bz + oz * w], [bx + ox * w, t1, bz + oz * w], [ax + ox * w, t1, az + oz * w], undefined, c2);
        slab.q([ax + ox * w, t1, az + oz * w], [bx + ox * w, t1, bz + oz * w], [bx, t1, bz], [ax, t1, az], undefined, c2);
        slab.q([ax, t0, az], [bx, t0, bz], [bx + ox * w, t0, bz + oz * w], [ax + ox * w, t0, az + oz * w], undefined, c2);
      }
      if (d < 70 && l > 3) {
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2,
          [td, tx, tz, th0] = toTrack(mx, mz),
          face = (tx * ox + tz * oz) / td;
        if (face > 0.15 && td < 75) {
          const dx = (bx - ax) / l,
            dz = (bz - az) / l,
            pt = (a, o, y) => [ax + dx * a + ox * o, y, az + dz * a + oz * o],
            gy = Math.max(y0 + 1.3, Math.min(y0 + 4, th0 - 0.2));
          if (y1 - gy > 8) {
            const k = Math.max(1, Math.round(l / 3.5)),
              u = (id % 8) / 8;
            shop.q(pt(0, 0.07, gy - 1.5), pt(l, 0.07, gy - 1.5), pt(l, 0.07, gy + 4), pt(0, 0.07, gy + 4), [u + k / 8, -0.37, u, -0.37, u, 1, u + k / 8, 1]);
            C.set('#efe6d6');
            slab.q(pt(0, 0.3, gy + 3.95), pt(l, 0.3, gy + 3.95), pt(l, 0.3, gy + 4.2), pt(0, 0.3, gy + 4.2), undefined, C);
            slab.q(pt(0, 0.3, gy + 4.2), pt(l, 0.3, gy + 4.2), pt(l, 0, gy + 4.2), pt(0, 0, gy + 4.2), undefined, C);
            for (let q = 0; q < k; q++)
              if (rnd() < 0.5 && td < 60) {
                const w = l / k,
                  a = q * w + 0.35,
                  b = (q + 1) * w - 0.15;
                C.set(pick(['#8d2530', '#254a72', '#2d6349', '#d9cfba', '#b9762f']));
                awn.q(pt(a, 1.25, gy + 2.55), pt(b, 1.25, gy + 2.55), pt(b, 0.08, gy + 3.35), pt(a, 0.08, gy + 3.35), undefined, C);
                awn.q(pt(a, 1.25, gy + 2.3), pt(b, 1.25, gy + 2.3), pt(b, 1.25, gy + 2.55), pt(a, 1.25, gy + 2.55), undefined, C);
              }
          }
          if (st === 0 && bays && td < 55) {
            const w = l / bays,
              hw = (150 / 256) * w * 0.5;
            for (let k = 0; y1 - (k + 206 / 256) * 3.2 > gy + 4.4; k++) {
              const y = y1 - (k + 206 / 256) * 3.2;
              C.set('#efe8da');
              slab.q(
                pt(0.05, 0.16, y1 - (k + 1) * 3.2 - 0.02),
                pt(l - 0.05, 0.16, y1 - (k + 1) * 3.2 - 0.02),
                pt(l - 0.05, 0.16, y1 - (k + 1) * 3.2 + 0.14),
                pt(0.05, 0.16, y1 - (k + 1) * 3.2 + 0.14),
                undefined,
                C,
              );
              for (let q = 0; q < bays; q++) {
                const c = (q + 0.5) * w,
                  A = c - hw,
                  B = c + hw,
                  o = 0.62,
                  n_ = y - 0.13;
                bal.q(pt(A, o, n_), pt(B, o, n_), pt(B, o, y), pt(A, o, y), undefined, C);
                bal.q(pt(A, o, y), pt(B, o, y), pt(B, 0, y), pt(A, 0, y), undefined, C);
                bal.q(pt(A, 0, n_), pt(B, 0, n_), pt(B, o, n_), pt(A, o, n_), undefined, C);
                irn.q(pt(A, o - 0.03, y), pt(B, o - 0.03, y), pt(B, o - 0.03, y + 0.95), pt(A, o - 0.03, y + 0.95), [0, 0, 1, 0, 1, 1, 0, 1]);
                irn.q(pt(A, 0, y), pt(A, o, y), pt(A, o, y + 0.95), pt(A, 0, y + 0.95), [0, 0, 0.35, 0, 0.35, 1, 0, 1]);
                irn.q(pt(B, o, y), pt(B, 0, y), pt(B, 0, y + 0.95), pt(B, o, y + 0.95), [0, 0, 0.35, 0, 0.35, 1, 0, 1]);
                if (rnd() < 0.16) {
                  const u = rnd();
                  bcr.q(pt(c - 0.55, 0.35, y + 0.55), pt(c + 0.55, 0.35, y + 0.55), pt(c + 0.55, 0.35, y + 1.6), pt(c - 0.55, 0.35, y + 1.6), [
                    u,
                    0,
                    u + 0.03,
                    0,
                    u + 0.03,
                    1,
                    u,
                    1,
                  ]);
                }
              }
            }
          }
          if (st === 1 && td < 60 && l > 6)
            for (let y = y1 - 3.2; y > gy + 4.5; y -= 3.2)
              if (rnd() < 0.38) {
                const a = rr(0.8, l * 0.5),
                  b = Math.min(l - 0.8, a + rr(1.6, 5)),
                  u = rnd();
                bcr.q(pt(a, 0.75, y + 0.3), pt(b, 0.75, y + 0.3), pt(b, 0.75, y + 1.75), pt(a, 0.75, y + 1.75), [u, 0, u + (b - a) * 0.0275, 0, u + (b - a) * 0.0275, 1, u, 1]);
              }
        }
      }
      if (st === 1 && d < near && l > 5)
        for (let y = y1 - 3.2; y > y0 + 4.5; y -= 3.2) {
          const m = 0.5,
            e = 1.25,
            px = ((bx - ax) / l) * m,
            pz = ((bz - az) / l) * m,
            A = [ax + px, az + pz],
            B = [bx - px, bz - pz],
            a = [A[0] + ox * e, A[1] + oz * e],
            b = [B[0] + ox * e, B[1] + oz * e],
            h = 0.2;
          C.set('#f3f0e9');
          slab.q([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], undefined, C);
          slab.q([a[0], y + h, a[1]], [b[0], y + h, b[1]], [B[0], y + h, B[1]], [A[0], y + h, A[1]], undefined, C);
          slab.q([A[0], y, A[1]], [B[0], y, B[1]], [b[0], y, b[1]], [a[0], y, a[1]], undefined, C);
          slab.q([A[0], y, A[1]], [a[0], y, a[1]], [a[0], y + h, a[1]], [A[0], y + h, A[1]], undefined, C);
          slab.q([b[0], y, b[1]], [B[0], y, B[1]], [B[0], y + h, B[1]], [b[0], y + h, b[1]], undefined, C);
          glass.q([a[0], y + h, a[1]], [b[0], y + h, b[1]], [b[0], y + 1.2, b[1]], [a[0], y + 1.2, a[1]]);
        }
    }
    const sh = [];
    for (let i = 0; i < n; i++) sh.push(new THREE.Vector2(q[2 * i], q[2 * i + 1]));
    const rk = Math.round(cx / 460) + '|' + Math.round(cz / 460);
    let rg_ = roofs.get(rk);
    if (!rg_) roofs.set(rk, (rg_ = new Geo()));
    C.set(st === 0 ? pick(['#a9603f', '#b4714d', '#9c5a3e', '#b98a66']) : pick(['#a7a196', '#b9b2a4', '#8f8d88']));
    const b0 = rg_.p.length / 3,
      yr = y1 - (st ? 0.05 : -0.05);
    sh.forEach((p) => rg_.v(p.x, yr, p.y, p.x / 4, p.y / 4, C));
    for (const f of THREE.ShapeUtils.triangulateShape(sh, [])) {
      const [a, b, c] = f,
        cr = (sh[b].x - sh[a].x) * (sh[c].y - sh[a].y) - (sh[b].y - sh[a].y) * (sh[c].x - sh[a].x);
      cr < 0 ? rg_.tri(b0 + a, b0 + b, b0 + c) : rg_.tri(b0 + a, b0 + c, b0 + b);
    }
    if (d < 160 && n > 3)
      for (let j = 0; j < 5; j++) {
        const e = Math.floor(rnd() * n),
          t = rr(0.25, 0.8),
          x = cx + (q[2 * e] - cx) * t,
          z = cz + (q[2 * e + 1] - cz) * t,
          s = rr(0.35, 0.9);
        slab.box(x - s, y1 - 0.2, z - s * 0.7, x + s, y1 + rr(0.7, 1.6), z + s * 0.7, C.set(pick(['#c9c6bf', '#a8a7a3', '#b98a68', '#dcd8cf'])));
      }
    if (d < 330 && y1 - y0 > 14 && st) {
      const s = rr(1.5, 3);
      slab.box(cx - s, y1 - 0.1, cz - s, cx + s, y1 + 2.8, cz + s, C.set('#cfc8ba'));
    }
  }
  const fm = [0, 1, 2].map((s) => {
    const f = T.facade(s);
    return std({ map: f.map, roughnessMap: f.rm, metalnessMap: f.rm, roughness: 1, metalness: 1, bumpMap: f.bump, bumpScale: 4, vertexColors: true, side: 2, shadowSide: 2 });
  });
  fm.forEach((m, i) => {
    if (i < 2)
      m.onBeforeCompile = (s) => {
        s.uniforms.pl = { value: T.ph.plaster };
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D pl;')
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\nfloat p1=texture2D(pl,vMapUv*3.1).r,p2=texture2D(pl,vMapUv*vec2(.83,.29)+.4).r;diffuseColor.rgb*=mix(1.,(.42+p1*1.1)*(.42+p2*1.1),.62);',
          );
      };
  });
  for (const [k, g] of chunks) add(g.build(), fm[+k.split('|')[2]], true);
  const rm = std({ map: T.ph.roof, vertexColors: true, roughness: 0.92 });
  rm.onBeforeCompile = (s) => {
    s.uniforms.cn = { value: T.ph.conc };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D cn;')
      .replace(
        '#include <map_fragment>',
        'float ti=smoothstep(.06,.14,vColor.r-vColor.b);diffuseColor.rgb*=mix(texture2D(cn,vMapUv*.7).rgb*3.4,vec3(texture2D(map,vMapUv*1.3).r*8.5),ti);',
      );
  };
  for (const g of roofs.values()) add(g.build(), rm, true);
  const crowdT = T.tex(
      T.canvas(2048, 128, (x) => crowdStrip(x.canvas)),
      true,
      true,
    ),
    cm = std({ map: crowdT, alphaTest: 0.5, side: 2, roughness: 0.9 });
  add(shop.build(), std({ map: T.shops(), roughness: 0.38, metalness: 0.1, side: 2 }));
  add(awn.build(), std({ vertexColors: true, roughness: 0.9, side: 2 }), true);
  add(bal.build(), std({ vertexColors: true, roughness: 0.8, side: 2 }), true);
  add(irn.build(), std({ map: T.railing(), alphaTest: 0.4, side: 2, roughness: 0.5, metalness: 0.5 }), true);
  add(bcr.build(), cm);
  add(slab.build(), std({ vertexColors: true, roughness: 0.8, side: 2 }), true);
  add(glass.build(), std({ color: '#b9d3d8', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.42, side: 2, depthWrite: false }), false, false);

  await step(0.56, 'Scavo la galleria');
  const [t0, t1] = W.tunnel,
    tw = 7.7,
    th = 5.4,
    ti = new Geo(),
    to = new Geo();
  const luv = (i, q) => [(i * tr.ds) / 6, q];
  strip(
    ti,
    t0,
    t1,
    () => [tw, 0],
    () => [tw, th],
    (i, q) => luv(i, q * 0.5),
  );
  strip(
    ti,
    t0,
    t1,
    () => [tw, th],
    () => [-tw, th],
    (i, q) => luv(i, 0.5 + q * 0.5),
  );
  strip(
    ti,
    t0,
    t1,
    () => [-tw, 1.15],
    () => [-tw, 0],
    (i, q) => luv(i, (1 - q) * 0.1),
  );
  strip(
    ti,
    t0,
    t1,
    () => [-tw, th],
    () => [-tw, 3.9],
    (i, q) => luv(i, 0.5 - q * 0.12),
  );
  strip(
    to,
    t0,
    t1,
    () => [-tw - 0.7, 6.5],
    () => [tw + 0.7, 6.5],
  );
  strip(
    to,
    t0,
    t1,
    () => [-tw - 0.7, 3.9],
    () => [-tw - 0.7, 6.5],
  );
  strip(
    to,
    t0,
    t1,
    () => [-tw, 3.9],
    () => [-tw - 0.7, 3.9],
  );
  strip(
    to,
    t0,
    t1,
    () => [tw + 0.7, 6.5],
    () => [tw + 0.7, 0],
  );
  strip(
    to,
    t0,
    t1,
    () => [-tw - 0.7, 0],
    () => [-tw - 0.7, 1.15],
  );
  strip(
    to,
    t0,
    t1,
    () => [-tw - 0.7, 1.15],
    () => [-tw, 1.15],
  );
  for (const t of [t0, t1]) {
    const a = tw + 2.5;
    for (const [x0, y0, x1, y1] of [
      [-a, th, a, 7.6],
      [-a, 0, -tw, th],
      [tw, 0, a, th],
    ]) {
      const A = P(t, x0, y0),
        B = P(t, x1, y0),
        D = P(t, x1, y1),
        E = P(t, x0, y1);
      to.q(A, B, D, E);
    }
  }
  const lm = T.tex(
    T.canvas(128, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, '#4a3a22');
      g.addColorStop(0.3, '#a07a44');
      g.addColorStop(0.5, '#e8b870');
      g.addColorStop(0.62, '#ffe0a0');
      g.addColorStop(0.75, '#b98a4e');
      g.addColorStop(0.88, '#ffe0a0');
      g.addColorStop(1, '#c0904f');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(0,0,0,.28)';
      x.fillRect(0, 0, 24, h);
      x.fillStyle = 'rgba(0,0,0,.5)';
      x.fillRect(0, 0, 3, h);
    }),
  );
  const tunM = std({ color: '#8f8778', roughness: 0.7, side: 2, emissive: '#fff', emissiveMap: lm, emissiveIntensity: 0.3, envMapIntensity: 0.12 });
  add(ti.build(), tunM, true);
  add(to.build(), std({ map: conc, roughness: 0.9, side: 2 }), true);
  const cl = [],
    lamps = [];
  for (let i = t0; i < t1; i++) {
    const a = Math.atan2(tr.tx[i], tr.tz[i]);
    if (i % 3 === 0) cl.push([M4(...P(i, -tw - 0.35, 1.15), a)]);
    lamps.push([M4(...P(i, 2.9, th - 0.12), a)], [M4(...P(i, -2.9, th - 0.12), a)]);
  }
  instanced(G, new THREE.BoxGeometry(0.7, 2.8, 1.5).translate(0, 1.4, 0), std({ color: '#bdb5a5', roughness: 0.85 }), cl);
  instanced(G, new THREE.BoxGeometry(0.34, 0.1, 1.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 4.1, 2.5) }), lamps, 260, false, false);
  const tr2 = T.tex(
      T.canvas(256, 64, (x, w, h) => {
        x.fillStyle = 'rgba(12,9,6,.62)';
        x.fillRect(0, 0, w, h);
        for (const c of [78, 178]) {
          const g = x.createRadialGradient(c, 32, 0, c, 32, 42);
          g.addColorStop(0, 'rgba(255,205,130,.42)');
          g.addColorStop(1, 'rgba(255,190,110,0)');
          x.fillStyle = g;
          x.fillRect(0, 0, w, h);
        }
      }),
    ),
    og = new Geo();
  strip(
    og,
    t0 + 1,
    t1 - 1,
    () => [-7.4, 0.02],
    () => [7.4, 0.02],
    (i, q) => [q, i],
  );
  add(
    og.build(),
    new THREE.MeshBasicMaterial({ map: tr2, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    false,
    false,
  );

  await step(0.63, 'Ormeggio gli yacht');
  const mkYacht = (big) => {
    const g = new Geo(),
      W_ = C.clone().set('#fbfbf8'),
      D_ = C.clone().set('#141c24'),
      K = C.clone().set('#b98b5a'),
      secs = 14,
      hw = (t) => 0.1 * Math.pow(Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.1), 0.8) * (1 - 0.12 * Math.max(0, 0.2 - t));
    for (const sd of [1, -1])
      for (let k = 0; k < secs; k++) {
        const f = (t) => {
            const w = hw(t),
              s = 0.055 + 0.035 * t * t;
            return [
              [t - 0.5, -0.02, sd * w * 0.62],
              [t - 0.5, s * 0.55, sd * w * 0.96],
              [t - 0.5, s, sd * w],
            ];
          },
          a = f(k / secs),
          b = f((k + 1) / secs);
        for (let r = 0; r < 2; r++) {
          const Q = [a[r], b[r], b[r + 1], a[r + 1]];
          g.q(...(sd > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), undefined, r === 0 && big ? D_ : W_);
        }
        const A = a[2],
          B = b[2];
        if (sd > 0) g.q(A, B, [B[0], B[1], -B[2]], [A[0], A[1], -A[2]], undefined, k < 3 ? K : W_);
      }
    g.q([-0.5, -0.02, -0.06], [-0.5, -0.02, 0.06], [-0.5, 0.055, 0.1], [-0.5, 0.055, -0.1], undefined, W_);
    const deck = (x0, x1, y, h, w, rk) => {
      const lo = [
          [x0, w],
          [x1 - 0.05, w],
          [x1, w * 0.45],
        ],
        pts = [
          ...lo,
          ...lo
            .slice()
            .reverse()
            .map(([x, z]) => [x, -z]),
        ];
      const ring = (y0, y1, sh0, sh1, col) => {
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i],
            b = pts[(i + 1) % pts.length];
          g.q(
            [a[0] - sh0 * (a[0] > x0 ? rk : 0), y0, a[1]],
            [b[0] - sh0 * (b[0] > x0 ? rk : 0), y0, b[1]],
            [b[0] - sh1 * (b[0] > x0 ? rk : 0), y1, b[1]],
            [a[0] - sh1 * (a[0] > x0 ? rk : 0), y1, a[1]],
            undefined,
            col,
          );
        }
      };
      ring(y, y + h * 0.3, 0, 0.3, W_);
      ring(y + h * 0.3, y + h * 0.82, 0.3, 0.82, D_);
      ring(y + h * 0.82, y + h, 0.6, 0.6, W_);
      const q = pts.map(([x, z]) => g.v(x - (x > x0 ? rk * 0.6 : 0), y + h, z, 0, 0, W_));
      g.quad(q[0], q[1], q[4], q[5]);
      g.quad(q[1], q[2], q[3], q[4]);
    };
    if (big) {
      deck(-0.38, 0.27, 0.062, 0.042, 0.083, 0.05);
      deck(-0.33, 0.16, 0.104, 0.036, 0.072, 0.05);
      deck(-0.2, 0.06, 0.14, 0.03, 0.055, 0.05);
      g.box(-0.1, 0.17, -0.045, -0.075, 0.195, 0.045, W_);
      g.box(-0.084, 0.195, -0.002, -0.08, 0.25, 0.002, W_);
      g.box(-0.1, 0.215, -0.022, -0.064, 0.22, 0.022, W_);
      for (const z of [-0.028, 0.028])
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 3; b++) {
            const f = (i, j) => {
              const t = (i / 6) * 6.2832,
                p = (j / 3) * 1.5708;
              return [-0.12 + Math.cos(t) * Math.cos(p) * 0.012, 0.17 + Math.sin(p) * 0.02, z + Math.sin(t) * Math.cos(p) * 0.012];
            };
            g.q(f(a, b), f(a, b + 1), f(a + 1, b + 1), f(a + 1, b), undefined, W_);
          }
      const cu = C.clone().set('#e9dfcb'),
        bl0 = C.clone().set('#2a6f97');
      g.box(-0.47, 0.062, -0.05, -0.44, 0.07, 0.05, cu);
      g.box(-0.36, 0.104, -0.05, -0.335, 0.112, 0.05, cu);
      g.box(0.29, 0.064, -0.028, 0.35, 0.074, 0.028, cu);
      g.box(-0.29, 0.146, -0.02, -0.25, 0.148, 0.02, bl0);
      for (let k = 0; k < 12; k++) {
        const t = 0.55 + (k / 12) * 0.42,
          a = hw(t) * 0.97,
          h = 0.055 + 0.035 * t * t;
        for (const sd of [1, -1]) g.box(t - 0.5, h, sd * a - 0.0006, t - 0.499, h + 0.02, sd * a + 0.0006, W_);
        const t2 = t + 0.035,
          a2 = hw(Math.min(0.999, t2)) * 0.97;
        for (const sd of [1, -1]) g.q([t - 0.5, h + 0.019, sd * a], [t2 - 0.5, h + 0.02, sd * a2], [t2 - 0.5, h + 0.022, sd * a2], [t - 0.5, h + 0.021, sd * a], undefined, W_);
      }
    } else {
      deck(-0.12, 0.2, 0.06, 0.06, 0.07, 0.08);
      g.box(-0.3, 0.06, -0.05, -0.2, 0.085, 0.05, K);
    }
    return g.build();
  };
  const by = [],
    sy = [],
    ms = [];
  for (const [x, z, a, l] of W.yachts) {
    const m = M4(x, 0.05, z, -a + (rnd() < 0.3 ? Math.PI : 0), l);
    if (l > 15) by.push([m]);
    else {
      sy.push([m]);
      if (rnd() < 0.45) ms.push([M4(x, 0, z, 0, 1, l * 1.25, 1)]);
    }
  }
  const ym = std({ vertexColors: true, roughness: 0.22, side: 2 });
  instanced(G, mkYacht(true), ym, by, 300);
  instanced(G, mkYacht(false), ym, sy, 300);
  instanced(G, new THREE.CylinderGeometry(0.05, 0.08, 1, 5).translate(0, 0.5, 0), std({ color: '#ddd', metalness: 0.5, roughness: 0.3 }), ms, 300, false);

  await step(0.68, 'Pianto palme e pini');
  forest(G, W.trees, tr);
  upd.push(natureTime);

  await step(0.73, 'Riempio le tribune');
  const sg = new Geo(),
    rows = 9,
    wc = C.clone().set('#d5d8da'),
    bl = C.clone().set('#23558f');
  for (let r = 0; r < rows; r++) {
    const z = r * 0.95,
      y = 1.1 + r * 0.5;
    sg.box(-6.8, y - 0.5, z, 6.8, y, z + 0.95, r % 2 ? wc : bl);
  }
  for (const x of [-6.7, -2.3, 2.3, 6.5]) sg.box(x, 0, 8.3, x + 0.2, 7.4, 8.5, wc);
  sg.box(-6.8, 5.4, 8.5, 6.8, 6.4, 8.56, C.clone().set('#c4161c'));
  sg.box(-6.8, -0.6, 0.02, 6.8, 1.1, 0.1, C.clone().set('#fff'));
  sg.box(-6.8, -3, 0.1, 6.8, 0.6, 8.5, C.clone().set('#777'));
  const sl = W.stands.map(([i, s]) => [M4(...P(i, (s ? s : 1) * 9.6), Math.atan2(-tr.tz[i] * s, tr.tx[i] * s))]);
  instanced(G, sg.build(), std({ vertexColors: true, roughness: 0.7, side: 2 }), sl, 200);
  const fans = [];
  for (const [i, s] of W.stands) {
    const g = s || 1,
      p = P(i, g * 9.6),
      a = Math.atan2(-tr.tz[i] * g, tr.tx[i] * g),
      S = Math.sin(a),
      K = Math.cos(a);
    for (let q = 0; q < rows; q++)
      for (let x = -6.4; x < 6.45; x += 0.56) {
        if (rnd() < 0.14) continue;
        const X = x + rr(-0.09, 0.09),
          Z = q * 0.95 + rr(0.38, 0.62);
        fans.push([p[0] + X * K + Z * S, p[1] + 1.1 + q * 0.5, p[2] - X * S + Z * K, a + Math.PI + rr(-0.25, 0.25), rr(0.92, 1.05)]);
      }
  }
  people(G, fans, false);
  // box, portale di partenza, lampioni
  const a = Math.atan2(tr.tx[8], tr.tz[8]),
    pit = new THREE.Group();
  pit.position.set(...P(8, 22));
  pit.rotation.y = a;
  const pT = T.pitTex();
  pT.repeat.set(3, 1);
  const pw = std({ map: pT, roughness: 0.5 }),
    pr = std({ color: '#e9e9e6', roughness: 0.6 }),
    pb = new THREE.Mesh(new THREE.BoxGeometry(12, 9, 120), [pw, pw, pr, pr, pr, pr]);
  pb.position.y = 4.4;
  const pf2 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 124), pr);
  pf2.position.y = 9.1;
  for (const m of [pb, pf2]) {
    m.castShadow = m.receiveShadow = true;
    pit.add(m);
  }
  G.add(pit);
  const gan = new THREE.Group(),
    dk = std({ color: '#1b2026', metalness: 0.5, roughness: 0.45 }),
    gb = (x, y, z, sx, sy, sz, m = dk) => {
      const q = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
      q.position.set(x, y, z);
      q.castShadow = true;
      gan.add(q);
      return q;
    };
  const g0 = tr.at(3);
  gan.position.set(g0.x, g0.y, g0.z);
  gan.rotation.y = Math.atan2(g0.tx, g0.tz);
  gb(-7.9, 3.4, 0, 0.4, 6.8, 0.5);
  gb(7.9, 3.4, 0, 0.4, 6.8, 0.5);
  gb(0, 6.6, 0, 16.2, 1.1, 0.5);
  const bt = T.tex(
    T.canvas(2048, 128, (x) => {
      x.fillStyle = '#c4161c';
      x.fillRect(0, 0, 2048, 128);
      x.fillStyle = '#fff';
      x.font = 'italic 800 100px "Saira Condensed",Arial Narrow,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('Monte Carlo', 1024, 70);
      x.fillText('Bora Tyres', 380, 70);
      x.fillText('Volta', 1680, 70);
    }),
    true,
    false,
  );
  const bn = new THREE.Mesh(new THREE.PlaneGeometry(16, 1), std({ map: bt, roughness: 0.5 }));
  bn.position.set(0, 6.6, -0.27);
  bn.rotation.y = Math.PI;
  gan.add(bn);
  const bn2 = bn.clone();
  bn2.position.z = 0.27;
  bn2.rotation.y = 0;
  gan.add(bn2);
  const lights = [];
  for (let i = 0; i < 5; i++) {
    gb((i - 2) * 0.85, 5.55, -0.1, 0.6, 1.05, 0.3);
    for (const y of [5.3, 5.78]) {
      const m = new THREE.MeshBasicMaterial({ color: '#2a0505' }),
        q = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), m);
      q.position.set((2 - i) * 0.85, y, -0.27);
      q.rotation.y = Math.PI;
      gan.add(q);
      (lights[i] = lights[i] || []).push(m);
    }
  }
  G.add(gan);
  const lp = [];
  for (let i = 4; i < N; i += 11)
    if (!tr.inTunnel(i, 3)) {
      const s = i % 2 ? 1 : -1,
        e = tr.edge[s > 0 ? 1 : 0][i];
      if (e > 8) lp.push([M4(...P(i, s * 8.4), Math.atan2(-tr.tz[i] * -s, tr.tx[i] * -s))]);
    }
  const lpg = new Geo();
  C.set('#3a4044');
  lpg.box(-0.07, 0, -0.07, 0.07, 8, 0.07, C);
  lpg.box(-0.05, 7.9, 0, 0.05, 8, 2.2, C);
  lpg.box(-0.14, 7.84, 1.5, 0.14, 7.96, 2.3, C.set('#dfe2e2'));
  instanced(G, lpg.build(), std({ vertexColors: true, metalness: 0.4, roughness: 0.5 }), lp);
  const side = (i, s) => Math.atan2(-tr.tz[i] * s, tr.tx[i] * s);
  const cw = [];
  for (const [i, s] of W.people) {
    const p = P(i, s * 9),
      a = side(i, s),
      S = Math.sin(a),
      K = Math.cos(a);
    for (let x = -2.5; x < 2.5; x += rr(0.38, 0.95)) {
      const Z = rnd() ** 1.6 * 1.3;
      cw.push([p[0] + x * K + Z * S, p[1], p[2] - x * S + Z * K, a + Math.PI + rr(-0.45, 0.45), rr(0.92, 1.06)]);
    }
  }
  const tH = new Map(),
    tQ = W.terrain.v,
    tI = W.terrain.i,
    hk = (x, z) => Math.floor(x / 10) * 4096 + Math.floor(z / 10); // quota reale del terreno sotto ogni spettatore
  for (const e of cw) tH.set(hk(e[0], e[2]), []);
  for (let i = 0; i < tI.length; i += 3) {
    const [a, b, c] = [tI[i] * 3, tI[i + 1] * 3, tI[i + 2] * 3],
      X = [tQ[a], tQ[b], tQ[c]],
      Z = [tQ[a + 2], tQ[b + 2], tQ[c + 2]];
    for (let x = Math.floor(Math.min(...X) / 10); x <= Math.max(...X) / 10; x++)
      for (let z = Math.floor(Math.min(...Z) / 10); z <= Math.max(...Z) / 10; z++) tH.get(x * 4096 + z)?.push([a, b, c]);
  }
  for (const e of cw)
    for (const [a, b, c] of tH.get(hk(e[0], e[2]))) {
      const d = (tQ[b + 2] - tQ[c + 2]) * (tQ[a] - tQ[c]) + (tQ[c] - tQ[b]) * (tQ[a + 2] - tQ[c + 2]),
        u = ((tQ[b + 2] - tQ[c + 2]) * (e[0] - tQ[c]) + (tQ[c] - tQ[b]) * (e[2] - tQ[c + 2])) / d,
        v = ((tQ[c + 2] - tQ[a + 2]) * (e[0] - tQ[c]) + (tQ[a] - tQ[c]) * (e[2] - tQ[c + 2])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) {
        const h = u * tQ[a + 1] + v * tQ[b + 1] + (1 - u - v) * tQ[c + 1];
        if (h > e[1] && h < e[1] + 3) e[1] = h;
      }
    }
  people(G, cw, true);
  const mp = new Geo(),
    or = C.clone().set('#f26a14'),
    dkc = C.clone().set('#23272c'),
    whc = C.clone().set('#f2f2ee'),
    skn = C.clone().set('#c98d63');
  mp.box(-1.3, 0, 0.1, 1.3, 1.0, 1.9, C.clone().set('#8b9096'));
  for (const x of [-1.25, 1.17]) mp.box(x, 1, 1.75, x + 0.08, 3.3, 1.83, dkc);
  mp.box(-1.5, 3.3, -0.1, 1.5, 3.38, 2, whc);
  for (const [x, z] of [
    [-0.7, 0.6],
    [0.1, 0.45],
    [0.8, 0.9],
  ]) {
    mp.box(x - 0.11, 1, z - 0.09, x + 0.11, 1.85, z + 0.09, or);
    mp.box(x - 0.23, 1.85, z - 0.13, x + 0.23, 2.45, z + 0.13, or);
    mp.box(x - 0.24, 2.05, z - 0.14, x + 0.24, 2.13, z + 0.14, whc);
    mp.box(x - 0.31, 1.8, z - 0.07, x - 0.23, 2.42, z + 0.07, or);
    mp.box(x + 0.23, 1.8, z - 0.07, x + 0.31, 2.42, z + 0.07, or);
    mp.box(x - 0.09, 2.47, z - 0.1, x + 0.09, 2.72, z + 0.1, skn);
    mp.box(x - 0.11, 2.66, z - 0.13, x + 0.11, 2.78, z + 0.12, or);
  }
  instanced(
    G,
    mp.build(),
    std({ vertexColors: true, roughness: 0.8 }),
    W.posts.map(([i, s]) => [M4(...P(i, s * 9), side(i, s))]),
    260,
  );
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 2.6, 0.5) });
  instanced(
    G,
    new THREE.PlaneGeometry(0.8, 0.5).rotateY(Math.PI / 2).translate(-1.55, 2.9, -0.4),
    Object.assign(led, { side: 2 }),
    W.posts.map(([i, s]) => [M4(...P(i, s * 9), side(i, s))]),
    260,
    false,
    false,
  );
  const cg0 = new Geo(),
    ye = C.clone().set('#e0a51c');
  cg0.box(-2.6, 0.7, 0.3, 2.6, 1.5, 2.7, ye);
  cg0.box(-2.4, 1.5, 0.5, -0.9, 2.9, 1.7, ye);
  cg0.box(-2.42, 1.9, 0.6, -0.95, 2.7, 1.72, dkc);
  for (const x of [-1.9, 1.9]) for (const z of [0.2, 2.4]) cg0.box(x - 0.5, 0, z, x + 0.5, 1, z + 0.4, dkc);
  cg0.box(-0.4, 1.5, 1.1, 0.6, 2.3, 2, dkc);
  for (let k = 0; k < 14; k++) {
    const w = 0.34 - k * 0.012;
    cg0.box(-w + 0.1, 2.1 + k * 0.85, 1.5 - k * 0.2 - w, w + 0.1, 3 + k * 0.85, 1.5 - k * 0.2 + w, k % 5 === 4 ? dkc : ye);
  }
  cg0.box(0.08, 6, -1.32, 0.12, 13.6, -1.28, dkc);
  cg0.box(-0.1, 5.6, -1.4, 0.3, 6, -1.2, dkc);
  instanced(
    G,
    cg0.build(),
    std({ vertexColors: true, roughness: 0.5 }),
    W.cranes.map(([i, s]) => [M4(...P(i, s * 9.6), side(i, s))]),
    400,
  );
  // cartelli di distanza prima delle staccate
  const dm = [
    [56, 0],
    [364, 0],
    [404, 1],
    [692, 0],
    [780, 0],
    [886, 0],
    [960, 0],
  ];
  for (const [n, v] of [
    ['100', 100],
    ['50', 50],
  ]) {
    const t = T.tex(
        T.canvas(128, 160, (x) => {
          x.fillStyle = '#f4f3ee';
          x.fillRect(0, 0, 128, 160);
          x.strokeStyle = '#111';
          x.lineWidth = 6;
          x.strokeRect(5, 5, 118, 150);
          x.fillStyle = '#111';
          x.font = '800 74px "Saira Condensed",Arial Narrow,Arial';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.fillText(n, 64, 84);
        }),
        true,
        false,
      ),
      l = [];
    for (const [i] of dm) {
      const j = Math.round(i - (Number(v) + 26) / tr.ds),
        s = tr.kc[i] > 0 ? -1 : 1;
      if (j > 0) {
        const p = P(j, s * (tr.wall[s > 0 ? 1 : 0][j] + 0.75), 2.85);
        l.push([M4(...p, Math.atan2(-tr.tx[j], -tr.tz[j]) - s * 0.25)]);
      }
    }
    instanced(G, new THREE.PlaneGeometry(0.95, 1.2), std({ map: t, roughness: 0.6, side: 2 }), l, 4000);
  }
  // bandiere del Principato, mosse dal vento
  const fl0 = new Geo(),
    rd = C.clone().set('#c4101f');
  for (let k = 0; k < 10; k++)
    for (let j = 0; j < 2; j++)
      fl0.q(
        [k * 0.17, 1.1 - j * 0.55 - 0.55, 0],
        [k * 0.17 + 0.17, 1.1 - j * 0.55 - 0.55, 0],
        [k * 0.17 + 0.17, 1.1 - j * 0.55, 0],
        [k * 0.17, 1.1 - j * 0.55, 0],
        undefined,
        j ? whc : rd,
      );
  const fmt = std({ vertexColors: true, side: 2, roughness: 0.85 });
  fmt.onBeforeCompile = (s) => {
    s.uniforms.wt = wt;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wt;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloat ph=wt*6.+instanceMatrix[3].x*.7;transformed.z+=sin(position.x*4.2-ph)*.16*position.x;transformed.y-=position.x*.10+sin(position.x*3.-ph)*.04;',
      );
  };
  const fls = [],
    fps = [];
  for (const [i, s] of W.stands)
    if (i % 3 === 0) {
      const p = P(i, s * 18.1),
        a = rnd() * 0.5 + 0.4;
      fls.push([M4(p[0], p[1] + 9.2, p[2], a)]);
      fps.push([M4(p[0], p[1] + 5, p[2])]);
    }
  instanced(G, fl0.build(), fmt, fls, 400);
  instanced(G, new THREE.CylinderGeometry(0.04, 0.05, 5.4, 6).translate(0, 2.7, 0), std({ color: '#d8dadc', metalness: 0.6, roughness: 0.35 }), fps, 400);
  // ponti pubblicitari
  for (const [i, b] of [
    [770, 5],
    [120, 4],
    [330, 2],
  ]) {
    const q = new THREE.Group(),
      p = P(i, 0),
      v0 = 1 - (b + 1) / 8,
      tt = adT.clone();
    tt.repeat.set(0.75, 1 / 8);
    tt.offset.set(0, v0);
    q.position.set(...p);
    q.rotation.y = Math.atan2(tr.tx[i], tr.tz[i]);
    const bm = std({ map: tt, roughness: 0.5 }),
      m = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.9, 0.9), [dk, dk, dk, dk, bm, bm]);
    m.position.y = 6.6;
    m.castShadow = true;
    q.add(m);
    for (const x of [-8.3, 8.3]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.6), dk);
      c.position.set(x, 3, 0);
      c.castShadow = true;
      q.add(c);
    }
    G.add(q);
  }
  // piscine
  const pg2 = new Geo();
  for (const p of W.pools) {
    const y = p[p.length - 1] + 0.25,
      n = (p.length - 1) / 2 - 1,
      sh = [];
    for (let i = 0; i < n; i++) sh.push(new THREE.Vector2(p[2 * i], p[2 * i + 1]));
    const b = pg2.p.length / 3;
    sh.forEach((q) => pg2.v(q.x, y, q.y));
    for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(sh, [])) pg2.tri(b + a, b + d, b + c);
  }
  add(pg2.build(), std({ color: '#27a9c9', roughness: 0.08, side: 2 }));
  return { group: G, upd: (t) => upd.forEach((f) => f(t)), lights, tunM };
}
