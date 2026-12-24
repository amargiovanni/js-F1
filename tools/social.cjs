// Genera public/social.jpg (1200×630), l'anteprima dei link sui social, dal motore del gioco. node tools/social.cjs
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  { open } = require('../test/lib.cjs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const { b, p } = await open({ viewport: { width: 2400, height: 1260 }, gpu: true, storage: { opt: { mode: 'race', q: 2, assist: true, eng: 'spento' } } });
  await p.addStyleTag({ content: 'body>*:not(#gl){display:none!important}' });
  await p.evaluate(() => {
    for (let i = 0; i < 30; i++) __g.tick(1 / 60);
    __g.render();
  });
  await p.waitForTimeout(500); // il titolo si ridisegna quando il carattere è pronto
  await p.evaluate(() => {
    const s0 = 2450;
    __g.start();
    __g.G.st = 'race';
    __g.G.fly = 1;
    __g.G.auto = false;
    __g.p.place(s0, __g.tr.lerp(__g.tr.off, s0), 45);
    __g.rivals.forEach((r, i) => Object.assign(r, { s: s0 - 8 - i * 7, e: __g.tr.lerp(__g.tr.off, s0 - 8 - i * 7) + (i % 2 ? 2.6 : -2.4), v: 45, psi: null }));
    for (let i = 0; i < 25; i++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
    const q = __g.p,
      c = __g.cam,
      S = Math.sin(q.psi),
      C = Math.cos(q.psi),
      g = __g.view.root.position.y,
      word = c.children.find((o) => o.userData.r);
    c.position.set(q.x + S * 5 - C * 2.2, g + 0.5, q.z + C * 5 + S * 2.2);
    c.fov = 44;
    c.updateProjectionMatrix();
    c.lookAt(q.x, g + 1.2, q.z);
    const D = 8.6,
      H = 2 * D * Math.tan((c.fov * Math.PI) / 360),
      k = H * c.aspect * 0.88;
    word.visible = true;
    word.scale.set(k, k / word.userData.r, 1);
    word.position.set(0, H * 0.15, -D);
    __g.fx.uniforms.k.value = 0.018;
    c.updateMatrixWorld(true);
    __g.render();
  });
  const scene = await p.screenshot();
  await b.close();
  const b2 = await chromium.launch(),
    q = await b2.newPage({ viewport: { width: 1200, height: 630 } });
  await q.route('**/*', (r) => {
    const u = new URL(r.request().url()).pathname;
    if (u === '/scena.png') return r.fulfill({ body: scene, contentType: 'image/png' });
    r.fulfill({ path: u === '/' ? path.join(__dirname, 'social.html') : path.join(ROOT, 'public', u) });
  });
  await q.goto('http://social.test/');
  await q.evaluate(() => document.fonts.ready);
  await q.screenshot({ path: path.join(ROOT, 'public/social.jpg'), type: 'jpeg', quality: 86 });
  console.log('public/social.jpg', Math.round(fs.statSync(path.join(ROOT, 'public/social.jpg')).size / 1024) + ' kB');
  await b2.close();
})();
