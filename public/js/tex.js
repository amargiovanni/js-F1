import * as THREE from 'three';
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export function canvas(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
}
export function tex(c, srgb = true, rep = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// materiali fotografici CC0 di Poly Haven
export const ph = {};
export async function loadPhotos() {
  const l = new THREE.TextureLoader();
  await Promise.all(
    [
      ['sky', 0],
      ['road_d', 1],
      ['road_n', 0],
      ['stone', 1],
      ['paving', 1],
      ['grass', 1],
      ['conc', 1],
      ['plaster', 0],
      ['roof', 1],
      ['bark_p', 1],
      ['bark_t', 1],
      ['people.webp', 1],
      ['leaf.webp', 1],
      ['frond.webp', 1],
    ].map(async (/** @type {any[]} */ [n, c]) => {
      const f = n.includes('.') ? n : n + '.jpg';
      n = f.split('.')[0];
      const t = await l.loadAsync('tex/' + f);
      if (c) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (n === 'sky') {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.wrapT = THREE.ClampToEdgeWrapping;
      }
      ph[n] = t;
    }),
  );
}
function speck(x, w, h, n, a, lo, hi, r = 1) {
  for (let i = 0; i < n; i++) {
    const g = rr(lo, hi) | 0;
    x.fillStyle = `rgba(${g},${g},${g},${a})`;
    const q = rr(0.4, 1) * r;
    x.fillRect(rnd() * w, rnd() * h, q, q);
  }
}

export function asphalt() {
  const c = canvas(1024, 1024, (x, w, h) => {
    x.fillStyle = '#5c5d60';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 1),
        px = rnd() * w,
        py = rnd() * h,
        r = rr(60, 200),
        d = rnd() < 0.5;
      g.addColorStop(0, d ? 'rgba(30,30,34,.10)' : 'rgba(150,146,138,.07)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.save();
      x.translate(px, py);
      x.scale(r, r);
      x.fillStyle = g;
      x.fillRect(-1, -1, 2, 2);
      x.restore();
    }
    speck(x, w, h, 90000, 0.35, 40, 90, 2.4);
    speck(x, w, h, 26000, 0.4, 125, 180, 2.2);
    x.strokeStyle = 'rgba(25,25,28,.55)';
    x.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      let px = rnd() * w,
        py = rnd() * h;
      x.moveTo(px, py);
      for (let j = 0; j < 14; j++) x.lineTo((px += rr(-22, 22)), (py += rr(8, 30)));
      x.stroke();
    }
  });
  const b = canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#808080';
    x.fillRect(0, 0, w, h);
    speck(x, w, h, 60000, 0.5, 40, 220, 2.6);
  });
  return { map: tex(c), bump: tex(b, false) };
}
export function water() {
  // normal map da somma di onde periodiche
  const S = 256,
    c = canvas(S, S, (x) => {
      const im = x.createImageData(S, S),
        H = new Float32Array(S * S),
        W = [];
      for (let i = 0; i < 46; i++) {
        const f = 1 + Math.floor(rnd() ** 1.6 * 17),
          a = rr(-1.1, 1.1) + 0.6;
        W.push([Math.round(f * Math.cos(a)), Math.round(f * Math.sin(a)), rnd() * 6.28, 1 / (f + 1.5)]);
      }
      for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
          let h = 0;
          for (const [a, b, p, m] of W) h += m * Math.sin(((a * i + b * j) / S) * 6.2832 + p);
          H[j * S + i] = h;
        }
      for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
          const g = (a, b) => H[((b + S) % S) * S + ((a + S) % S)],
            q = (j * S + i) * 4,
            nx = (g(i - 1, j) - g(i + 1, j)) * 5,
            ny = (g(i, j - 1) - g(i, j + 1)) * 5,
            m = Math.hypot(nx, ny, 1);
          im.data[q] = 127 + (127 * nx) / m;
          im.data[q + 1] = 127 + (127 * ny) / m;
          im.data[q + 2] = 127 + 127 / m;
          im.data[q + 3] = 255;
        }
      x.putImageData(im, 0, 0);
    });
  return tex(c, false);
}
// Facciate: 4 campate x 4 piani per tessera. Colore, rugosita'/metallo, rilievo.
export function facade(style) {
  const S = 1024,
    q = S / 4,
    layers = [];
  const paint = []; // [x,y,w,h,colore,rough,metal,bump]
  const R = (...a) => paint.push(a);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const X = i * q,
        Y = j * q;
      const glass = () => (style === 2 ? pick(['#7f98a6', '#8ba3ae', '#738c9b', '#93aab4', '#6d8796']) : pick(['#26333d', '#2f3f4a', '#1e2a33', '#3a4a52', '#4a5a60']));
      if (style === 0) {
        R(X, Y + q - 14, q, 14, '#fffdf6', 0.8, 0, 225);
        R(X, Y + q - 18, q, 4, '#a8a197', 0.9, 0, 90);
        const ww = 82,
          wh = 158,
          wx = X + (q - ww) / 2,
          wy = Y + 48;
        R(wx - 13, wy - 13, ww + 26, wh + 22, '#fffaf0', 0.8, 0, 205);
        R(wx - 18, wy - 24, ww + 36, 13, '#fffdf8', 0.8, 0, 240);
        R(wx - 18, wy - 11, ww + 36, 4, '#a39b8e', 0.9, 0, 100);
        R(wx, wy, ww, wh, glass(), 0.08, 0.55, 40);
        if (rnd() < 0.4) R(wx + 6, wy + 4, 26, wh - 8, 'rgba(235,228,212,.75)', 0.4, 0, 50);
        R(wx + ww / 2 - 3, wy, 6, wh, '#f4f1ea', 0.5, 0, 120);
        R(wx, wy + 48, ww, 5, '#f4f1ea', 0.5, 0, 120);
        const sh = pick(['#5e7468', '#6c7f86', '#7d8a80', '#5e7468']);
        if (rnd() < 0.72)
          for (const sx of [wx - 13 - 40, wx + ww + 13]) {
            R(sx, wy - 2, 40, wh + 4, sh, 0.7, 0, 215);
            for (let l = 0; l < 19; l++) R(sx + 4, wy + 4 + l * 8.2, 32, 2.5, 'rgba(20,30,28,.45)', 0.8, 0, 150);
          }
        R(wx - 30, wy + wh - 62, ww + 60, 4, '#23262a', 0.45, 0.6, 255);
        for (let l = 0; l < 15; l++) R(wx - 28 + l * 9.9, wy + wh - 60, 2.5, 62, '#23262a', 0.45, 0.6, 250);
        R(wx - 34, wy + wh, ww + 68, 9, '#efe9dc', 0.8, 0, 255);
        R(wx - 30, wy + wh + 9, ww + 60, 9, '#8f887c', 0.9, 0, 90);
      } else if (style === 1) {
        R(X, Y, q, 30, '#f6f4ee', 0.75, 0, 230);
        R(X, Y + 30, q, 9, '#8c8a84', 0.9, 0, 60);
        R(X + 12, Y + 39, q - 24, q - 39, glass(), 0.06, 0.6, 40);
        if (rnd() < 0.5) R(X + 14, Y + 42, rr(30, 110), q - 44, pick(['rgba(232,226,212,.8)', 'rgba(205,195,176,.75)']), 0.5, 0, 55);
        if (rnd() < 0.22) R(X + 4, Y + 39, q - 8, 52, pick(['#d8b98a', '#c9d3d4', '#b8583f', '#e2dccb']), 0.85, 0, 235);
        for (const f of [0, 0.25, 0.5, 0.75, 1]) R(X + 12 + f * (q - 28), Y + 39, 5, q - 39, '#d9d9d6', 0.35, 0.6, 130);
        R(X, Y + 39, 12, q - 39, '#ece8de', 0.8, 0, 215);
        R(X + q - 12, Y + 39, 12, q - 39, '#ece8de', 0.8, 0, 215);
      } else {
        R(X, Y, q, q, glass(), 0.05, 0.7, 70);
        R(X, Y, q, 40, '#9aa9b0', 0.25, 0.5, 90);
        R(X, Y, q, 5, '#c3cace', 0.3, 0.8, 230);
        for (const f of [0, 0.5]) R(X + f * q, Y, 6, q, '#c3cace', 0.3, 0.8, 230);
      }
    }
  const draw = (f) =>
    canvas(S, S, (x) => {
      x.fillStyle = f([0, 0, 0, 0, ['#efe9de', '#efece4', '#889'][style], 0.88, 0, 128]);
      x.fillRect(0, 0, S, S);
      if (style < 2 && f.c) speck(x, S, S, 30000, 0.06, 90, 255, 5);
      for (const p of paint) {
        x.fillStyle = f(p);
        x.fillRect(p[0], p[1], p[2], p[3]);
      }
    });
  const col = (p) => p[4];
  col.c = 1;
  return {
    map: tex(draw(col)),
    rm: tex(
      draw((p) => `rgb(0,${(p[5] * 255) | 0},${(p[6] * 255) | 0})`),
      false,
    ),
    bump: tex(
      draw((p) => `rgb(${p[7]},${p[7]},${p[7]})`),
      false,
    ),
  };
}
// piano terra: 8 vetrine per tessera (28 m x 4 m)
export const shops = () => {
  const c = canvas(2048, 293, (x, w, h) => {
    x.fillStyle = '#d9cdb8';
    x.fillRect(0, 0, w, h);
    speck(x, w, h, 16000, 0.1, 90, 240, 4);
    const N = ['Gelateria', 'Bijoux', 'Farmacia', 'Café du Port', 'Tabacchi', 'Boutique', 'Brasserie', 'Fiori'],
      K = ['#7d2030', '#1d2c3c', '#1f5b45', '#20466f', '#8a5a1e', '#26262a', '#5d2a1e', '#3c5a3a'];
    for (let i = 0; i < 8; i++) {
      const X = i * 256;
      x.fillStyle = '#b9ad97';
      x.fillRect(X, 0, 22, h);
      x.fillStyle = '#efe6d4';
      x.fillRect(X + 3, 0, 5, h);
      const g = x.createLinearGradient(0, 84, 0, h);
      g.addColorStop(0, '#5b6a70');
      g.addColorStop(0.35, '#2b3338');
      g.addColorStop(1, '#14181b');
      x.fillStyle = g;
      x.fillRect(X + 34, 78, 210, h - 78);
      x.fillStyle = 'rgba(255,214,150,.55)';
      for (let q = 0; q < 5; q++) {
        x.beginPath();
        x.arc(X + 56 + q * 40, 104, 5, 0, 7);
        x.fill();
      }
      for (let q = 0; q < 9; q++) {
        x.fillStyle = pick(['rgba(205,180,140,.6)', 'rgba(150,60,50,.6)', 'rgba(220,220,210,.5)', 'rgba(60,90,110,.6)']);
        const bh = rr(20, 90);
        x.fillRect(X + 44 + q * 21, h - 26 - bh, rr(10, 18), bh);
      }
      x.fillStyle = '#2a2622';
      for (const q of [34, 100, 172, 240]) x.fillRect(X + q, 78, 5, h - 78);
      x.fillRect(X + 34, h - 24, 210, 24);
      x.fillStyle = K[i];
      x.fillRect(X + 28, 38, 222, 40);
      x.fillStyle = '#f5ead0';
      x.font = '600 27px Georgia,serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(N[i], X + 139, 59);
      x.fillStyle = '#f0e8d8';
      x.fillRect(X, 0, 256, 14);
      x.fillStyle = '#8f8570';
      x.fillRect(X, 14, 256, 4);
    }
  });
  return tex(c);
};
export const railing = () =>
  tex(
    canvas(256, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#1d2024';
      x.fillRect(0, 2, w, 9);
      x.fillRect(0, h - 14, w, 7);
      for (let i = 0; i < 16; i++) x.fillRect(i * 16 + 5, 4, 5, h - 14);
      x.strokeStyle = '#1d2024';
      x.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.arc(i * 64 + 32, 62, 17, 0, 7);
        x.stroke();
      }
    }),
  );
