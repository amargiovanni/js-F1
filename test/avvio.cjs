// Avvio: la barra avanza sempre, qualcosa si muove anche a pagina occupata, e «pronto» vuol dire pronto
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  { check } = require('./lib.cjs');
const D = path.join(__dirname, '../public'),
  T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 763 }, hasTouch: true, isMobile: true, reducedMotion }),
      p = await ctx.newPage(),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => {
      const f = D + new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html');
      return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' }) : r.abort();
    });
    await p.addInitScript(() => {
      localStorage.setItem('monaco.opt', '{"q":1}');
      window.bars = [];
      document.addEventListener('DOMContentLoaded', () => {
        const bar = document.getElementById('bar'),
          load = document.getElementById('load');
        new MutationObserver(() => bars.push(Number(bar.style.transform.match(/[\d.]+/)[0]))).observe(bar, { attributes: true });
        new MutationObserver(() => {
          const i = __g.R.info;
          window.off = { full: bar.offsetWidth / bar.parentElement.offsetWidth, frames: i.render.frame, programs: i.programs.length };
          __g.stop = true;
        }).observe(load, { attributes: true, attributeFilter: ['class'] });
      });
    });
    await p.goto('http://game.test/');
    const anim = await p.evaluate(() => {
      const a = document.getAnimations().find((a) => a.effect.pseudoElement === '::after');
      return a && [a.playState, Object.keys(a.effect.getKeyframes()[0]).filter((k) => ['transform', 'opacity'].includes(k))].flat().join(' ');
    });
    await p.waitForFunction(() => window.off, null, { timeout: 90000 });
    const r = await p.evaluate(() => {
      __g.render();
      return { bars, off, after: __g.R.info.programs.length };
    });
    check(anim === (reducedMotion === 'reduce' ? 'running opacity' : 'running transform'), `${reducedMotion}: animazione fuori dal thread principale (${anim})`);
    check(
      r.bars.length > 15 && r.bars.every((v, i) => !i || v >= r.bars[i - 1]) && r.bars.at(-1) === 1 && r.off.full === 1,
      `${reducedMotion}: la barra avanza in ${r.bars.length} passi senza tornare indietro`,
    );
    check(r.off.frames > 0, `${reducedMotion}: la schermata va via dopo il primo fotogramma`);
    check(r.after === r.off.programs, `${reducedMotion}: nessuno shader da compilare dopo (${r.off.programs})`);
    check(!errors.length, `${reducedMotion}: nessun errore ${errors[0] || ''}`);
    await ctx.close();
  }
  await b.close();
})();
