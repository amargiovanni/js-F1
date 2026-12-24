// Avvio e ciclo di gioco
import { loadCar, makeCar, makeCockpit } from './car.js';
import { loadPhotos } from './tex.js';
import { loadTree } from './nature.js';
import * as THREE from 'three';
import { sky, buildWorld } from './world.js';
import { Track } from './track.js';
import { Car, P, drive } from './physics.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { initMenu } from './menu.js';
import { $, Q, TEAMS, cl, fmt, lerp, opt, snd, store, tvs, app } from './state.js';
import { AO, probe, quality, size, step, guardBloom } from './post.js';
import { camera, tvCam } from './camera.js';
import { effects, mkFx, runParts } from './effects.js';
import { finish, lapLogic, pause, runRivals, slip, start, toMenu, toast } from './race.js';
import { input, keys, nextCam, pads, toggleMute, touch } from './input.js';
import { pose } from './pose.js';
import { hud, sound } from './hud.js';
import { applyGarage, paintGarage } from './garage.js';
import { warmup } from './warmup.js';
import { crashStep, debrisCount, hitRival } from './crash.js';
import { paintCorners, pickCorner } from './corners.js';
import { CORNERS } from './logic.js';
import { createLeague, dailyState, dropGhost, forgetMe, ghostStep, joinLeague, leaveLeague, openLinks, paintOnline, shareGhost, shareLeague, startDaily } from './online.js';
import { clipFrame, closeClip, closeReplay, openReplay, record, recording, replayCamera, replayFrames, replaySlow, replayState, replayTick, startClip } from './replay.js';
import { challengeStep, state as challenge } from './challenge.js';

