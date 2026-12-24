// Vettura a quattro ruote: ogni ruota ha rotazione, carico, deriva, slittamento e temperatura propri.
// Corpo con sospensioni (scuotimento, beccheggio, rollio), carico aerodinamico, differenziale, cambio, ERS.
// Convenzioni: l avanti, w a destra, r velocita' di imbardata positiva a destra, th muso su, ph destra giu'.
export const P = {
  m: 800, a: 1.78, b: 1.62, tf: 1.60, tr: 1.55, hcg: .29, Iz: 1050, Ip: 900, Ir: 260,
  mu: 1.78, mu0: 1.96, load: .040, Fz0: 2000, C: 1.45, apF: .108, apR: .094, kp: .095,        // pneumatici
  kF: 185e3, kR: 165e3, cF: 9200, cR: 8800, arbF: 62e3, arbR: 26e3,                            // sospensioni
  down: 2.75, cop: .455, drag: .80, power: 690e3, ers: 120e3, brake: 5.7, bias: .575, IwF: 1.15, IwR: 1.7, RF: .355, RR: .36,
};
export const GEARS = [0, 27, 38, 49, 60, 71, 81, 90, 99];     // m/s a 12.000 giri
export const LEN = 5.45, WID = 1.92;
const cl = (x, a, b) => x < a ? a : x > b ? b : x, B = Math.tan(Math.PI / 2 / P.C), G = 9.81;
const mf = q => Math.sin(P.C * Math.atan(B * q));                                             // picco 1 a scorrimento 1
export const invMf = f => Math.tan(Math.asin(cl(f, 0, .985)) / P.C) / B;
const curve = n => n < .3 ? .22 + n * .9 : n < .86 ? .49 + (n - .3) * .911 : n < .97 ? 1 : cl(1 - (n - .97) * 7, .2, 1);   // potenza / potenza max
const POS = [[P.a, -P.tf / 2], [P.a, P.tf / 2], [-P.b, -P.tr / 2], [-P.b, P.tr / 2]];         // ant.sx, ant.dx, post.sx, post.dx

