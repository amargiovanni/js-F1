// Difetti trovati in revisione: ognuno con la sua prova
const { open, check } = require('./lib.cjs'),
  fs = require('fs'),
  path = require('path');
(async () => {
  const worker = (await import('../worker/index.js')).default,
    ok = { limit: async () => ({ success: true }) },
    env = { DB: (await import('./d1.mjs')).d1(), RL: ok, RL_READ: ok };
  const route = async (r, u) => {
    if (u.host !== 'game.test' || !u.pathname.startsWith('/api/')) return false;
    const req = r.request(),
      res = await worker.fetch(new Request(u.href, { method: req.method(), headers: await req.allHeaders(), body: req.postData() ?? undefined }), env);
    await r.fulfill({ status: res.status, body: await res.text(), headers: Object.fromEntries(res.headers) });
    return true;
  };
  // lega salvata che sul server non esiste più
  const { b, p, errors } = await open({ route, storage: { opt: { mode: 'race', q: 0, eng: 'spento', assist: false }, league: 'AAAAAAAAAA' } });
  await p.click('#menu [data-open=online]');
  await p.waitForFunction(() => /non esiste più/.test(document.getElementById('onmsg').textContent));
  check(!(await p.isDisabled('#dgo')), 'una lega scaduta non spegne la sfida del giorno');
  await p.click('#online .close');

  // Esc su un replay aperto dalla pausa: si torna in pausa
  await p.evaluate(() => {
    __g.start();
    __g.G.auto = false;
    for (let n = 0; n < 900; n++) {
      __g.autodrive();
      __g.tick(1 / 60);
    }
  });
  await p.keyboard.press('Escape');
  await p.click('#pause .replay');
  await p.keyboard.press('Escape');
  check((await p.evaluate(() => __g.G.st)) === 'pause', 'Esc chiude il replay e la gara resta in pausa');

  // sfida del giorno: niente «Ricomincia»
  await p.click('#pause .home');
  await p.click('[data-o=mode][data-v=\'"daily"\']');
  await p.click('#play');
  await p.waitForFunction(() => !document.getElementById('dgo').disabled);
  await p.click('#dgo');
  await p.waitForFunction(() => __g.G.st === 'race');
  await p.keyboard.press('Escape');
  check(await p.isHidden('#again'), 'nella sfida del giorno la pausa non offre «Ricomincia»');
  await p.click('#pause .home');

  // cambiare livrea non deve far passare il titolo davanti all'auto
  await p.click('#menu [data-open=garage]');
  await p.evaluate(() => __g.tick(1 / 30));
  await p.click('#garage .close');
  check(errors.filter((e) => !/status of 404/.test(e)).length === 0, 'nessun errore in console ' + errors.slice(0, 3).join(' | '));
  await b.close();

  // un pixel non valido non deve annerire lo schermo; senza protezione lo fa davvero
  for (const guard of [false, true]) {
    const strip = async (r, u) => {
      if (guard || u.pathname !== '/js/main.js') return false;
      const src = fs.readFileSync(path.join(__dirname, '../public/js/main.js'), 'utf8');
      await r.fulfill({ contentType: 'text/javascript', body: src.replace('guardBloom(app.bloom);', '') });
      return true;
    };
    const n = await open({ route: strip, viewport: { width: 320, height: 180 }, storage: { opt: { mode: 'race', q: 2, eng: 'spento' } } });
    const black = await n.p.evaluate(() => {
      __g.tick(1 / 60);
      const word = __g.cam.children.find((o) => o.userData.r),
        bad = new word.constructor(word.geometry, __g.scene.children.find((o) => o.isPoints).material.clone());
      Object.assign(bad.material, {
        uniforms: { z: { value: 0 } },
        vertexShader: 'void main(){gl_Position=vec4(position.xy*.05,0.,1.);}',
        fragmentShader: 'uniform float z;void main(){gl_FragColor=vec4(vec3(z/z),1.);}',
        depthTest: false,
        transparent: false,
      });
      bad.frustumCulled = false;
      bad.renderOrder = 99;
      __g.scene.add(bad);
      __g.render();
      const c = document.createElement('canvas'),
        x = c.getContext('2d');
      c.width = 32;
      c.height = 18;
      x.drawImage(document.getElementById('gl'), 0, 0, 32, 18);
      const d = x.getImageData(0, 0, 32, 18).data;
      let k = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 9) k++;
      return k / 576;
    });
    check(guard ? black < 0.05 : black > 0.2, `${guard ? 'con' : 'senza'} protezione un pixel non valido annerisce il ${Math.round(black * 100)}% dello schermo`);
    await n.b.close();
  }

  // riflessi: un pixel non valido accanto all'auto non deve entrare nella mappa che illumina le carrozzerie
  for (const guard of [false, true]) {
    const strip = async (r, u) => {
      if (guard || (u.pathname !== '/js/car.js' && u.pathname !== '/js/post.js')) return false;
      const src = fs.readFileSync(path.join(__dirname, '../public', u.pathname), 'utf8');
      await r.fulfill({
        contentType: 'text/javascript',
        body: src.replaceAll('clamp(mk.r,0.,1.)', 'mk.r').replace('guardReflections((this.pm = new THREE.PMREMGenerator(app.R)))', '(this.pm = new THREE.PMREMGenerator(app.R))'),
      });
      return true;
    };
    const n = await open({ route: strip, viewport: { width: 320, height: 180 }, storage: { opt: { mode: 'race', q: 1, eng: 'spento' } } });
    const bad = await n.p.evaluate(async () => {
      const { probe } = await import('/js/post.js'),
        THREE = await import('three');
      const invalid = (rt, face) => {
        const d = new Uint16Array(rt.width * rt.height * 4);
        __g.R.setRenderTarget(null);
        __g.R.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, d, face);
        return d.reduce((k, v) => k + ((v & 0x7fff) >= 0x7c00 ? 1 : 0), 0);
      };
      // vernice con l'ombreggiatura estrapolata, come sui triangoli visti di taglio
      let paint = null;
      __g.rivals[0].m.root.traverse((o) => {
        if (o.isMesh && o.geometry.attributes.msk) paint = o.material;
      });
      const g = new THREE.PlaneGeometry(2, 2),
        s = new THREE.Scene(),
        c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2),
        t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
      g.setAttribute(
        'msk',
        new THREE.BufferAttribute(
          new Float32Array(16).fill(1).map((_, i) => (i % 4 ? 0 : 2000)),
          4,
        ),
      );
      c.position.z = 1;
      s.add(new THREE.Mesh(g, paint));
      s.environment = __g.scene.environment;
      __g.R.setRenderTarget(t);
      __g.R.render(s, c);
      const shade = invalid(t);
      // un pixel non valido davanti alla sonda, qualunque sia la causa
      const spot = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          uniforms: { z: { value: 0 } },
          vertexShader: 'void main(){gl_Position=vec4(position.xy*.1,0.,1.);}',
          fragmentShader: 'uniform float z;void main(){gl_FragColor=vec4(vec3(z/z),1.);}',
          depthTest: false,
          side: THREE.DoubleSide,
        }),
      );
      spot.frustumCulled = false;
      spot.renderOrder = 99;
      __g.scene.add(spot);
      for (let i = 0; i < 13; i++) probe.step();
      return { shade, seen: invalid(probe.rt, 0), map: invalid(probe.pr) };
    });
    const label = guard ? 'con' : 'senza';
    check(guard ? bad.shade === 0 : bad.shade > 0, `${label} protezione l’ombreggiatura estrapolata dà ${bad.shade} valori non validi`);
    check(bad.seen > 0 && (guard ? bad.map === 0 : bad.map > 0), `${label} protezione un pixel non valido ne lascia ${bad.map} nella mappa dei riflessi`);
    check(!guard || n.errors.length === 0, 'riflessi: nessun errore in console ' + n.errors.slice(0, 2).join(' | '));
    await n.b.close();
  }

  // anteprima dei link: immagine esistente, della misura dichiarata, abbastanza leggera per tutti
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'),
    meta = (k) => html.match(new RegExp(`(?:property|name)="${k}" content="([^"]+)"`))?.[1],
    jpg = fs.readFileSync(path.join(__dirname, '../public', new URL(meta('og:image')).pathname));
  let at = 2;
  while (jpg[at + 1] < 0xc0 || jpg[at + 1] > 0xc2) at += 2 + jpg.readUInt16BE(at + 2);
  check(String([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)]) === String([meta('og:image:width'), meta('og:image:height')]), 'anteprima social della misura dichiarata');
  check(
    jpg.length < 300 * 1024 && meta('twitter:card') === 'summary_large_image' && meta('og:title') && meta('og:image:alt'),
    `anteprima social completa, ${Math.round(jpg.length / 1024)} kB`,
  );
})();
