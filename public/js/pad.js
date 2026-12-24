// Gamepad, volanti e vibrazione. I gamepad noti usano la mappa standard del browser; volanti e periferiche generiche passano da una taratura guidata, ricordata per modello.
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  WHEEL =
    /wheel|volante|racing|driving force|\bg(25|27|29|920|923)\b|thrustmaster|fanatec|moza|simagic|t150|t300|t248|tmx|046d.*(c24f|c260|c261|c262|c266|c267|c26d|c26e|c29b|c299|c294)|0eb7|044f|346e/i;
const STD = { ers: 0, fix: 1, cam: 3, dn: 4, up: 5, pz: 9 },
  NAV = { ok: 0, back: 1, U: 12, D: 13, L: 14, R: 15 };
const val = (p, c) => (c == null ? 0 : c.b != null ? p.buttons[c.b]?.value || 0 : cl((p.axes[c.a] - c.o) / (c.n - c.o), 0, 1));
export class Pads {
  constructor(store) {
    /** avviso al gioco: tasto premuto, dispositivo nuovo o scollegato. @type {(k: string) => void} */
    this.on = () => {};
    this.touch = false;
    this.store = store;
    this.cfg = Object.assign({ vib: 1, sens: 1, dz: 0.08, rot: 2.5 }, store.get('padcfg', {}));
    this.cals = store.get('padcal', {});
    this.p = null;
    this.was = {};
    this.blocked = false;
    this.used = 0;
    this.last = {};
    this.nx = 0;
    this.ph = 0;
    this.imp = 0;
    addEventListener('gamepaddisconnected', (e) => {
      if (this.id === e.gamepad.id) {
        this.p = null;
        this.id = null;
        this.on('gone');
      }
    });
  }
  save() {
    this.store.set('padcfg', this.cfg);
  }
  list() {
    try {
      return [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected);
    } catch {
      this.blocked = true;
      return [];
    }
  }
  get kind() {
    return !this.p
      ? null
      : WHEEL.test(this.p.id) || this.cals[this.p.id]?.wheel
        ? 'wheel'
        : !/xbox|xinput|045e/i.test(this.p.id) && /dual(shock|sense)|playstation|054c|wireless controller/i.test(this.p.id)
          ? 'ps'
          : 'xbox';
  }
  get name() {
    const s = (this.p?.id || '').replace(/\(.*?\)|Vendor:.*|^[0-9a-f]{4}-[0-9a-f]{4}-/gi, '').trim();
    return /^wireless controller$/i.test(s) ? 'Gamepad PlayStation' : /xinput|xbox|^$/i.test(s) ? 'Gamepad Xbox' : s.slice(0, 40);
  }
  get cal() {
    return this.p && this.cals[this.p.id];
  }
  get ready() {
    return !!this.p && (!!this.cal || this.p.mapping === 'standard');
  }
  // una lettura per fotogramma; gli eventi dei pulsanti arrivano a this.on(azione)
  poll() {
    const l = this.list();
    let best = null;
    for (const p of l) {
      const sig = p.axes.map((a) => a.toFixed(1)).join() + p.buttons.map((b) => +b.pressed).join(''),
        o = this.last[p.index];
      if (o != null && o !== sig) best = p;
      this.last[p.index] = sig;
    }
    if (best) this.used = performance.now();
    const p = best || l.find((q) => q.id === this.p?.id && q.index === this.p.index) || l.find((q) => q.mapping === 'standard') || l[0] || null;
    const isNew = p && p.id !== this.id;
    this.p = p;
    if (isNew) {
      this.id = p.id;
      this.was = {};
      this.on('new');
    }
    const o = (this.o = { st: 0, th: 0, br: 0, ers: false, act: false });
    if (!p || !this.ready || this.wiz) return o;
    const c = this.cal,
      b = p.buttons,
      w = this.kind === 'wheel',
      down = {};
    if (c) {
      const s = c.st,
        x = p.axes[s.a],
        m = (s.l + s.r) / 2;
      o.st = cl((x - m) / ((s.r - s.l) / 2), -1, 1);
      o.th = val(p, c.th);
      o.br = val(p, c.br);
      for (const k in STD) down[k] = c.k?.[k] != null && !!b[c.k[k]]?.pressed;
      o.ers = down.ers;
      down.ok = down.ers;
      down.back = down.fix;
    } else {
      o.st = p.axes[0] || 0;
      o.th = b[7]?.value || 0;
      o.br = b[6]?.value || 0;
      o.ers = !!b[0]?.pressed;
      for (const k in STD) down[k] = !!b[STD[k]]?.pressed;
      for (const k in NAV) down[k] = !!b[NAV[k]]?.pressed;
      if (!w) {
        const [x, y] = p.axes;
        down.L ||= x < -0.65;
        down.R ||= x > 0.65;
        down.U ||= y < -0.65;
        down.D ||= y > 0.65;
      }
    }
    if (w) o.st = cl(o.st * this.cfg.rot, -1, 1);
    else {
      const z = this.cfg.dz,
        a = Math.abs(o.st);
      o.st = a < z ? 0 : Math.sign(o.st) * cl(((a - z) / (1 - z)) ** 1.5 * this.cfg.sens, 0, 1);
    }
    if (o.th < 0.02) o.th = 0;
    if (o.br < 0.02) o.br = 0;
    o.wheel = w;
    o.act = !!(o.th || o.br || Math.abs(o.st) > 0.01 || o.ers);
    for (const k in down) {
      if (down[k] && !this.was[k]) this.on(k);
      this.was[k] = down[k];
    }
    this.down = down;
    return o;
  }
  // ---- taratura: rileva da solo quale asse o pulsante si muove
  startCal(steps, cb) {
    const p = this.p;
    if (!p) return;
    this.wiz = { i: 0, steps, cb, d: { st: {}, k: {}, wheel: WHEEL.test(p.id) || p.mapping !== 'standard' }, id: p.id };
    this.arm();
    cb(steps[0], 0);
  }
  arm() {
    const w = this.wiz,
      p = this.p;
    w.base = [...p.axes];
    w.bb = p.buttons.map((b) => b.value);
    w.ref = null;
    w.t = performance.now();
    w.free = false;
  }
  skip() {
    const w = this.wiz;
    if (w && w.steps[w.i].opt) this.next();
  }
  stop() {
    this.wiz = null;
  }
  next() {
    const w = this.wiz;
    if (++w.i >= w.steps.length) {
      this.cals[w.id] = w.d;
      this.store.set('padcal', this.cals);
      this.wiz = null;
      this.was = {};
      w.cb(null, w.i);
    } else {
      this.arm();
      w.cb(w.steps[w.i], w.i);
    }
  }
  forget() {
    if (this.p) {
      delete this.cals[this.p.id];
      this.store.set('padcal', this.cals);
    }
  }
  calTick() {
    const w = this.wiz,
      p = this.p;
    if (!w || !p || p.id !== w.id) return;
    const s = w.steps[w.i],
      now = performance.now(),
      d = w.d;
    if (s.k) {
      if (!w.free) {
        if (p.buttons.every((b) => !b.pressed) || now - w.t > 2500) {
          w.free = true;
          w.bb = p.buttons.map((b) => b.value);
        }
        return;
      }
      const i = p.buttons.findIndex((b, j) => b.pressed && w.bb[j] < 0.5);
      if (i >= 0) {
        d.k[s.k] = i;
        this.next();
      }
      return;
    }
    let ax = -1,
      m = 0.3,
      v = 0;
    const only = s.f === 'r' ? d.st.a : -1;
    p.axes.forEach((x, i) => {
      if ((only >= 0 && i !== only) || (s.f !== 'l' && s.f !== 'r' && i === d.st.a)) return;
      const q = Math.abs(x - w.base[i]);
      if (q > m) {
        m = q;
        ax = i;
        v = x;
      }
    });
    let bt = -1;
    if (s.f === 'th' || s.f === 'br')
      p.buttons.forEach((b, i) => {
        const q = Math.abs(b.value - w.bb[i]);
        if (ax < 0 && q > 0.5) {
          bt = i;
          v = b.value;
        }
      });
    if (w.press) {
      const c = w.press,
        x = c.b != null ? p.buttons[c.b].value : p.axes[c.a];
      if (Math.abs(x - c.n) < 0.3) {
        w.ref = null;
        return;
      }
      if (w.ref == null || Math.abs(x - w.ref) > 0.015) {
        w.ref = x;
        w.t = now;
        return;
      }
      if (now - w.t > 350) {
        c.o = x;
        d[s.f] = c;
        w.press = null;
        this.next();
      }
      return;
    }
    if (ax < 0 && bt < 0) {
      w.ref = null;
      return;
    }
    if (w.ref == null || Math.abs(v - w.ref) > 0.015) {
      w.ref = v;
      w.t = now;
      return;
    }
    if (now - w.t < 550) return;
    if (s.f === 'l') {
      d.st.a = ax;
      d.st.l = v;
      this.next();
    } else if (s.f === 'r') {
      if (Math.abs(v - d.st.l) < 0.5) return;
      d.st.r = v;
      this.next();
    } else {
      w.press = bt >= 0 ? { b: bt, n: v } : { a: ax, n: v };
      w.ref = null;
      w.cb({ ...s, t: 'Ora rilascialo' }, w.i);
    }
  }
  // ---- vibrazione. s: strong (motore grosso, colpi), w: weak (motore piccolo, attrito), l/r: grilletti
  play(ms, s, w, l = 0, r = 0) {
    if (!this.cfg.vib) return;
    const k = this.cfg.vib,
      a = this.p?.vibrationActuator,
      z = { duration: ms, startDelay: 0, strongMagnitude: cl(s * k, 0, 1), weakMagnitude: cl(w * k, 0, 1) };
    try {
      if (a?.playEffect) {
        const tr = a.effects?.includes?.('trigger-rumble') && (l || r);
        a.playEffect(tr ? 'trigger-rumble' : 'dual-rumble', tr ? { ...z, leftTrigger: cl(l * k, 0, 1), rightTrigger: cl(r * k, 0, 1) } : z)?.catch?.(() => {});
      } else this.p?.hapticActuators?.[0]?.pulse?.(cl(Math.max(s, w) * k, 0, 1), ms);
    } catch {}
  }
  get canRumble() {
    return !!(this.p?.vibrationActuator?.playEffect || this.p?.hapticActuators?.length);
  }
  buzz(ms) {
    if (this.cfg.vib && this.touch && navigator.vibrate)
      try {
        navigator.vibrate(Math.round(ms * (this.cfg.vib > 1 ? 1.5 : 1)));
      } catch {}
  }
  quiet() {
    if (this.live) {
      this.live = false;
      try {
        this.p?.vibrationActuator?.reset?.()?.catch?.(() => {});
        navigator.vibrate?.(0);
      } catch {}
    }
  }
  // f: { v, kerb, slip, spin, lock, hit, shift, boost, rpm }
  feel(f, dt) {
    if (f.hit > 0.8) this.imp = Math.max(this.imp, cl(f.hit / 8, 0.25, 1));
    if (f.hit > 0.8) this.buzz(cl(f.hit * 16, 25, 160));
    if (f.shift) {
      this.sh = 0.06;
      if (f.hit <= 0.8) this.buzz(9);
    }
    this.sh = Math.max(0, (this.sh || 0) - dt);
    const v = cl(f.v / 80, 0, 1);
    this.nx -= dt;
    if (this.nx <= 0) {
      const k = f.kerb ? 0.35 + 0.4 * v : 0,
        strong = Math.max(this.imp, k * (0.7 + 0.3 * Math.sin((this.ph += 2.1))), this.sh ? 0.3 : 0, f.lock * 0.28),
        weak = Math.max(this.imp * 0.8, f.slip * 0.5, f.spin * 0.55, f.lock * 0.5, k * 0.6, f.boost ? 0.13 : 0, this.sh ? 0.45 : 0, v ** 3 * 0.07),
        l = f.lock * 0.8,
        r = f.spin * 0.8;
      if (Math.max(strong, weak, l, r) > 0.02) {
        this.play(110, strong, weak, l, r);
        this.live = true;
      }
      this.imp *= 0.45;
      if (this.imp < 0.08) this.imp = 0;
      this.nx = 0.07;
    }
    this.pz = (this.pz || 0) - dt;
    if (this.pz <= 0 && f.hit <= 0.8 && (f.kerb || f.lock > 0.5)) {
      this.buzz(f.kerb ? 16 : 10);
      this.pz = f.kerb ? 0.055 : 0.09;
    }
  }
}
