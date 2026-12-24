// Spettatori e alberi. Persone: avatar Microsoft Rocketbox (MIT) resi in un atlante 30 x 16 (6 viste x 5 pose, 16 persone); fronde: "Date Palm" di evolveduk (CC BY 4.0); albero: Poly Haven (CC0)
import * as THREE from 'three';
import { ph } from './tex.js';
import { Geo } from './world.js';
const time = { value: 0 },
  V = THREE.Vector3;
export const natureTime = (t) => {
  time.value = t;
};
let S = 4711;
const rnd = () => (S = (S * 16807) % 2147483647) / 2147483647,
  rr = (a, b) => a + (b - a) * rnd(),
  lerp = (a, b, t) => a + (b - a) * t,
  cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export let treeData;
export const loadTree = async () => {
  treeData = await (await fetch('tex/tree.json')).json();
};
const GR = 2.39996,
  mipA = (n) => `{vec2 q_=vMapUv*vec2(textureSize(map,0));float l_=.5*log2(max(max(dot(dFdx(q_),dFdx(q_)),dot(dFdy(q_),dFdy(q_))),1.));diffuseColor.a*=1.+l_*${n};}`; // compensa l'assottigliarsi della trasparenza da lontano
const softN = (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
};
function cells(list, cell, mk) {
  const m = new Map();
  for (const e of list) {
    const k = Math.round(e[0] / cell) + '|' + Math.round(e[2] / cell);
    (m.get(k) || m.set(k, []).get(k)).push(e);
  }
  for (const l of m.values()) mk(l);
}

