// Audio: rende con OfflineAudioContext lo stesso codice del gioco, con telemetria simulata.
// node test/audio.cjs [file.s16] salva anche il suono, 44100 Hz a 16 bit mono
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  { check } = require('./lib.cjs');
const D = path.join(__dirname, '../public');
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    errors = [];
  p.on('console', (m) => console.log(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url()),
      f = D + u.pathname;
    u.pathname === '/'
      ? r.fulfill({ body: '<html></html>', contentType: 'text/html' })
      : fs.existsSync(f)
        ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' })
        : r.fulfill({ status: 404 });
  });
  await p.goto('http://game.test/');
  const { bank, seconds, pcm } = await p.evaluate(async () => {
    const { Sound } = await import('/js/audio.js'),
      SR = 44100,
      T = 14,
      c = new OfflineAudioContext(2, SR * T, SR);
    c.resume = () => Promise.resolve();
    window.AudioContext = function () {
      return c;
    };
    const s = new Sound();
    await s.load();
    s.start();
    for (let i = 0; i < 100 && !s.buf; i++) await new Promise((r) => setTimeout(r, 50));
    const bank = !!s.buf;
    let rpm = 4200,
      g = 1,
      v = 5,
      cut = 0;
    const st = (t) => {
      let th = 1,
        slip = 0,
        lock = 0,
        kerb = false,
        tun = t > 7 && t < 9.5;
      if (t < 9.5) {
        rpm += 4200 / g / 60;
        v += 6 / 60;
        cut -= 1 / 60;
        if (rpm > 11700) {
          rpm *= 0.8;
          g *= 1.4;
          cut = 0.05;
          s.shift(true);
        }
      } else {
        th = 0;
        v = Math.max(8, v - 38 / 60);
        rpm = Math.max(4300, rpm - 80);
        slip = 0.6;
        lock = t > 10.5 && t < 11.5 ? 1 : 0;
      }
      kerb = t > 6 && t < 6.5;
      s.update({ rpm, th, v, slip, lock, kerb, tun, cut: cut > 0, crowd: 0.3, others: [{ rpm: 9000, dop: 1, th: 1, d: 12, pan: 0.4 }, null], dist: null });
      if (!s.h1 && t > 12) {
        s.h1 = 1;
        s.hit(9);
      }
    };
    st(0);
    s.launch();
    for (let i = 1; i < T * 60; i++) {
      const t = (Math.floor((i * SR) / 60 / 128) * 128) / SR;
      c.suspend(t).then(() => {
        st(t);
        OfflineAudioContext.prototype.resume.call(c);
      });
    }
    const o = await c.startRendering(),
      L = o.getChannelData(0),
      n = new Int16Array(L.length);
    for (let i = 0; i < n.length; i++) n[i] = Math.max(-1, Math.min(1, L[i])) * 32000;
    const R = [];
    for (let q = 0; q < T; q++) {
      let e = 0,
        m = 0;
      for (let i = q * SR; i < (q + 1) * SR; i++) {
        e += L[i] * L[i];
        m = Math.max(m, Math.abs(L[i]));
      }
      R.push({ db: Math.round(10 * Math.log10(e / SR + 1e-9)), peak: m });
    }
    let q = '';
    const B = new Uint8Array(n.buffer);
    for (let i = 0; i < B.length; i += 32768) q += String.fromCharCode(...B.subarray(i, i + 32768));
    return { bank, seconds: R, pcm: btoa(q) };
  });
  console.log('dB/picco al secondo', seconds.map((s) => s.db + '/' + s.peak.toFixed(2)).join(' '));
  check(bank, 'i suoni si caricano');
  check(seconds.length === 14 && seconds.every((s) => s.db > -60), 'il motore si sente in ogni secondo');
  check(
    seconds.every((s) => Number.isFinite(s.db) && s.peak <= 1),
    'nessun campione fuori scala',
  );
  check(!errors.length, `nessun errore ${errors[0] || ''}`);
  if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(pcm, 'base64'));
  await b.close();
})();
