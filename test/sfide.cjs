// Le sfide nel gioco vero: curve e medaglie, bacio al muro, settori, garage, nemesi, ingegnere
const { open, check } = require('./lib.cjs');
(async () => {
  const { b, p, errors } = await open({ storage: { opt: { mode: 'corner', q: 0, eng: 'testo' } } });
  // le 19 curve: il menu apre la griglia, l'autopilota fa la prova
  await p.click('#play');
  check((await p.locator('#cgrid button').count()) === 19, 'la griglia ha 19 curve');
  const drive = () =>
    p.evaluate(() => {
      __g.G.auto = false;
      let n = 0;
      // l'autopilota del gioco guida, le sfide contano come per il giocatore
      while (__g.G.st === 'race' && n++ < 4000) {
        __g.autodrive();
        __g.tick(1 / 60);
      }
      return { st: __g.G.st, t: __g.G.trial?.done, ref: __g.G.trial?.ref, res: document.getElementById('res').textContent };
    });
  const times = [];
  for (const n of [0, 5, 15, 16, 18]) {
    await p.evaluate((n) => __g.trial(n), n);
    const r = await drive();
    times.push(r.t / r.ref);
    check(r.st === 'end' && r.t > 3 && r.t < 30, `curva ${n + 1}: ${r.t?.toFixed(2)} s su riferimento ${r.ref?.toFixed(2)}, ${r.res}`);
  }
  check(times.every((q) => q < 1.15) && times.some((q) => q > 0.9), 'i tempi medaglia sono alla portata ma non regalati');
  check(await p.locator('#next').isVisible(), 'dopo la prova si passa alla curva successiva');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('monaco.corners.a') || '{}'));
  check(Object.keys(saved).length === 5, 'i tempi delle curve restano salvati');
  await p.keyboard.press('r');
  check((await p.evaluate(() => __g.G.st)) === 'race', 'R riparte subito dalla stessa curva');

  // giro lanciato: settori, tempo ideale, ingegnere
  const lap = await p.evaluate(() => {
    __g.opt.mode = 'time';
    __g.start();
    __g.G.auto = false;
    let n = 0;
    while (__g.G.lap < 3 && n++ < 20000) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
    return { lap: __g.G.lap, ideal: document.getElementById('ideal').textContent, col: [...document.getElementById('sectors').children].map((e) => e.className) };
  });
  check(lap.lap >= 3 && /^\d:\d\d\.\d{3}$/.test(lap.ideal), `due giri lanciati, tempo ideale ${lap.ideal}`);
  // frenata in anticipo: l'ingegnere lo dice
  const said = await p.evaluate(() => {
    const c = __g.corners[16], // Rascasse: la frenata di riferimento è intorno agli 80 m
      at = c.i * __g.tr.ds - 150;
    __g.start();
    __g.p.place(at, __g.tr.lerp(__g.tr.off, at), 30);
    __g.G.ps = null;
    let n = 0;
    while (n++ < 900) {
      const d = c.i * __g.tr.ds - __g.p.s;
      if (d < -30) break;
      __g.autodrive();
      if (d > 115 && d < 125) __g.p.ctl.br = 0.8;
      else if (d >= 125) __g.p.ctl.br = 0;
      __g.tick(1 / 60);
    }
    return __g.challenge().messages;
  });
  check(
    said.some((m) => /Freni \d+ metri prima/.test(m) && /Rascasse/.test(m)),
    'ingegnere: ' + (said.at(-1) || 'muto'),
  );

  // bacio al muro: rasente al rail i punti salgono, un tocco azzera
  const kiss = await p.evaluate(() => {
    __g.opt.mode = 'time';
    __g.start();
    const s = 120,
      tr = __g.tr;
    for (let i = 0; i < 90; i++) {
      __g.p.place(s + i * 0.6, tr.lerp(tr.wall[1], s + i * 0.6) - 1.3, 40);
      __g.lapStep(1 / 60);
    }
    const before = __g.challenge().kiss.score;
    __g.G.impact = 5;
    __g.lapStep(1 / 60);
    return { before, after: __g.challenge().kiss.score, best: __g.challenge().kiss.best };
  });
  check(kiss.before > 100 && kiss.after < 1 && kiss.best > 100, `bacio al muro: ${Math.floor(kiss.before)} punti, azzerati dal tocco`);

  // nemesi: il passo segue il record del giocatore, e se la ricorda
  const nem = await p.evaluate(() => {
    localStorage.setItem('monaco.best.a', '200');
    __g.opt.mode = 'race';
    __g.start();
    const slow = __g.rivals[0].sk;
    localStorage.setItem('monaco.best.a', '80');
    __g.start();
    const fast = __g.rivals[0].sk;
    __g.G.st = 'race';
    __g.G.t = 10;
    const r = __g.rivals[0];
    __g.G.prog = r.prog - 20;
    __g.nemesis();
    __g.G.prog = r.prog + 20;
    __g.nemesis();
    return { slow, fast, msg: __g.challenge().messages.at(-1), mem: localStorage.getItem('monaco.nemesis') };
  });
  check(nem.slow < nem.fast && /Duval/.test(nem.msg || ''), `nemesi: passo ${nem.slow.toFixed(3)} contro ${nem.fast.toFixed(3)}, "${nem.msg}"`);
  check(JSON.parse(nem.mem).mine === 1, 'la nemesi ricorda il sorpasso');

  // garage: bloccato finché non si guida, poi la livrea cambia davvero
  await p.evaluate(() => {
    __g.start();
    __g.toMenu();
  });
  await p.click('[data-open=garage]');
  const locked = await p.locator('#gitems button:disabled').count();
  check(locked > 0, `garage: ${locked} pezzi ancora bloccati`);
  await p.evaluate(() => localStorage.setItem('monaco.stats', JSON.stringify({ km: 999, laps: 99, kiss: 99999, medals: 57, wins: 9 })));
  await p.click('#garage .close');
  await p.click('[data-open=garage]');
  const before = await p.evaluate(() => __g.view.root.uuid);
  await p.getByRole('button', { name: 'Notte' }).click();
  check((await p.locator('#gitems button:disabled').count()) === 0 && (await p.evaluate(() => __g.view.root.uuid)) !== before, 'la livrea scelta ricostruisce l’auto');
  await p.keyboard.press('Escape');
  check(await p.locator('#garage').isHidden(), 'Esc chiude il garage');

  check(errors.length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await b.close();
})();
