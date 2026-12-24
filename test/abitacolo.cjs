// Abitacolo: il volante gira con lo sterzo, le braccia restano attaccate alle mani, gli specchietti riflettono
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => {
    console.log('ERR', e.message);
    process.exitCode = 1;
  });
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
    g.start();
    for (let i = 0; i < 900 && g.G.st !== 'race'; i++) g.tick(1 / 60);
    g.setCam(2);
    g.p.place(120, 0, 20);
    const read = (key) => {
      g.keys.lt = key === 'lt';
      g.keys.rt = key === 'rt';
      for (let i = 0; i < 30; i++) g.tick(1 / 60);
      g.render();
      return { delta: +g.p.delta.toFixed(3), ...g.cockpit.check() };
    };
    return { right: read('rt'), left: read('lt'), mirrors: g.cockpit.mirrors.filter((m) => m.material.map?.isRenderTargetTexture).length };
  });
  console.log(JSON.stringify(r));
  const ok = (x) => x.gap < 0.005 && x.hands === 2;
  if (!(r.right.delta > 0 && r.right.angle > 0.3 && r.left.delta < 0 && r.left.angle < -0.3 && ok(r.right) && ok(r.left) && r.mirrors === 2)) process.exitCode = 1;
  await b.close();
})();
