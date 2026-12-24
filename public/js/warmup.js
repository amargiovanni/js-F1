// Riscaldamento: shader e immagini passano alla scheda grafica a piccoli passi, prima di togliere la schermata iniziale
import { app } from './state.js';
import { probe, step } from './post.js';

const SLICE = 24; // ms di lavoro prima di ridare fiato alla pagina

/** Immagini usate dai materiali della scena, una volta sola. */
function textures() {
  const found = new Set();
  app.scene.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m) continue;
      for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture) found.add(v);
      for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture && !u.value.isRenderTargetTexture) found.add(u.value);
    }
  });
  return [...found];
}
/** Compila senza bloccare. Il bersaglio è quello della post-produzione: con un altro gli shader sarebbero da rifare. */
async function compile(from, to, label) {
  const list = [...app.scene.children],
    old = app.R.getRenderTarget();
  let done = 0;
  await Promise.all(
    list.map(async (o) => {
      app.R.setRenderTarget(app.comp.renderTarget1);
      const ready = app.R.compileAsync(o, app.cam, app.scene);
      app.R.setRenderTarget(old);
      // un driver che non risponde non deve tenere ferma la partenza: al peggio si compila al primo uso
      await Promise.race([ready, new Promise((r) => setTimeout(r, 15000))]);
      done++;
      await step(from + ((to - from) * done) / list.length, label);
    }),
  );
}
export async function warmup() {
  await compile(0.8, 0.88, 'Accendo i motori');
  const list = textures();
  let t = performance.now();
  for (let i = 0; i < list.length; i++) {
    app.R.initTexture(list[i]);
    if (performance.now() - t < SLICE) continue;
    await step(0.88 + (0.06 * i) / list.length, 'Lucido la carrozzeria');
    t = performance.now();
  }
  // i riflessi cambiano i materiali dell'auto: prima quelli, poi la seconda compilazione è solo la loro
  await step(0.94, 'Scaldo le gomme');
  probe.step();
  await compile(0.95, 0.99, 'Scaldo le gomme');
}
