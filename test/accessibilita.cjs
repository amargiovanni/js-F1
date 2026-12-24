// Accessibilità: scansione axe (WCAG 2.2 AA) di ogni schermata e percorso da sola tastiera
const { open, check } = require('./lib.cjs');
const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

(async () => {
  for (const [label, viewport, touch] of [
    ['desktop', { width: 1280, height: 720 }, false],
    ['telefono', { width: 360, height: 740 }, true],
  ]) {
    const { b, p, errors } = await open({ viewport, touch, storage: { opt: { mode: 'race', q: 0, eng: 'spento' } } });
    const tick = (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) __g.tick(1 / 30);
      }, n);
    const scan = async (name) => {
      await p.evaluate(AXE);
      const bad = await p.evaluate(async () => {
        const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return r.violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(', ')}`,
        );
      });
      check(!bad.length, `${label} · ${name}: ${bad.length ? bad.join(' | ') : 'nessuna violazione'}`);
      // niente scorrimento orizzontale e niente comandi fuori schermo
      const wide = await p.evaluate(() =>
        [...document.querySelectorAll('button, a[href], input')]
          .filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1))
          .map((e) => e.id || e.textContent.trim()),
      );
      check(!wide.length, `${label} · ${name}: tutto entro la larghezza ${wide.slice(0, 4).join(', ')}`);
    };
    const focused = () => p.evaluate(() => document.activeElement.textContent.trim().slice(0, 40) || document.activeElement.id);

    await tick(5);
    await scan('menu');
    for (const [id, name] of [
      ['online', 'sfide online'],
      ['garage', 'garage'],
      ['ctrl', 'comandi'],
      ['opts', 'opzioni'],
    ]) {
      // solo tastiera: si raggiunge il pulsante, Invio apre, Esc chiude e il fuoco torna lì
      await p.focus(`#menu [data-open=${id}]`);
      await p.keyboard.press('Enter');
      await tick(2);
      check(await p.locator('#' + id).isVisible(), `${label} · ${name} si apre da tastiera`);
      await scan(name);
      await p.keyboard.press('Escape');
      check(
        (await p.locator('#' + id).isHidden()) && (await p.evaluate((id) => document.activeElement.dataset.open === id, id)),
        `${label} · ${name}: Esc chiude e il fuoco torna al pulsante`,
      );
    }
    // il menu si percorre col Tab e ogni modalità si sceglie con Invio
    const seen = new Set();
    await p.evaluate(() => document.activeElement.blur());
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('Tab');
      seen.add(await focused());
    }
    check(
      ['Gara', 'Giro lanciato', 'Le 19 curve', 'Sfida del giorno', 'In pista'].every((t) => [...seen].some((s) => s.startsWith(t))),
      `${label} · col Tab si raggiungono modalità e partenza`,
    );
    await p.focus('[data-o=mode][data-v=\'"corner"\']');
    await p.keyboard.press('Enter');
    await p.focus('#play');
    await p.keyboard.press('Enter');
    check(await p.locator('#corners').isVisible(), `${label} · la griglia delle curve si apre da tastiera`);
    await scan('curve');
    await p.keyboard.press('Tab');
    await p.keyboard.press('Enter');
    await tick(10);
    check((await p.evaluate(() => __g.G.st)) === 'race', `${label} · si parte con la sola tastiera`);
    await scan('in pista');
    await p.keyboard.press('Escape');
    check(await p.locator('#pause').isVisible(), `${label} · Esc mette in pausa`);
    await scan('pausa');
    await p.keyboard.press('Escape');
    await tick(200);
    await p.evaluate(() => {
      __g.opt.mode = 'race';
      __g.start();
      __g.G.st = 'race';
      for (let i = 0; i < 200; i++) __g.tick(1 / 30);
      __g.finish();
    });
    await p.waitForSelector('#end:not([hidden])');
    await scan('fine gara');
    await p.focus('#end .replay');
    await p.keyboard.press('Enter');
    await tick(5);
    await scan('replay');
    await p.keyboard.press('Escape');
    check(await p.locator('#end').isVisible(), `${label} · dal replay si esce con Esc`);
    check(errors.filter((e) => !/Failed to load|ERR_FAILED/.test(e)).length === 0, `${label} · nessun errore in console`);
    await b.close();
  }
})();
