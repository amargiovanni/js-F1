// Regole di gioco senza DOM né 3D, provate da test/logica.test.mjs

// ------- bacio al guard rail
export const newKiss = () => ({ score: 0, mult: 1, best: 0, near: false, kisses: 0, away: 1 });
/** gap: metri liberi tra ruota e muro. speed: m/s. */
export function stepKiss(k, { gap, speed, hit, dt }) {
  if (hit > 0.8 || gap <= 0) {
    Object.assign(k, { score: 0, mult: 1, near: false, kisses: 0, away: 1 });
    return k;
  }
  const near = gap < 0.6 && speed > 20;
  if (near && !k.near && k.away > 0.2) k.mult = Math.min(10, ++k.kisses);
  k.near = near;
  k.away = near ? 0 : k.away + dt;
  if (gap < 1.2 && speed > 20) k.score += dt * speed * (1.2 - gap) * 4 * k.mult;
  k.best = Math.max(k.best, Math.floor(k.score));
  return k;
}

// ------- settori
export const sectorIndex = (s, L) => Math.min(2, Math.max(0, Math.floor((s / L) * 3)));
/** @returns {{ best: (number|null)[], last: (number|null)[] }} */
export const newSectors = () => ({ best: [null, null, null], last: [null, null, null] });
export function closeSector(s, i, t) {
  const color = s.best[i] == null || t < s.best[i] ? 'viola' : s.last[i] != null && t < s.last[i] ? 'verde' : 'giallo';
  if (color === 'viola') s.best[i] = t;
  s.last[i] = t;
  return color;
}
export const idealLap = (s) => (s.best.every((t) => t != null) ? s.best.reduce((a, b) => a + b, 0) : null);

// ------- le 19 curve (indice del campione del tracciato all'apice)
export const CORNERS = [
  [47, 'Sainte-Dévote'],
  [119, 'Beau Rivage'],
  [239, 'Massenet'],
  [285, 'Casino'],
  [364, 'Mirabeau Haute'],
  [404, 'Tornantino Fairmont'],
  [436, 'Mirabeau Bas'],
  [466, 'Portier'],
  [530, 'Tunnel'],
  [685, 'Nouvelle Chicane'],
  [703, 'Uscita chicane'],
  [780, 'Tabac'],
  [830, 'Louis Chiron'],
  [843, 'Uscita Chiron'],
  [886, 'Piscine'],
  [895, 'Uscita Piscine'],
  [960, 'Rascasse'],
  [991, 'Anthony Noghès'],
  [999, 'Uscita Noghès'],
].map(([i, name]) => ({ i: Number(i), name: String(name) }));
export const medal = (t, ref) => (t <= ref ? 'oro' : t <= ref * 1.04 ? 'argento' : t <= ref * 1.1 ? 'bronzo' : null);

// ------- garage: tutto si guadagna guidando
export const UNLOCKS = [
  { id: 'liv-rosso', kind: 'livery', name: 'Corallo', a: '#f3f2ee', b: '#c4101f', need: {} },
  { id: 'liv-notte', kind: 'livery', name: 'Notte', a: '#14161c', b: '#c9a24a', need: { laps: 5 } },
  { id: 'liv-mare', kind: 'livery', name: 'Mare', a: '#0d5c8c', b: '#e8f4ff', need: { km: 50 } },
  { id: 'liv-lime', kind: 'livery', name: 'Lime', a: '#a7d62f', b: '#10140c', need: { kiss: 3000 } },
  { id: 'liv-oro', kind: 'livery', name: 'Oro', a: '#c9a227', b: '#1a1508', need: { medals: 20 } },
  { id: 'liv-rosa', kind: 'livery', name: 'Principato', a: '#e64f8b', b: '#ffffff', need: { wins: 3 } },
  { id: 'hel-rosso', kind: 'helmet', name: 'Casco rosso', a: '#c4101f', need: {} },
  { id: 'hel-bianco', kind: 'helmet', name: 'Casco bianco', a: '#f4f4f4', need: { laps: 3 } },
  { id: 'hel-blu', kind: 'helmet', name: 'Casco blu', a: '#2356b8', need: { medals: 5 } },
  { id: 'hel-giallo', kind: 'helmet', name: 'Casco giallo', a: '#ffd21c', need: { wins: 1 } },
  { id: 'num-7', kind: 'number', name: '7', a: 7, need: {} },
  { id: 'num-1', kind: 'number', name: '1', a: 1, need: { wins: 5 } },
  { id: 'num-27', kind: 'number', name: '27', a: 27, need: { laps: 10 } },
  { id: 'num-63', kind: 'number', name: '63', a: 63, need: { kiss: 1000 } },
];
export const unlocked = (stats) => UNLOCKS.filter((u) => Object.entries(u.need).every(([k, v]) => (stats[k] || 0) >= v));

