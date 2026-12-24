// Difetti trovati in revisione: ognuno con la sua prova
const { open, check } = require('./lib.cjs');
(async () => {
  const worker = (await import('../worker/index.js')).default,
    ok = { limit: async () => ({ success: true }) },
    env = { DB: (await import('./d1.mjs')).d1(), RL: ok, RL_READ: ok };
  const route = async (r, u) => {
    if (u.host !== 'game.test' || !u.pathname.startsWith('/api/')) return false;
    const req = r.request(),
      res = await worker.fetch(new Request(u.href, { method: req.method(), headers: await req.allHeaders(), body: req.postData() ?? undefined }), env);
    await r.fulfill({ status: res.status, body: await res.text(), headers: Object.fromEntries(res.headers) });
    return true;
  };
  // lega salvata che sul server non esiste più
  const { b, p, errors } = await open({ route, storage: { opt: { mode: 'race', q: 0, eng: 'spento', assist: false }, league: 'AAAAAAAAAA' } });
  await p.click('#menu [data-open=online]');
  await p.waitForFunction(() => /non esiste più/.test(document.getElementById('onmsg').textContent));
  check(!(await p.isDisabled('#dgo')), 'una lega scaduta non spegne la sfida del giorno');
  await p.click('#online .close');

  // Esc su un replay aperto dalla pausa: si torna in pausa
  await p.evaluate(() => {
    __g.start();
    __g.G.auto = false;
    for (let n = 0; n < 900; n++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
  });
  await p.keyboard.press('Escape');
  await p.click('#pause .replay');
  await p.keyboard.press('Escape');
  check((await p.evaluate(() => __g.G.st)) === 'pause', 'Esc chiude il replay e la gara resta in pausa');

  // sfida del giorno: niente «Ricomincia»
  await p.click('#pause .home');
  await p.click('[data-o=mode][data-v=\'"daily"\']');
  await p.click('#play');
  await p.waitForFunction(() => !document.getElementById('dgo').disabled);
  await p.click('#dgo');
  await p.waitForFunction(() => __g.G.st === 'race');
  await p.keyboard.press('Escape');
  check(await p.isHidden('#again'), 'nella sfida del giorno la pausa non offre «Ricomincia»');
  await p.click('#pause .home');

  // cambiare livrea non deve far passare il titolo davanti all'auto
  await p.click('#menu [data-open=garage]');
  await p.evaluate(() => __g.tick(1 / 30));
  await p.click('#garage .close');
  check(errors.filter((e) => !/status of 404/.test(e)).length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await b.close();
})();