export class Car {
  constructor(tr) { this.tr = tr; this.ctl = { th: 0, br: 0, st: 0, boost: false, delta: null }; this.assist = true; this.auto = true; this.pr = {}; this.wp = {}; this.tow = 0; this.place(0, 0); }
  place(s, e, v = 0) {
    const p = this.tr.at(s, e); this.x = p.x; this.z = p.z; this.psi = Math.atan2(p.tx, p.tz); this.u = v; this.v = 0; this.r = 0; this.ax = this.ay = 0; this.delta = 0; this.rpm = 4200; this.shiftT = 0; this.thE = 0; this.cool = 0;
    this.gear = 1; while (this.gear < 8 && v > GEARS[this.gear] * .93) this.gear++;
    this.W = POS.map((_, i) => ({ w: v / (i < 2 ? P.RF : P.RR), ang: 0, a: 0, k: 0, q: 0, Fz: 2000, Fx: 0, Fy: 0, T: 88, g: null, bump: 0, kerb: false }));
    this.y = p.y; this.H = null; this.hv = 0; this.th = 0; this.tv = 0; this.ph = 0; this.pv = 0; this.sus = { h: 0, p: 0, r: 0 };
    this.dmg = 0; this.ersE = this.ersE ?? 1; this.slipF = this.slipR = 0; this.hit = 0; this.lock = 0; this.wsp = 0; this.kerb = false; this.pp = 0; this.pr = {}; this.tr.project(this.x, this.z, null, this.pr); this.hint = this.pr.hint; this.s = this.pr.s; this.e = this.pr.e;
  }
  shift(d) { const g = this.gear + d; if (g < 1 || g > 8 || this.shiftT > 0) return; if (d < 0 && this.u / GEARS[g] * 12000 > 12900) return; this.gear = g; this.shiftT = d > 0 ? .03 : .06; this.shifted = d; }
  // quota della strada sotto ogni ruota, cordoli compresi
  ground() {
    const S = Math.sin(this.psi), C = Math.cos(this.psi), tr = this.tr; this.kerb = false;
    for (let i = 0; i < 4; i++) { const W = this.W[i], [l, w] = POS[i], p = tr.project(this.x + S * l - C * w, this.z + C * l + S * w, this.hint, this.wp), sd = p.e > 0 ? 1 : 0, o = Math.abs(p.e) + .15 - tr.hw[sd][p.hint] + .4; W.kerb = !!(tr.kerb && tr.kerb[sd][p.hint] && o > 0);
      W.bump = W.kerb ? Math.min(1, o / .5) * (.038 + .014 * Math.sin(p.s * 7.8)) : 0; if (W.kerb) this.kerb = true; const g = p.y + W.bump + .0022 * Math.sin(p.s * 1.9 + i) * Math.sin(p.s * .83 + p.e); W.gv = W.g == null ? 0 : cl((g - W.g) * 240, -4, 4); W.g = g; W.line = Math.abs(p.e - tr.lerp(tr.off, p.s)); }
  }
  step(dt) {
    const c = this.ctl; this.shifted = 0; this.cool = Math.max(0, this.cool - dt); this.ground(); const sp = Math.hypot(this.u, this.v), slope = (this.tr.lerp(this.tr.h, this.s + 2) - this.tr.lerp(this.tr.h, this.s - 2)) / 4, cd = Math.cos(this.psi) * this.pr.tz + Math.sin(this.psi) * this.pr.tx, sd = Math.sin(this.psi) * this.pr.tz - Math.cos(this.psi) * this.pr.tx;
    // sterzo: il pilota chiede un angolo di deriva, il volante si riallinea alla direzione del moto
    const vf = this.v + P.a * this.r, dirF = this.u > 2 ? Math.atan2(vf, this.u) : 0, low = Math.exp(-((sp / 11) ** 2)), pk = P.apF; let tgt;
    if (c.delta != null) tgt = c.delta; else tgt = c.st * (pk * (this.assist ? 1 : 1.25) + .40 * low) + (this.assist ? .92 : .66) * dirF * cl((sp - 3) / 8, 0, 1);
    if (this.assist) tgt = cl(tgt, dirF - pk * 1.12 - .5 * low, dirF + pk * 1.12 + .5 * low);
    this.delta += cl(cl(tgt, -.52, .52) - this.delta, -4.6 * dt, 4.6 * dt);
    // motore, turbo, cambio
    this.thE += (c.th - this.thE) * Math.min(1, dt * (c.th > this.thE ? 14 : 30)); this.shiftT = Math.max(0, this.shiftT - dt); const wm = (this.W[2].w + this.W[3].w) / 2 * P.RR, rw = Math.max(0, wm) / GEARS[this.gear] * 12000;
    if (this.auto && !this.shiftT) { if (rw > 11750 && this.gear < 8 && c.th > .1 && wm - this.u < 7) this.shift(1); else if (this.gear > 1 && this.u / GEARS[this.gear - 1] * 12000 < (c.br > .1 ? 11200 : 9400)) this.shift(-1); }
    this.rpm += (cl(Math.max(rw, 4000 + this.thE * (this.u < 14 ? 5200 : 0)), 3800, 12500) - this.rpm) * Math.min(1, dt * 30);
    this.boosting = c.boost && this.ersE > .002 && c.th > .5 && this.u > 12; if (this.boosting) this.ersE = Math.max(0, this.ersE - dt / 16); if (c.br > .05 && this.u > 10) this.ersE = Math.min(1, this.ersE + dt * c.br / 11);
    const h = dt / 2; for (let n = 0; n < 2; n++) this.sub(h, slope * cd, slope * sd, rw);
    this.track(dt);
  }
  sub(dt, gl, gw, rw) {
    const c = this.ctl, W = this.W, u = this.u, D = P.down * (1 - this.dmg * .2) * (1 - this.tow * .10) * u * u, cop = P.cop - this.dmg * .04 - this.tow * .012, de = this.delta;
    // ---- sospensioni: carichi verticali reali, dossi e cordoli compresi
    const g0 = (W[0].g + W[1].g + W[2].g + W[3].g) / 4, sF = P.m * G * P.b / (P.a + P.b) / 2, sR = P.m * G * P.a / (P.a + P.b) / 2; if (this.H == null) { this.H = g0; this.hv = 0; this.th = Math.atan((W[0].g + W[1].g - W[2].g - W[3].g) / 2 / (P.a + P.b)); this.ph = 0; }
    let Fh = -P.m * G - D, Mp = -D * cop * P.a + D * (1 - cop) * P.b, Mr = 0; const cp = [];
    for (let i = 0; i < 4; i++) { const [l, w] = POS[i], z = this.H + l * this.th - w * this.ph, zv = this.hv + l * this.tv - w * this.pv; cp[i] = W[i].g - z; W[i].F = (i < 2 ? sF : sR) + (i < 2 ? P.kF : P.kR) * cp[i] + (i < 2 ? P.cF : P.cR) * (W[i].gv - zv); }
    for (const [i, j, k] of [[0, 1, P.arbF], [2, 3, P.arbR]]) { const q = k * (cp[i] - cp[j]) / 2; W[i].F += q; W[j].F -= q; }
    // ---- trazione e freni
    const wR = Math.max((W[2].w + W[3].w) / 2, 1), pw = P.power * curve(cl(rw / 12000, 0, 1.05)) + (this.boosting ? P.ers : 0); let Td = this.shiftT ? 0 : this.thE * Math.min(pw / wR, 15800 * P.RR); if (rw > 12350) Td = 0;
    if (this.assist && Td > 0) { const k = Math.max(W[2].q, W[3].q), kx = Math.max(W[2].k, W[3].k) / P.kp; Td *= cl(1 - (Math.max(k - .92, 0) * 2.2 + Math.max(kx - .8, 0) * 1.6), .08, 1); }
    // tasti pieni senza aiuti: il piede dosa comunque un po' (i comandi analogici restano puri)
    if (!this.assist && c.dig) { const k = Math.max(W[2].q, W[3].q); if (Td > 0) Td *= cl(1 - Math.max(k - 1.02, 0) * 1.5, .15, 1); }
    if (c.rev) Td = this.u > -5 ? -1500 : 0; const eb = c.th < .05 && !c.rev && u > 3 ? 190 + 260 * cl(rw / 12000, 0, 1) : 0, Tb = c.br * P.brake * P.m * G * P.RF, dif = cl((W[2].w - W[3].w) * 260, -1, 1) * Math.min(1, Math.abs(W[2].w - W[3].w) * 260 / (Math.abs(Td) * .32 + 90)) * (Math.abs(Td) * .32 + 90);
    let X = 0, Y = 0, N = 0; this.lock = 0; this.wsp = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], f = i < 2, [l, wd] = POS[i], R = f ? P.RF : P.RR, d = f ? de : 0, cs = Math.cos(d), sn = Math.sin(d), Fz = w.Fz = cl(w.F, 0, 16000); Fh += w.F > 0 ? w.F : 0; Mp += (w.F > 0 ? w.F : 0) * l; Mr -= (w.F > 0 ? w.F : 0) * wd;
      const ul = u - this.r * wd, vl = this.v + this.r * l, vx = ul * cs + vl * sn, vy = -ul * sn + vl * cs, vd = Math.max(Math.abs(vx), 3), ap = f ? P.apF : P.apR;
      w.a += (Math.atan2(vy, vd) - w.a) * Math.min(1, dt * Math.max(Math.abs(vx) / .28, 110));                                        // lunghezza di rilassamento
      const tg = 1 - cl(((w.T - 96) / 62) ** 2 * .16, 0, .13), rub = w.line < 2 ? 1.012 : w.line < 3.2 ? .99 : .955, mu = P.mu0 * (1 - P.load * (Fz / P.Fz0 - 1)) * tg * rub * (f ? 1 - this.dmg * .10 : 1.025), M = mu * Fz, sy = Math.tan(w.a) / ap;
      const ev = om => { const kx = (om * R - vx) / vd, sx = kx / P.kp, q = Math.hypot(sx, sy), s = q > 1e-4 ? mf(q) / q : P.C * B; return [kx, q, M * s * sx, -M * s * sy, M * s / P.kp * R / vd]; };
      let e = ev(w.w); const Ie = (f ? P.IwF : P.IwR) + dt * R * e[4]; let T = -e[2] * R; if (!f) T += Td / 2 - eb / 2 * Math.sign(w.w) + (i === 2 ? -dif : dif); let om = w.w + T * dt / Ie, tb = Tb * (f ? P.bias : 1 - P.bias) / 2 + 6;
      if (this.assist && tb > 10) { const k = -e[0] / P.kp; tb *= cl(1 - (Math.max(e[1] - .90, 0) * 1.5 + Math.max(k - .80, 0) * 2.4), .05, 1); if (k > .85) this.lock = .25; }
      else if (c.dig && tb > 10) { tb *= cl(1 - Math.max(e[1] - 1.05, 0) * 1.1, .15, 1); if (e[1] > 1.2) this.lock = .4; }
      const db = tb * dt / Ie; om = Math.abs(om) <= db ? 0 : om - Math.sign(om) * db; w.w = om; e = ev(om); w.k = e[0]; w.q = e[1]; w.Fx = e[2]; w.Fy = e[3]; w.ang += om * dt;
      if (Math.abs(vx) > 6 && om * R < vx * .35) this.lock = 1; if (!f) this.wsp = Math.max(this.wsp, cl((w.k / P.kp - 1.1) * .45, 0, 1));
      const slide = Math.hypot(e[2] * (om * R - vx), e[3] * vy), flex = Math.hypot(e[2], e[3]) * Math.abs(vx) * .011; w.T += ((slide + flex) * .00055 - (w.T - 30) * (.030 + .0011 * Math.abs(vx))) * dt;  // attrito, isteresi, aria
      X += e[2] * cs - e[3] * sn; const yy = e[2] * sn + e[3] * cs; Y += yy; N += l * yy - wd * (e[2] * cs - e[3] * sn);
    }
    const dg = P.drag * (1 + this.dmg * .1) * (1 - this.tow * .30) * u * Math.abs(u), ax = (X - dg) / P.m - G * gl, ay = Y / P.m - G * gw;
    this.hv += Fh / P.m * dt; this.tv += (Mp + X * P.hcg) / P.Ip * dt; this.pv += (Mr - Y * P.hcg) / P.Ir * dt; this.H += this.hv * dt; this.th += this.tv * dt; this.ph += this.pv * dt;
    // rete di sicurezza numerica: escursione massima delle sospensioni
    if (Math.abs(this.H - g0) > .16) { this.H = g0 + cl(this.H - g0, -.16, .16); this.hv *= .3; } this.th = cl(this.th, -.25, .25); this.ph = cl(this.ph, -.25, .25);
    this.r += (N / P.Iz - this.r * (this.assist ? .9 : c.dig ? .6 : .15)) * dt; const du = ax + this.r * this.v, dv = ay - this.r * this.u; this.u += du * dt; this.v += dv * dt;
    this.ax += (ax - this.ax) * Math.min(1, dt * 14); this.ay += (ay - this.ay) * Math.min(1, dt * 14);
    this.psi -= this.r * dt; const S = Math.sin(this.psi), C = Math.cos(this.psi); this.x += (S * this.u - C * this.v) * dt; this.z += (C * this.u + S * this.v) * dt;
    this.slipF = (Math.abs(W[0].a) + Math.abs(W[1].a)) / 2 / P.apF; this.slipR = (Math.abs(W[2].a) + Math.abs(W[3].a)) / 2 / P.apR; this.wf = W[0].ang; this.wr = W[2].ang;
    const gp = (W[0].g + W[1].g - W[2].g - W[3].g) / 2 / (P.a + P.b), gr = ((W[0].g - W[1].g) / P.tf + (W[2].g - W[3].g) / P.tr) / 2; this.sus.h = this.H - g0; this.sus.p = this.th - gp; this.sus.r = this.ph - gr;
  }
  track(dt) {
    const tr = this.tr, p = tr.project(this.x, this.z, this.hint, this.pr); this.hint = p.hint; this.s = p.s; this.e = p.e;
    const tp = Math.atan2(p.tx, p.tz); let rel = this.psi - tp; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); this.rel = rel;  // >0 = muso a sinistra
    // contatto ai quattro spigoli: la forza applicata allo spigolo fa anche ruotare l'auto
    for (const s of [0, 1]) { const g = s ? 1 : -1, lim = tr.lerp(tr.wall[s], p.s) - .1; let wo = 0, wl = 0, ww = 0;
      for (const [l, k] of [[2.98, .3], [2.62, 1], [-2.28, 1]]) for (const w of [-WID / 2 * k, WID / 2 * k]) { const o = g * (p.e + w * Math.cos(rel) - l * Math.sin(rel)) - lim; if (o > wo) { wo = o; wl = l; ww = w; } }
      if (wo > 0) { const nx = -p.tz * g, nz = p.tx * g, S = Math.sin(this.psi), C = Math.cos(this.psi); this.x -= nx * wo; this.z -= nz * wo; const nl = S * nx + C * nz, nw = -C * nx + S * nz, vl = this.u - this.r * ww, vw = this.v + this.r * wl, vn = vl * nl + vw * nw;   // normale nel riferimento auto
        if (vn > 0) { const rn = wl * nw - ww * nl, im = 1 / P.m + rn * rn / P.Iz, J = 1.18 * vn / im, tl = -nw, tw = nl, vt = vl * tl + vw * tw, rt = wl * tw - ww * tl, it = 1 / P.m + rt * rt / P.Iz, F = cl(-vt / it, -J * .28, J * .28);
          this.u += (-J * nl + F * tl) / P.m; this.v += (-J * nw + F * tw) / P.m; this.r += (-J * rn + F * rt) / P.Iz; this.r = cl(this.r, -5, 5);
          this.hit = Math.max(this.hit, vn); this.hitSide = g; this.hitL = wl; if (vn > 3.5 && !this.cool) { this.dmg = Math.min(1, this.dmg + (vn - 3) * (this.assist ? .014 : .032)); this.cool = .5; } } } }
    this.y = p.y;
  }
}
// Pilota automatico: insegue la traiettoria sfruttando la stessa fisica del giocatore
export function drive(car, prof, off = null) {
  const tr = car.tr, u = Math.max(car.u, 0), la = 4.2 + u * .23, o = off ?? 0, q = tr.at(car.s + la, tr.lerp(tr.off, car.s + la) + o), dx = q.x - car.x, dz = q.z - car.z, S = Math.sin(car.psi), C = Math.cos(car.psi);
  const f = S * dx + C * dz, r = -C * dx + S * dz, k = 2 * r / Math.max(4, dx * dx + dz * dz), bf = Math.atan2(car.v + P.a * car.r, Math.max(u, 3)), ay = k * u * u, mx = P.mu * (G + P.down * u * u / P.m);
  const sl = Math.sign(ay) * invMf(Math.abs(ay) / mx) * P.apF; car.ctl.delta = u > 5 ? bf + sl : Math.atan(k * 3.4);
  const v = Math.min(tr.lerp(prof, car.s + u * .05 + 1), tr.lerp(prof, car.s + u * .16 + 2)), er = v - u; car.ctl.th = cl(er * .55 + .25, 0, 1); car.ctl.br = cl(-er * .32 - .06, 0, 1); if (car.ctl.br > .02) car.ctl.th = 0; car.ctl.boost = car.ersE > .35 && er > 4 && u > 40; car.ctl.rev = false;
}
