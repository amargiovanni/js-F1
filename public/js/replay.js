// Replay da regia TV (teleobiettivo, rallentatore, elicottero) e clip verticale dei 10 secondi migliori
import { $, opt, snd, app } from './state.js';
import { bestWindow, frameAt } from './logic.js';
import { size } from './post.js';
import { pose } from './pose.js';
import { effects, runParts } from './effects.js';
import { crashReplay, crashVisualStep } from './crash.js';
import { show, toast } from './race.js';

const HZ = 30,
  MAX = HZ * 240,
  CLIP = 10;
export const CAMS = [
  [4, 'Regia TV'],
  [8, 'Teleobiettivo'],
  [9, 'Elicottero'],
  [6, 'Inseguitore'],
  [1, 'Camera car'],
];
const PLAYER = ['x', 'z', 'psi', 'u', 'v', 'delta', 'ax', 'ay', 'r', 's', 'e', 'hint', 'rpm', 'y', 'flat', 'bent', 'wing', 'dead', 'dmg'],
  RIVAL = ['s', 'e', 'v', 'lat', 'ax', 'rpm', 'broken', 'out'];

let frames = [],
  crashes = [],
  clock = 0,
  acc = 0,
  saved = null,
  R = null,
  rec = null;

export function resetReplay() {
  frames = [];
  crashes = [];
  clock = acc = 0;
}
export const replayFrames = () => frames.length;
export const noteCrash = (ev) => crashes.push({ ...ev, t: clock });

/** Registra un fotogramma a 30 Hz mentre si corre. */
export function record(dt) {
  clock += dt;
  acc += dt;
  if (acc < 1 / HZ) return;
  acc %= 1 / HZ;
  const p = app.player;
  frames.push({
    t: clock,
    p: Object.fromEntries(PLAYER.map((k) => [k, p[k]])),
    th: p.ctl.th,
    br: p.ctl.br,
    w: p.W.map((w) => w.bump),
    sus: { ...p.sus },
    cars: app.rivals.map((r) => Object.fromEntries(RIVAL.map((k) => [k, r[k]]))),
    pos: app.G.pos,
    kiss: app.G.kissScore || 0,
  });
  if (frames.length > MAX) frames.shift();
}

// punteggio di ogni fotogramma per scegliere i 10 secondi migliori
function scores() {
  return frames.map((f, i) => {
    const q = frames[i - 1] || f;
    let h = (Math.abs(f.p.u) / 90) * 0.15 + Math.max(0, f.kiss - q.kiss) / 8 + Math.abs(f.p.ay) / 400;
    if (f.pos && q.pos && f.pos < q.pos) h += 40;
    if (crashes.some((c) => c.t > q.t && c.t <= f.t)) h += 120;
    return h;
  });
}

function apply(t, dt) {
  const [a, b, k] = frameAt(frames, t),
    p = app.player,
    A = frames[a],
    B = frames[b];
  for (const n of PLAYER) p[n] = A.p[n];
  for (const n of ['x', 'z', 'u', 'y', 'e', 'delta']) p[n] = A.p[n] + (B.p[n] - A.p[n]) * k;
  p.psi = A.p.psi + Math.atan2(Math.sin(B.p.psi - A.p.psi), Math.cos(B.p.psi - A.p.psi)) * k;
  p.s = app.tr.mod(A.p.s + (((B.p.s - A.p.s + app.tr.L * 1.5) % app.tr.L) - app.tr.L / 2) * k);
  p.ctl.th = A.th;
  p.ctl.br = A.br;
  Object.assign(p.sus, A.sus);
  p.W.forEach((w, i) => {
    w.bump = A.w[i];
    w.ang += (p.u / 0.355) * dt;
  });
  p.wf = p.W[0].ang;
  p.wr = p.W[2].ang;
  app.rivals.forEach((r, i) => {
    const x = A.cars[i],
      y = B.cars[i];
    Object.assign(r, x);
    r.s = app.tr.mod(x.s + (((y.s - x.s + app.tr.L * 1.5) % app.tr.L) - app.tr.L / 2) * k);
    r.e = x.e + (y.e - x.e) * k;
    r.wf += (r.v / 0.355) * dt;
    r.m.fwg.visible = !r.broken;
  });
}

export function canReplay() {
  return frames.length > HZ * 3;
}
export function openReplay() {
  if (!canReplay()) return toast('Niente da rivedere, per ora');
  const p = app.player;
  saved = {
    st: app.G.st,
    p: Object.fromEntries(PLAYER.map((k) => [k, p[k]])),
    cars: app.rivals.map((r) => Object.fromEntries([...RIVAL, 'psi', 'prog', 'wf'].map((k) => [k, r[k]]))),
    cam: app.camMode,
    cockpit: app.cockpit.g.visible,
    scene: crashReplay.save(),
  };
  R = { t: frames[0].t, from: frames[0].t, to: frames.at(-1).t, cam: 0, auto: true, cut: 0, slow: false, next: 0 };
  app.G.st = 'replay';
  show('replay');
  snd.pause(false);
  seek(R.from);
  $('rslow').setAttribute('aria-pressed', 'false');
  $('rcam').focus({ preventScroll: true });
  paintBar();
}
export function closeReplay() {
  if (app.G.st !== 'replay') return;
  stopRecording(false);
  const p = app.player;
  Object.assign(p, saved.p);
  app.rivals.forEach((r, i) => {
    Object.assign(r, saved.cars[i]);
    r.psi = null;
  });
  crashReplay.restore(saved.scene);
  app.G.st = saved.st;
  app.camMode = saved.cam;
  app.snap = true;
  show(saved.st === 'pause' ? 'pause' : 'end');
  if (saved.st === 'pause') snd.pause(true);
}
function seek(t) {
  R.t = t;
  R.cut = 0;
  crashReplay.reset(crashes, t);
  for (const r of app.rivals) r.psi = null;
  app.snap = true;
}
function paintBar() {
  $('rcam').textContent = `${R.auto ? 'Regia automatica' : CAMS[R.cam][1]}`;
}
export function replayCamera() {
  R.auto = false;
  R.cam = (R.cam + 1) % CAMS.length;
  app.snap = true;
  paintBar();
}
export function replaySlow() {
  R.slow = !R.slow;
  $('rslow').setAttribute('aria-pressed', String(R.slow));
}

