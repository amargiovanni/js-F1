// Incidenti veri, solo in simulazione: pezzi che volano, detriti, fumo, safety car, box
import * as THREE from 'three';
import { $, opt, snd, app } from './state.js';
import { emit } from './effects.js';
import { gapTo, show, toast } from './race.js';
import { radio } from './challenge.js';
import { noteCrash } from './replay.js';

const SC_TIME = 32,
  SC_SPEED = 30,
  PENALTY = 5;
let root = null,
  scCar = null,
  debris = [],
  shardGeo = null,
  shardMats = [],
  deadAt = 0;

function stage() {
  if (root) return root;
  root = new THREE.Group();
  app.scene.add(root);
  shardGeo = [new THREE.TetrahedronGeometry(0.09), new THREE.BoxGeometry(0.22, 0.02, 0.11), new THREE.BoxGeometry(0.07, 0.03, 0.3)];
  shardMats = [0x17181b, 0x17181b, 0xc4101f, 0xf3f2ee].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.2 }));
  return root;
}

export function resetCrash() {
  app.sc = null;
  app.G.penalty = 0;
  app.G.pit = 0;
  deadAt = 0;
  if (scCar) scCar.visible = false;
  clearDebris();
  for (const r of app.rivals || []) {
    r.broken = r.out = false;
    r.m.fwg.visible = true;
  }
  if (app.view) for (const w of app.view.wheels) ((w.st.visible = true), (w.st.rotation.z = 0));
  $('flag').hidden = true;
}
function clearDebris() {
  for (const d of debris) root.remove(d.mesh);
  debris = [];
}

// ------- detriti: volano con la velocità dell'auto, rimbalzano sull'asfalto e restano lì
function launch(mesh, vel, spread, big = false) {
  const v = vel.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.55 + 1.5, (Math.random() - 0.5) * spread));
  stage().add(mesh);
  debris.push({
    mesh,
    v,
    spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(big ? 9 : 24),
    big,
    rest: false,
    hint: null,
    used: false,
  });
  if (debris.length > 160) root.remove(debris.shift().mesh);
}
function detach(obj, vel, spread) {
  obj.updateWorldMatrix(true, true);
  // il centro del pezzo, perché ruoti su se stesso e non intorno all'auto
  const centre = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()),
    piece = obj.clone(true),
    pivot = new THREE.Group();
  obj.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
  piece.position.sub(centre);
  piece.visible = true;
  pivot.position.copy(centre);
  pivot.add(piece);
  launch(pivot, vel, spread, true);
  obj.visible = false;
}
function shards(x, y, z, vel, n) {
  stage();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(shardGeo[i % 3], shardMats[i % 4]);
    m.position.set(x + Math.random() - 0.5, y + Math.random() * 0.4, z + Math.random() - 0.5);
    m.scale.setScalar(0.5 + Math.random());
    launch(m, vel, 9);
  }
}
const tmp = {};
function debrisStep(dt) {
  for (const d of debris) {
    if (d.rest) continue;
    const m = d.mesh;
    d.v.y -= 9.81 * dt;
    d.v.multiplyScalar(1 - 0.25 * dt);
    m.position.addScaledVector(d.v, dt);
    m.rotation.x += d.spin.x * dt;
    m.rotation.y += d.spin.y * dt;
    m.rotation.z += d.spin.z * dt;
    const q = app.tr.project(m.position.x, m.position.z, d.hint, tmp);
    d.hint = q.hint;
    const floor = q.y + (d.big ? 0.14 : 0.03),
      side = q.e > 0 ? 1 : 0,
      lim = app.tr.wall[side][q.hint] - 0.15;
    if (Math.abs(q.e) > lim) {
      // rimbalzo sul guard rail
      const over = q.e - Math.sign(q.e) * lim,
        nx = -q.tz,
        nz = q.tx,
        vn = d.v.x * nx + d.v.z * nz;
      m.position.x -= nx * over;
      m.position.z -= nz * over;
      d.v.x -= 1.4 * vn * nx;
      d.v.z -= 1.4 * vn * nz;
    }
    if (m.position.y < floor) {
      m.position.y = floor;
      d.v.y = Math.abs(d.v.y) * 0.32;
      d.v.x *= 0.8;
      d.v.z *= 0.8;
      d.spin.multiplyScalar(0.72);
      if (d.v.length() < 0.8) d.rest = true;
    }
  }
}