// list: [x, y, z, yaw verso cui guarda, scala]
export function people(G, list, ground) {
  const g0 = new THREE.PlaneGeometry(1.2048, 2.3).translate(0, 1.15, 0),
    mat = new THREE.MeshStandardMaterial({ map: ph.people, alphaTest: 0.5, roughness: 0.95, envMapIntensity: 0.9, color: new THREE.Color(1.25, 1.25, 1.25) });
  mat.onBeforeCompile = (s) => {
    s.uniforms.tm = time;
    softN(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 who;uniform float tm;')
      .replace('#include <uv_vertex>', '')
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 pw=instanceMatrix[3].xyz;vec2 dc=normalize(cameraPosition.xz-pw.xz);vec3 rt=vec3(dc.y,0.,-dc.x);float sx=uv.x*2.-1.;vec3 objectNormal=normalize(rt*sx*.75+vec3(dc.x,.35,dc.y)*.75);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=rt*position.x+vec3(0.,position.y,0.);float ra=atan(dc.x,dc.y)-who.x;ra=mod(ra+3.14159265,6.2831853)-3.14159265;float vk=abs(ra)>2.1?5.:clamp(floor(ra/.6981+.5)+2.,0.,4.);
      float ph=tm*who.w+who.z*8.,on=step(-.35,sin(tm*.45+who.z*40.));ph=mix(who.z*8.,ph,on);float pp=mod(ph,8.);pp=floor((pp<4.?pp:8.-pp)+.5);vMapUv=vec2((pp*6.+vk+uv.x*.98+.01)/30.,1.-(who.y+1.-uv.y*.99)/16.);`,
      );
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + mipA('.22'));
  };
  const bg = new THREE.PlaneGeometry(0.95, 0.75).rotateX(-Math.PI / 2),
    c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,.62)');
  gr.addColorStop(0.5, 'rgba(0,0,0,.3)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const bm = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
    M = new THREE.Matrix4();
  cells(list, 130, (l) => {
    const g = g0.clone(),
      w = new Float32Array(l.length * 4),
      q = new THREE.InstancedMesh(g, mat, l.length),
      b = ground ? new THREE.InstancedMesh(bg, bm, l.length) : null;
    let last = -1;
    l.forEach((e, i) => {
      let k;
      do k = Math.floor(rnd() * 16);
      while (k === last);
      last = k;
      w.set([e[3], k, rnd(), rr(3.4, 6.2)], i * 4);
      q.setMatrixAt(i, M.makeScale(e[4], e[4], e[4]).setPosition(e[0], e[1], e[2]));
      b?.setMatrixAt(i, M.makeScale(1, 1, 1).setPosition(e[0], e[1] + 0.03, e[2]));
    });
    g.setAttribute('who', new THREE.InstancedBufferAttribute(w, 4));
    q.receiveShadow = true;
    q.computeBoundingSphere();
    G.add(q);
    if (b) {
      b.computeBoundingSphere();
      b.renderOrder = 1;
      G.add(b);
    }
  });
}
// striscia di mezzi busti per i balconi, ricavata dallo stesso atlante
export function crowdStrip(cv) {
  const x = cv.getContext('2d'),
    im = ph.people.image;
  x.clearRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 64; i++) {
    if (rnd() < 0.12) continue;
    const f = Math.floor(rnd() * 5),
      v = 1 + Math.floor(rnd() * 3),
      k = Math.floor(rnd() * 16);
    x.drawImage(im, (f * 6 + v) * 88, k * 168 + 22, 88, 84, i * 32 - 20, 0, 70, 128);
  }
}

function palm(full) {
  // palma delle Canarie: tronco con rigonfiamento, fronde a V che ricadono, gonna di fronde secche
  const L = new Geo(),
    T = new Geo(),
    H = 6.3,
    n = full ? 54 : 24,
    sg = full ? 7 : 4,
    col = new THREE.Color(),
    D = new V(),
    P = new V(),
    R = new V(),
    U = new V(),
    nr = [];
  for (let k = 0; k < n; k++) {
    const q = (k + 0.5) / n,
      a = k * GR,
      dead = q > 0.87;
    let el = lerp(1.42, -0.3, Math.pow(q, 0.8)) + rr(-0.08, 0.08),
      len = (dead ? 2.1 : lerp(2.5, 3.5, Math.sin(Math.min(1, q * 1.5) * 1.57))) * rr(0.9, 1.08),
      dr = dead ? 1.0 : lerp(0.95, 1.35, q) * rr(0.85, 1.15),
      tw = rr(-0.35, 0.35);
    if (dead) el = -0.85;
    P.set(Math.cos(a) * 0.16, H + 0.15 - q * 0.45, Math.sin(a) * 0.16);
    let prev;
    R.set(-Math.sin(a), 0, Math.cos(a));
    for (let j = 0; j <= sg; j++) {
      const t = j / sg,
        e = el - dr * t * t * 1.05 - dr * 0.25 * t;
      D.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      if (j) P.addScaledVector(D, len / sg);
      U.crossVectors(R, D).normalize();
      if (U.y < 0 && !dead) U.negate();
      const w = (full ? 0.5 : 0.62) * Math.min(1, 0.25 + t * 3.2) * Math.pow(1 - t * 0.93, 0.45),
        fo = 0.42 * w,
        ro = tw * t;
      dead ? col.setRGB(0.62, 0.47, 0.3) : col.setRGB(0.7, 0.92, 0.64).multiplyScalar(lerp(0.42, 1.12, Math.min(1, t * 1.5)) * lerp(1.1, 0.72, q));
      const v = (t * len) / 1.05;
      const pt = (s, u) => {
        const X = P.x + R.x * s * w + U.x * (Math.abs(s) * fo + s * ro * w),
          Y = P.y + R.y * s * w + U.y * (Math.abs(s) * fo + s * ro * w),
          Z = P.z + R.z * s * w + U.z * (Math.abs(s) * fo + s * ro * w);
        const N = new V(X * 0.55, 0.75 + (Y - H) * 0.4, Z * 0.55).addScaledVector(U, 0.5).normalize();
        nr.push(N.x, N.y, N.z);
        return L.v(X, Y, Z, u, v, col);
      };
      const c = [pt(-1, 0.06), pt(0, 0.5), pt(1, 0.94)];
      if (prev) {
        L.quad(prev[0], prev[1], c[1], c[0]);
        L.quad(prev[1], prev[2], c[2], c[1]);
      }
      prev = c;
    }
  }
  const rg = full
      ? [
          [0, 0.4],
          [0.25, 0.33],
          [1.5, 0.27],
          [4.6, 0.25],
          [5.5, 0.3],
          [6.0, 0.4],
          [6.45, 0.3],
          [6.6, 0.06],
        ]
      : [
          [0, 0.36],
          [5.4, 0.27],
          [6.1, 0.38],
          [6.6, 0.06],
        ],
    m = full ? 11 : 6;
  let pr;
  for (const [y, r] of rg) {
    const o = [];
    col.setScalar(y > 5.3 ? 0.62 : 0.95);
    for (let i = 0; i <= m; i++) {
      const a = (i / m) * 6.2832;
      o.push(T.v(Math.cos(a) * r, y, Math.sin(a) * r, (i / m) * 2, y / 1.15, col));
    }
    if (pr) for (let i = 0; i < m; i++) T.quad(pr[i], o[i], o[i + 1], pr[i + 1]);
    pr = o;
  }
  const g = L.build();
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return [g, T.build()];
}
function crown(C, half, full, cy, flat) {
  // ciuffi fotografici incrociati; normali dal centro della chioma: luce morbida e volume
  const g = new Geo(),
    nr = [],
    col = new THREE.Color(),
    A = new V(),
    B = new V(),
    N = new V();
  let mx = 0;
  for (const c of C) mx = Math.max(mx, Math.hypot(c[0] - cy[0], (c[1] - cy[1]) * flat, c[2] - cy[2]));
  C.forEach((c, i) => {
    if (!full && i % 2) return;
    for (let k = 0; k < (full ? 2 : 1); k++) {
      const a = rnd() * 6.28,
        e = rr(-0.55, 0.55),
        h = half * rr(0.85, 1.2) * (full ? 1 : 1.35),
        ro = rr(-0.6, 0.6),
        t = Math.floor(rnd() * 4),
        u0 = (t % 2) * 0.5,
        v0 = (t >> 1) * 0.5;
      A.set(Math.cos(a), 0, Math.sin(a));
      B.set(-Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e));
      const a2 = A.clone().multiplyScalar(Math.cos(ro)).addScaledVector(B, Math.sin(ro)),
        b2 = B.clone().multiplyScalar(Math.cos(ro)).addScaledVector(A, -Math.sin(ro));
      const id = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([s, q]) => {
        const X = c[0] + (a2.x * s + b2.x * q) * h,
          Y = c[1] + (a2.y * s + b2.y * q) * h,
          Z = c[2] + (a2.z * s + b2.z * q) * h;
        N.set(X - cy[0], (Y - cy[1]) * flat + mx * 0.35, Z - cy[2]);
        const d = N.length() / mx;
        N.normalize();
        nr.push(N.x, N.y, N.z);
        col.setScalar(cl(0.55 + d * 0.52 + N.y * 0.16, 0.5, 1.25));
        return g.v(X, Y, Z, u0 + (s + 1) * 0.25, v0 + (q + 1) * 0.25, col);
      });
      g.quad(id[0], id[1], id[2], id[3]);
    }
  });
  const o = g.build();
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return o;
}
function pine() {
  // pino a ombrello: tronco nudo inclinato, rami a raggiera, chioma piatta
  const T = new Geo(),
    C = [],
    w = new THREE.Color('#c9a184'),
    tube = (pts, m) => {
      let pr;
      pts.forEach(([x, y, z, r], j) => {
        const o = [];
        for (let i = 0; i <= m; i++) {
          const a = (i / m) * 6.2832;
          o.push(T.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, i / m, y / 1.6, w));
        }
        if (pr) for (let i = 0; i < m; i++) T.quad(pr[i], o[i], o[i + 1], pr[i + 1]);
        pr = o;
      });
    };
  tube(
    [
      [0, 0, 0, 0.24],
      [0.05, 0.6, 0.02, 0.18],
      [0.22, 2.4, 0.08, 0.155],
      [0.3, 4.1, 0.05, 0.13],
      [0.33, 5.2, 0.02, 0.08],
    ],
    8,
  );
  for (let k = 0; k < 9; k++) {
    const a = k * GR,
      l = rr(1.3, 2.3),
      y = rr(3.7, 4.6);
    tube(
      [
        [0.28, y, 0.05, 0.075],
        [0.3 + Math.cos(a) * l * 0.5, y + 0.55, Math.sin(a) * l * 0.5, 0.05],
        [0.3 + Math.cos(a) * l, y + 0.95 + rnd() * 0.3, Math.sin(a) * l, 0.02],
      ],
      5,
    );
  }
  for (let k = 0; k < 96; k++) {
    const a = k * GR,
      r = Math.sqrt((k + 0.5) / 96) * 2.75,
      h = 1 - (r / 2.9) ** 2;
    C.push([0.3 + Math.cos(a) * r, 5.1 + h * 0.95 * rr(0.55, 1.05) + rr(-0.12, 0.12), Math.sin(a) * r]);
  }
  return [C, T.build()];
}
export function forest(G, trees, tr) {
  const near = (x, z) => {
    let d = 1e9;
    for (let i = 0; i < tr.N; i += 5) {
      const q = (tr.x[i] - x) ** 2 + (tr.z[i] - z) ** 2;
      if (q < d) d = q;
    }
    return Math.sqrt(d);
  };
  const leaf = (map, col, sway) => {
    const m = new THREE.MeshStandardMaterial({ map, color: col, alphaTest: 0.42, side: 2, vertexColors: true, roughness: 0.72, envMapIntensity: 1.25 });
    m.onBeforeCompile = (s) => {
      s.uniforms.tm = time;
      softN(s);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float tm;')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;{vec3 o=instanceMatrix[3].xyz;float r=length(position.xz),g=.6+.4*sin(tm*.37+o.x*.02+o.z*.013),k=tm*1.7+o.x*.7+o.z*.4;transformed+=vec3(sin(k+position.y*1.3),sin(k*1.31+position.x*2.1+position.z*1.7)*.8,cos(k*.83+position.x*1.1))*r*g*${sway.toFixed(3)};}`,
        );
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + mipA(map === ph.frond ? '.14' : '.3'));
    };
    m.customProgramCacheKey = () => 'leaf' + sway;
    return m;
  };
  const bark = (map, c = '#fff') => new THREE.MeshStandardMaterial({ map, color: c, vertexColors: true, roughness: 0.95 }),
    D = treeData,
    tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2));
  tg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(D.p.length).fill(1), 3));
  tg.setIndex(D.i);
  tg.computeVertexNormals();
  let cx = 0,
    cy = 0,
    cz = 0;
  for (const c of D.c) {
    cx += c[0] / D.c.length;
    cy += c[1] / D.c.length;
    cz += c[2] / D.c.length;
  }
  const oc = [cx, cy, cz],
    [pc, pt] = pine(),
    pcy = [0.3, 5.1, 0];
  const K = {
      p1: palm(true),
      p0: palm(false),
      o1: [crown(D.c, 0.52, true, oc, 1), tg],
      o0: [crown(D.c, 0.52, false, oc, 1), tg],
      u1: [crown(pc, 0.62, true, pcy, 1.8), pt],
      u0: [crown(pc, 0.62, false, pcy, 1.8), pt],
    },
    mats = {
      p: [leaf(ph.frond, '#fff', 0.02), bark(ph.bark_p)],
      o: [leaf(ph.leaf, new THREE.Color(2.3, 2.45, 1.9), 0.012), bark(ph.bark_t)],
      u: [leaf(ph.leaf, new THREE.Color(1.35, 1.85, 1.25), 0.009), bark(ph.bark_t, '#d9b49a')],
    };
  const L = {};
  for (const [x, z, y, k] of trees) {
    const d = near(x, z),
      t = k ? 'p' : rnd() < 0.5 || d < 17 ? 'u' : 'o',
      s = t === 'p' ? rr(0.85, 1.25) : t === 'o' ? rr(1.75, 2.5) : rr(0.95, 1.4);
    (L[t + (d < 48 ? 1 : 0)] ||= []).push([x, y - (t === 'o' ? 0.35 : 0.15), z, rnd() * 6.28, s, s * rr(0.92, 1.12), rr(0.82, 1.08)]);
  }
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    Y = new V(0, 1, 0),
    C = new THREE.Color();
  for (const [k, l] of Object.entries(L))
    cells(l, 150, (e) =>
      K[k].forEach((g, j) => {
        const q = new THREE.InstancedMesh(g, mats[k[0]][j], e.length);
        e.forEach((a, i) => {
          q.setMatrixAt(i, M.compose(new V(a[0], a[1], a[2]), Q.setFromAxisAngle(Y, a[3]), new V(a[4], a[5], a[4])));
          q.setColorAt(i, C.setRGB(a[6], a[6], a[6] * 0.96));
        });
        q.castShadow = q.receiveShadow = true;
        q.computeBoundingSphere();
        G.add(q);
      }),
    );
}