export const paving = () =>
  tex(
    canvas(512, 512, (x, w) => {
      x.fillStyle = '#8f8c86';
      x.fillRect(0, 0, w, w);
      for (let j = 0; j < 16; j++)
        for (let i = -1; i < 8; i++) {
          const g = rr(168, 208) | 0;
          x.fillStyle = `rgb(${g},${g - 3},${g - 10})`;
          x.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29);
        }
      speck(x, w, w, 22000, 0.13, 60, 235, 3);
    }),
  );
export const stone = () =>
  tex(
    canvas(512, 512, (x, w) => {
      x.fillStyle = '#756e62';
      x.fillRect(0, 0, w, w);
      for (let j = 0; j < 12; j++) {
        let X = -rr(0, 60);
        while (X < w) {
          const l = rr(38, 92),
            g = rr(142, 205),
            y = j * 42.67;
          x.fillStyle = `rgb(${g | 0},${(g * 0.95) | 0},${(g * 0.85) | 0})`;
          x.beginPath();
          x.roundRect(X + 2, y + 2, l - 4, 38.6, 7);
          x.fill();
          x.fillStyle = 'rgba(255,250,235,.16)';
          x.fillRect(X + 6, y + 4, l - 12, 5);
          x.fillStyle = 'rgba(0,0,0,.16)';
          x.fillRect(X + 5, y + 33, l - 10, 6);
          X += l;
        }
      }
      speck(x, w, w, 26000, 0.16, 50, 240, 4);
    }),
  );
