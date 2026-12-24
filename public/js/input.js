// Tastiera, gamepad e ingresso di guida
import { Pads } from './pad.js';
import { $, cl, lerp, opt, snd, store, app } from './state.js';
import { pitRepair } from './crash.js';
import { closeClip, closeReplay, replayCamera, replaySlow } from './replay.js';
import { pause, start, toast } from './race.js';

// ------- comandi
export const keys = {},
  touch = {};
export const MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'dn', KeyS: 'dn', ArrowLeft: 'lt', KeyA: 'lt', ArrowRight: 'rt', KeyD: 'rt', Space: 'ers', ShiftLeft: 'ers' };
addEventListener('keydown', (e) => {
  if (MAP[e.code]) {
    if (app.G.st !== 'menu' && app.G.st !== 'end') e.preventDefault();
    keys[MAP[e.code]] = 1;
  }
  if (e.repeat || !app.player) return;
  const live = app.G.st === 'race' || app.G.st === 'grid';
  if (live) {
    if (e.code === 'KeyC') nextCam();
    if (e.code === 'KeyR') respawn();
    if (e.code === 'KeyE' && !opt.auto) app.player.shift(1);
    if (e.code === 'KeyQ' && !opt.auto) app.player.shift(-1);
  }
  if (e.code === 'KeyR' && app.G.st === 'end' && opt.mode === 'corner') start();
  if (app.G.st === 'end' && opt.mode === 'daily' && e.code === 'KeyR') return;
  if (app.G.st === 'replay') {
    // Esc chiude il replay e basta: non deve anche togliere la pausa
    if (e.code === 'Escape') return void ($('clip').hidden ? closeReplay() : closeClip());
    if (e.code === 'KeyC') replayCamera();
    if (e.code === 'KeyV') replaySlow();
  }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
for (const n of ['pointerdown', 'keydown'])
  addEventListener(n, () => {
    if (app.G.st !== 'pause' && snd.ctx?.state === 'suspended') snd.ctx.resume();
  });
// chi parte col gamepad sblocca l'audio al primo tocco
addEventListener('keyup', (e) => {
  if (MAP[e.code]) keys[MAP[e.code]] = 0;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = 0;
  if (app.G.st === 'race') pause(true);
});
export const pads = new Pads(store);
pads.on = (k) => {
  if (k === 'gone') {
    if (app.G.st === 'race' || app.G.st === 'grid') pause(true);
    toast('Gamepad scollegato');
    app.ui_?.hint();
    return;
  }
  if (k === 'new') {
    app.ui_?.setDev(pads.kind === 'wheel' ? 'wheel' : 'pad');
    toast(pads.ready ? pads.name + ' collegato' : pads.name + ': configuralo da Comandi');
    return;
  }
  app.ui_?.setDev(pads.kind === 'wheel' ? 'wheel' : 'pad');
  if (app.G.st === 'race' || app.G.st === 'grid') {
    if (k === 'pz') pause();
    else if (k === 'cam') nextCam();
    else if (k === 'fix') respawn();
    else if (!opt.auto && (k === 'up' || k === 'dn')) app.player.shift(k === 'up' ? 1 : -1);
    return;
  }
  if (k === 'pz' && app.G.st === 'pause' && !app.ui_.sheet()) pause();
  else app.ui_?.nav(k);
};
export function input(dt) {
  const k = (n) => keys[n] || touch[n],
    o = /** @type {any} */ (pads.o || {});
  let st = touch.st ? touch.st : (k('rt') ? 1 : 0) - (k('lt') ? 1 : 0),
    th = k('up') ? 1 : 0,
    br = k('dn') ? 1 : 0,
    ers = k('ers') || o.ers;
  const pad = !!o.act;
  if (pad) {
    if (o.st || !st) st = o.st;
    th = Math.max(th, o.th);
    br = Math.max(br, o.br);
  }
  const analog = !!touch.st || pad;
  app.player.ctl.dig = !pad;
  const v = Math.abs(app.player.u),
    wh = pad && o.wheel,
    up = wh ? 60 : analog ? 14 : lerp(5.5, 2.9, cl(v / 75, 0, 1)),
    dn = wh ? 60 : 9,
    rate = Math.abs(st) < Math.abs(app.stS) || st * app.stS < 0 ? dn : up;
  app.stS += cl(st - app.stS, -rate * dt, rate * dt);
  app.thS += cl(th - app.thS, -(pad ? 25 : 9) * dt, (pad ? 25 : 6) * dt);
  app.brS += cl(br - app.brS, -(pad ? 25 : 12) * dt, (pad ? 25 : 7) * dt);
  const c = app.player.ctl;
  c.delta = null;
  c.st = app.stS;
  c.th = app.thS;
  c.br = app.brS;
  c.boost = !!ers;
  c.rev = false;
  if (br && app.player.u < 1 && !th) {
    c.rev = true;
    c.br = 0;
  }
  if (c.rev) c.st = app.stS;
}
export const nextCam = () => {
  app.camMode = (app.camMode + 1) % 5;
  toast(['Inseguimento', 'T-cam', 'Abitacolo', 'Muso', 'Regia TV'][app.camMode]);
  store.set('cam', app.camMode);
  app.snap = true;
};
export function respawn() {
  if (app.G.st !== 'race') return;
  if (opt.mode === 'daily') return toast('Nella sfida del giorno non si ricomincia');
  if (opt.mode === 'corner') return start();
  if (app.player.dead) return;
  const o = app.tr.lerp(app.tr.off, app.player.s);
  if (app.G.pit > 0) return;
  app.player.place(app.player.s, o, 0);
  app.player.dmg = 0;
  app.player.hit = 0;
  app.snap = true;
  if (opt.assist) toast('Auto riparata');
  else pitRepair();
}
export function toggleMute() {
  snd.mute(!snd.muted);
  $('mute').textContent = snd.muted ? 'Audio spento' : 'Audio acceso';
}