/** @type {(q: string) => NodeListOf<any>} */
const $$ = (q) => document.querySelectorAll(q);
export async function boot() {
  const as = Promise.all([loadCar('tex/car.json'), loadPhotos(), loadTree()]);
  as.catch(() => {});
  snd.load();
  await step(0.03, 'Scarico la mappa di Monte Carlo');
  const res = await fetch('world.json');
  if (!res.ok) throw new Error('mappa non disponibile');
  const rd = res.body.getReader(),
    ch = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    ch.push(value);
    got += value.length;
    $('bar').style.transform = `scaleX(${0.03 + Math.min(1, got / 1010000) * 0.2})`;
  }
  app.W = JSON.parse(await new Blob(ch).text());
  await Promise.race([document.fonts.load('italic 800 40px "Saira Condensed"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  app.R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' });
  app.R.toneMapping = THREE.ACESFilmicToneMapping;
  app.R.shadowMap.enabled = true;
  app.R.shadowMap.type = THREE.PCFSoftShadowMap;
  app.R.info.autoReset = false;
  app.scene = new THREE.Scene();
  app.scene.fog = new THREE.FogExp2('#c3d3df', 0.00021);
  app.cam = new THREE.PerspectiveCamera(60, 1, 0.12, 12000);
  app.scene.add(app.cam);
  await step(0.24, 'Scarico auto e materiali');
  await as;
  await step(0.25, 'Accendo il sole della Riviera');
  app.env = sky(app.R);
  app.scene.add(app.env.dome);
  app.scene.environment = app.env.env;
  app.sun = new THREE.DirectionalLight('#fff0d6', 3.9);
  app.sun.castShadow = true;
  app.sun.shadow.normalBias = 0.06;
  app.sun.shadow.bias = -0.0002;
  app.sun.shadow.camera.near = 1;
  app.sun.shadow.camera.far = 900;
  app.scene.add(app.sun, app.sun.target);
  app.tr = new Track(app.W);
  tvCam(0);
  app.W.trees = app.W.trees.filter(
    (t) =>
      !tvs.some(
        (c) =>
          Math.hypot(c.p.x - t[0], c.p.z - t[1]) < 11 ||
          [-45, -30, -15, 0, 15, 30, 45].some((d) => {
            const q = app.tr.at(c.s + d),
              X = q.x - c.p.x,
              Z = q.z - c.p.z,
              u = cl(((t[0] - c.p.x) * X + (t[1] - c.p.z) * Z) / (X * X + Z * Z), 0, 1);
            return Math.hypot(c.p.x + X * u - t[0], c.p.z + Z * u - t[1]) < 3.4;
          }),
      ),
  );
  app.world = await buildWorld(app.scene, app.tr, app.W, step);
  await step(0.78, 'Porto le auto in griglia');
  app.player = new Car(app.tr);
  applyGarage();
  app.view = makeCar(TEAMS[0], TEAMS[0].id, true);
  app.scene.add(app.view.root);
  app.cockpit = makeCockpit();
  app.view.body.add(app.cockpit.g);
  app.cockpit.g.visible = false;
  TEAMS.slice(1).forEach((t, i) => {
    const m = makeCar(t, t.id);
    app.scene.add(m.root);
    app.rivals.push({ t, m, i, s: 0, e: 0, v: 0, dev: 0, prog: 0, ax: 0, rpm: 9000, gear: 1, wf: 0, psi: null, dv: 0, lat: 0 });
  });
  app.prof = [0.7, 0.79, 0.87].map((g) => app.tr.profile(P, g));
  app.bot = app.tr.profile(P, 0.84);
  mkFx();
  app.comp = new EffectComposer(
    app.R,
    new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q[opt.q].aa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }),
  );
  app.comp.addPass(new RenderPass(app.scene, app.cam));
  app.ao = new AO();
  app.comp.addPass(app.ao);
  app.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.6);
  guardBloom(app.bloom);
  app.comp.addPass(app.bloom);
  app.comp.addPass(new OutputPass());
  app.fx = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, k: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.5) }, t: { value: 0 }, hit: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float k,t,hit;uniform vec2 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 d=u-c;float r=length(d*vec2(1.25,1.));float a=k*smoothstep(.16,.78,r);vec3 s=vec3(0.);float j=h(u+t)*.9;for(int i=0;i<10;i++){float q=(float(i)+j)/10.;s+=texture2D(tDiffuse,u-d*a*q).rgb;}s/=10.;
    float l=dot(s,vec3(.2126,.7152,.0722));s=mix(vec3(l),s,1.07);s=mix(s,s*s*(3.-2.*s),.17);s*=1.-.30*smoothstep(.45,1.05,r);s+=(h(u*1.7+t)-.5)*.014;s=mix(s,vec3(.75,.05,.04),hit*smoothstep(.35,.9,r)*.4);gl_FragColor=vec4(s,1.);}`,
  });
  app.comp.addPass(app.fx);
  quality();
  addEventListener('resize', size);
  ui();
  toMenu();
  // le prove automatiche fermano il disegno: niente fotogrammi, quindi niente da scaldare
  const draw = !window.__g.stop;
  if (draw) await warmup();
  await step(1, 'Semaforo verde');
  // la schermata iniziale va via solo quando il primo fotogramma è davvero pronto
  if (draw) {
    tick(1 / 60);
    render();
  }
  $('load').classList.add('off');
  requestAnimationFrame(loop);
}
export function tick(dt) {
  app.T0 += dt;
  pads.poll();
  app.ui_?.tick(dt);
  if (app.G.st === 'grid') {
    app.G.lightsT += dt;
    const n = Math.max(0, Math.min(5, Math.floor(app.G.lightsT - 0.6)));
    app.world.lights.forEach((m, i) => m.forEach((q) => q.color.set(i < n ? '#ff1010' : '#2a0505').multiplyScalar(i < n ? 4 : 1)));
    [...$('lights').children].forEach((e, i) => (e.className = i < n ? 'on' : ''));
    $('lights').hidden = false;
    app.G.ln = n;
    if (app.G.lightsT > 5.6 + app.G.hold) {
      app.G.st = 'race';
      app.G.ln = 0;
      app.world.lights.flat().forEach((m) => m.color.set('#2a0505'));
      $('lights').hidden = true;
      toast('Via!');
      snd.launch();
    }
  } else if (app.G.st !== 'pause') $('lights').hidden = true;
  if (app.G.st === 'replay') replayTick(dt);
  else if (app.G.st !== 'pause') {
    const au = app.G.st === 'menu' || app.G.st === 'end' || app.G.auto;
    if (!au && !window.__g.hold) input(dt);
    app.acc = Math.min(app.acc + dt, 0.1);
    // ai box: l'auto resta ferma finché i meccanici non hanno finito
    if (app.G.pit > 0) {
      app.G.pit -= dt;
      Object.assign(app.player.ctl, { th: 0, br: 1, st: 0, rev: false, boost: false });
    }
    const h = 1 / 240;
    while (app.acc >= h) {
      app.acc -= h;
      if (app.G.st === 'menu') {
        app.player.ctl.th = app.player.ctl.br = 0;
        app.player.ctl.st = Math.sin(app.T0 * 0.7) * 0.25;
      } else if (au && app.G.st !== 'grid') drive(app.player, app.bot);
      if (app.G.st === 'grid' || app.G.st === 'menu') {
        const p = app.player;
        app.G.lim = Math.max(0, (app.G.lim || 0) - h);
        if (p.rpm > 11150) app.G.lim = 0.05;
        p.rpm += app.G.lim ? -15000 * h : (4200 + p.ctl.th * 7300 - p.rpm) * h * 9;
        p.u = p.v = p.r = 0;
        p.thE = p.ctl.th;
        for (const w of p.W) w.w = 0;
        p.delta = p.ctl.st * 0.4;
      } else {
        if (!au && opt.mode === 'race') app.player.tow += (slip() - app.player.tow) * h * 4;
        else app.player.tow = 0;
        app.player.step(h);
      }
      if (app.player.hit > (app.G.hh || 0)) app.G.hh = app.player.hit;
      if (app.player.shifted) app.G.sf = 1;
    }
    app.player.hit = app.G.hh || 0;
    app.G.hh = 0;
    app.player.shifted = app.G.sf;
    app.G.sf = 0;
    if (app.player.hit > 1 && app.G.st === 'race') app.G.clean = false;
    app.G.impact = app.player.hit;
    runRivals(dt);
    lapLogic(dt);
    pose(app.T0, dt);
    effects(dt);
    crashStep(dt);
    if (app.G.st === 'race' || app.G.st === 'grid') record(dt);
    runParts(dt);
    app.world.upd(app.T0);
  }
  ghostStep();
  camera(dt, app.T0);
  if (!$('hud').hidden) hud(dt);
  sound();
}
export function render() {
  app.R.info.reset();
  probe.step();
  if (app.cockpit.g.visible) app.cockpit.reflect(app.R, app.scene, app.view.root);
  app.comp.render();
  clipFrame();
}
export function loop(now) {
  requestAnimationFrame(loop);
  if (window.__g.stop) return;
  const raw = app.last ? now - app.last : 16,
    dt = Math.min(0.05, raw / 1000);
  app.last = now;
  tick(dt);
  render();
  if (app.G.st !== 'pause' && !document.hidden && raw < 400) {
    if (!app.G.clipSize) app.frameT = lerp(app.frameT, raw, 0.04);
    if (++app.fc > 150) {
      app.fc = 60;
      if (app.frameT > 25 && app.adaptive > 0.5) {
        app.adaptive *= 0.85;
        size();
        if (app.adaptive < 0.62 && opt.q) {
          opt.q--;
          quality();
          syncUi();
        }
      }
    }
  }
}
// ------- menu
export const syncUi = () => {
  $('diffs').classList.toggle('off', opt.mode !== 'race');
  $$('[data-o]').forEach((b) => b.setAttribute('aria-pressed', String(JSON.stringify(opt[b.dataset.o]) === b.dataset.v)));
};
export function ui() {
  $$('[data-o]').forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.o;
        opt[k] = JSON.parse(b.dataset.v);
        store.set('opt', opt);
        syncUi();
        if (k === 'q') quality();
        best();
      }),
  );
  const best = () => ($('mybest').textContent = fmt(store.get('best.' + (opt.assist ? 'a' : 'n'), null)));
  best();
  syncUi();
  app.ui_ = initMenu({
    pads,
    state: () => app.G.st,
    back: () => {
      if (app.G.st === 'pause') pause();
      else if (app.G.st === 'replay') $('clip').hidden ? closeReplay() : closeClip();
    },
    onOpen: (id) => (id === 'garage' ? paintGarage() : id === 'corners' ? paintCorners() : id === 'online' && paintOnline()),
  });
  app.G.corner = store.get('corner', 0);
  const go = (/** @type {string} */ id) => {
    if (id === 'resume') return pause();
    if (id === 'play' && opt.mode === 'corner') return app.ui_.open('corners');
    if (opt.mode === 'daily') return app.ui_.open('online');
    start();
  };
  $$('#menu .go, #pause .go, #end .go').forEach((b) => (b.onclick = () => go(b.id)));
  $('gsend').onclick = shareGhost;
  $('dgo').onclick = startDaily;
  $('lcreate').onclick = createLeague;
  $('ljoin').onclick = joinLeague;
  $('lshare').onclick = shareLeague;
  $('lleave').onclick = leaveLeague;
  $('forget').onclick = forgetMe;
  $('rivaloff').onclick = dropGhost;
  openLinks((id) => app.ui_.open(id), syncUi);
  $('next').onclick = () => pickCorner((app.G.corner + 1) % CORNERS.length);
  $$('.home').forEach(
    (b) =>
      (b.onclick = () => {
        snd.pause(false);
        toMenu();
        best();
      }),
  );
  $('mute').onclick = toggleMute;
  $$('.replay').forEach((b) => (b.onclick = openReplay));
  $('rcam').onclick = replayCamera;
  $('rslow').onclick = replaySlow;
  $('rclip').onclick = startClip;
  $('rexit').onclick = closeReplay;
  $('clipclose').onclick = closeClip;
  $('again').onclick = () => {
    snd.pause(false);
    start();
  };
  $('full').onclick = () => {
    const d = document;
    d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.().catch(() => {});
  };
  const sp = $('steer'),
    kn = $('knob');
  let sx = null,
    sid;
  const mv = (/** @type {PointerEvent} */ e) => {
    if (e.pointerId !== sid) return;
    e.preventDefault();
    const w = sp.clientWidth * 0.4,
      d = cl((e.clientX - sx) / w, -1, 1);
    if (Math.abs((e.clientX - sx) / w) > 1.15) sx = e.clientX - Math.sign(d) * w * 1.15;
    touch.st = Math.sign(d) * Math.abs(d) ** 1.35 || 1e-6;
    kn.style.transform = `translate(${d * w}px)`;
  };
  sp.addEventListener('pointerdown', (e) => {
    sid = e.pointerId;
    sx = e.clientX;
    try {
      sp.setPointerCapture(sid);
    } catch {}
    sp.classList.add('on');
    mv(e);
  });
  sp.addEventListener('pointermove', (e) => sid != null && mv(e));
  for (const n of ['pointerup', 'pointercancel'])
    sp.addEventListener(n, (/** @type {any} */ e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      touch.st = 0;
      kn.style.transform = '';
      sp.classList.remove('on');
    });
  const pd = $('pedals'),
    on = new Map(),
    upd = () => {
      for (const k of ['up', 'dn', 'ers']) {
        const v = [...on.values()].includes(k);
        touch[k] = v ? 1 : 0;
        pd.querySelector(`[data-p=${k}]`).classList.toggle('on', v);
      }
      if (touch.ers) touch.up = 1;
    },
    hitP = (e) => {
      let b = null,
        bd = 1e9;
      for (const q of pd.children) {
        const r = q.getBoundingClientRect(),
          d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
        if (d < bd) {
          bd = d;
          b = q.dataset.p;
        }
      }
      on.set(e.pointerId, b);
      upd();
    };
  pd.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      pd.setPointerCapture(e.pointerId);
    } catch {}
    hitP(e);
  });
  pd.addEventListener('pointermove', (e) => on.has(e.pointerId) && hitP(e));
  for (const n of ['pointerup', 'pointercancel'])
    pd.addEventListener(n, (/** @type {any} */ e) => {
      on.delete(e.pointerId);
      upd();
    });
  for (const q of [sp, pd]) q.addEventListener('contextmenu', (e) => e.preventDefault());
  $('gl').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    opt.q = 0;
    store.set('opt', opt);
    $('load').classList.remove('off');
    $('msg').textContent = 'La scheda grafica ha esaurito la memoria. Ricarica la pagina: ripartirà con la grafica Leggera.';
  });
  $('leds').innerHTML = '<i></i>'.repeat(15);
  $$('[data-t]').forEach((b) => {
    const k = b.dataset.t,
      f = (v) => (e) => {
        e.preventDefault();
        if (k === 'cam') {
          v && nextCam();
          return;
        }
        if (k === 'pz') {
          v && pause();
          return;
        }
      };
    b.addEventListener('pointerdown', (e) => {
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      f(1)(e);
    });
    for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, f(0));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
window.__g = {
  get ao() {
    return app.ao;
  },
  get fx() {
    return app.fx;
  },
  get view() {
    return app.view;
  },
  get cockpit() {
    return app.cockpit;
  },
  G: app.G,
  opt,
  tick,
  render,
  get p() {
    return app.player;
  },
  get R() {
    return app.R;
  },
  get rivals() {
    return app.rivals;
  },
  get tr() {
    return app.tr;
  },
  get scene() {
    return app.scene;
  },
  get cam() {
    return app.cam;
  },
  start,
  finish,
  toMenu,
  pads,
  // appigli per le prove automatiche
  corners: CORNERS,
  trial: pickCorner,
  autodrive: () => {
    window.__g.hold = true;
    drive(app.player, app.bot);
  },
  lapStep: (dt) => challengeStep(dt, 0),
  nemesis: () => challengeStep(1 / 60, 0),
  challenge,
  dailyState,
  openReplay,
  closeReplay,
  startClip,
  replayFrames,
  replayState,
  recording,
  debrisCount,
  hitRival,
  get sc() {
    return app.sc;
  },
  get menu() {
    return app.ui_;
  },
  setCam: (i) => {
    app.G.fly = 1;
    $('hud').style.opacity = '1';
    app.camMode = i;
    app.snap = true;
  },
  snap: () => (app.snap = true),
  keys,
  bot: () => app.bot,
  quality,
};
boot().catch((e) => {
  console.error(e);
  $('msg').textContent = 'Non riesco ad avviare il 3D: ' + e.message + '. Serve un browser con WebGL 2 e accelerazione grafica attiva.';
});
