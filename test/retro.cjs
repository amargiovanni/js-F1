// Retromarcia: tenendo il freno da fermo l'auto arretra e nessun fotogramma va in errore
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 320, height: 200 } });
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    const f =
      u.host === 'cdn.jsdelivr.net'
        ? S + '/node_modules/three/' + u.pathname.split('three@0.170.0/')[1]
        : u.host === 'game.test'
          ? D + (u.pathname === '/' ? '/index.html' : u.pathname)
          : null;
    f && fs.existsSync(f)
      ? r.fulfill({
          body: fs.readFileSync(f),
          contentType:
            {
              '.js': 'text/javascript',
              '.html': 'text/html',
              '.json': 'application/json',
              '.jpg': 'image/jpeg',
              '.webp': 'image/webp',
              '.glb': 'model/gltf-binary',
              '.mp3': 'audio/mpeg',
            }[path.extname(f)] || 'text/plain',
        })
      : r.abort();
  });
  await p.addInitScript(() => {
    localStorage.setItem('monaco.opt', JSON.stringify({ mode: 'race', diff: 1, assist: true, auto: true, q: 0 }));
    const t = setInterval(() => {
      if (window.__g) {
        window.__g.stop = true;
        clearInterval(t);
      }
    }, 1);
  });
  await p.goto('http://game.test/');
  await p.waitForSelector('#load.off', { state: 'attached', timeout: 40000 });
  const r = await p.evaluate(() => {
    const g = __g;
    let errors = 0,
      first = '',
      minU = 0;
    const tick = () => {
      try {
        g.tick(1 / 60);
      } catch (e) {
        errors++;
        first ||= e.message;
      }
    };
    g.start();
    for (let i = 0; i < 900 && g.G.st !== 'race'; i++) tick();
    g.keys.dn = 1;
    for (let i = 0; i < 240; i++) {
      tick();
      minU = Math.min(minU, g.p.u);
    }
    return { st: g.G.st, minU: +minU.toFixed(2), errors, first };
  });
  console.log(JSON.stringify(r));
  if (r.errors || r.st !== 'race' || r.minU > -1) process.exitCode = 1;
  await b.close();
})();
