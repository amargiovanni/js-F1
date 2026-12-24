// Replay da regia TV e clip verticale
const { open, check } = require('./lib.cjs');
(async () => {
  const { b, p, errors } = await open({ viewport: { width: 960, height: 540 }, storage: { opt: { mode: 'race', q: 0, assist: false, eng: 'testo' } } });
  const run = await p.evaluate(() => {
    window.T = (n) => {
      for (let i = 0; i < n; i++) __g.tick(1 / 60);
    };
    __g.start();
    __g.G.st = 'race';
    __g.G.fly = 1;
    for (let i = 0; i < 600; i++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
    // un urto vero, da rivedere
    const s = 3100;
    __g.p.place(s, __g.tr.lerp(__g.tr.wall[1], s) - 2.5, 32);
    __g.p.psi -= 0.32;
    __g.G.ps = null;
    T(200);
    const end = { x: __g.p.x, wing: __g.p.wing, frames: __g.replayFrames() };
    __g.finish();
    return end;
  });
  check(run.frames > 300 && !run.wing, `registrati ${run.frames} fotogrammi, urto compreso`);
  await p.waitForSelector('#end:not([hidden])');
  await p.click('#end .replay');
  const rep = await p.evaluate(() => {
    const cams = new Set(),
      seen = [];
    let slow = false,
      pieces = 0;
    for (let i = 0; i < 1500; i++) {
      const before = __g.replayState().t;
      __g.tick(1 / 30);
      const d = __g.replayState().t - before;
      if (d > 0 && d < 0.02) slow = true;
      cams.add(__g.G.rcam);
      seen.push([__g.p.x, __g.p.z]);
      pieces = Math.max(pieces, __g.debrisCount());
    }
    __g.render();
    const moved = seen.reduce((d, q, i) => d + (i ? Math.min(20, Math.hypot(q[0] - seen[i - 1][0], q[1] - seen[i - 1][1])) : 0), 0);
    return { st: __g.G.st, cams: cams.size, moved, slow, pieces };
  });
  check(rep.st === 'replay' && rep.moved > 100, `il replay rivede la corsa (${rep.moved.toFixed(0)} m)`);
  check(rep.cams >= 4, `la regia cambia inquadratura: ${rep.cams} telecamere`);
  check(rep.slow && rep.pieces > 10, `l’incidente va al rallentatore con ${rep.pieces} pezzi in volo`);
  await p.click('#rcam');
  check((await p.textContent('#rcam')) !== 'Regia automatica', 'la telecamera si sceglie a mano');

  // la clip: registra in tempo reale, 720×1280
  await p.click('#rclip');
  check(await p.evaluate(() => __g.recording()), 'registrazione avviata');
  // il video va a tempo reale, il gioco qui avanza a passi lunghi per non aspettare il rendering software
  await p.evaluate(async () => {
    for (let i = 0; i < 400 && __g.recording(); i++) {
      __g.tick(0.2);
      __g.render();
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await p.waitForSelector('#clip:not([hidden])', { timeout: 180000 });
  const clip = await p.evaluate(async () => {
    const blob = await (await fetch(document.getElementById('clipvideo').src)).blob(),
      c = document.getElementById('clipcanvas');
    return { size: blob.size, type: blob.type, w: c.width, h: c.height, name: document.getElementById('clipsave').download, canvas: document.getElementById('gl').width };
  });
  check(clip.size > 30000 && clip.w === 720 && clip.h === 1280, `clip ${clip.name}, ${(clip.size / 1e6).toFixed(1)} MB, ${clip.w}×${clip.h}`);
  check(clip.canvas >= 700 && clip.canvas !== 720, 'finita la clip lo schermo torna com’era');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  const back = await p.evaluate(() => ({ st: __g.G.st, x: __g.p.x }));
  check(back.st === 'end' && Math.abs(back.x - run.x) < 1, 'uscendo si torna dov’era la gara');
  check(errors.length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await b.close();
})();