export const grass = () =>
  tex(
    canvas(512, 512, (x, w) => {
      x.fillStyle = '#5f6b42';
      x.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) {
        const g = rr(0.55, 1.35),
          r = rr(4, 17);
        x.fillStyle = `rgba(${(96 * g) | 0},${(108 * g) | 0},${(62 * g) | 0},.55)`;
        x.beginPath();
        x.arc(rnd() * w, rnd() * w, r, 0, 7);
        x.fill();
      }
    }),
  );
// grafica di carrozzeria: marchio, giunzioni e rivetti, su fondo trasparente
export const decal = (txt, f, lines = true) =>
  tex(
    canvas(1024, 384, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      if (lines) {
        x.strokeStyle = 'rgba(8,10,14,.55)';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(150, 0);
        x.lineTo(190, h);
        x.moveTo(840, 0);
        x.lineTo(800, h);
        x.stroke();
        x.fillStyle = 'rgba(8,10,14,.5)';
        for (let i = 0; i < 12; i++) {
          x.beginPath();
          x.arc(166 + i * 3.4, 18 + i * 32, 3.4, 0, 7);
          x.arc(854 - i * 3.4, 18 + i * 32, 3.4, 0, 7);
          x.fill();
        }
      }
      x.fillStyle = f;
      x.font = 'italic 800 190px "Saira Condensed",Arial Narrow,Arial';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(txt, w / 2, h / 2 + 8, 620);
    }),
    true,
    false,
  );
