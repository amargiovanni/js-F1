// Schermate: comandi interattivi (schermo, tastiera, gamepad, volante), opzioni, taratura del volante, navigazione con frecce e gamepad
/** @type {(id: string) => any} */
const $ = (i) => document.getElementById(i);
/** @type {(q: string) => NodeListOf<any>} */
const $$ = (q) => document.querySelectorAll(q);
/** @type {(r: any, q: string) => any} */
const $q = (r, q) => r?.querySelector(q);
const h = (s, ...v) => String.raw({ raw: s }, ...v);
const KEYS = [
  [
    ['Escape', 'Esc', 'pz'],
    ['', '1'],
    ['', '2'],
    ['', '3'],
    ['', '4'],
    ['', '5'],
    ['', '6'],
    ['', '7'],
    ['', '8'],
    ['', '9'],
  ],
  [
    ['KeyQ', 'Q', 'dn'],
    ['KeyW', 'W', 'th'],
    ['KeyE', 'E', 'up'],
    ['KeyR', 'R', 'fix'],
    ['', 'T'],
    ['', 'Y'],
    ['', 'U'],
    ['', 'I'],
    ['', 'O'],
    ['KeyP', 'P', 'pz'],
  ],
  [
    ['KeyA', 'A', 'st'],
    ['KeyS', 'S', 'br'],
    ['KeyD', 'D', 'st'],
    ['', 'F'],
    ['', 'G'],
    ['', 'H'],
    ['', 'J'],
    ['', 'K'],
    ['', 'L'],
    ['', 'Ò'],
  ],
  [
    ['ShiftLeft', 'Maiusc', 'ers', 2],
    ['', 'Z'],
    ['', 'X'],
    ['KeyC', 'C', 'cam'],
    ['', 'V'],
    ['', 'B'],
    ['', 'N'],
    ['KeyM', 'M', 'mute'],
    ['ArrowUp', '↑', 'th'],
  ],
  [
    ['Space', 'Spazio', 'ers', 7],
    ['ArrowLeft', '←', 'st'],
    ['ArrowDown', '↓', 'br'],
    ['ArrowRight', '→', 'st'],
  ],
];
const ACT = { th: 'Gas', br: 'Freno', st: 'Sterzo', ers: 'Boost ERS', up: 'Marcia su', dn: 'Marcia giù', cam: 'Cambia vista', fix: 'Ripara l’auto', pz: 'Pausa', mute: 'Audio' };
const list = (r) => `<ul class="acts">${r.map(([k, a]) => `<li data-a="${a}"><kbd>${k}</kbd>${ACT[a]}</li>`).join('')}</ul>`;
const lab = (x, y, a, t, an, d) => `<path class="ln" d="${d}"/><text x="${x}" y="${y}" text-anchor="${an}" data-a="${a}">${t}</text>`;
function padSvg(ps) {
  const [sx, sy, dx, dy] = ps ? [318, 262, 258, 198] : [258, 198, 318, 262],
    g = ps ? ['✕', '○', '□', '△'] : ['A', 'B', 'X', 'Y'],
    bt = [
      [500, 224, 'ers'],
      [528, 197, 'fix'],
      [472, 197, ''],
      [500, 170, 'cam'],
    ];
  return h`<svg class="dev" viewBox="0 60 760 330" role="img" aria-label="Gamepad con le funzioni dei pulsanti"><defs><linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f4f2ec"/><stop offset="1" stop-color="#b9c3cb"/></linearGradient><clipPath id="lt"><path d="M222 132q4-48 44-50h22q16 2 16 22v28z"/></clipPath><clipPath id="rt"><path d="M538 132q-4-48-44-50h-22q-16 2-16 22v28z"/></clipPath></defs>
  <g clip-path="url(#lt)"><rect x="200" y="74" width="120" height="60" fill="#465a6b"/><rect id="gLT" x="200" y="134" width="120" height="0" fill="#ff3042"/></g><g clip-path="url(#rt)"><rect x="440" y="74" width="120" height="60" fill="#465a6b"/><rect id="gRT" x="440" y="134" width="120" height="0" fill="#2be07a"/></g>
  <path data-a="dn" class="k" d="M214 142q8-20 34-22h62v22z"/><path data-a="up" class="k" d="M546 142q-8-20-34-22h-62v22z"/>
  <path d="M250 134C300 122 460 122 510 134C548 142 572 196 588 262C604 330 598 378 562 382C524 386 506 334 472 318H288C254 334 236 386 198 382C162 378 156 330 172 262C188 196 212 142 250 134Z" fill="url(#bd)"/><path d="M172 262C188 196 212 142 250 134C300 122 460 122 510 134C548 142 572 196 588 262" fill="none" stroke="#fff" stroke-width="3"/>
  <circle cx="${sx}" cy="${sy}" r="36" fill="#8d9aa5"/><g id="gLS"><circle cx="${sx}" cy="${sy}" r="25" fill="#13212e"/><circle cx="${sx}" cy="${sy}" r="17" fill="#2b3f50"/></g><circle cx="442" cy="262" r="36" fill="#8d9aa5"/><g id="gRS"><circle cx="442" cy="262" r="25" fill="#13212e"/><circle cx="442" cy="262" r="17" fill="#2b3f50"/></g>
  <path d="M${dx - 10} ${dy - 30}h20v20h20v20h-20v20h-20v-20h-20v-20h20z" fill="#2b3f50"/><circle data-a="pz" class="k" cx="410" cy="172" r="9"/><circle cx="350" cy="172" r="9" fill="#2b3f50"/>
  ${bt.map(([x, y, a], i) => `<circle ${a ? `data-a="${a}" class="k"` : 'fill="#2b3f50"'} cx="${x}" cy="${y}" r="15"/><text class="g" x="${x}" y="${Number(y) + 6}" text-anchor="middle">${g[i]}</text>`).join('')}
  <g class="labs">${lab(150, 98, 'br', 'Freno', 'end', 'M160 92H226') + lab(150, 138, 'dn', 'Marcia giù', 'end', 'M160 132H212') + lab(120, sy + 6, 'st', 'Sterzo', 'end', `M130 ${sy}H${sx - 38}`) + lab(610, 98, 'th', 'Gas', 'start', 'M600 92H534') + lab(610, 138, 'up', 'Marcia su', 'start', 'M600 132H548') + lab(640, 176, 'cam', 'Cambia vista', 'start', 'M630 170H517') + lab(640, 206, 'fix', 'Ripara', 'start', 'M630 200H545') + lab(640, 236, 'ers', 'Boost ERS', 'start', 'M630 230H514') + lab(380, 84, 'pz', 'Pausa', 'middle', 'M384 92L408 162')}</g></svg>`;
}
const wheelSvg = h`<svg class="dev" viewBox="0 60 760 330" role="img" aria-label="Volante e pedali"><g id="gW"><path d="M150 150q10-34 50-34h140q40 0 50 34l14 74q10 66-36 84-26 8-40-22l-12-22h-92l-12 22q-14 30-40 22-46-18-36-84z" fill="#12202c" stroke="#fff" stroke-width="3"/><path d="M150 152q-22 80 4 142M390 152q22 80-4 142" stroke="#c4101f" stroke-width="16" fill="none" stroke-linecap="round"/><rect x="218" y="136" width="104" height="58" rx="5" fill="#d8e6ee"/><text id="gG" x="270" y="180" text-anchor="middle" class="big">0°</text><circle data-a="ers" class="k" cx="212" cy="222" r="12"/><circle data-a="cam" class="k" cx="328" cy="222" r="12"/><circle data-a="fix" class="k" cx="244" cy="236" r="9"/><circle data-a="pz" class="k" cx="296" cy="236" r="9"/><path data-a="dn" class="k" d="M172 160h26v44h-20z"/><path data-a="up" class="k" d="M368 160h-26v44h20z"/></g>
  <g transform="translate(500 120)"><rect width="66" height="190" rx="8" fill="#465a6b"/><rect id="wB" y="190" width="66" height="0" rx="8" fill="#ff3042"/><text x="33" y="222" text-anchor="middle">Freno</text><rect x="100" width="56" height="190" rx="8" fill="#465a6b"/><rect id="wT" x="100" y="190" width="56" height="0" rx="8" fill="#2be07a"/><text x="128" y="222" text-anchor="middle">Gas</text></g></svg>`;
