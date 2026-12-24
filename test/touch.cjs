// multitouch vero via CDP: sterzo + gas insieme, scivolamento gas->freno, rilascio
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h] of [
    [390, 760],
    [760, 340],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    p.on('pageerror', (e) => console.log('ERR', e.message));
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
      const t = setInterval(() => {
        if (window.__g) {
          window.__g.stop = true;
          clearInterval(t);
        }
      }, 1);
    });
    await p.goto('http://game.test/');
    await p.waitForSelector('#load.off', { state: 'attached', timeout: 40000 });
    await p.evaluate(() => {
      __g.start();
      for (let i = 0; i < 20; i++) __g.tick(0.05);
      __g.G.st = 'race';
      __g.p.place(120, 0, 30);
    });
    const c = await p.context().newCDPSession(p),
      bx = async (q) => {
        const r = await p.locator(q).boundingBox();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      },
      T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([o, id]) => ({ x: o.x, y: o.y, id })) }),
      st = async (l) => (
        await p.waitForTimeout(250),
        p
          .evaluate((l) => {
            for (let i = 0; i < 12; i++) __g.tick(1 / 60);
            const c = __g.p.ctl;
            return `${l}: sterzo ${c.st.toFixed(2)} gas ${c.th.toFixed(2)} freno ${c.br.toFixed(2)} ers ${!!c.boost}`;
          }, l)
          .then(console.log)
      );
    const s = await bx('#steer'),
      g = await bx('[data-p=up]'),
      f = await bx('[data-p=dn]'),
      e = await bx('[data-p=ers]'),
      r = { x: s.x + 40, y: s.y };
    console.log(w, h, await p.evaluate(() => __g.opt?.q ?? localStorage.getItem('monaco.opt')));
    await T('touchStart', [[s, 1]]);
    await T('touchMove', [[r, 1]]);
    await T('touchStart', [
      [r, 1],
      [g, 2],
    ]);
    await st('sterzo+gas');
    await T('touchMove', [
      [r, 1],
      [f, 2],
    ]);
    await st('scivolo su freno');
    await T('touchMove', [
      [s, 1],
      [e, 2],
    ]);
    await st('centro+ers');
    await T('touchEnd', []);
    await st('rilascio');
    await p.evaluate(() => __g.render());
    await p.screenshot({ path: S + `/t${w}.png` });
    const ov = await p.evaluate(() => {
      const q = ['#dash', '#steer', '#pedals', '#tb', '#map'].map((s) => [s, document.querySelector(s)?.getBoundingClientRect()]).filter((a) => a[1]?.width),
        o = [];
      for (let i = 0; i < q.length; i++)
        for (let j = i + 1; j < q.length; j++) {
          const A = q[i][1],
            B = q[j][1];
          if (A.left < B.right && B.left < A.right && A.top < B.bottom && B.top < A.bottom) o.push(q[i][0] + q[j][0]);
        }
      return 'sovrapposti: ' + (o.join() || 'nessuno');
    });
    console.log(ov);
    await p.close();
  }
  await b.close();
})();
