// Garage: livree, caschi e numeri che si sbloccano solo guidando
import { makeCar } from './car.js';
import { UNLOCKS, unlocked } from './logic.js';
import { $, TEAMS, store, app } from './state.js';
import { stats } from './challenge.js';

const KINDS = { livery: 'Livrea', helmet: 'Casco', number: 'Numero' };
const DEFAULTS = { livery: 'liv-rosso', helmet: 'hel-rosso', number: 'num-7' };
const NEED = { laps: 'giri', km: 'km', kiss: 'punti bacio', medals: 'punti medaglia', wins: 'vittorie' };

export function choice() {
  const saved = store.get('garage', {}),
    open = new Set(unlocked(stats()).map((u) => u.id));
  return Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, open.has(saved[k]) ? saved[k] : d]));
}
/** Applica la scelta alla squadra del giocatore; ricostruisce l'auto se è già in pista. */
export function applyGarage() {
  const c = choice(),
    by = (id) => UNLOCKS.find((u) => u.id === id),
    liv = by(c.livery),
    hel = by(c.helmet),
    num = Number(by(c.number).a);
  Object.assign(TEAMS[0], { a: liv.a, b: liv.b, c: liv.b, h: hel.a, id: num });
  if (!app.view) return;
  const old = app.view;
  app.view = makeCar(TEAMS[0], num, true);
  app.view.body.add(app.cockpit.g);
  app.scene.add(app.view.root);
  app.scene.remove(old.root);
  // come la prima auto: disegnata dopo il titolo del menu, che altrimenti la coprirebbe
  if (app.word)
    app.view.root.traverse((o) => {
      if (o.isMesh && ![o.material].flat().some((q) => q.transparent)) o.renderOrder = 2;
    });
  app.snap = true;
}
export function paintGarage() {
  const s = stats(),
    open = new Set(unlocked(s).map((u) => u.id)),
    sel = choice();
  $('gstats').textContent = `Hai fatto ${s.laps} giri e ${s.km.toFixed(1)} km, ${s.wins} vittorie, ${s.medals} punti medaglia, ${Math.floor(s.kiss)} punti bacio.`;
  $('gitems').replaceChildren(
    ...Object.entries(KINDS).map(([kind, label]) => {
      const set = document.createElement('fieldset'),
        row = document.createElement('div');
      set.append(Object.assign(document.createElement('legend'), { textContent: label }), row);
      row.className = 'row';
      for (const u of UNLOCKS.filter((u) => u.kind === kind)) {
        const b = document.createElement('button'),
          locked = !open.has(u.id);
        if (kind !== 'number') {
          const dot = document.createElement('i');
          dot.style.background = kind === 'livery' ? `linear-gradient(135deg, ${u.a} 50%, ${u.b} 50%)` : String(u.a);
          b.append(dot);
        }
        const need = Object.entries(u.need)
          .map(([k, v]) => `${v} ${NEED[k]}`)
          .join(', ');
        b.append(u.name + (locked ? ` · ${need}` : ''));
        b.disabled = locked;
        b.setAttribute('aria-pressed', String(sel[kind] === u.id));
        b.onclick = () => {
          store.set('garage', { ...choice(), [kind]: u.id });
          applyGarage();
          paintGarage();
          /** @type {HTMLElement} */ (document.querySelector('#gitems [aria-pressed=true]'))?.focus({ preventScroll: true });
        };
        row.append(b);
      }
      return set;
    }),
  );
}