// ------- nemesi: passo appena sopra il miglior giro del giocatore
/** best: miglior giro del giocatore, ref: giro di riferimento dell'avversario. Ritorna il fattore di velocità. */
export const nemesisSkill = (best, ref) => (best ? Math.min(1.06, Math.max(0.85, (ref / best) * 1.006)) : 1);

// ------- ingegnere di pista
export function brakeAdvice(mine, ref, name, who = '') {
  const d = Math.round(mine - ref);
  if (Math.abs(d) < 4) return null;
  const where = ['Rascasse', 'Piscine', 'Nouvelle Chicane'].includes(name) ? `alla ${name}` : `a ${name}`;
  const than = who ? `${d < 0 ? 'prima' : 'dopo'} di ${who}` : `${d < 0 ? 'prima del' : 'dopo il'} riferimento`;
  return `Freni ${Math.abs(d)} metri ${than} ${where}.`;
}

// ------- replay
/** Indici dei due fotogrammi attorno all'istante t e frazione tra i due. */
export function frameAt(frames, t) {
  let a = 0,
    b = frames.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (frames[m].t <= t) a = m;
    else b = m;
  }
  const span = frames[b].t - frames[a].t;
  return [a, b, span > 0 ? Math.min(1, Math.max(0, (t - frames[a].t) / span)) : 0];
}
/** Primo e ultimo indice della finestra di lunghezza n con il punteggio più alto. */
export function bestWindow(scores, n) {
  if (scores.length <= n) return [0, scores.length - 1];
  let sum = 0;
  for (let i = 0; i < n; i++) sum += scores[i];
  let best = sum,
    at = 0;
  for (let i = n; i < scores.length; i++) {
    sum += scores[i] - scores[i - n];
    if (sum > best) {
      best = sum;
      at = i - n + 1;
    }
  }
  return [at, at + n - 1];
}

// ------- online: regole condivise tra browser e server
export const DAILY_ATTEMPTS = 3;
/** Giorno di gioco (mezzanotte di Roma), es. 2026-12-24. */
export const gameDay = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(date);
/** La curva del giorno: uguale per tutti, cambia a mezzanotte. */
export const dailyCorner = (day) => [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CORNERS.length;
/** Settimana ISO, es. 2026-W52. */
export function isoWeek(day) {
  const d = new Date(day + 'T00:00:00Z'),
    thursday = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * 864e5),
    jan = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return `${thursday.getUTCFullYear()}-W${String(1 + Math.floor((thursday.getTime() - jan) / 6048e5)).padStart(2, '0')}`;
}
/** Giorni consecutivi fino a oggi (o ieri) con un tempo nella sfida. days: elenco di giorni. */
export function streak(days, today) {
  const set = new Set(days),
    back = (n) => new Date(Date.parse(today + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  let n = set.has(today) ? 0 : 1,
    count = 0;
  while (set.has(back(n++))) count++;
  return count;
}
// nomi di pilota generati dal server: nessuno scrive testo libero
const FIRST = ['Lesto', 'Audace', 'Sereno', 'Fulmine', 'Tenace', 'Astuto', 'Placido', 'Ardito', 'Vispo', 'Impavido', 'Scaltro', 'Fiero', 'Allegro', 'Deciso', 'Rapido', 'Cauto'];
const LAST = [
  'Gabbiano',
  'Delfino',
  'Falco',
  'Ghepardo',
  'Riccio',
  'Polpo',
  'Geco',
  'Lupo',
  'Airone',
  'Tasso',
  'Camoscio',
  'Cormorano',
  'Istrice',
  'Ermellino',
  'Barracuda',
  'Nibbio',
];
/** Nome ricavato dall'impronta dell'identificativo del browser. */
export const pilotName = (hex) => `${FIRST[parseInt(hex.slice(0, 2), 16) % 16]} ${LAST[parseInt(hex.slice(2, 4), 16) % 16]} ${1 + (parseInt(hex.slice(4, 6), 16) % 99)}`;
