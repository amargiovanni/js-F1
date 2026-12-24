// Apre il gioco in un browser senza rete: i file di public/ sono serviti su http://game.test
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const D = path.join(__dirname, '..', 'public');
const TYPES = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.json': 'application/json',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
};

// le stesse intestazioni di sicurezza che serve Cloudflare: una violazione della CSP fa fallire la prova
const HEADERS = Object.fromEntries(
  fs
    .readFileSync(path.join(D, '_headers'), 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('  '))
    .map((l) => [l.slice(2, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]),
);

async function open({ viewport = { width: 1280, height: 720 }, touch = false, gpu = false, storage = {}, errors = [], route, query = '' } = {}) {
  const b = await chromium.launch({ args: gpu ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport, hasTouch: touch, isMobile: touch });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (route && (await route(r, u))) return;
    const f = u.host === 'game.test' ? D + (u.pathname === '/' ? '/index.html' : u.pathname) : null;
    if (f && fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'text/plain', headers: f.endsWith('.html') ? HEADERS : {} });
    return r.abort();
  });
  await p.addInitScript((data) => {
    for (const [k, v] of Object.entries(data)) if (!sessionStorage.getItem('seeded')) localStorage.setItem('monaco.' + k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
    const t = setInterval(() => {
      if (window.__g) {
        window.__g.stop = true;
        clearInterval(t);
      }
    }, 1);
  }, storage);
  await p.goto('http://game.test/' + query);
  await p.waitForSelector('#load.off', { state: 'attached', timeout: 90000 });
  return { b, p, errors };
}
/** Esce con errore al primo controllo fallito. */
function check(cond, msg) {
  console.log((cond ? 'ok   ' : 'FAIL ') + msg);
  if (!cond) process.exitCode = 1;
}
module.exports = { open, check };