const STEPS = [
  { f: 'l', t: 'Gira il volante tutto a sinistra e tienilo fermo' },
  { f: 'r', t: 'Ora tutto a destra e tienilo fermo' },
  { f: 'th', t: 'Premi a fondo il gas e tienilo premuto' },
  { f: 'br', t: 'Premi a fondo il freno e tienilo premuto' },
  { k: 'up', t: 'Premi la paletta per salire di marcia', opt: 1 },
  { k: 'dn', t: 'Premi la paletta per scalare', opt: 1 },
  { k: 'ers', t: 'Premi il pulsante per il boost ERS', opt: 1 },
  { k: 'cam', t: 'Premi il pulsante per cambiare vista', opt: 1 },
  { k: 'fix', t: 'Premi il pulsante per riparare l’auto', opt: 1 },
  { k: 'pz', t: 'Premi il pulsante per la pausa', opt: 1 },
];

export function initMenu({ pads, state, back, onOpen = (/** @type {string} */ id) => {} }) {
  let dev = matchMedia('(pointer:coarse)').matches ? 'touch' : 'kb',
    tab = null,
    drawn = '',
    opener = null,
    hold = 0;
  const kd = {};
  const sheet = () => ['ctrl', 'opts', 'garage', 'corners', 'online'].map($).find((s) => !s.hidden),
    root = () => sheet() || ['clip', 'menu', 'pause', 'end', 'replay'].map($).find((s) => !s.hidden);
  const setDev = (d) => {
    if (d === dev && drawn) return;
    dev = d;
    hint();
  };
  function hint() {
    const k = pads.kind,
      ps = k === 'ps',
      H = {
        touch: [
          ['Pollice sx', 'sterzo'],
          ['Pollice dx', 'gas e freno'],
        ],
        kb: [
          ['↑ ↓', 'gas e freno'],
          ['← →', 'sterzo'],
          ['Spazio', 'boost'],
        ],
        pad: [
          [ps ? 'R2 L2' : 'RT LT', 'gas e freno'],
          ['Levetta', 'sterzo'],
          [ps ? '✕' : 'A', 'boost'],
        ],
        wheel: [
          ['Pedali', 'gas e freno'],
          ['Volante', 'sterzo'],
        ],
      }[dev];
    drawn = drawn || '-';
    $('hint').replaceChildren(
      ...H.flatMap(([a, b]) => {
        const e = document.createElement('kbd'),
          s = document.createElement('span');
        e.textContent = a;
        s.textContent = b;
        return [e, s];
      }),
    );
  }
  function open(id, t) {
    const s = $(id);
    opener = document.activeElement;
    for (const k of ['menu', 'pause', 'end']) $(k).inert = true;
    s.hidden = false;
    onOpen(id);
    if (id === 'ctrl') pick(t || dev);
    else {
      sync();
      $q(s, 'button,input').focus({ preventScroll: true });
    }
  }
  function close() {
    const s = sheet();
    if (!s) return false;
    if (pads.wiz) {
      pads.stop();
      drawn = '';
      pick('wheel');
      return true;
    }
    s.hidden = true;
    for (const k of ['menu', 'pause', 'end']) $(k).inert = false;
    opener?.focus?.({ preventScroll: true });
    return true;
  }
  function pick(t) {
    tab = t;
    $$('#tabs button').forEach((b) => {
      const o = b.dataset.d === t;
      b.setAttribute('aria-selected', String(o));
      b.tabIndex = o ? 0 : -1;
      if (o) b.focus({ preventScroll: true });
    });
    drawn = '';
    draw();
  }
  function draw() {
    const k = pads.kind,
      key = [tab, k, pads.ready, !!pads.cal, pads.blocked].join();
    if (key === drawn || pads.wiz) return;
    drawn = key;
    const B = $('board');
    let s = '',
      n = '';
    if (tab === 'kb') {
      s =
        `<div class="kbd">${KEYS.map((r) => `<div>${r.map(([c, l, a, w]) => `<i data-c="${c}" class="${a ? 'u' : ''}" style="flex:${w || 1}">${l}</i>`).join('')}</div>`).join('')}</div>` +
        list([
          ['↑ W', 'th'],
          ['↓ S', 'br'],
          ['← → A D', 'st'],
          ['Spazio Maiusc', 'ers'],
          ['E', 'up'],
          ['Q', 'dn'],
          ['C', 'cam'],
          ['R', 'fix'],
          ['Esc P', 'pz'],
          ['M', 'mute'],
        ]);
      n = 'Premi i tasti: si accendono qui.';
    }
    if (tab === 'touch') {
      s = `<div class="tel"><img src="tex/phone.webp" alt="Schermata di gioco sul telefono: sterzo a sinistra, freno, gas ed ERS a destra" width="1520" height="680"><b class="fin a"></b><b class="fin b"></b></div><ul class="acts tx"><li><kbd>Pollice sinistro</kbd>Scivola a destra o a sinistra: più ti sposti, più sterzi</li><li><kbd>Gas</kbd>Tieni premuto; scivola sul freno senza staccare il dito</li><li><kbd>ERS</kbd>Gas e boost elettrico insieme</li><li><kbd>Vista</kbd>Cambia telecamera</li></ul>`;
      n = 'Meglio con il telefono in orizzontale, ma funziona anche in verticale.';
    }
    if (tab === 'pad') {
      const ps = k === 'ps';
      s =
        padSvg(ps) +
        list(
          ps
            ? [
                ['R2', 'th'],
                ['L2', 'br'],
                ['Levetta', 'st'],
                ['✕', 'ers'],
                ['R1', 'up'],
                ['L1', 'dn'],
                ['△', 'cam'],
                ['○', 'fix'],
                ['Options', 'pz'],
              ]
            : [
                ['RT', 'th'],
                ['LT', 'br'],
                ['Levetta', 'st'],
                ['A', 'ers'],
                ['RB', 'up'],
                ['LB', 'dn'],
                ['Y', 'cam'],
                ['B', 'fix'],
                ['Menu', 'pz'],
              ],
        );
      n = pads.blocked
        ? 'Questo browser blocca i gamepad dentro la pagina. Prova con Chrome o Edge.'
        : k && k !== 'wheel'
          ? pads.ready
            ? `${pads.name} collegato. Muovi levette e grilletti. Tieni premuto ${ps ? '○' : 'B'} per uscire.`
            : `${pads.name} va configurato prima di usarlo.`
          : 'Collega il gamepad con il cavo o via Bluetooth, poi premi un pulsante.';
    }
    if (tab === 'wheel') {
      s = wheelSvg;
      n = pads.blocked
        ? 'Questo browser blocca i volanti dentro la pagina. Prova con Chrome o Edge.'
        : !k
          ? 'Collega volante e pedali via USB, poi premi un pulsante del volante.'
          : pads.cal
            ? `${pads.name}: configurato. Giralo per provarlo.`
            : k === 'wheel' && pads.ready
              ? `${pads.name} collegato. Se qualcosa non risponde, configuralo.`
              : `${pads.name} collegato: configuralo, bastano 30 secondi.`;
    }
    B.innerHTML = s;
    $('note').textContent = n;
    $('wiz').hidden = !(k && (tab === 'wheel' || (tab === 'pad' && !pads.ready)));
    $('wiz').textContent = pads.cal ? 'Rifai la configurazione' : 'Configura';
    $('skip').hidden = true;
    $('rum').hidden = !((tab === 'pad' && pads.canRumble) || (tab === 'touch' && navigator.vibrate && matchMedia('(pointer:coarse)').matches));
  }
  function wizard() {
    pads.startCal(STEPS, (s, i) => {
      if (!s) {
        drawn = '';
        draw();
        $('note').textContent = 'Fatto. Il gioco ricorda questo volante.';
        $('wiz').focus();
        return;
      }
      $('note').textContent = `${s.t} (${i + 1} di ${STEPS.length})`;
      $('wiz').hidden = true;
      $('skip').hidden = !s.opt;
    });
  }
  const lit = (a, v) =>
      $('board')
        .querySelectorAll(`[data-a="${a}"]`)
        .forEach((e) => e.classList.toggle('on', !!v)),
    A = (i, k, v) => $(i)?.setAttribute(k, v);
  function live() {
    if ($('ctrl').hidden) return;
    if (pads.wiz) {
      pads.calTick();
      return;
    }
    draw();
    const o = pads.o || {},
      d = pads.down || {},
      K = (...c) => c.some((x) => kd[x]);
    if (tab === 'kb') {
      $$('.kbd i').forEach((e) => e.classList.toggle('on', !!kd[e.dataset.c]));
      for (const a in ACT)
        lit(
          a,
          KEYS.flat().some(([c, , q]) => q === a && kd[c]),
        );
      return;
    }
    if (tab === 'touch') return;
    lit('th', o.th > 0.05);
    lit('br', o.br > 0.05);
    lit('st', Math.abs(o.st) > 0.05);
    for (const a of ['ers', 'up', 'dn', 'cam', 'fix', 'pz']) lit(a, d[a]);
    if (tab === 'pad') {
      const x = pads.p?.axes || [];
      A('gLS', 'transform', `translate(${(x[0] || 0) * 13} ${(x[1] || 0) * 13})`);
      A('gRS', 'transform', `translate(${(x[2] || 0) * 13} ${(x[3] || 0) * 13})`);
      for (const [i, v] of [
        ['gLT', o.br],
        ['gRT', o.th],
      ]) {
        A(i, 'height', 54 * (v || 0));
        A(i, 'y', 134 - 54 * (v || 0));
      }
    } else {
      const g = Math.round((o.st || 0) * 180);
      A('gW', 'transform', `rotate(${g} 270 218)`);
      const t = $('gG');
      if (t) t.textContent = g + '°';
      for (const [i, v] of [
        ['wB', o.br],
        ['wT', o.th],
      ]) {
        A(i, 'height', 190 * (v || 0));
        A(i, 'y', 190 - 190 * (v || 0));
      }
    }
  }
  // spostamento del fuoco nella direzione chiesta
  function move(k) {
    const r = root();
    if (!r) return;
    const cur = /** @type {any} */ (document.activeElement);
    if (cur?.type === 'range' && (k === 'L' || k === 'R')) {
      k === 'R' ? cur.stepUp() : cur.stepDown();
      cur.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const f = [...r.querySelectorAll('button,input')].filter((e) => e.offsetParent !== null && e.tabIndex >= 0);
    if (!r.contains(cur)) {
      ($q(r, '.go') || f[0])?.focus();
      return;
    }
    const a = cur.getBoundingClientRect(),
      cx = a.x + a.width / 2,
      cy = a.y + a.height / 2,
      [ux, uy] = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[k];
    let b = null,
      bd = 1e9;
    for (const e of f) {
      if (e === cur) continue;
      const q = e.getBoundingClientRect(),
        dx = q.x + q.width / 2 - cx,
        dy = q.y + q.height / 2 - cy,
        p = dx * ux + dy * uy,
        s = Math.abs(dx * uy) + Math.abs(dy * ux);
      if (p < 6) continue;
      const d = p + s * 2.2;
      if (d < bd) {
        bd = d;
        b = e;
      }
    }
    b?.focus();
    b?.scrollIntoView({ block: 'nearest' });
  }
  function nav(k, dt) {
    const c = !$('ctrl').hidden;
    if (c) {
      if (k === 'L' || k === 'R')
        if (!pads.wiz && pads.down && (pads.p?.buttons[14]?.pressed || pads.p?.buttons[15]?.pressed)) {
          const T = ['touch', 'kb', 'pad', 'wheel'];
          pick(T[(T.indexOf(tab) + (k === 'R' ? 1 : 3)) % 4]);
        }
      return;
    }
    if (k === 'ok') {
      if (!root()?.contains(document.activeElement)) $q(root(), '.go,.close')?.click();
      else /** @type {any} */ (document.activeElement).click();
    } else if (k === 'back') {
      if (!close()) back();
    } else if ('LRUD'.includes(k)) move(k);
  }
  const sync = () => {
      const c = pads.cfg;
      $('sens').value = c.sens;
      $('dz').value = c.dz;
      $('rot').value = c.rot;
      out();
    },
    out = () => {
      $('sensv').textContent = Math.round(pads.cfg.sens * 100) + '%';
      $('dzv').textContent = Math.round(pads.cfg.dz * 100) + '%';
      $('rotv').textContent = Math.round(900 / pads.cfg.rot / 10) * 10 + '°';
      $$('[data-vib]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.vib === pads.cfg.vib)));
    };
  for (const k of ['sens', 'dz', 'rot'])
    $(k).oninput = (e) => {
      pads.cfg[k] = +(/** @type {any} */ (e.target).value);
      pads.save();
      out();
    };
  $$('[data-vib]').forEach(
    (b) =>
      (b.onclick = () => {
        pads.cfg.vib = +b.dataset.vib;
        pads.save();
        out();
        pads.touch = matchMedia('(pointer:coarse)').matches;
        pads.play(260, 0.8, 0.6);
        pads.buzz(60);
      }),
  );
  $$('[data-open]').forEach((b) => (b.onclick = () => open(b.dataset.open)));
  $$('.close').forEach((b) => (b.onclick = close));
  $$('#tabs button').forEach(
    (b) =>
      (b.onclick = () => {
        pads.stop();
        pick(b.dataset.d);
      }),
  );
  $('wiz').onclick = wizard;
  $('skip').onclick = () => pads.skip();
  $('rum').onclick = () => {
    pads.touch = tab === 'touch';
    if (tab === 'touch') pads.buzz(120);
    else pads.play(500, 0.9, 0.7, 0.6, 0.6);
  };
  addEventListener(
    'keydown',
    (e) => {
      kd[e.code] = 1;
      if (/^(Arrow|Key[WASD]|Space)/.test(e.code)) setDev('kb');
      const r = root();
      if (!r || state() === 'race' || state() === 'grid') return;
      if (e.code === 'Escape' && sheet()) {
        e.stopImmediatePropagation();
        close();
        return;
      }
      const ar = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' }[e.code];
      if (!$('ctrl').hidden) {
        if (/** @type {any} */ (e.target).closest?.('#tabs') && ar && tab !== 'kb') {
          const T = ['touch', 'kb', 'pad', 'wheel'];
          pick(T[(T.indexOf(tab) + (ar === 'R' || ar === 'D' ? 1 : 3)) % 4]);
        }
        if (ar || (e.code === 'Space' && tab === 'kb')) e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.code === 'Enter' && !r.contains(/** @type {any} */ (e.target))) {
        $q(r, '.go')?.click();
        return;
      }
      if (ar && !(/** @type {any} */ (e.target).type === 'range' && 'LR'.includes(ar))) {
        e.preventDefault();
        move(ar);
      }
    },
    true,
  );
  addEventListener('keyup', (e) => {
    kd[e.code] = 0;
  });
  addEventListener('blur', () => {
    for (const k in kd) kd[k] = 0;
  });
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') {
        pads.touch = true;
        setDev('touch');
      }
    },
    true,
  );
  hint();
  return {
    open,
    close,
    nav,
    hint,
    get dev() {
      return dev;
    },
    setDev,
    sheet,
    tick(dt) {
      live();
      if (!$('ctrl').hidden && !pads.wiz && pads.down?.back) {
        hold += dt;
        if (hold > 0.7) {
          hold = 0;
          close();
        }
      } else hold = 0;
    },
  };
}
