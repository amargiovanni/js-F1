// Stato condiviso, costanti e piccole utilità
import { Sound } from './audio.js';

/** Elemento della pagina per id. @type {(id: string) => any} */
// sul sito pubblico si gioca solo in HTTPS, anche arrivando da un link http
if (location.protocol === 'http:' && location.hostname === 'monaco.margio.uk') location.replace('https:' + location.href.slice(5));

export const $ = (i) => document.getElementById(i);
/** @type {(x: number, a: number, b: number) => number} */
export const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
/** @type {(a: number, b: number, t: number) => number} */
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmt = (t) => (t == null || !isFinite(t) ? '–:––.–––' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`);
export const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('monaco.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('monaco.' + k, JSON.stringify(v));
    } catch {}
  },
};
export const coarse = matchMedia('(pointer:coarse)').matches,
  opt = Object.assign({ mode: 'race', diff: 1, assist: true, auto: true, eng: 'voce', q: coarse ? 1 : 2 }, store.get('opt', {}));
if (coarse && store.get('qv', 1) < 2) opt.q = 1;
store.set('qv', 2);
// i telefoni ora partono da Media
/** Prove secche su una curva: quelle libere e quella del giorno. */
export const isTrial = () => opt.mode === 'corner' || opt.mode === 'daily';
export const Q = [
  { pr: 1.4, aa: 4, sh: 2048, ext: 60, bloom: false, ao: false, probe: 0 },
  { pr: coarse ? 1.75 : 1.25, aa: 4, sh: coarse ? 2048 : 3072, ext: coarse ? 62 : 95, bloom: true, ao: true, probe: 96 },
  { pr: 2, aa: 4, sh: 4096, ext: 150, bloom: true, ao: true, probe: 160 },
];
export const TEAMS = [
  { n: 'Tu', id: 7, a: '#f3f2ee', b: '#c4101f', c: '#c4101f', h: '#c4101f' },
  { n: 'Duval', id: 21, a: '#0d2f6e', b: '#f0c419', c: '#f0c419' },
  { n: 'Moretti', id: 5, a: '#0c7a6b', b: '#0a2b2a', c: '#d9e6e2' },
  { n: 'Lindqvist', id: 33, a: '#f07a1a', b: '#15181c', c: '#5fc4e8' },
  { n: 'Okafor', id: 18, a: '#15181c', b: '#b8975a', c: '#b8975a' },
  { n: 'Tanaka', id: 9, a: '#b9c0c6', b: '#12161b', c: '#2bd1c0' },
  { n: 'Reyes', id: 44, a: '#e64f8b', b: '#2356b8', c: '#ffffff' },
  { n: 'Novak', id: 77, a: '#79bd2f', b: '#101412', c: '#ffffff' },
];
export const snd = new Sound(),
  LAPS = 3,
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const tvs = [];
// stato mutabile del gioco
export const app = {
  ao: undefined,
  R: undefined,
  scene: undefined,
  cam: undefined,
  comp: undefined,
  fx: undefined,
  bloom: undefined,
  sun: undefined,
  env: undefined,
  tr: undefined,
  W: undefined,
  world: undefined,
  player: undefined,
  bot: undefined,
  view: undefined,
  cockpit: undefined,
  prof: [],
  rivals: [],
  G: { st: 'load' },
  sc: null,
  camMode: 0,
  parts: undefined,
  skid: undefined,
  adaptive: 1,
  tun: 0,
  frameT: 16,
  stS: 0,
  thS: 0,
  brS: 0,
  ui_: undefined,
  toT: undefined,
  snap: true,
  shake: 0,
  word: undefined,
  hv: { y: 0.62 },
  cs: { y: 0, fov: 60, psi: 0 },
  hudT: 0,
  mapBase: undefined,
  last: 0,
  acc: 0,
  T0: 0,
  fc: 0,
  slow: 0,
};
