// Incidenti nel gioco vero: pezzi che volano, safety car, penalità, ritiri, box, fine gara
const { open, check } = require('./lib.cjs');
(async () => {
  const { b, p, errors } = await open({ storage: { opt: { mode: 'race', q: 0, assist: false, eng: 'testo' } } });
  const run = (body) => p.evaluate(body);
  await run(() => {
    window.T = (n) => {
      for (let i = 0; i < n; i++) __g.tick(1 / 60);
    };
    window.hitWall = (speed, angle) => {
      const s = 3100,
        tr = __g.tr;
      __g.p.place(s, tr.lerp(tr.wall[1], s) - 2.5, speed);
      __g.p.psi -= angle;
      __g.G.ps = null;
      for (let i = 0; i < 90 && !__g.debrisCount(); i++) __g.tick(1 / 60);
    };
    window.go = () => {
      __g.start();
      __g.G.st = 'race';
      __g.G.fly = 1;
      T(30);
    };
    go();
  });
  const wing = await run(() => {
    hitWall(32, 0.32);
    T(30);
    return { wing: __g.p.wing, mesh: __g.view.fwg.visible, debris: __g.debrisCount(), sc: !!__g.sc, flag: !document.getElementById('flag').hidden };
  });
  check(!wing.wing && !wing.mesh && wing.debris > 10, `urto: ala persa e ${wing.debris} pezzi in volo`);
  check(wing.sc && wing.flag, 'safety car in pista con la bandiera');
  const queue = await run(() => {
    T(60 * 8);
    const v = __g.rivals.filter((r) => !r.out).map((r) => r.v);
    // sorpasso vietato: scavalca un avversario
    const r = __g.rivals.find((r) => r.prog - __g.G.prog > 0) || __g.rivals[0];
    __g.G.prog = r.prog - 10;
    T(1);
    __g.G.prog = r.prog + 10;
    T(1);
    return { max: Math.max(...v), penalty: __g.G.penalty };
  });
  check(queue.max <= 41, `avversari in fila, al massimo ${queue.max.toFixed(0)} m/s`);
  check(queue.penalty >= 5 && queue.penalty <= 40, `sorpasso sotto safety car: ${queue.penalty} secondi di penalità`);
  const green = await run(() => {
    T(60 * 30);
    return { sc: !!__g.sc, debris: __g.debrisCount() };
  });
  check(!green.sc && green.debris === 0, 'la safety car rientra e i detriti vengono rimossi');
  const pit = await run(() => {
    __g.p.u = 20;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    const wait = __g.G.pit;
    __g.keys.up = 1;
    T(120);
    const still = __g.p.u;
    T(60 * 5);
    const after = __g.p.u;
    __g.keys.up = 0;
    return { wait, still, after, wing: __g.p.wing, mesh: __g.view.fwg.visible };
  });
  check(pit.wait === 6 && Math.abs(pit.still) < 0.5 && pit.after > 2 && pit.wing && pit.mesh, `box: fermo 6 s, poi riparte riparato (${pit.after.toFixed(1)} m/s)`);
  const rev = await run(() => {
    go();
    T(240);
    hitWall(30, 0.5);
    T(120);
    const before = [__g.debrisCount(), __g.view.fwg.visible];
    __g.openReplay();
    const opened = __g.G.st;
    T(60);
    __g.closeReplay();
    return { opened, before, after: [__g.debrisCount(), __g.view.fwg.visible] };
  });
  check(rev.opened === 'replay' && rev.before[0] > 0 && String(rev.before) === String(rev.after), `dopo il replay la scena è quella di prima (${rev.after[0]} pezzi)`);
  const late = await run(() => {
    go();
    hitWall(75, 0.5);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    return { dead: __g.p.dead, pit: __g.G.pit };
  });
  check(late.dead && !late.pit, 'con l’auto distrutta non si ripara');
  const rival = await run(() => {
    go();
    const r = __g.rivals[2];
    __g.hitRival(r, 12);
    T(60);
    __g.finish();
    return { out: r.out, broken: r.broken, v: r.v, list: document.getElementById('list').textContent };
  });
  check(rival.out && rival.broken && rival.v === 0 && /ritirato/.test(rival.list), 'un avversario colpito forte si ritira');
  const dead = await run(() => {
    go();
    hitWall(75, 0.5);
    const d = __g.p.dead;
    __g.G.st = 'race';
    T(60 * 4);
    return { d, st: __g.G.st, res: document.getElementById('res').textContent };
  });
  check(dead.d && dead.st === 'end' && dead.res === 'Gara finita', 'urto violento: auto distrutta e gara finita');
  const safe = await run(() => {
    __g.opt.assist = true;
    go();
    hitWall(75, 0.5);
    T(30);
    return { debris: __g.debrisCount(), sc: !!__g.sc, wing: __g.p.wing };
  });
  check(safe.debris === 0 && !safe.sc && safe.wing, 'con gli aiuti attivi nessun pezzo vola');
  check(errors.length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await b.close();
})();