// ------- safety car
function buildSafetyCar() {
  const g = new THREE.Group(),
    paint = new THREE.MeshPhysicalMaterial({ color: '#c3c8ce', metalness: 0.75, roughness: 0.28, clearcoat: 1 }),
    glass = new THREE.MeshPhysicalMaterial({ color: '#0b1117', metalness: 0.4, roughness: 0.08 }),
    black = new THREE.MeshStandardMaterial({ color: '#0e0f11', roughness: 0.8 });
  const side = (/** @type {number[][]} */ pts, /** @type {number} */ width, /** @type {THREE.Material} */ mat, bevel = 0.09) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.quadraticCurveTo(pts[i][0], pts[i][1], pts[i][2], pts[i][3]);
    const geo = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
    geo.translate(0, 0, -(width - 2 * bevel) / 2);
    geo.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  // profilo laterale: x = avanti, y = altezza
  side(
    [
      [-2.2, 0.34],
      [-2.32, 0.6, -2.18, 0.86],
      [-1.7, 0.98, -0.9, 0.95],
      [0.4, 0.93, 1.0, 0.84],
      [2.0, 0.7, 2.3, 0.46],
      [2.34, 0.3, 2.1, 0.26],
      [0, 0.24, -2.2, 0.34],
    ],
    1.96,
    paint,
  );
  side(
    [
      [-1.45, 0.92],
      [-0.9, 1.3, -0.35, 1.33],
      [0.25, 1.32, 0.95, 0.86],
      [0, 0.9, -1.45, 0.92],
    ],
    1.52,
    glass,
    0.06,
  );
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 24).rotateZ(Math.PI / 2),
    hub = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 16).rotateZ(Math.PI / 2);
  for (const x of [-0.9, 0.9])
    for (const z of [-1.45, 1.45]) {
      const tyre = new THREE.Mesh(wheel, black),
        rim = new THREE.Mesh(hub, paint);
      tyre.position.set(x, 0.34, z);
      rim.position.set(x, 0.34, z);
      g.add(tyre, rim);
    }
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 96;
  const c = label.getContext('2d');
  c.fillStyle = '#c4101f';
  c.fillRect(0, 0, 512, 96);
  c.fillStyle = '#fff';
  c.font = 'italic 800 64px "Saira Condensed", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('SAFETY CAR', 256, 52);
  const tex = new THREE.CanvasTexture(label);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.MeshBasicMaterial({ map: tex });
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.34), sign);
    m.position.set(s * 0.985, 0.66, -0.15);
    m.rotation.y = (s * Math.PI) / 2;
    g.add(m);
  }
  g.userData.lamps = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.24), new THREE.MeshBasicMaterial({ color: '#5a3a00' }));
    m.position.set(s * 0.25, 1.39, -0.25);
    g.add(m);
    return m;
  });
  return g;
}
export function deploySafetyCar() {
  if (app.sc || opt.mode !== 'race' || app.G.st !== 'race') return;
  const lead = Math.max(app.G.prog, ...app.rivals.map((r) => r.prog));
  app.sc = { prog: lead + 60, s: app.tr.mod(lead + 60), v: SC_SPEED, t: 0, e: 0, sides: new Map() };
  if (!scCar) app.scene.add((scCar = buildSafetyCar()));
  scCar.visible = true;
  $('flag').hidden = false;
  snd.pop();
  radio('Direzione gara', 'Safety car in pista. Niente sorpassi, detriti sul tracciato.');
}
function safetyCarStep(dt) {
  const sc = app.sc;
  sc.t += dt;
  sc.prog += sc.v * dt;
  sc.s = app.tr.mod(sc.prog);
  sc.e = app.tr.lerp(app.tr.off, sc.s);
  const p = app.tr.at(sc.s, sc.e);
  scCar.position.set(p.x, p.y, p.z);
  scCar.rotation.set(-Math.atan(p.slope || 0), Math.atan2(p.tx, p.tz), 0, 'YXZ');
  scCar.userData.lamps.forEach((m, i) => m.material.color.set(Math.floor(sc.t * 4) % 2 === i ? '#ffb000' : '#3a2600').multiplyScalar(Math.floor(sc.t * 4) % 2 === i ? 5 : 1));
  // sorpassi vietati: chi era davanti deve restarci
  for (const q of [sc, ...app.rivals.filter((r) => !r.out)]) {
    const ahead = q === sc ? gapTo(q.s, app.player.s) : q.prog - app.G.prog;
    const was = sc.sides.get(q);
    if (ahead > 2 && was !== 'passed') sc.sides.set(q, 'ahead');
    else if (ahead < -4 && was === 'ahead') {
      sc.sides.set(q, 'passed');
      app.G.penalty += PENALTY;
      radio('Direzione gara', `Sorpasso in regime di safety car: ${PENALTY} secondi di penalità.`);
    }
  }
  if (sc.t > SC_TIME) {
    app.sc = null;
    scCar.visible = false;
    $('flag').hidden = true;
    clearDebris();
    for (const r of app.rivals) if (r.out) r.m.root.visible = false;
    radio('Direzione gara', 'La safety car rientra. Bandiera verde.');
  }
}

