// node shot.cjs <prefix> <w> <h> "<cam>:<sampleIndex>:<speed>" ...
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const [, , pre, w, h, ...sh] = process.argv,
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', (m) => {
    if (/TypeError|ReferenceError/.test(m.text())) setTimeout(() => process.exit(1), 300);
  });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 700)));
  p.on('pageerror', (e) => setTimeout(() => process.exit(1), 300) && console.log('ERR', e.message, e.stack?.slice(0, 400)));
  const ct = {
    '.js': 'text/javascript',
    '.html': 'text/html',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.glb': 'model/gltf-binary',
    '.mp3': 'audio/mpeg',
  };
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    let f;
    if (u.host === 'cdn.jsdelivr.net') f = S + '/node_modules/three/' + u.pathname.split('three@0.170.0/')[1];
    else if (u.host === 'game.test') f = D + (u.pathname === '/' ? '/index.html' : u.pathname);
    else return r.abort();
    fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: ct[path.extname(f)] || 'text/plain' }) : r.fulfill({ status: 404, body: '' });
  });
  await p.addInitScript(() => {
    localStorage.setItem('monaco.opt', JSON.stringify({ mode: 'race', diff: 1, assist: true, auto: true, q: 1 }));
    const t = setInterval(() => {
      if (window.__g) {
        window.__g.stop = !window.__live;
        clearInterval(t);
      }
    }, 1);
  });
  const t0 = Date.now();
  await p.goto('http://game.test/');
  await p.waitForSelector('#load.off, #err', { timeout: 40000, state: 'attached' }).catch(async () => console.log('LOAD FAIL', await p.textContent('#msg')));
  console.log('boot', Date.now() - t0);
  await p.addStyleTag({ content: '.nohud > *:not(canvas){display:none!important}#load{display:none!important}' });
  for (const [n, s] of sh.entries()) {
    const t = Date.now();
    const inf = await p.evaluate((s) => {
      const g = __g;
      g.stop = true;
      const [c, i, v] = s.split(':').map(Number);
      if (s[0] === 'm') {
        for (let k = 0; k < 30; k++) g.tick(0.03);
        g.render();
        return 'menu';
      }
      if (g.G.st === 'menu') {
        g.start();
        g.G.auto = true;
        for (let k = 0; k < 20; k++) g.tick(0.05);
      }
      if (i >= 0) {
        g.G.st = 'race';
        g.p.place(i * 3, g.tr.lerp(g.tr.off, i * 3), v);
        g.rivals.forEach((r, k) => {
          r.s = g.tr.mod(i * 3 + (k < 4 ? 14 + k * 11 : -12 - k * 12));
          r.dev = 0;
          r.v = v;
          r.go = 0;
          r.psi = null;
        });
      }
      g.setCam(c);
      const m = i >= 0 ? 24 : 90;
      for (let k = 0; k < m; k++) {
        g.tick(1 / 60);
      }
      if (window.__o) {
      }
      const o = s.split(':').slice(3).map(Number);
      if (o.length) {
        const V = g.cam.position.constructor,
          v = new V(o[0], o[1], o[2]);
        g.view.root.updateMatrixWorld(true);
        g.cam.position.copy(g.view.root.localToWorld(v));
        g.cam.up.set(0, 1, 0);
        g.cam.lookAt(g.view.root.localToWorld(new V(o[3] || 0, o[4] ?? 0.5, o[5] || 0)));
        g.cam.fov = o[6] || 40;
        g.cam.updateProjectionMatrix();
        document.body.classList.add('nohud');
      }
      g.render();
      return JSON.stringify({ kmh: (g.p.u * 3.6) | 0, e: +g.p.e.toFixed(1), tri: g.R.info.render.triangles, calls: g.R.info.render.calls });
    }, s);
    await p.screenshot({ path: `${S}/${pre}${n}.png` });
    console.log(s, inf, Date.now() - t, 'ms');
  }
  await b.close();
})();
