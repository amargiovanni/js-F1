// gamepad e volante simulati: guida, vibrazione, menu, taratura, scollegamento
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 700, height: 420 } });
  let bad = 0;
  p.on('pageerror', (e) => {
    bad++;
    console.log('ERR', e.message, e.stack?.slice(0, 300));
  });
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url()),
      f =
        u.host === 'cdn.jsdelivr.net'
          ? S + '/node_modules/three/' + u.pathname.split('three@0.170.0/')[1]
          : u.host === 'game.test'
            ? D + (u.pathname === '/' ? '/index.html' : u.pathname)
            : null;
    f && fs.existsSync(f)
      ? r.fulfill({
          body: fs.readFileSync(f),
          contentType:
            { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg' }[path.extname(f)] ||
            'text/plain',
        })
      : r.abort();
  });
  await p.addInitScript(() => {
    localStorage.setItem('monaco.qv', '2');
    localStorage.setItem('monaco.opt', JSON.stringify({ q: 0, auto: false }));
    window.P = [];
    window.RB = [];
    navigator.getGamepads = () => P;
    window.mk = (id, n, ax, map = 'standard') => ({
      id,
      index: 0,
      connected: true,
      mapping: map,
      axes: Array(ax).fill(0),
      buttons: Array.from({ length: n }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: { effects: ['dual-rumble', 'trigger-rumble'], playEffect: async (t, o) => RB.push([t, o]) },
    });
    window.set = (i, v) => {
      P[0].buttons[i] = { pressed: v > 0.5, value: v };
    };
    window.T = (n = 1) => {
      for (let i = 0; i < n; i++) __g.tick(1 / 60);
    };
    window.tap = (i) => {
      set(i, 1);
      T();
      set(i, 0);
      T();
    };
    const t = setInterval(() => {
      if (window.__g) {
        __g.stop = true;
        clearInterval(t);
      }
    }, 1);
  });
  await p.goto('http://game.test/');
  await p.waitForSelector('#load.off', { state: 'attached', timeout: 45000 });
  const ok = (n, v) => {
      if (!v) bad++;
      console.log(v ? 'ok  ' : 'NO  ', n);
    },
    ev = (f) => p.evaluate(f);
  ok('senza gamepad: suggerimenti da tastiera', await ev(() => (T(3), document.getElementById('hint').textContent.includes('Spazio'))));
  ok(
    'gamepad riconosciuto e suggerimenti aggiornati',
    await ev(() => {
      P[0] = mk('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)', 17, 4);
      T(3);
      return __g.pads.kind === 'xbox' && document.getElementById('hint').textContent.includes('RT');
    }),
  );
  ok(
    'croce direzionale sposta il fuoco',
    await ev(() => {
      tap(12);
      tap(12);
      const a = document.activeElement;
      tap(14);
      return a.tagName === 'BUTTON' && document.activeElement.tagName === 'BUTTON' && a !== document.activeElement;
    }),
  );
  ok(
    'Comandi: B tenuto premuto chiude, un tocco no',
    await ev(() => {
      __g.menu.open('ctrl', 'pad');
      tap(1);
      const a = !document.getElementById('ctrl').hidden;
      set(1, 1);
      T(50);
      set(1, 0);
      T();
      return a && document.getElementById('ctrl').hidden;
    }),
  );
  ok(
    'A avvia la gara, telecamera arriva dietro',
    await ev(() => {
      document.activeElement.blur();
      tap(0);
      const s = __g.G.st === 'grid';
      T(150);
      return s && __g.G.fly === 1;
    }),
  );
  ok(
    'sterzo, gas e freno analogici',
    await ev(() => {
      __g.G.st = 'race';
      __g.p.place(120, 0, 40);
      P[0].axes[0] = 0.6;
      set(7, 0.5);
      T(20);
      const c = { ...__g.p.ctl };
      P[0].axes[0] = 0;
      set(7, 0);
      set(6, 0.4);
      T(10);
      const d = { ...__g.p.ctl };
      set(6, 0);
      window.dbg = [c.st, c.th, d.br];
      return c.st > 0.3 && c.st < 0.6 && Math.abs(c.th - 0.5) < 0.02 && Math.abs(d.br - 0.4) < 0.02 && !c.dig;
    }),
  );
  ok(
    'cambio manuale dai dorsali',
    await ev(() => {
      __g.p.place(120, 0, 40);
      __g.p.auto = false;
      __g.p.gear = 4;
      T(10);
      const g = __g.p.gear;
      tap(5);
      return __g.p.gear === g + 1;
    }),
  );
  ok(
    'vibrazione: colpo, cordolo, bloccaggio ai grilletti',
    await ev(() => {
      const f = __g.pads,
        base = { v: 40, kerb: false, slip: 0, spin: 0, lock: 0, hit: 0 };
      const go = (o) => {
        RB.length = 0;
        f.imp = 0;
        f.nx = 0;
        f.feel({ ...base, ...o }, 0.016);
        return RB[0];
      };
      const a = go({ hit: 8 }),
        k = go({ kerb: true }),
        l = go({ lock: 1 }),
        n = go({});
      return a[1].strongMagnitude > 0.9 && k[1].strongMagnitude > 0.2 && l[0] === 'trigger-rumble' && l[1].leftTrigger > 0.5 && !n;
    }),
  );
  ok(
    'Start mette in pausa e riprende',
    await ev(() => {
      tap(9);
      const a = __g.G.st;
      tap(9);
      return a === 'pause' && __g.G.st === 'race';
    }),
  );
  ok(
    'scollegamento: pausa',
    await ev(() => {
      const g = P[0];
      P = [];
      const e = new Event('gamepaddisconnected');
      e.gamepad = g;
      dispatchEvent(e);
      T();
      return __g.G.st === 'pause';
    }),
  );
  ok(
    'volante sconosciuto: chiede la configurazione',
    await ev(() => {
      document.querySelector('#pause .home').click();
      P = [mk('Thrustmaster T300RS Racing wheel (Vendor: 044f)', 13, 6, '')];
      T(3);
      __g.menu.open('ctrl', 'wheel');
      T(2);
      return !__g.pads.ready && !document.getElementById('wiz').hidden;
    }),
  );
  await ev(() => document.getElementById('wiz').click());
  const hold = async (f, ms = 750) => {
    await ev(f);
    const t = Date.now();
    while (Date.now() - t < ms) {
      await ev(() => T());
      await p.waitForTimeout(40);
    }
  };
  await hold(() => {
    P[0].axes[0] = -1;
  });
  await hold(() => {
    P[0].axes[0] = 1;
  });
  await hold(() => {
    P[0].axes[0] = 0;
    P[0].axes[2] = 1;
  }, 100);
  await hold(() => {
    P[0].axes[2] = -1;
  });
  await hold(() => {
    P[0].axes[2] = 1;
  }, 600);
  await hold(() => {
    P[0].axes[5] = 1;
  }, 100);
  await hold(() => {
    P[0].axes[5] = -1;
  });
  await hold(() => {
    P[0].axes[5] = 1;
  }, 600);
  console.log('     ', await p.textContent('#note'));
  for (const i of [4, 5, 0]) {
    await hold(() => 0, 80);
    await p.evaluate((i) => set(i, 1), i);
    await hold(() => 0, 80);
    await p.evaluate((i) => set(i, 0), i);
    await hold(() => 0, 80);
  }
  for (let i = 0; i < 3; i++) await p.evaluate(() => document.getElementById('skip').click());
  ok(
    'taratura completata e salvata',
    await ev(() => {
      T(2);
      const c = JSON.parse(localStorage.getItem('monaco.padcal'))[P[0].id];
      window.cc = c;
      return __g.pads.ready && c.st.a === 0 && c.th.a === 2 && c.br.a === 5 && c.k.up === 4 && c.k.dn === 5 && c.k.ers === 0;
    }),
  );
  console.log('     ', JSON.stringify(await ev(() => cc)));
  ok(
    'volante tarato: sterzo e pedali giusti',
    await ev(() => {
      __g.menu.close();
      __g.start();
      T(150);
      __g.G.st = 'race';
      __g.p.place(120, 0, 40);
      P[0].axes[0] = 0.2;
      P[0].axes[2] = -1;
      T(10);
      const c = __g.p.ctl;
      return Math.abs(c.st - 0.5) < 0.02 && c.th > 0.97 && c.br === 0;
    }),
  );
  console.log(bad ? 'FALLITI ' + bad : 'tutto ok');
  await b.close();
  process.exitCode = bad ? 1 : 0;
})();
