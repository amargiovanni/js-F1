// Suono da registrazioni vere: anelli a giri costanti (carico / rilascio) sfumati fra loro, gomme, urti e pubblico campionati, riverbero di strada e di galleria.
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export class Sound {
  async load() {
    try {
      const [a, m] = await Promise.all([fetch('tex/sound.mp3').then((r) => r.arrayBuffer()), fetch('tex/sound.json').then((r) => r.json())]);
      this.raw = a;
      this.map = m;
      if (this.ctx) this.decode();
    } catch (e) {
      console.warn('audio', e);
    }
  }
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    c.resume?.();
    this.master = this.G(this.muted ? 0 : 0.85, c.destination);
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 6;
    lim.ratio.value = 8;
    lim.attack.value = 0.003;
    lim.release.value = 0.16;
    lim.connect(this.master);
    this.bus = this.G(1, lim);
    // due ambienti: facciate della strada (corto) e galleria (lungo, con eco fra pareti)
    const ir = (len, dec, lpk, taps) => {
      const n = (c.sampleRate * len) | 0,
        b = c.createBuffer(2, n, c.sampleRate);
      for (let k = 0; k < 2; k++) {
        const d = b.getChannelData(k);
        let y = 0;
        for (let i = 0; i < n; i++) {
          const t = i / c.sampleRate;
          y += (Math.random() * 2 - 1 - y) * lpk * (0.35 + 0.65 * Math.exp(-t * 2.5));
          d[i] = y * Math.exp(-t * dec) * Math.min(1, t / 0.012);
        }
        for (const [t, g] of taps) {
          const p = (t * (1 + k * 0.07) * c.sampleRate) | 0;
          for (let i = 0; i < 90 && p + i < n; i++) d[p + i] += (Math.random() - 0.5) * g * (1 - i / 90) * 3;
        }
      }
      const v = c.createConvolver();
      v.buffer = b;
      return v;
    };
    const street = ir(0.7, 9, 0.5, [
        [0.021, 0.5],
        [0.034, 0.4],
        [0.058, 0.3],
        [0.092, 0.2],
      ]),
      tunnel = ir(2.4, 2.1, 0.42, [
        [0.013, 0.6],
        [0.027, 0.5],
        [0.041, 0.45],
        [0.066, 0.35],
        [0.1, 0.3],
        [0.15, 0.22],
      ]);
    this.st = this.G(0.16, street);
    this.rev = this.G(0, tunnel);
    street.connect(this.G(0.8, lim));
    tunnel.connect(this.G(0.62, lim));
    this.send = this.G(1, this.st);
    this.send.connect(this.rev);
    this.bus2 = this.G(1, this.bus);
    this.bus2.connect(this.send);
    // vento: rumore rosa mosso da raffiche lente
    const n = c.sampleRate * 5,
      nb = (this.nb = c.createBuffer(2, n, c.sampleRate));
    for (let k = 0; k < 2; k++) {
      const d = nb.getChannelData(k);
      let a = 0,
        b = 0,
        e = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        a = 0.997 * a + w * 0.03;
        b = 0.96 * b + w * 0.08;
        e = 0.6 * e + w * 0.12;
        d[i] = (a + b + e) * 0.8;
      }
      for (let i = 0; i < 4000; i++) {
        const t = i / 4000;
        d[i] = d[i] * t + d[n - 4000 + i] * (1 - t);
      }
    }
    const noise = (t, f, q, to = this.bus) => {
      const s = c.createBufferSource(),
        b = c.createBiquadFilter(),
        g = this.G(0, to);
      s.buffer = nb;
      s.loop = true;
      s.loopEnd = (n - 4000) / c.sampleRate;
      b.type = t;
      b.frequency.value = f;
      b.Q.value = q;
      s.connect(b);
      b.connect(g);
      s.start(0, Math.random() * 3);
      return { b, g };
    };
    this.wind = noise('lowpass', 400, 0.3);
    this.air = noise('bandpass', 2600, 0.5);
    this.roll = noise('lowpass', 210, 0.6, this.bus2);
    // cordoli: i denti battono sulla gomma alla frequenza data dalla velocita'
    this.kg = this.G(0, this.bus2);
    const am = this.G(0, this.kg),
      kn = noise('lowpass', 260, 1.1, am);
    kn.g.gain.value = 1.3;
    this.ko = c.createOscillator();
    this.ko.type = 'square';
    this.ko.frequency.value = 20;
    const kl = c.createBiquadFilter();
    kl.type = 'lowpass';
    kl.frequency.value = 160;
    this.ko.connect(kl);
    kl.connect(am.gain);
    this.ko.start();
    this.gust = 0;
    if (this.raw) this.decode();
  }
  G(v, to) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  }
  decode() {
    if (this.buf || this.dec) return;
    this.dec = true;
    const ok = (b) => {
        this.buf = b;
        this.ready();
      },
      r = this.ctx.decodeAudioData(this.raw, ok, (e) => console.warn('audio', e));
    r?.catch?.(() => {});
    this.raw = null;
  }
  ready() {
    const m = this.map;
    this.eng = this.bank(m.on, m.off, this.bus2, true);
    const thin = (l) => l.filter((_, i) => i % 3 === 1 || i === l.length - 1);
    this.others = [0, 1].map(() => {
      const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.G(1);
      p.connect(this.bus2);
      const e = this.bank(thin(m.on), thin(m.off), p);
      e.pan = p;
      return e;
    });
    this.skid = this.loop(m.fx.skid, this.G(0, this.bus2));
    this.lockS = this.loop(m.fx.lock, this.G(0, this.bus2));
    this.crowd = this.loop(m.fx.crowd, this.G(0, this.bus2));
    if (this.pend) {
      this.launch();
    }
  }
  loop([a, d], g, gain) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buf;
    s.loop = true;
    s.loopStart = a;
    s.loopEnd = a + d;
    s.connect(g);
    s.start(0, a + Math.random() * d);
    return { s, g };
  }
  bank(on, off, to, me) {
    const c = this.ctx,
      out = this.G(0, to),
      lp = c.createBiquadFilter(),
      body = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9000;
    lp.Q.value = 0.4;
    body.type = 'lowshelf';
    body.frequency.value = 190;
    body.gain.value = me ? 5 : 0;
    lp.connect(body);
    body.connect(out);
    const mk = (l) => l.map(([r, a, d]) => ({ r, ...this.loop([a, d], this.G(0, lp)) })),
      O = mk(on),
      F = mk(off),
      I = (this.map.idle || []).map(([a, d]) => this.loop([a, d], this.G(0, lp))),
      tint = me ? 1 : 0.94 + Math.random() * 0.12;
    let hunt = 0,
      hv = 0;
    const mix = (L, rpm, v, t) => {
      const x = Math.log(rpm);
      L.forEach((q, i) => {
        const b = Math.log(q.r),
          a = i ? Math.log(L[i - 1].r) : -99,
          e = i < L.length - 1 ? Math.log(L[i + 1].r) : 99,
          g = cl(x < b ? (x - a) / (b - a) : (e - x) / (e - b), 0, 1);
        q.g.gain.setTargetAtTime(Math.sin((g * Math.PI) / 2) * v, t, 0.018);
        q.s.playbackRate.setTargetAtTime(cl(rpm / q.r, 0.4, 2.4), t, 0.014);
      });
    };
    return {
      out,
      lp,
      set: (rpm, th, t) => {
        // un motore non tiene mai i giri esatti: oscillazione lenta e casuale, ampia al minimo e appena percepibile in alto
        hv += (Math.random() - 0.5) * 0.05 - hv * 0.12 - hunt * 0.02;
        hunt = cl(hunt + hv, -1, 1);
        const id = I.length ? cl((5600 - rpm) / 1100, 0, 1) * cl(1 - th * 3, 0, 1) : 0;
        rpm = cl(rpm, 2600, 13200) * (1 + hunt * 0.006);
        const k = Math.cos((id * Math.PI) / 2);
        mix(O, rpm, Math.sqrt(th) * k, t);
        mix(F, rpm, Math.sqrt(1 - th) * 0.62 * k, t);
        lp.frequency.setTargetAtTime(id > 0.5 ? 5200 : 2600 + th * 9000 + rpm * 0.25, t, 0.04);
        I.forEach((q, i) => {
          q.g.gain.setTargetAtTime(Math.sin((id * Math.PI) / 2) * (i ? 0.24 : 0.29) * (1 + hunt * 0.25), t, 0.05);
          q.s.playbackRate.setTargetAtTime(cl(rpm / 4200, 0.8, 1.35) * tint * (1 + hunt * (i ? 0.05 : 0.035)), t, 0.06);
        });
      },
    };
  }
  update(o) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      s = (g, v, k = 0.05) => g.setTargetAtTime(v, t, k),
      v = Math.abs(o.v);
    this.gust += (Math.random() - 0.5) * 0.12 - this.gust * 0.03;
    s(this.wind.g.gain, Math.min(0.9, (v / 85) ** 2 * (0.62 + this.gust * 0.5)), 0.12);
    s(this.wind.b.frequency, 180 + v * 9);
    s(this.air.g.gain, Math.min(0.3, (v / 85) ** 2.6 * (0.22 + this.gust * 0.15)), 0.12);
    s(this.roll.g.gain, Math.min(0.5, (v / 85) * 0.5));
    s(this.kg.gain, o.kerb ? Math.min(1, 0.35 + v / 60) : 0, 0.015);
    s(this.ko.frequency, cl(v / 0.8, 6, 90), 0.03);
    s(this.st.gain, o.tun ? 0.02 : 0.2, 0.12);
    s(this.rev.gain, o.tun ? 0.95 : 0, 0.14);
    if (!this.buf) return;
    this.eng.set(o.rpm, cl(o.th * (o.cut ? 0.1 : 1), 0, 1), t);
    s(this.eng.out.gain, o.quiet ? 0 : (o.dist != null ? 2.2 / (1 + o.dist * 0.06) : 1.55) * (o.cut ? 0.55 : 1), 0.012);
    const q = cl(o.slip, 0, 1),
      lk = cl(o.lock || 0, 0, 1);
    s(this.skid.g.gain, q * q * 1.5 * (1 - lk * 0.5), 0.04);
    s(this.skid.s.playbackRate, 0.82 + q * 0.2 + v * 0.0016);
    s(this.lockS.g.gain, lk * 1.4 * Math.min(1, v / 12), 0.025);
    s(this.lockS.s.playbackRate, 0.85 + v * 0.004);
    s(this.crowd.g.gain, 0.05 + o.crowd * 0.55, 0.5);
    o.others.forEach((q, i) => {
      const e = this.others[i];
      if (!q) {
        s(e.out.gain, 0);
        return;
      }
      e.set(q.rpm * q.dop, q.th, t);
      s(e.out.gain, 1.5 / (1 + (q.d / 9) ** 1.6));
      s(e.lp.frequency, 11000 / (1 + q.d / 28));
      if (e.pan.pan) s(e.pan.pan, q.pan);
    });
  }
  one(k, v, rate = 1, off = 0) {
    if (!this.buf) return;
    const c = this.ctx,
      [a, d] = this.map.fx[k],
      s = c.createBufferSource(),
      g = this.G(v, this.bus2);
    s.buffer = this.buf;
    s.playbackRate.value = rate;
    s.connect(g);
    s.start(0, a + off, d - off);
    return g;
  }
  hit(v) {
    const a = cl(v / 10, 0.06, 1);
    this.one(v > 7 ? 'hit2' : v > 3 ? 'hit1' : 'hit3', a * 1.1, 0.85 + Math.random() * 0.3);
  }
  launch() {
    if (!this.buf) {
      this.pend = true;
      return;
    }
    this.pend = false;
    this.one('grid', 0.55);
  } // le altre auto che scattano: registrazione vera
  pop() {
    this.crack(0.5);
  }
  shift(up) {
    this.crack(up ? 0.38 : 0.3, up ? 1500 : 800);
  }
  crack(a, f = 1900) {
    if (!this.ctx) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = this.G(0, this.bus2),
      t = c.currentTime;
    s.buffer = this.nb;
    b.type = 'lowpass';
    b.frequency.setValueAtTime(f * 2.4, t);
    b.frequency.exponentialRampToValueAtTime(160, t + 0.07);
    g.gain.setValueAtTime(a * 2.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(b);
    b.connect(g);
    s.start(t, Math.random() * 4);
    s.stop(t + 0.12);
  }
  mute(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.03);
  }
  pause(p) {
    if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume();
  }
}
