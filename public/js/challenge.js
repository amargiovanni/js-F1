// Le sfide: bacio al guard rail, settori, prove sulle curve, nemesi, ingegnere di pista, statistiche
import { WID } from './physics.js';
import { $, cl, fmt, isTrial, opt, store, app } from './state.js';
import { dailyDone, onlineLap, sampleLap } from './online.js';
import { CORNERS, brakeAdvice, closeSector, idealLap, medal, nemesisSkill, newKiss, newSectors, sectorIndex, stepKiss } from './logic.js';
import { gapTo, show, toast } from './race.js';

const mode = () => (opt.assist ? 'a' : 'n');
const RANK = { oro: 3, argento: 2, bronzo: 1 };
export const MEDAL_ICON = { oro: '●●●', argento: '●●○', bronzo: '●○○' };

// ------- statistiche e medaglie, salvate solo nel browser
export const stats = () => Object.assign({ km: 0, laps: 0, kiss: 0, medals: 0, wins: 0 }, store.get('stats', {}));
export function addStats(add) {
  const s = stats();
  for (const [k, v] of Object.entries(add)) s[k] += v;
  store.set('stats', s);
}
export const medals = () => store.get('corners.' + mode(), {});

// ------- stato del tentativo corrente
let C = fresh();
function fresh() {
  return {
    kiss: newKiss(),
    kissSent: 0,
    km: 0,
    sectors: newSectors(),
    sector: 0,
    sectorAt: 0,
    colors: ['', '', ''],
    braking: false,
    mine: null,
    his: {},
    hisBraking: false,
    lapBrakes: {},
    passed: 0,
    radioAt: 0,
    adviceAt: 0,
    messages: [],
  };
}
export const state = () => C;

export function resetChallenge() {
  flushStats();
  C = fresh();
  const saved = store.get('sectors.' + mode(), null);
  if (saved) C.sectors.best = saved;
  $('kiss').textContent = '';
  $('radio').classList.remove('on');
  paintSectors();
}
function flushStats() {
  const k = Math.floor(C.kiss.best > C.kissSent ? C.kiss.best - C.kissSent : 0);
  if (C.km > 0 || k) addStats({ km: C.km / 1000, kiss: k });
  C.km = 0;
  C.kissSent = Math.max(C.kissSent, C.kiss.best);
}

// ------- radio e voce (solo voci installate sul dispositivo: nessun testo va in rete)
const localVoice = () => globalThis.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith('it'));
export function radio(who, text) {
  C.messages.push(`${who}: ${text}`);
  const r = $('radio');
  r.replaceChildren(Object.assign(document.createElement('b'), { textContent: who }), ' ' + text);
  r.classList.add('on');
  clearTimeout(C.radioTimer);
  C.radioTimer = setTimeout(() => r.classList.remove('on'), 4200);
  const v = opt.eng === 'voce' && localVoice();
  if (v) {
    speechSynthesis.cancel();
    speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { voice: v, lang: v.lang, rate: 1.1 }));
  }
}

// ------- ciclo: chiamato a ogni fotogramma mentre guida il giocatore. d: metri percorsi
export function challengeStep(dt, d) {
  const p = app.player,
    tr = app.tr;
  C.km += Math.max(0, d);
  // bacio al muro: metri liberi tra la carrozzeria e il guard rail più vicino
  const reach = (WID / 2) * Math.abs(Math.cos(p.rel || 0)) + 2.6 * Math.abs(Math.sin(p.rel || 0)),
    gap = Math.min(tr.lerp(tr.wall[0], p.s) + p.e, tr.lerp(tr.wall[1], p.s) - p.e) - 0.1 - reach;
  const k = C.kiss,
    had = k.score;
  stepKiss(k, { dt, gap: Math.max(gap, 0.02), speed: p.u, hit: app.G.impact || 0 });
  app.G.kissScore = k.score;
  app.G.impact = 0;
  if (had > 300 && k.score === 0) toast('Toccato: bacio azzerato');
  brakes(dt);
  if (isTrial()) trialStep(dt);
  else sectorStep();
  sampleLap(dt);
  if (opt.mode === 'race') nemesisStep();
}

