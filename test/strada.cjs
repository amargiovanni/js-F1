// cerca geometria che attraversa il volume percorribile
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  S = path.join(__dirname, '..'),
  D = S + '/public';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 320, height: 200 } });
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
      ? r.fulfill({ body: fs.readFileSync(f), contentType: { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' }[path.extname(f)] || 'text/plain' })
      : r.abort();
  });
  await p.addInitScript(() => {
    localStorage.setItem('monaco.opt', '{"q":0}');
    const t = setInterval(() => {
      if (window.__g) {
        window.__g.stop = true;
        clearInterval(t);
      }
    }, 1);
  });
  await p.goto('http://game.test/');
  await p.waitForSelector('#load.off', { state: 'attached', timeout: 40000 });
  console.log(
    await p.evaluate(() => {
      const g = __g,
        tr = g.tr,
        N = tr.N,
        H = new Map(),
        add = (k, t) => (H.get(k) || H.set(k, []).get(k)).push(t);
      const skip = new Set();
      g.rivals.forEach((r) => r.m.root.traverse((o) => skip.add(o)));
      g.view.root.traverse((o) => skip.add(o));
      let id = 0;
      const info = [];
      const C = 6,
        near = new Set();
      for (let i = 0; i < N; i++) for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) near.add(Math.floor(tr.x[i] / C) + a + ',' + (Math.floor(tr.z[i] / C) + c));
      g.scene.updateMatrixWorld(true);
      const v = [];
      g.scene.traverse((o) => {
        if (!o.isMesh || skip.has(o) || (!o.geometry.index && !o.geometry.attributes.position)) return;
        const P = o.geometry.attributes.position,
          I = o.geometry.index,
          n = I ? I.count : P.count,
          me = id++;
        info.push((o.material.color?.getHexString?.() || '') + ' ' + n / 3 + (o.isInstancedMesh ? ' inst' : '') + (o.material.map ? ' map' : ''));
        const ms = [];
        if (o.isInstancedMesh)
          for (let k = 0; k < o.count; k++) {
            const m = o.matrix.clone();
            o.getMatrixAt(k, m);
            m.premultiply(o.matrixWorld);
            ms.push(m.elements);
          }
        else ms.push(o.matrixWorld.elements);
        for (const e of ms) {
          if (o.isInstancedMesh && !near.has(Math.floor(e[12] / C) + ',' + Math.floor(e[14] / C))) continue;
          for (let t = 0; t < n; t += 3) {
            const q = [];
            for (let j = 0; j < 3; j++) {
              const k = I ? I.getX(t + j) : t + j,
                x = P.getX(k),
                y = P.getY(k),
                z = P.getZ(k);
              q.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
            }
            const x0 = Math.floor(Math.min(q[0], q[3], q[6]) / C),
              x1 = Math.floor(Math.max(q[0], q[3], q[6]) / C),
              z0 = Math.floor(Math.min(q[2], q[5], q[8]) / C),
              z1 = Math.floor(Math.max(q[2], q[5], q[8]) / C);
            if ((x1 - x0) * (z1 - z0) > 4000) continue;
            q.id = me;
            for (let a = x0; a <= x1; a++) for (let c = z0; c <= z1; c++) if (near.has(a + ',' + c)) add(a + ',' + c, q);
          }
        }
      });
      const hit = (A, B, q) => {
        const e1 = [q[3] - q[0], q[4] - q[1], q[5] - q[2]],
          e2 = [q[6] - q[0], q[7] - q[1], q[8] - q[2]],
          d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
          cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
          dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
          h = cr(d, e2),
          a = dt(e1, h);
        if (Math.abs(a) < 1e-9) return 0;
        const s = [A[0] - q[0], A[1] - q[1], A[2] - q[2]],
          u = dt(s, h) / a;
        if (u < 0 || u > 1) return 0;
        const w = cr(s, e1),
          vv = dt(d, w) / a;
        if (vv < 0 || u + vv > 1) return 0;
        const t = dt(e2, w) / a;
        return t >= 0 && t <= 1;
      };
      const out = {};
      for (let i = 0; i < N; i++)
        for (const f of [-0.93, -0.6, -0.3, 0, 0.3, 0.6, 0.93])
          for (const y of [0.35, 1, 2, 3.2]) {
            const pt = (k) => {
                const j = (k + N) % N,
                  e = f * (f < 0 ? tr.wall[0][j] : tr.wall[1][j]);
                return [tr.x[j] - tr.tz[j] * e, tr.h[j] + y, tr.z[j] + tr.tx[j] * e];
              },
              A = pt(i),
              B = pt(i + 1),
              k = new Set([A, B].map((p) => Math.floor(p[0] / C) + ',' + Math.floor(p[2] / C)));
            for (const c of k)
              for (const q of H.get(c) || [])
                if (hit(A, B, q)) {
                  const w = (out[q.id] = out[q.id] || { m: info[q.id], n: 0, at: {} });
                  w.n++;
                  (w.at[i] = w.at[i] || new Set()).add(f + '@' + y);
                }
          }
      return (
        Object.values(out)
          .map(
            (w) =>
              w.m +
              ' | ' +
              w.n +
              ' | ' +
              Object.entries(w.at)
                .slice(0, 14)
                .map(([i, s]) => i + ':' + [...s].slice(0, 5).join(' '))
                .join('  '),
          )
          .join('\n') || 'nessuna intersezione'
      );
    }),
  );
  await b.close();
})();