export const fence = () => {
  const t = tex(
    canvas(256, 256, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.strokeStyle = 'rgba(190,196,200,1)';
      x.lineWidth = 2.6;
      for (let i = 0; i <= 8; i++) {
        x.beginPath();
        x.moveTo(i * 32, 0);
        x.lineTo(i * 32, w);
        x.moveTo(0, i * 32);
        x.lineTo(w, i * 32);
        x.stroke();
      }
    }),
  );
  return t;
};
export const BRANDS = [
  ['Marea', '#0a3d62', '#fff'],
  ['Riviera Ore', '#0e6b57', '#f5e6b8'],
  ['Volta', '#f2c40f', '#111'],
  ['Azurline', '#1173c7', '#fff'],
  ['Lustro', '#c5122d', '#fff'],
  ['Bora Tyres', '#111417', '#ffd400'],
  ['Kestrel', '#fff', '#c5122d'],
  ['Nautica Porto', '#fff', '#0a3d62'],
];
export const ads = () =>
  tex(
    canvas(2048, 1024, (x, w) =>
      BRANDS.forEach(([n, b, f], i) => {
        const y = i * 128;
        x.fillStyle = b;
        x.fillRect(0, y, w, 128);
        x.fillStyle = f;
        x.font = 'italic 800 86px "Saira Condensed",Arial Narrow,Arial,sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        for (let k = 0; k < 4; k++) x.fillText(n, 256 + k * 512, y + 66, 400);
      }),
    ),
    true,
    true,
  );