// ------- settori
function paintSectors() {
  [...$('sectors').children].forEach((e, i) => (e.className = C.colors[i]));
  const t = idealLap(C.sectors);
  $('ideal').textContent = t == null ? '' : fmt(t);
}
function sector(i, t) {
  if (i === 0) C.colors = ['', '', ''];
  C.colors[i] = closeSector(C.sectors, i, t);
  store.set('sectors.' + mode(), C.sectors.best);
  paintSectors();
}
function sectorStep() {
  const G = app.G;
  if (G.lap < 1) return;
  const q = sectorIndex(G.prog - (G.lap - 1) * app.tr.L, app.tr.L);
  if (q === C.sector + 1) {
    sector(C.sector, G.lapT - C.sectorAt);
    C.sector = q;
    C.sectorAt = G.lapT;
  }
}
export function challengeLap(t) {
  sector(2, t - C.sectorAt);
  C.sector = 0;
  C.sectorAt = 0;
  if (t === app.G.best) store.set('brakes.' + mode(), C.lapBrakes);
  C.lapBrakes = {};
  onlineLap(t);
  addStats({ laps: 1 });
  flushStats();
}

// ------- ingegnere di pista: confronta il punto di frenata vero con un riferimento
function profileBrake(c) {
  const tr = app.tr,
    at = (i) => app.bot[(i + tr.N) % tr.N];
  // risale il tratto di decelerazione che finisce in questa curva
  let j = c.i;
  while (c.i - j < 220 / tr.ds && at(j - 1) >= at(j) - 0.05) j--;
  return at(j) - at(c.i) > 8 ? tr.mod(j * tr.ds) : null;
}
function brakes(dt) {
  const p = app.player,
    tr = app.tr,
    br = p.ctl.br > 0.3 && p.u > 25;
  if (br && !C.braking && C.mine == null) C.mine = p.s;
  C.braking = br;
  const rival = opt.mode === 'race' ? app.rivals[0] : null;
  if (rival && rival.m.root.visible) {
    const hb = rival.ax < -8;
    if (hb && !C.hisBraking) {
      const c = CORNERS.find((c) => {
        const d = gapTo(c.i * tr.ds, rival.s);
        return d > 0 && d < 220;
      });
      if (c) C.his[c.i] = rival.s;
    }
    C.hisBraking = hb;
  }
  C.adviceAt -= dt;
  for (const c of CORNERS) {
    const d = gapTo(p.s, c.i * tr.ds);
    if (d < 0 || d > 25 || C.seen === c.i) continue;
    C.seen = c.i;
    const mine = C.mine == null ? null : -gapTo(c.i * tr.ds, C.mine);
    C.mine = null;
    if (mine == null || mine > 0 || mine < -220) continue;
    const at = tr.mod(c.i * tr.ds + mine);
    C.lapBrakes[c.i] = at;
    const his = C.his[c.i],
      ref = his ?? store.get('brakes.' + mode(), {})[c.i] ?? profileBrake(c);
    if (ref == null || opt.eng === 'spento' || C.adviceAt > 0) continue;
    const msg = brakeAdvice(gapTo(at, c.i * tr.ds), gapTo(ref, c.i * tr.ds), c.name, his != null ? rival.t.n : '');
    if (msg && Math.abs(gapTo(at, ref)) <= 60) {
      radio('Ingegnere', msg);
      C.adviceAt = 12;
    }
  }
}

// ------- la nemesi: il primo avversario tiene il tuo passo e si ricorda di te
export function armNemesis() {
  const r = app.rivals[0],
    pf = app.prof[opt.diff];
  let ref = 0;
  for (let i = 0; i < app.tr.N; i++) ref += app.tr.ds / pf[i];
  const best = store.get('best.' + mode(), null);
  r.sk = nemesisSkill(best, ref);
}
export const nemesisMemory = () => Object.assign({ mine: 0, his: 0 }, store.get('nemesis', {}));
function nemesisStep() {
  const r = app.rivals[0],
    gap = app.G.prog - r.prog;
  const side = gap > 5 ? 1 : gap < -5 ? -1 : 0;
  if (!side || side === C.passed) return;
  const first = !C.passed;
  C.passed = side;
  if (first || app.G.t < 6) return;
  const m = nemesisMemory();
  if (side > 0) m.mine++;
  else m.his++;
  store.set('nemesis', m);
  const who = r.t.n;
  if (side > 0) radio(who, m.mine > 1 ? `Ancora tu. Sono ${m.mine} le volte che mi passi: me le ricordo tutte.` : 'Bel sorpasso. Non finisce qui.');
  else radio(who, m.his > 1 ? `Ripreso. Siamo ${m.his} a ${m.mine} per me.` : 'Ci vediamo al traguardo.');
}

