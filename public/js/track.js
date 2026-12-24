// Tracciato: campioni ogni ~3 m, x est, z sud, y su. Laterale positivo = destra nel verso di marcia.
export class Track {
  constructor(W) {
    this.W = W;
    const N = (this.N = W.N);
    this.L = W.L;
    this.ds = W.L / N;
    this.x = W.x;
    this.z = W.z;
    this.h = W.h;
    this.tx = [];
    this.tz = [];
    this.kc = [];
    for (let i = 0; i < N; i++) {
      const a = (i + 1) % N,
        b = (i - 1 + N) % N;
      let x = W.x[a] - W.x[b],
        z = W.z[a] - W.z[b];
      const m = Math.hypot(x, z);
      this.tx.push(x / m);
      this.tz.push(z / m);
    }
    for (let i = 0; i < N; i++) {
      const a = (i + 1) % N,
        b = (i - 1 + N) % N;
      const cr = this.tx[b] * this.tz[a] - this.tz[b] * this.tx[a];
      this.kc.push(Math.asin(Math.max(-1, Math.min(1, cr))) / (2 * this.ds));
    }
    // larghezze per lato [0]=sinistra [1]=destra, ridotte all'interno delle curve strettissime
    /** @type {number[][]} */
    this.hw = [[], []];
    /** @type {number[][]} */
    this.wall = [[], []];
    /** @type {number[][]} */
    this.edge = [[], []];
    for (let i = 0; i < N; i++)
      for (const s of [0, 1]) {
        let k = 0;
        for (let j = -3; j <= 3; j++) k = Math.max(k, this.kc[(i + j + N) % N] * (s ? 1 : -1));
        const R = k > 1e-4 ? 1 / k : 1e9;
        this.hw[s].push(Math.min(W.hw[i], 0.8 * R));
        this.wall[s].push(Math.min(W.hw[i] + 0.95, 0.89 * R));
        this.edge[s].push(Math.max(this.wall[s][i] + 0.3, Math.min(8.7, 0.95 * R)));
      }
    // dove due rami corrono affiancati (Fairmont) i muri non invadono la carreggiata dell'altro
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        let a = Math.abs(i - j);
        a = Math.min(a, N - a);
        if (a < 9) continue;
        const dx = this.x[j] - this.x[i],
          dz = this.z[j] - this.z[i],
          d = Math.hypot(dx, dz);
        if (d > 22) continue;
        const c = (-dx * this.tz[i] + dz * this.tx[i]) / d;
        if (Math.abs(c) < 0.75) continue;
        const s = c > 0 ? 1 : 0;
        this.edge[s][i] = Math.min(this.edge[s][i], d / 2 - 0.05);
        this.wall[s][i] = Math.min(this.wall[s][i], d / 2 - 0.4);
        this.hw[s][i] = Math.min(this.hw[s][i], d / 2 - 1.3);
      }
    // il restringimento interno si apre e si chiude in modo graduale, senza gradini nel muro
    for (const A of [this.hw, this.wall, this.edge])
      for (const s of [0, 1]) {
        const lo = A[s].map((_, i) => {
          let m = 1e9;
          for (let d = -5; d <= 5; d++) m = Math.min(m, A[s][(i + d + N) % N]);
          return m;
        });
        A[s] = lo.map((_, i) => {
          let q = 0;
          for (let d = -5; d <= 5; d++) q += lo[(i + d + N) % N];
          return q / 11;
        });
      }
    this.off = W.off.map((o, i) => Math.max(-this.wall[0][i] + 1.35, Math.min(this.wall[1][i] - 1.35, o)));
    this.k = W.k;
  }
  mod(s) {
    return ((s % this.L) + this.L) % this.L;
  }
  lerp(arr, s) {
    const f = this.mod(s) / this.ds,
      i = Math.floor(f) % this.N,
      t = f - Math.floor(f);
    return arr[i] * (1 - t) + arr[(i + 1) % this.N] * t;
  }
  // punto a distanza s con scarto laterale e
  at(s, e = 0, o = {}) {
    const f = this.mod(s) / this.ds,
      i = Math.floor(f) % this.N,
      j = (i + 1) % this.N,
      t = f - Math.floor(f);
    let tx = this.tx[i] * (1 - t) + this.tx[j] * t,
      tz = this.tz[i] * (1 - t) + this.tz[j] * t;
    const m = Math.hypot(tx, tz);
    tx /= m;
    tz /= m;
    o.tx = tx;
    o.tz = tz;
    o.i = i;
    o.x = this.x[i] * (1 - t) + this.x[j] * t - tz * e;
    o.z = this.z[i] * (1 - t) + this.z[j] * t + tx * e;
    o.y = this.h[i] * (1 - t) + this.h[j] * t;
    o.slope = (this.h[j] - this.h[i]) / this.ds;
    return o;
  }
  // proietta un punto: cerca attorno all'indice suggerito
  project(x, z, hint, o = {}) {
    const N = this.N;
    let bi = 0,
      bd = 1e18;
    const full = hint == null,
      a = full ? 0 : hint - 10,
      b = full ? N : hint + 11;
    for (let q = a; q < b; q++) {
      const i = (q + N) % N,
        d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    const dx = x - this.x[bi],
      dz = z - this.z[bi];
    let u = dx * this.tx[bi] + dz * this.tz[bi];
    const k = this.kc[bi],
      e0 = -dx * this.tz[bi] + dz * this.tx[bi];
    u /= Math.max(0.3, 1 - k * e0);
    const s = this.mod(bi * this.ds + Math.max(-this.ds, Math.min(this.ds, u)));
    const p = this.at(s, 0, o);
    o.s = s;
    o.e = -(x - p.x) * p.tz + (z - p.z) * p.tx;
    o.hint = bi;
    return o;
  }
  inTunnel(i, m = 0) {
    return i > this.W.tunnel[0] - m && i < this.W.tunnel[1] + m;
  }
  // profilo di velocita' fisicamente coerente con l'auto
  profile(P, grip) {
    const N = this.N,
      v = new Float32Array(N),
      g = 9.81,
      mu = P.mu * grip,
      D = P.down / P.m;
    for (let i = 0; i < N; i++) {
      const k = Math.abs(this.k[i]),
        q = k - mu * D;
      v[i] = q > 1e-4 ? Math.min(92, Math.sqrt((mu * g) / q)) : 92;
    }
    for (let p = 0; p < 2; p++)
      for (let i = N - 1; i >= 0; i--) {
        const n = v[(i + 1) % N],
          lat = n * n * Math.abs(this.k[i]),
          tot = mu * (g + D * n * n);
        const a = Math.sqrt(Math.max(tot * tot - lat * lat, 9)) * 0.8 + (P.drag * n * n) / P.m + (g * (this.h[(i + 1) % N] - this.h[i])) / this.ds;
        v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * a * this.ds));
      }
    for (let p = 0; p < 2; p++)
      for (let i = 0; i < N; i++) {
        const b = v[(i - 1 + N) % N],
          lat = b * b * Math.abs(this.k[i]),
          tot = mu * (g + D * b * b) * 0.56;
        const a =
          Math.min((P.power * 0.93) / P.m / Math.max(b, 8), Math.sqrt(Math.max(tot * tot - lat * lat * 0.3, 4))) -
          (P.drag * b * b) / P.m -
          (g * (this.h[i] - this.h[(i - 1 + N) % N])) / this.ds;
        v[i] = Math.min(v[i], Math.sqrt(Math.max(b * b + 2 * a * this.ds, 9)));
      }
    return v;
  }
}
