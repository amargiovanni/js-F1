// Gara completa senza rendering: tastiera simulata (solo tasti pieni) contro 7 avversari
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.slice(0, 300)));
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
  await p.addInitScript(
    (o) => {
      localStorage.setItem('monaco.opt', o);
      const t = setInterval(() => {
        if (window.__g) {
          window.__g.stop = true;
          clearInterval(t);
        }
      }, 1);
    },
    JSON.stringify({ mode: process.argv[2] || 'race', diff: +(process.argv[3] || 1), assist: process.argv[4] !== '0', auto: true, q: 0 }),
  );
  await p.goto('http://game.test/');
  await p.waitForSelector('#load.off', { state: 'attached', timeout: 40000 });
  await p.evaluate(() => __g.start());
  const t0 = Date.now();
  let r;
  do {
    r = await p.evaluate((kb) => {
      const g = __g,
        P = g.p,
        tr = g.tr,
        L = window.L || (window.L = { hits: [], pos: [], min: 99, stuck: 0, laps: [] });
      for (let i = 0; i < 1200; i++) {
        if (g.G.st === 'end') break;
        const u = Math.max(P.u, 0),
          la = 6 + u * 0.34,
          q = tr.at(P.s + la, tr.lerp(tr.off, P.s + la) * 0.8),
          dx = q.x - P.x,
          dz = q.z - P.z,
          S = Math.sin(P.psi),
          C = Math.cos(P.psi),
          rt = -C * dx + S * dz,
          fw = S * dx + C * dz,
          a = Math.atan2(rt, fw) - Math.atan2(P.v, Math.max(u, 5)) * 0.5,
          k = (2 * Math.sin(a)) / la,
          need = (k * u * u) / 22 + (u < 14 ? k * 7 : 0);
        const cur = P.ctl.st;
        g.keys.lt = need < cur - 0.12 || need < -0.75 ? 1 : 0;
        g.keys.rt = need > cur + 0.12 || need > 0.75 ? 1 : 0;
        const v = 0.93 * Math.min(tr.lerp(g.bot(), P.s + u * 0.12), tr.lerp(g.bot(), P.s + u * 0.3));
        g.keys.up = u < v ? 1 : 0;
        g.keys.dn = u > v + 2.5 ? 1 : 0;
        if (g.G.st === 'race' && u < 1.5) L.stuck++;
        else L.stuck = 0;
        if (L.stuck > 240) {
          P.place(P.s, tr.lerp(tr.off, P.s), 0);
          L.stuck = 0;
          L.res = (L.res || 0) + 1;
        }
        g.tick(1 / 60);
        if (P.hit > 2) L.hits.push([P.hint, +P.hit.toFixed(1)]);
        if (g.G.lap !== L.l) {
          L.l = g.G.lap;
          L.laps.push(+(g.G.last || 0).toFixed(1));
          L.pos.push(g.G.pos);
        }
      }
      return {
        st: g.G.st,
        t: +g.G.t.toFixed(1),
        lap: g.G.lap,
        laps: L.laps,
        pos: L.pos,
        dmg: +P.dmg.toFixed(2),
        nh: L.hits.length,
        hits: L.hits.slice(0, 14),
        res: L.res || 0,
        riv: g.rivals.map((r) => +(r.prog / tr.L).toFixed(2)),
      };
    });
  } while (r.st !== 'end' && Date.now() - t0 < 300000 && !(r.lap > 2 && process.argv[2] === 'time'));
  console.log(process.argv.slice(2).join(' '), JSON.stringify(r));
  if ((r.st !== 'end' && process.argv[2] !== 'time') || r.res) process.exitCode = 1;
  await b.close();
})();