// ------- prove sulle singole curve
const BACK = 220,
  AHEAD = 120;
export function trialRef(n) {
  const c = CORNERS[n],
    tr = app.tr;
  let t = 0;
  for (let d = -BACK; d < AHEAD; d += tr.ds) t += tr.ds / tr.lerp(app.bot, c.i * tr.ds + d);
  return t;
}
export function startTrial() {
  const n = cl(app.G.corner ?? 0, 0, CORNERS.length - 1),
    c = CORNERS[n],
    tr = app.tr,
    s = tr.mod(c.i * tr.ds - BACK - 70);
  app.player.place(s, tr.lerp(tr.off, s), tr.lerp(app.bot, s) * 0.95);
  app.G.trial = { n, s0: tr.mod(c.i * tr.ds - BACK), s1: tr.mod(c.i * tr.ds + AHEAD), t: 0, on: false, done: null, ref: trialRef(n) };
  app.G.prog = 0;
  C.seen = null;
}
function trialStep(dt) {
  const T = app.G.trial;
  if (!T || T.done != null) return;
  if (!T.on) {
    T.on = gapTo(app.player.s, T.s0) >= 0 && gapTo(app.player.s, T.s0) < 60;
    return;
  }
  T.t += dt;
  const d = gapTo(app.player.s, T.s1);
  if (d >= 0 && d < 60) finishTrial();
}
function finishTrial() {
  const T = app.G.trial;
  T.done = T.t;
  const got = medal(T.t, T.ref),
    all = medals(),
    old = all[T.n];
  if (opt.mode === 'corner' && (!old || T.t < old.t)) {
    const rank = (m) => RANK[m] || 0;
    if (rank(got) > rank(old?.m)) addStats({ medals: rank(got) - rank(old?.m) });
    all[T.n] = { t: T.t, m: rank(got) > rank(old?.m) ? got : (old?.m ?? null) };
    store.set('corners.' + mode(), all);
  }
  flushStats();
  app.G.st = 'end';
  app.player.ctl.boost = false;
  $('res').textContent = got ? `Medaglia: ${got}` : 'Niente medaglia';
  $('resb').textContent =
    `${CORNERS[T.n].name} in ${T.t.toFixed(3)} s. Oro ${T.ref.toFixed(2)}, argento ${(T.ref * 1.04).toFixed(2)}, bronzo ${(T.ref * 1.1).toFixed(2)}. ${opt.mode === 'daily' ? '' : 'R per ripetere subito.'}`;
  $('list').replaceChildren();
  $('extra').textContent = '';
  $('next').hidden = opt.mode === 'daily';
  $('rematch').textContent = opt.mode === 'daily' ? 'Classifica' : 'Ripeti';
  show('end');
  if (opt.mode === 'daily') dailyDone(T.t);
}

// ------- testo di riepilogo e riquadri sul cruscotto
export function summary() {
  const t = idealLap(C.sectors),
    out = [];
  if (t != null) out.push(`Se unisci i tuoi settori migliori fai ${fmt(t)}.`);
  if (C.kiss.best > 0) out.push(`Bacio al guard rail: ${C.kiss.best} punti.`);
  return out.join(' ');
}
export function hudChallenge() {
  const k = C.kiss;
  $('kiss').textContent = k.score > 1 ? `Bacio ${Math.floor(k.score)} ×${k.mult}` : '';
  if (!isTrial() || !app.G.trial) return;
  const T = app.G.trial;
  $('lapn').textContent = `Curva ${T.n + 1}/${CORNERS.length}`;
  $('cur').textContent = fmt(T.done ?? T.t);
  $('best').textContent = fmt(medals()[T.n]?.t);
  $('last').textContent = 'Oro ' + T.ref.toFixed(2);
}