export function replayTick(dt) {
  // rallentatore: a mano, oppure attorno agli incidenti
  const near = crashes.some((c) => R.t > c.t - 0.4 && R.t < c.t + 1.6),
    rate = rec ? (near ? 0.4 : 1) : R.slow || (R.auto && near) ? 0.3 : 1,
    d = dt * rate;
  const before = R.t;
  R.t += d;
  if (R.t > R.to) {
    if (rec) stopRecording(true);
    seek(R.from);
  }
  R.cut -= dt;
  if (R.auto && R.cut <= 0) {
    R.cam = R.next++ % CAMS.length;
    R.cut = rec ? 2.5 : 4.5;
    app.snap = true;
  }
  apply(R.t, d);
  // in galleria l'elicottero non vede nulla
  const cam = CAMS[R.cam][0];
  app.G.rcam = cam === 9 && app.tr.inTunnel(app.player.hint, 20) ? 4 : cam;
  crashReplay.play(crashes, before, R.t);
  pose(app.T0, d);
  effects(d);
  crashVisualStep(d);
  runParts(d);
  app.world.upd(app.T0);
  $('rbar').style.width = ((R.t - R.from) / (R.to - R.from)) * 100 + '%';
}

// ------- clip verticale 720×1280, con l'audio del gioco, salvata solo sul dispositivo
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
export const clipType = () => globalThis.MediaRecorder && TYPES.find((t) => MediaRecorder.isTypeSupported(t));

export function startClip() {
  const type = clipType();
  if (!type) return toast('Questo browser non sa registrare video');
  if (rec) return;
  const [a, b] = bestWindow(scores(), CLIP * HZ);
  R.from = frames[a].t;
  R.to = frames[b].t;
  R.auto = true;
  R.next = 0;
  const canvas = $('clipcanvas');
  canvas.width = 720;
  canvas.height = 1280;
  app.G.clipSize = [720, 1280];
  size();
  seek(R.from);
  const stream = canvas.captureStream(HZ);
  let tap = null;
  if (snd.ctx && snd.master) {
    tap = snd.ctx.createMediaStreamDestination();
    snd.master.connect(tap);
    for (const t of tap.stream.getAudioTracks()) stream.addTrack(t);
  }
  const chunks = [],
    /** @type {MediaRecorder & { keepClip?: boolean }} */
    media = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 });
  rec = { media };
  media.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  media.onstop = () => {
    for (const t of stream.getTracks()) t.stop();
    if (tap) snd.master.disconnect(tap);
    if (rec?.media === media) rec = null;
    if (media.keepClip) offer(new Blob(chunks, { type: type.split(';')[0] }));
  };
  media.start(250);
  $('clipping').hidden = false;
}
function stopRecording(keep) {
  if (!rec) return;
  const { media } = rec;
  media.keepClip = keep;
  rec = null;
  if (media.state !== 'inactive') media.stop();
  delete app.G.clipSize;
  size();
  $('clipping').hidden = true;
  R.from = frames[0].t;
  R.to = frames.at(-1).t;
}
/** Da chiamare subito dopo il disegno: copia il fotogramma nella clip. */
export function clipFrame() {
  if (!rec) return;
  const c = $('clipcanvas'),
    x = c.getContext('2d');
  x.drawImage(app.R.domElement, 0, 0, c.width, c.height);
  x.fillStyle = 'rgba(7,22,37,.72)';
  x.fillRect(0, 60, c.width, 112);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.font = 'italic 800 60px "Saira Condensed", sans-serif';
  x.fillText('GIRO DI MONACO', c.width / 2, 122);
  x.font = '600 28px Saira, sans-serif';
  x.fillText(`${Math.round(Math.abs(app.player.u) * 3.6)} km/h`, c.width / 2, 158);
}
let url = null;
function offer(blob) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  const name = `giro-di-monaco.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`,
    file = new File([blob], name, { type: blob.type });
  $('clipvideo').src = url;
  Object.assign($('clipsave'), { href: url, download: name });
  const share = $('clipshare');
  share.hidden = !navigator.canShare?.({ files: [file] });
  share.onclick = () => navigator.share({ files: [file], title: 'Giro di Monaco' }).catch(() => {});
  $('clip').hidden = false;
  $('clipsave').focus({ preventScroll: true });
}
export function closeClip() {
  $('clip').hidden = true;
  $('clipvideo').removeAttribute('src');
  if (app.G.st === 'replay') $('rclip').focus({ preventScroll: true });
}
export const replayState = () => R;
export const recording = () => !!rec;
