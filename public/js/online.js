// Online: fantasma via link, sfida del giorno, lega tra amici. Tutto facoltativo: senza rete il gioco va avanti.
import { makeCar } from './car.js';
import { CORNERS, DAILY_ATTEMPTS } from './logic.js';
import { $, fmt, opt, store, app } from './state.js';
import { poseCar, ground } from './pose.js';
import { start, toast } from './race.js';

const HZ = 10;
let samples = [],
  clock = 0,
  ghost = null,
  ghostCar = null,
  daily = null;

const playerId = () => {
  let id = store.get('player', null);
  if (!id) store.set('player', (id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')));
  return id;
};
async function api(method, path, body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'x-player': playerId(), ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || 'server non raggiungibile');
  return data;
}
const say = (text) => ($('onmsg').textContent = text);
const fail = (e) => {
  say(`Non riuscito: ${e.message}.`);
  toast('Online non disponibile: ' + e.message);
};

// ------- registrazione del giro
export function resetGhostLap() {
  samples = [];
  clock = 0;
}
export function sampleLap(dt) {
  if (opt.mode !== 'time' || app.G.lap < 1) return;
  clock += dt;
  if (clock < samples.length / HZ) return;
  const p = app.player,
    L = app.tr.L,
    s = Math.min(L - 0.1, Math.max(0, app.G.prog - (app.G.lap - 1) * L));
  samples.push([Math.round(s * 10), Math.round(p.e * 100), Math.round((p.rel || 0) * 100)]);
}
const bestLap = () => store.get('ghostlap.' + (opt.assist ? 'a' : 'n'), null);
export function onlineLap(t) {
  if (opt.mode !== 'time') return;
  const lap = { time: Math.round(t * 1000), data: samples },
    best = bestLap();
  if (!best || lap.time < best.time) store.set('ghostlap.' + (opt.assist ? 'a' : 'n'), lap);
  resetGhostLap();
  if (ghost) {
    const d = lap.time / 1000 - ghost.time / 1000;
    toast(d < 0 ? `Hai battuto ${ghost.name} di ${(-d).toFixed(3)} s` : `${ghost.name} ti batte di ${d.toFixed(3)} s`);
  }
  const code = store.get('league', null);
  if (code) api('POST', '/league/' + code, { time: lap.time }).catch(fail);
}

// ------- il fantasma dell'amico
function transparent(car) {
  car.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.material.opacity *= 0.34;
    o.material.depthWrite = false;
  });
  return car;
}
export async function loadGhost(id) {
  const g = await api('GET', '/ghost/' + encodeURIComponent(id));
  ghost = { ...g, id };
  // se la risposta arriva a gara già partita non si cambia modalità sotto le ruote
  if (app.G.st === 'menu') opt.mode = 'time';
  $('rivalbar').hidden = false;
  $('rivaltext').textContent = `${ghost.name} ti sfida: ${fmt(ghost.time / 1000)}`;
  if (!ghostCar) {
    ghostCar = transparent(makeCar({ a: '#bfe9ff', b: '#2a6f97', c: '#ffffff', h: '#ffffff' }, 99));
    app.scene.add(ghostCar.root);
  }
  return ghost;
}
export function dropGhost() {
  ghost = null;
  if (ghostCar) ghostCar.root.visible = false;
  $('rivalbar').hidden = true;
}
export function ghostStep() {
  if (!ghostCar) return;
  const on = !!ghost && opt.mode === 'time' && (app.G.st === 'race' || app.G.st === 'pause');
  ghostCar.root.visible = on;
  if (!on) return;
  const i = app.G.lap > 0 ? Math.min(ghost.data.length - 1, app.G.lapT * HZ) : 0,
    a = ghost.data[Math.floor(i)],
    b = ghost.data[Math.min(ghost.data.length - 1, Math.floor(i) + 1)],
    k = i % 1,
    s = (a[0] + (b[0] - a[0]) * k) / 10,
    e = (a[1] + (b[1] - a[1]) * k) / 100,
    q = app.tr.at(s, e),
    psi = Math.atan2(q.tx, q.tz) + a[2] / 100,
    o = ground({}, q.x, q.z, psi, q.i);
  poseCar(ghostCar, q.x, o.gy, q.z, psi, o.gp, o.gb, 0, 0, 0, s / 0.355, s / 0.355, 0, 50, app.T0);
}
export async function shareGhost() {
  const lap = bestLap();
  if (!lap) return toast('Fai un giro lanciato completo, poi manda la sfida');
  try {
    const { id } = await api('POST', '/ghost', lap);
    await share(`${location.origin}/?g=${id}`, `Battimi a Monaco: ${fmt(lap.time / 1000)}`);
  } catch (e) {
    fail(e);
  }
}
async function share(url, text) {
  $('onlink').hidden = false;
  $('onlink').value = url;
  say('Link pronto. ' + text);
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Giro di Monaco', text, url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Link copiato: mandalo a chi vuoi sfidare');
    }
  } catch {
    toast('Link pronto nel riquadro Sfide online');
  }
}

// ------- tabelle
function board(rows) {
  $('onboard').replaceChildren(
    ...rows.map((r) => {
      const li = document.createElement('li');
      li.append(Object.assign(document.createElement('b'), { textContent: r.name }), Object.assign(document.createElement('span'), { textContent: fmt(r.time / 1000) }));
      if (r.me) li.className = 'me';
      return li;
    }),
  );
}