// ------- cosa succede al giocatore
const speedOf = () => {
  const p = app.player,
    S = Math.sin(p.psi),
    C = Math.cos(p.psi);
  return new THREE.Vector3(S * p.u - C * p.v, 0, C * p.u + S * p.v).multiplyScalar(0.75);
};
const corner = (x, z) => {
  const p = app.player,
    S = Math.sin(p.psi),
    C = Math.cos(p.psi);
  return new THREE.Vector3(p.x + S * z - C * x, p.y + 0.35, p.z + C * z + S * x); // x a destra
};
/** I pezzi che volano, senza conseguenze sulla gara: serve anche al replay. */
function burst(ev) {
  shards(ev.at.x, ev.at.y, ev.at.z, ev.vel, ev.count);
  app.shake = 1;
  if (ev.part) detach(ev.part === 'wheel' ? app.view.wheels[ev.wheel].st : ev.part === 'wing' ? app.view.fwg : app.rivals[ev.rival].m.fwg, ev.vel, ev.part === 'wheel' ? 9 : 6);
}
function happen(ev) {
  burst(ev);
  noteCrash(ev);
}
export const crashReplay = {
  /** Mette da parte pezzi e parti visibili prima di un replay. */
  save() {
    const kept = {
      debris,
      parts: [app.view.fwg, ...app.view.wheels.map((w) => w.st), ...app.rivals.map((r) => r.m.fwg)].map((o) => [o, o.visible]),
    };
    for (const d of debris) root.remove(d.mesh);
    debris = [];
    return kept;
  },
  /** Ritorna esattamente alla scena di prima: niente pezzi rilanciati, niente forature dal passato. */
  restore(kept) {
    clearDebris();
    debris = kept.debris;
    for (const d of debris) stage().add(d.mesh);
    for (const [o, v] of kept.parts) o.visible = v;
  },
  /** Rimette la scena com'era all'istante t. */
  reset(list, t) {
    clearDebris();
    app.view.fwg.visible = true;
    for (const w of app.view.wheels) w.st.visible = true;
    for (const ev of list) if (ev.t < t) burst(ev);
  },
  play(list, from, to) {
    for (const ev of list) if (ev.t >= from && ev.t < to) burst(ev);
  },
};
function breakPlayer(ev) {
  const p = app.player,
    wheel = p.bent > 0 ? 1 : 0;
  happen({
    at: corner(ev.side * 0.8, ev.type === 'flat' ? -1.6 : 1.9),
    vel: speedOf(),
    count: ev.type === 'dead' ? 60 : 26,
    part: ev.type === 'wing' ? 'wing' : ev.type === 'dead' ? 'wheel' : null,
    wheel,
  });
  if (ev.type === 'wing') {
    radio('Ingegnere', 'Ala anteriore persa. Sottosterzo: frena prima.');
  } else if (ev.type === 'susp') radio('Ingegnere', `Sospensione piegata: la macchina tira a ${p.bent > 0 ? 'destra' : 'sinistra'}.`);
  else if (ev.type === 'flat') radio('Ingegnere', 'Gomma posteriore a terra. Piano, e torna ai box.');
  else {
    deadAt = 2.6;
    radio('Ingegnere', 'Stai bene? La macchina è distrutta.');
  }
  deploySafetyCar();
}
/** Un avversario colpito forte perde l'ala, e più forte ancora si ritira. */
export function hitRival(r, vn) {
  if (opt.assist || r.out || vn < 5) return;
  const a = app.tr.at(r.s, r.e),
    vel = new THREE.Vector3(a.tx, 0, a.tz).multiplyScalar(r.v * 0.75);
  if (!r.broken) {
    r.broken = true;
    r.sk *= 0.9;
    happen({ at: new THREE.Vector3(a.x, a.y + 0.3, a.z), vel, count: 24, part: 'rivalWing', rival: app.rivals.indexOf(r) });
    toast(`${r.t.n} perde l’ala`);
    deploySafetyCar();
  }
  if (vn > 9) {
    r.out = true;
    r.v = 0;
    radio('Direzione gara', `${r.t.n} è fuori gara.`);
    deploySafetyCar();
  }
}

