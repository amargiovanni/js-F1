// Copia in public/vendor i soli file di three.js che il gioco importa (MIT). node tools/vendor.mjs
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
const src = 'node_modules/three', out = 'public/vendor/three', todo = [join(src, 'build/three.module.min.js')], seen = new Set();
for (const f of readdirSync('public/js')) for (const m of readFileSync(join('public/js', f), 'utf8').matchAll(/from\s+['"]three\/addons\/([^'"]+)['"]/g)) todo.push(join(src, 'examples/jsm', m[1]));
rmSync(out, { recursive: true, force: true });
while (todo.length) {
  const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
  for (const m of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) todo.push(relative('.', resolve(dirname(f), m[1])));
  const to = join(out, relative(src, f)); mkdirSync(dirname(to), { recursive: true }); cpSync(f, to);
}
cpSync(join(src, 'LICENSE'), join(out, 'LICENSE'));
console.log([...seen].length, 'file copiati');