// ------- sfida del giorno
function paintDaily(d) {
  daily = d;
  const left = DAILY_ATTEMPTS - d.mine.attempts;
  $('dtext').textContent =
    `${CORNERS[d.corner].name}, uguale per tutti. Corri come ${d.mine.name}. Tentativi rimasti: ${left}. Serie: ${d.mine.streak} ${d.mine.streak === 1 ? 'giorno' : 'giorni'}.`;
  $('dgo').disabled = left <= 0;
  $('dgo').textContent = left > 0 ? `Parti: tentativo ${d.mine.attempts + 1} di ${DAILY_ATTEMPTS}` : 'A domani';
  board(d.board);
  $('onboardh').textContent = d.board.length ? 'Classifica di oggi' : 'Nessun tempo, oggi: il primo può essere il tuo';
}
export async function startDaily() {
  try {
    const d = await api('POST', '/daily/start');
    closeSheet();
    opt.mode = 'daily';
    app.G.corner = d.corner;
    start();
    // stessa macchina per tutti: aiuti sempre attivi
    app.player.assist = true;
  } catch (e) {
    fail(e);
  }
}
export async function dailyDone(t) {
  try {
    const d = await api('POST', '/daily', { time: Math.round(t * 1000) });
    paintDaily(d);
    const pos = d.board.findIndex((r) => r.me) + 1;
    $('extra').textContent = `${pos ? `Sei ${pos}° oggi.` : 'Tempo registrato.'} Serie: ${d.mine.streak}. Tentativi rimasti: ${DAILY_ATTEMPTS - d.mine.attempts}.`;
  } catch (e) {
    $('extra').textContent = `Tempo non inviato: ${e.message}.`;
  }
}

// ------- lega
async function paintLeague() {
  const code = store.get('league', null),
    invited = app.G.invite;
  $('lcreate').hidden = !!code || !!invited;
  $('ljoin').hidden = !invited || invited === code;
  $('lshare').hidden = $('lleave').hidden = !code;
  $('ltext').textContent = code
    ? 'Sei in una lega. Ogni giro lanciato che chiudi aggiorna il tuo tempo della settimana.'
    : invited
      ? 'Ti hanno invitato in una lega: entrando, i tuoi giri lanciati compaiono in classifica.'
      : 'Crea una lega, manda il link agli amici: si azzera ogni lunedì.';
  if (!code && !invited) return;
  try {
    const d = await api('GET', '/league/' + (invited || code));
    board(d.board);
    $('onboardh').textContent = `Lega, settimana ${d.week.slice(-2)}${d.board.length ? '' : ': ancora nessun tempo'}`;
  } catch (e) {
    // una lega scaduta non deve spegnere il resto: si dimentica il codice
    if (e.message !== 'lega inesistente') throw e;
    store.set('league', null);
    app.G.invite = null;
    await paintLeague();
    say('Quella lega non esiste più: puoi crearne una nuova.');
  }
}
export async function createLeague() {
  try {
    const { code } = await api('POST', '/league');
    store.set('league', code);
    await paintLeague();
    await share(`${location.origin}/?l=${code}`, 'Entra nella mia lega');
  } catch (e) {
    fail(e);
  }
}
export function joinLeague() {
  store.set('league', app.G.invite);
  app.G.invite = null;
  paintLeague().catch(fail);
  say('Sei dentro. Fai un giro lanciato per entrare in classifica.');
}
export const shareLeague = () => share(`${location.origin}/?l=${store.get('league', '')}`, 'Entra nella mia lega');
export function leaveLeague() {
  store.set('league', null);
  board([]);
  $('onboardh').textContent = '';
  paintLeague().catch(fail);
}

// ------- apertura del riquadro, dati personali, link ricevuti
export async function paintOnline() {
  say('');
  $('onlink').hidden = true;
  $('gsend').disabled = !bestLap();
  $('gtext').textContent = bestLap()
    ? `Il tuo miglior giro, ${fmt(bestLap().time / 1000)}, diventa un’auto trasparente che gli amici possono sfidare.`
    : 'Fai un giro lanciato completo: poi potrai mandarlo come sfida.';
  try {
    paintDaily(await api('GET', '/daily'));
  } catch (e) {
    $('dtext').textContent = 'La classifica non risponde. Il gioco continua senza.';
    $('dgo').disabled = true;
    say(e.message);
  }
  await paintLeague().catch(fail);
}
export async function forgetMe() {
  try {
    await api('DELETE', '/me');
    store.set('player', null);
    store.set('league', null);
    await paintOnline();
    say('Cancellati dal server i tuoi fantasmi, tempi e tentativi.');
  } catch (e) {
    fail(e);
  }
}
function closeSheet() {
  $('online').hidden = true;
  for (const k of ['menu', 'pause', 'end']) $(k).inert = false;
}
/** Link ricevuti da un amico: ?g= fantasma, ?l= lega. */
export async function openLinks(open, refresh) {
  const q = new URLSearchParams(location.search),
    g = q.get('g'),
    l = q.get('l');
  if (g)
    try {
      await loadGhost(g);
      refresh();
    } catch (e) {
      toast(e.message);
    }
  if (l && /^[A-Z2-9]{10}$/.test(l)) {
    app.G.invite = l;
    open('online');
  }
}
export const dailyState = () => daily;