export const pitTex = () =>
  tex(
    canvas(1024, 512, (x) => {
      x.fillStyle = '#f1f0ec';
      x.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 8; i++) {
        const X = i * 128;
        x.fillStyle = '#20262c';
        x.fillRect(X + 8, 290, 112, 222);
        x.fillStyle = pick(['#c5122d', '#0a3d62', '#0e6b57', '#f2c40f', '#1173c7']);
        x.fillRect(X + 4, 252, 120, 34);
        x.fillStyle = '#39505f';
        x.fillRect(X + 3, 70, 122, 140);
        x.fillStyle = '#7f9aa8';
        x.fillRect(X + 3, 70, 122, 24);
        x.fillStyle = 'rgba(255,240,200,.5)';
        x.fillRect(X + 20, 300, 88, 8);
      }
      x.fillStyle = '#c9ccce';
      x.fillRect(0, 214, 1024, 8);
      x.fillRect(0, 40, 1024, 6);
    }),
  );
// ombra di contatto calcolata pixel per pixel (Safari non ha ctx.filter): fondo vettura e impronta delle quattro ruote. 2.4 x 6 m
export const blob = () =>
  tex(
    canvas(120, 300, (x, w, h) => {
      const im = x.createImageData(w, h),
        R = (px, pz, cx, cz, hx, hz, s) => {
          const a = Math.max(Math.abs(px - cx) - hx, 0),
            b = Math.max(Math.abs(pz - cz) - hz, 0),
            t = Math.min(1, Math.hypot(a, b) / s);
          return (1 - t) * (1 - t);
        };
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const X = ((i + 0.5) / w) * 2.4 - 1.2,
            Z = ((j + 0.5) / h) * 6 - 3 + 0.1;
          let a = 0.66 * R(X, Z, 0, -0.55, 0.55, 1.35, 0.24);
          a = Math.max(a, 0.5 * R(X, Z, 0, 1.55, 0.1, 1.0, 0.16), 0.42 * R(X, Z, 0, 2.45, 0.78, 0.14, 0.17));
          for (const [cx, cz, hx] of [
            [0.8, 1.78, 0.12],
            [-0.8, 1.78, 0.12],
            [0.775, -1.62, 0.16],
            [-0.775, -1.62, 0.16],
          ]) {
            a = Math.max(a, 0.92 * R(X, Z, cx, cz, hx, 0.07, 0.13), 0.5 * R(X, Z, cx, cz, hx, 0.2, 0.16));
          }
          im.data[(j * w + i) * 4 + 3] = a * 255;
        }
      x.putImageData(im, 0, 0);
    }),
    true,
    false,
  );
