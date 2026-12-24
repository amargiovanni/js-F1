// Online nel gioco vero, con il Worker dietro: fantasma, sfida del giorno, lega, cancellazione
const { open, check } = require('./lib.cjs');
(async () => {
  const worker = (await import('../worker/index.js')).default,
    env = { DB: (await import('./d1.mjs')).d1(), RL: { limit: async () => ({ success: true }) }, RL_READ: { limit: async () => ({ success: true }) } };
  const route = async (r, u) => {
    if (u.host !== 'game.test' || !u.pathname.startsWith('/api/')) return false;
    const req = r.request(),
      res = await worker.fetch(new Request(u.href, { method: req.method(), headers: await req.allHeaders(), body: req.postData() ?? undefined }), env);
    await r.fulfill({ status: res.status, body: await res.text(), headers: Object.fromEntries(res.headers) });
    return true;
  };
  const storage = { opt: { mode: 'time', q: 0, eng: 'spento' } };
  const A = await open({ route, storage });
  const lapIt = (p) =>
    p.evaluate(() => {
      __g.start();
      __g.G.auto = false;
      for (let n = 0; __g.G.lap < 2 && n < 20000; n++) {
        __g.autodrive();
        __g.tick(1 / 60);
      }
      return __g.G.last;
    });
  const t = await lapIt(A.p);
  check(t > 60 && t < 120, `Alice chiude un giro in ${t?.toFixed(3)} s`);
  await A.p.evaluate(() => __g.toMenu());
  await A.p.click('#menu [data-open=online]');
  await A.p.waitForFunction(() => !document.getElementById('dgo').disabled);
  await A.p.click('#gsend');
  await A.p.waitForSelector('#onlink:not([hidden])');
  const link = await A.p.inputValue('#onlink');
  check(/^http:\/\/game\.test\/\?g=[A-Za-z0-9]{12}$/.test(link), 'link del fantasma: ' + link);

  // sfida del giorno: un tentativo vero
  await A.p.click('#dgo');
  await A.p.waitForFunction(() => __g.G.st === 'race' && __g.opt.mode === 'daily');
  const day = await A.p.evaluate(() => {
    __g.G.auto = false;
    for (let n = 0; __g.G.st === 'race' && n < 4000; n++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
    return { st: __g.G.st, mode: __g.opt.mode, assist: __g.p.assist };
  });
  await A.p.waitForFunction(() => /oggi|registrato/.test(document.getElementById('extra').textContent));
  check(day.st === 'end' && day.mode === 'daily' && day.assist, 'sfida del giorno corsa: ' + (await A.p.textContent('#extra')));
  await A.p.click('#end .go');
  await A.p.waitForSelector('#onboard li.me');
  check(/Tentativi rimasti: 2/.test(await A.p.textContent('#dtext')), 'classifica del giorno con il mio tempo e 2 tentativi rimasti');

  // lega: Alice la crea
  await A.p.click('#lcreate');
  await A.p.waitForSelector('#lshare:not([hidden])');
  const league = await A.p.inputValue('#onlink');
  check(/\?l=[A-Z2-9]{10}$/.test(league), 'link della lega: ' + league);

  // Bob riceve i due link: corre contro il fantasma ed entra in lega
  const B = await open({ route, storage, query: '?g=' + link.split('=')[1] });
  await B.p.waitForSelector('#rivalbar:not([hidden])');
  check(/ti sfida: 1:/.test(await B.p.textContent('#rivaltext')), await B.p.textContent('#rivaltext'));
  const ghost = await B.p.evaluate(() => {
    __g.start();
    __g.G.auto = false;
    for (let n = 0; __g.G.lap < 1 || __g.G.lapT < 10; n++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
    const g = __g.scene.children.filter((o) => o.visible && o.children.some((c) => c.isGroup)).length;
    return { g, x: __g.p.x };
  });
  check(ghost.g >= 2, 'il fantasma è in pista accanto a me');
  const C = await open({ route, storage, query: '?l=' + league.split('=')[1] });
  await C.p.waitForSelector('#ljoin:not([hidden])');
  await C.p.click('#ljoin');
  await C.p.click('#online .close');
  await lapIt(C.p);
  await C.p.evaluate(() => __g.toMenu());
  await C.p.click('#menu [data-open=online]');
  await C.p.waitForSelector('#onboard li.me');
  check(true, 'chi entra in lega compare in classifica dopo un giro');

  // cancellazione: spariscono i dati di Alice, restano quelli degli altri
  await A.p.click('.sheet:not([hidden]) summary');
  await A.p.click('#forget');
  await A.p.waitForFunction(() => /Cancellati/.test(document.getElementById('onmsg').textContent));
  check(env.DB.all('SELECT * FROM ghosts').length === 0 && env.DB.all('SELECT * FROM league_times').length === 1, '«Cancella i miei dati» toglie solo i propri');

  // server giù: il gioco continua
  env.DB.down();
  await C.p.click('#online .close');
  await C.p.click('#menu [data-open=online]');
  await C.p.waitForFunction(() => /continua senza/.test(document.getElementById('dtext').textContent));
  check(true, 'se il server non risponde il gioco lo dice e va avanti');

  const errors = [...A.errors, ...B.errors, ...C.errors].filter((e) => !/status of 500/.test(e));
  check(errors.length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await Promise.all([A.b.close(), B.b.close(), C.b.close()]);
})();