/** Riparazione ai box in simulazione: auto ferma per qualche secondo. */
export function pitRepair(seconds = 6) {
  app.G.pit = seconds;
  for (const w of app.view.wheels) ((w.st.visible = true), (w.st.rotation.z = 0));
  app.view.fwg.visible = true;
  toast(`Riparazione ai box: ${seconds} secondi`);
}

// ------- fumo e scintille dall'auto danneggiata
function smoke(x, y, z, dark, size, life) {
  const c = dark ? 0.09 : 0.62;
  emit(
    x + (Math.random() - 0.5) * 0.4,
    y,
    z + (Math.random() - 0.5) * 0.4,
    (Math.random() - 0.5) * 1.2,
    1 + Math.random() * 1.4,
    (Math.random() - 0.5) * 1.2,
    life,
    size,
    c,
    c,
    c,
    dark ? 0.55 : 0.28,
    -0.4,
    2.4,
  );
}
function damageFx() {
  const p = app.player;
  if (p.dead) {
    const a = corner(0, -1.3);
    smoke(a.x, a.y, a.z, true, 0.9, 2.2);
    if (Math.random() < 0.5) emit(a.x, a.y - 0.1, a.z, 0, 1.6, 0, 0.35, 0.5, 5, 1.6, 0.2, 0.85, -1, -0.6);
  } else if (!p.wing || p.bent) {
    const a = corner(p.bent * 0.6, 1.4);
    if (Math.random() < 0.2) smoke(a.x, a.y, a.z, false, 0.4, 0.9);
  }
  if (p.flat >= 0 && p.u > 12 && Math.random() < 0.6) {
    const a = corner(p.flat === 3 ? 0.8 : -0.8, -1.6);
    emit(a.x, a.y - 0.3, a.z, (Math.random() - 0.5) * 4, Math.random() * 2.5, (Math.random() - 0.5) * 4, 0.3, 0.035, 7, 3.2, 0.9, 1, 9.8);
  }
  for (const r of app.rivals) if (r.out && r.m.root.visible && Math.random() < 0.5) smoke(r.m.root.position.x, r.m.root.position.y + 0.6, r.m.root.position.z, true, 0.8, 2);
}

export function crashStep(dt) {
  const p = app.player;
  for (const ev of p.events.splice(0)) breakPlayer(ev);
  if (!opt.assist) {
    // ruote piegate o a terra si vedono
    app.view.wheels.forEach((w, i) => {
      w.st.rotation.z = p.bent && i === (p.bent > 0 ? 1 : 0) ? p.bent * 0.14 : 0;
      if (i === p.flat) w.st.position.y -= 0.06;
    });
    damageFx();
    // passare sopra un pezzo grosso fora una gomma
    if (p.flat < 0 && p.u > 20)
      for (const d of debris)
        if (d.big && d.rest && !d.used && Math.hypot(d.mesh.position.x - p.x, d.mesh.position.z - p.z) < 1.1) {
          d.used = true;
          p.flat = 0;
          radio('Ingegnere', 'Sei passato sui detriti: foratura all’anteriore.');
        }
  }
  debrisStep(dt);
  if (app.sc) safetyCarStep(dt);
  if (deadAt > 0 && (deadAt -= dt) <= 0 && app.G.st === 'race') {
    app.G.st = 'end';
    $('res').textContent = 'Gara finita';
    $('resb').textContent = 'Macchina distrutta. In simulazione il guard rail non perdona.';
    $('list').replaceChildren();
    $('extra').textContent = '';
    $('next').hidden = true;
    $('rematch').textContent = 'Riprova';
    show('end');
  }
}
/** Nel replay si muovono solo pezzi e fumo: niente gara, niente safety car. */
export function crashVisualStep(dt) {
  if (!opt.assist) damageFx();
  debrisStep(dt);
}
export const debrisCount = () => debris.length;
