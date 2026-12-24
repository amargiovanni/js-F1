import * as THREE from 'three';
import { Geo } from './world.js';
import * as T from './tex.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), col = s => new THREE.Color(s);
// interpola sezioni {z, ...} con Catmull-Rom monotona semplice
function interp(S, n) {
  const out = [], K = Object.keys(S[0]);
  for (let i = 0; i <= n; i++) { const f = i / n * (S.length - 1), a = Math.min(S.length - 2, Math.floor(f)), t = f - a, o = {}; const p = q => S[Math.max(0, Math.min(S.length - 1, q))];
    for (const k of K) { const p0 = p(a - 1)[k], p1 = p(a)[k], p2 = p(a + 1)[k], p3 = p(a + 2)[k]; let m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2; if ((p2 - p1) * m1 <= 0) m1 = 0; if ((p2 - p1) * m2 <= 0) m2 = 0; const L = 3 * Math.abs(p2 - p1); m1 = Math.max(-L, Math.min(L, m1)); m2 = Math.max(-L, Math.min(L, m2)); const t2 = t * t, t3 = t2 * t; o[k] = (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2; } out.push(o); }
  return out;
}
function loft(g, S, n, m, paint, dip) {
  const R = interp(S, n), b = g.p.length / 3;
  R.forEach((s, i) => { for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = 2 / s.n; let x = Math.sign(c) * Math.abs(c) ** e * s.w, y = (s.y0 + s.y1) / 2 + Math.sign(q) * Math.abs(q) ** e * (s.y1 - s.y0) / 2; let k = paint(x, y, s.z, s); if (dip) { const d = dip(x, y, s.z, s); if (d) { y = d; k = col('#08090a'); } } g.v((s.x || 0) + x, y, s.z, j / m, i / n, k); } });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b + i * (m + 1) + j; g.quad(a, a + 1, a + m + 2, a + m + 1); }
  for (const [i, f] of [[0, 1], [n, 0]]) { const s = R[i], c = g.v(s.x || 0, (s.y0 + s.y1) / 2, s.z, .5, .5, paint(0, 0, s.z, s)); for (let j = 0; j < m; j++) { const a = b + i * (m + 1) + j; f ? g.tri(c, a + 1, a) : g.tri(c, a, a + 1); } }
}
export const carMats = () => mats(), paints = [];
// Carrozzeria: "F1 2022 concept car" di The_3D_Dude (CC BY 4.0), adattata da tools/build_car.mjs
const CAR = {};
export async function loadCar(url) {
  const b64 = atob((await (await fetch(url)).json()).glb), by = new Uint8Array(b64.length); for (let i = 0; i < by.length; i++) by[i] = b64.charCodeAt(i); const g = await new GLTFLoader().parseAsync(by.buffer, ''); g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; const s = o.geometry, n = s.attributes.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(o.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(N).normalize().toArray(q, i * 3); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(q, 3)); b.setAttribute('msk', s.attributes.color); b.setIndex(s.index); CAR[o.name || o.parent.name] = b; });
}
// Livrea dipinta su tre viste (fianco destro, sinistro, dall'alto) e proiettata sull'auto: z da -2.4 a 3.2
function livery(L, num, px) {
  const Z0 = -2.4, ZL = 5.6, U = px / ZL, H = Math.round(4.2 * U), sp = ['Volta', 'Marea', 'Lustro', 'Kestrel', 'Azurline'][num % 5], lum = c => { c = col(c); return c.r * .3 + c.g * .59 + c.b * .11; }, on = c => lum(c) > .3 ? '#14181d' : '#f6f5f0';
  return T.tex(T.canvas(px, H, x => { const F = (t, X, Y, h, c, w = 9, st = 'italic 800') => { x.fillStyle = c; x.font = `${st} ${h}px "Saira Condensed",Arial Narrow,Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y, w); };
    for (const right of [1, 0]) { x.save(); if (!right) x.translate(0, 1.1 * U); const X = z => (right ? z - Z0 : ZL - (z - Z0)) * U, Y = y => (1.08 - y) * U, poly = (c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach(([z, y], i) => i ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y))); x.fill(); }; x.beginPath(); x.rect(0, 0, px, 1.1 * U); x.clip();
      x.fillStyle = L.a; x.fillRect(0, 0, px, 1.1 * U); poly(L.b, [3.2, 0], [3.2, .5], [2.45, .5], [1.9, 0]); poly(L.b, [.95, 0], [.95, .30], [-.2, .335], [-1.4, .47], [-2.0, .72], [-2.4, .8], [-2.4, 0]); poly(L.c, [.95, .315], [.95, .335], [-.2, .37], [-1.4, .515], [-1.95, .78], [-1.86, .78], [-1.4, .545], [-.2, .39]); poly(L.b, [-1.93, 1.1], [-2.4, 1.1], [-2.4, .62], [-1.93, .62]);
      F(sp, X(-.28), Y(.475), .185 * U, on(L.a), 1.25 * U); F('Bora Tyres', X(-.05), Y(.225), .085 * U, on(L.b), .8 * U); F(num, X(-.98), Y(.645), .17 * U, L.n || (lum(L.a) > .3 ? L.b : L.c), .4 * U, 'italic 900'); F('Riviera Ore', X(1.62), Y(.46), .075 * U, on(L.a), .5 * U); F('Marea', X(-2.14), Y(.80), .085 * U, on(L.b), .28 * U);
      x.strokeStyle = 'rgba(8,10,14,.5)'; x.lineWidth = Math.max(1, U * .004); const ln = (...p) => { x.beginPath(); p.forEach(([z, y], i) => i ? x.lineTo(X(z), Y(y)) : x.moveTo(X(z), Y(y))); x.stroke(); }; ln([2.33, 0], [2.33, .6]); ln([1.22, .1], [1.22, .7]); ln([-.42, .2], [-.36, 1.1]); ln([-1.5, .2], [-1.55, 1]); ln([-.4, .62], [-1.52, .60]); x.fillStyle = 'rgba(8,10,14,.55)'; for (let i = 0; i < 16; i++) for (const q of [[-.45 - i * .068, .60], [1.24, .12 + i * .035], [2.35, .1 + i * .03]]) { x.beginPath(); x.arc(X(q[0]), Y(q[1]), U * .005, 0, 7); x.fill(); }
      x.restore(); }
    x.save(); x.translate(0, 2.2 * U); const X = z => (z - Z0) * U, Y = l => (1 - l) * U, R = (c, z0, z1, a, b) => { x.fillStyle = c; x.fillRect(X(z0), Y(b), (z1 - z0) * U, (b - a) * U); }; R(L.a, -2.4, 3.2, -1, 1); R(L.b, 2.3, 3.2, -1, 1); x.fillStyle = L.b; x.beginPath(); x.moveTo(X(2.32), Y(.2)); x.lineTo(X(1.0), Y(.06)); x.lineTo(X(1.0), Y(-.06)); x.lineTo(X(2.32), Y(-.2)); x.fill(); R(L.c, 1.0, 2.6, -.018, .018); R(L.b, -2.4, -1.86, -1, 1); R(L.c, -1.9, -.9, -.03, .03);
    for (const l of [.62, -.62]) { x.save(); x.translate(X(2.52), Y(l)); x.rotate(-Math.PI / 2); F('Azurline', 0, 0, .11 * U, on(L.b), .5 * U); x.restore(); } x.save(); x.translate(X(-2.12), Y(0)); x.rotate(-Math.PI / 2); F(sp.toUpperCase(), 0, 0, .20 * U, on(L.b), .86 * U); x.restore(); x.save(); x.translate(X(1.96), Y(0)); x.rotate(-Math.PI / 2); F(num, 0, 0, .2 * U, on(L.b), .25 * U, 'italic 900'); x.restore();
    x.strokeStyle = 'rgba(8,10,14,.5)'; x.lineWidth = Math.max(1, U * .004); for (const z of [2.33, 1.22, -.42]) { x.beginPath(); x.moveTo(X(z), Y(.5)); x.lineTo(X(z), Y(-.5)); x.stroke(); } x.restore(); }), true, false);
}
export const inn = { value: 0 };   // 1 = visuale abitacolo: toglie la chiusura interna del modello
function paint(tx, weave, me) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .36, metalness: .12, clearcoat: 1, clearcoatRoughness: .05, side: 2, envMapIntensity: 1 }); m.customProgramCacheKey = () => 'car' + !!me; m.onBeforeCompile = s => { s.uniforms.lv = { value: tx }; s.uniforms.wv = { value: weave }; s.uniforms.inn = inn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 msk;varying vec4 mk;varying vec3 lp,ln;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmk=msk;lp=position;ln=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 mk;varying vec3 lp,ln;uniform sampler2D lv,wv;uniform float inn;float cb;').replace('#include <map_fragment>', `vec3 an=abs(ln);float up=step(an.x*.95,max(an.y,an.z*.8)),lu=(lp.z+2.4)/5.6,sy=(1.08-lp.y)/4.2;vec2 su=(lp.z<-1.8?ln.x:lp.x)<0.?vec2(lu,1.-sy):vec2(1.-lu,1.-sy-1.1/4.2);vec3 L=texture2D(lv,mix(su,vec2(lu,1.-(3.2-lp.x*(ln.y<0.&&lp.z<-1.8?-1.:1.))/4.2),up)).rgb;
      cb=step(.5,mk.g);float fl=.135+.05*smoothstep(-.9,-2.,lp.z)+.13*smoothstep(.55,1.05,lp.z);cb=max(cb,step(lp.y,fl)*step(lp.z,1.45));cb=max(cb,step(.755,lp.y)*step(-.30,lp.z)*step(lp.z,1.15));cb=max(cb,step(.55,ln.y)*step(lp.y,.33)*step(lp.z,1.45));vec2 ck=vec2(lp.x/.225,(lp.z-.17)/.40);cb=max(cb,step(dot(ck,ck),1.)*step(.3,lp.y));cb=max(cb,step(.93,lp.y)*step(-.5,lp.z)*step(lp.z,.1));cb=max(cb,step(lp.y,.42)*step(lp.z,-1.86)*step(abs(lp.x),.45));
      vec3 K=texture2D(wv,(an.y>an.x?lp.xz:lp.zy)*9.).rgb*.9;if(!gl_FrontFacing&&abs(lp.x)<.5&&lp.z>-.4&&lp.z<1.2){cb=1.;K*=.5;}${me ? 'if(inn>.5&&dot(ck,ck)<1.&&lp.y>.45&&lp.y<.76)discard;' : ''}diffuseColor.rgb=mix(L,K,cb)*mix(.55,1.,mk.r);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,cb);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=mix(1.,.35,cb);material.clearcoatRoughness=mix(material.clearcoatRoughness,.22,cb);')
      .replace('#include <aomap_fragment>', 'float ao_=mk.r;reflectedLight.indirectDiffuse*=ao_;reflectedLight.indirectSpecular*=ao_*ao_;clearcoatSpecularIndirect*=ao_*ao_;'); };
  paints.push(m); return m;
}
export const RF = .355, RR = .36, ZF = 1.78, ZR = -1.62, TF = .80, TRk = .765;
let shared;
function mats() {
  if (shared) return shared;
  const weave = T.tex(T.canvas(64, 64, x => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const g = (i + j) % 4 < 2 ? 34 : 21; x.fillStyle = `rgb(${g},${g + 1},${g + 3})`; x.fillRect(i * 8, j * 8, 8, 8); } })); weave.repeat.set(14, 14);
  const tyre = c => T.tex(T.canvas(1024, 256, (x, w, h) => { x.fillStyle = '#17181a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${T.rnd() < .5 ? '60,60,62' : '5,5,6'},.25)`; x.fillRect(T.rnd() * w, 90 + T.rnd() * 76, T.rr(3, 16), 1.5); } x.fillStyle = c; x.font = 'italic 800 30px Arial Narrow,Arial'; x.textAlign = 'center'; for (const y of [48, 208]) for (let i = 0; i < 2; i++) { x.save(); x.translate(256 + i * 512, y); if (y > 100) x.scale(1, -1); x.fillText('BORA TYRES', 0, 10); x.restore(); x.fillRect(20 + i * 512, y - 2, 120, 5); x.fillRect(372 + i * 512, y - 2, 120, 5); } }), true, true);
  const S = o => new THREE.MeshStandardMaterial(o);
  return shared = {
    carbon: S({ map: weave, color: '#c8c8cc', roughness: .36, metalness: .35, side: 2 }), black1: S({ color: '#15171a', roughness: .5, metalness: .4 }), black: S({ vertexColors: true, roughness: .55, metalness: .3, side: 2 }),
    tyre: S({ map: tyre('#ffd21c'), roughness: .8 }), rim: S({ color: '#23262b', roughness: .3, metalness: .85, side: 2 }), rim2: S({ color: '#a8adb3', roughness: .3, metalness: .9 }),
    mirror: S({ color: '#dfe6ea', roughness: .02, metalness: 1 }), visor: S({ color: '#10141c', roughness: .05, metalness: .9 }), halo: S({ color: '#1a1c1f', roughness: .4, metalness: .5 }),
    blob: new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(.01, 0, 0) }),
  };
}
function wheelGeos(w, R) {
  const p = [], r0 = R * .66; for (const [x, r] of [[-w / 2 + .02, r0], [-w / 2, r0 + .02], [-w / 2 - .006, R * .84], [-w / 2 + .012, R * .945], [-w / 2 + .04, R * .99], [-w * .2, R], [w * .2, R], [w / 2 - .04, R * .99], [w / 2 - .012, R * .945], [w / 2 + .006, R * .84], [w / 2, r0 + .02], [w / 2 - .02, r0]]) p.push(new THREE.Vector2(r, x));
  const tyre = new THREE.LatheGeometry(p, 56).rotateZ(Math.PI / 2); const uv = tyre.attributes.uv; const vv = [0, .06, .2, .3, .34, .42, .58, .66, .7, .8, .94, 1]; for (let i = 0; i < uv.count; i++) uv.setY(i, vv[i % 12]);
  const g = new Geo(), n = 10, o = w / 2 - .015; // cerchio a razze
  for (const sd of [1, -1]) { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, b = (i + 1) / 40 * 6.2832, q = (r, t, x) => [sd * x, Math.cos(t) * r, Math.sin(t) * r]; g.q(q(r0, a, o), q(r0, b, o), q(r0 * .9, b, o - .02), q(r0 * .9, a, o - .02)); g.q(q(r0 * .9, a, o - .02), q(r0 * .9, b, o - .02), q(r0 * .88, b, o - .12), q(r0 * .88, a, o - .12)); g.q(q(r0 * .9, a, .01), q(r0 * .9, b, .01), q(.0, b, .01), q(.0, a, .01)); }
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, s = .13, q = (r, t, x) => [sd * x, Math.cos(t) * r, Math.sin(t) * r]; g.q(q(.045, a - .5, o - .05), q(.045, a + .5, o - .05), q(r0 * .92, a + s, o - .015), q(r0 * .92, a - s, o - .015)); g.q(q(.045, a + .5, o - .05), q(.045, a + .4, o - .1), q(r0 * .92, a + s * .7, o - .07), q(r0 * .92, a + s, o - .015)); } }
  return { tyre, rim: g.build(), nut: new THREE.CylinderGeometry(.042, .05, .05, 12).rotateZ(Math.PI / 2) };
}
let WG;
export function makeCar(L, num, me) { // L: {a,b,c} colori livrea
  const M = mats(); WG = WG || [wheelGeos(.32, RF), wheelGeos(.40, RR)]; const K = col('#101215'), root = new THREE.Group(), body = new THREE.Group(), bk = new Geo(), fwg = new THREE.Group(), q = me ? 'hi_' : 'lo_', pm = paint(livery(L, num, me ? 2048 : 1024), M.carbon.map, me); root.add(body); body.add(fwg);
  const part = (g, to) => { const m = new THREE.Mesh(g, pm); m.castShadow = m.receiveShadow = true; to.add(m); }; part(CAR[q + 'body'], body); part(CAR[q + 'wing'], fwg);
  // pilota, poggiatesta, spalle, specchi, luce posteriore
  const hc = L.h || L.c, helm = new THREE.Group(), hs = new THREE.Mesh(new THREE.SphereGeometry(.125, 32, 24), new THREE.MeshPhysicalMaterial({ color: hc, roughness: .25, clearcoat: 1 })); hs.scale.set(.93, 1.04, 1.14); const vs = new THREE.Mesh(new THREE.SphereGeometry(.1285, 32, 12, Math.PI * .1, Math.PI * .8, 1.22, .5), M.visor); vs.scale.set(.94, 1.04, 1.14); helm.add(hs, vs); helm.position.set(0, .765, .02); body.add(helm);
  loft(bk, [{ z: -.27, y0: .55, y1: .80, w: .21, n: 4 }, { z: -.19, y0: .55, y1: .79, w: .215, n: 4 }, { z: -.14, y0: .57, y1: .74, w: .20, n: 4 }], 4, 20, () => col('#1b1c1f')); loft(bk, [{ z: .22, y0: .34, y1: .56, w: .17, n: 3 }, { z: -.16, y0: .34, y1: .66, w: .20, n: 3 }], 4, 16, () => col('#4a4d54')); for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.10, .045), M.mirror); m.position.set(s * .385, .705, .762); m.rotation.y = Math.PI + s * .12; body.add(m); }
  for (const s of [1, -1]) for (const [z, w] of [[ZF, .64], [ZR, .56]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .11, 28).rotateZ(Math.PI / 2), M.black1); c.position.set(s * w, .355, z); body.add(c); }
  const bm = new THREE.Mesh(bk.build(), M.black); bm.castShadow = bm.receiveShadow = true; body.add(bm); const rl = new THREE.Mesh(new THREE.BoxGeometry(.07, .11, .02), M.glow.clone()); rl.position.set(0, .375, -2.222); body.add(rl);
  // ruote
  const wheels = []; [[1, ZF, TF, 0], [-1, ZF, TF, 0], [1, ZR, TRk, 1], [-1, ZR, TRk, 1]].forEach(([s, z, t, r]) => { const st = new THREE.Group(), sp = new THREE.Group(), g = WG[r]; st.position.set(s * t, r ? RR : RF, z); const a = new THREE.Mesh(g.tyre, M.tyre), b = new THREE.Mesh(g.rim, M.rim), c = new THREE.Mesh(g.nut, M.rim2); c.position.x = s * (r ? .15 : .11); a.castShadow = true; sp.add(a, b, c); const gl = new THREE.Mesh(new THREE.RingGeometry(.09, .17, 24), new THREE.MeshBasicMaterial({ color: '#000', side: 2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.rotation.y = Math.PI / 2; gl.position.x = s * .03; st.add(sp, gl); root.add(st); wheels.push({ st, sp, gl, s, r }); });
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6).rotateX(-Math.PI / 2), M.blob); bl.position.set(0, .012, .1); root.add(bl);
  return { root, body, wheels, fwg, helm, rl };
}
// volante con display per la visuale abitacolo
export function makeCockpit() {
  const g = new THREE.Group(), M = mats(), c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sh = new THREE.Shape(); sh.moveTo(-.10, .062); sh.lineTo(.10, .062); sh.quadraticCurveTo(.145, .06, .145, .02); sh.lineTo(.14, -.05); sh.quadraticCurveTo(.13, -.085, .10, -.08); sh.lineTo(.075, -.055); sh.lineTo(-.075, -.055); sh.lineTo(-.10, -.08); sh.quadraticCurveTo(-.13, -.085, -.14, -.05); sh.lineTo(-.145, .02); sh.quadraticCurveTo(-.145, .06, -.10, .062);
  const w = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .022, bevelSize: .005, bevelThickness: .005, bevelSegments: 2 }), M.halo), d = new THREE.Mesh(new THREE.PlaneGeometry(.125, .0625), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); d.position.set(0, .014, -.0062); d.rotation.y = Math.PI; g.add(w, d);
  const bt = ['#c5122d', '#1173c7', '#f2c40f', '#2fae62', '#eee', '#ea7a28']; bt.forEach((k, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .01, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: k, roughness: .4 })); b.position.set((i < 3 ? 1 : -1) * .087, .035 - (i % 3) * .026, -.008); g.add(b); });
  const gl = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .85 }); for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(.026, .055, 6, 12), gl); h.position.set(s * .142, -.012, -.004); h.rotation.z = s * .15; const th = new THREE.Mesh(new THREE.CapsuleGeometry(.011, .035, 4, 8), gl); th.position.set(s * .118, .018, -.018); th.rotation.z = s * 1.1; const ar = new THREE.Mesh(new THREE.CapsuleGeometry(.042, .26, 6, 12), new THREE.MeshStandardMaterial({ color: '#5b5f68', roughness: .9 })); ar.position.set(s * .165, -.09, -.17); ar.rotation.set(1.15, 0, s * -.15); g.add(h, th, ar); }
  g.position.set(0, .655, .46); g.rotation.x = .30;
  return { g, draw(gear, kmh, rpm, ers, last) { const x = c.getContext('2d'); x.fillStyle = '#05070a'; x.fillRect(0, 0, 512, 256); const n = Math.round(Math.max(0, (rpm - 7500) / 4300) * 15); for (let i = 0; i < 15; i++) { x.fillStyle = i < n ? (i < 5 ? '#27e06a' : i < 10 ? '#ff3030' : '#4a7dff') : '#1b2026'; x.beginPath(); x.arc(30 + i * 32.3, 24, 11, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 150px Arial'; x.fillText(gear, 256, 150); x.font = '700 58px Arial'; x.fillText(kmh, 100, 110); x.fillStyle = '#ffd21c'; x.fillText(ers + '%', 412, 110); x.fillStyle = '#8fb7c9'; x.font = '600 34px Arial'; x.fillText('km/h', 100, 160); x.fillText('ERS', 412, 160); x.fillText(last, 256, 236); t.needsUpdate = true; } };
}
