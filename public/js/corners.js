// Scelta della curva per le prove
import { CORNERS } from './logic.js';
import { $, fmt, store, app } from './state.js';
import { MEDAL_ICON, medals } from './challenge.js';
import { start } from './race.js';

export function paintCorners() {
  const all = medals();
  $('cgrid').replaceChildren(
    ...CORNERS.map((c, n) => {
      const b = document.createElement('button'),
        got = all[n];
      b.append(
        Object.assign(document.createElement('b'), { textContent: `${n + 1}. ${c.name}` }),
        Object.assign(document.createElement('span'), { textContent: got ? `${got.m ? got.m + ' ' + MEDAL_ICON[got.m] + ' · ' : ''}${fmt(got.t)}` : 'da provare' }),
      );
      if (got?.m) b.className = got.m;
      b.onclick = () => pickCorner(n);
      return b;
    }),
  );
}
export function pickCorner(n) {
  app.G.corner = n;
  store.set('corner', n);
  $('corners').hidden = true;
  for (const k of ['menu', 'pause', 'end']) $(k).inert = false;
  start();
}
