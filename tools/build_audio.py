#!/usr/bin/env python3
"""Banca suoni del gioco da registrazioni CC0 di Freesound.  python3 build_audio.py cartella_mp3 uscita.mp3 uscita.json [demo.wav]
496171 motore turbo al banco (carico e rilascio) · 181187 F1 a Melbourne (timbro di riferimento, rombo in griglia)
71737/71738/178889 gomme · 420356/237375/332059 urti · 274516 pubblico"""
import numpy as np, subprocess, sys, json
from scipy.signal import stft, butter, sosfilt, sosfiltfilt, fftconvolve
A, OUT, MAP = sys.argv[1:4]; SR = 44100; rng = np.random.default_rng(7)
def load(i, s=0, d=999, sr=SR):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(s),'-t',str(d),'-i',f'{A}/{i}.mp3','-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout, np.float32).astype(float)
bp = lambda x, lo, hi, n=2: sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
hp = lambda x, f, n=2: sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
lp = lambda x, f, n=2: sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
rms = lambda x: np.sqrt(np.mean(x * x) + 1e-12)
# ---- 1. frequenza degli scoppi lungo la registrazione (somma armonica + percorso migliore)
x = load(496171); f, t, Z = stft(load(496171, sr=8000), 8000, nperseg=2048, noverlap=2048 - 160, nfft=8192); M = np.log(np.abs(Z) + 1e-5); M -= np.median(M, 0); cand = np.geomspace(60, 520, 420); df = f[1]
S = np.array([sum(M[np.minimum((c * h / df).round().astype(int), len(f) - 1)] * w for h, w in ((1, 2.2), (2, 1.1), (3, .7), (4, .4))) - .5 * sum(M[int(round(c * h / df))] for h in (.5, 1.5)) for c in cand]); J0, J1 = int(11.2 / t[1]), int(31.5 / t[1]); S[:, :J0] = 0; S[:, J1:] = 0; S[np.abs(cand - 170) > 40, J0] -= 60
B = S[:, 0].copy(); P = np.zeros(S.shape, int); K = 5
for j in range(1, S.shape[1]):
    c = np.stack([np.roll(B, k) - abs(k) * .25 for k in range(-K, K + 1)]); a = c.argmax(0); P[:, j] = (np.arange(len(cand)) - (a - K)) % len(cand); B = c.max(0) + S[:, j]
p = [int(B.argmax())]
for j in range(S.shape[1] - 1, 0, -1): p.append(P[p[-1], j])
F = np.convolve(np.pad(cand[p[::-1]], 6, 'edge'), np.ones(13) / 13, 'valid'); pk = J0 + int(F[J0:int(28 / t[1])].argmax()); print('scoppi Hz ogni 2 s', [int(F[min(len(F) - 1, int(s / t[1]))]) for s in range(0, 36, 2)], 'picco', round(F[pk]), 'a', round(t[pk], 1), 's')
# ---- 2. modello fisico: V6 a 90 gradi, un solo turbo. Impulsi di scarico irregolari, condotti con riflessioni, turbolenza
FIRE = np.array([0, 90, 240, 330, 480, 570]) / 720
def synth(rpm, load_, n, rough=0):
    N = n * 4; sr = SR * 4; cyc = 120 / rpm * sr; q = np.zeros(N); amp = rng.normal(1, .05, 6) * [1, .93, 1.05, .96, 1.03, .92]; nc = int(round(N / cyc)); jit = rng.normal(0, .0016 + rough * .009, (nc, 6)); ja = 1 + rng.normal(0, .05 if load_ else .22, (nc, 6)); ja = ja * np.where(rng.random((nc, 6)) < rough * .10, rng.uniform(.1, 1.9, (nc, 6)), 1) + rough * .3 * rng.normal(0, 1, (nc, 1)); W = int(sr * .0016 * min(1, 9000 / rpm) + 40); a = np.arange(W) / W; pulse = (1 - np.exp(-a * 26)) * np.exp(-a * 5.2) * (1 - a)
    for c in range(nc):
        for k in range(6): i = int((c + FIRE[k] + jit[c, k]) * cyc) % N; q[(i + np.arange(W)) % N] += pulse * amp[k] * ja[c, k]
    turb = rng.normal(0, 1, N); turb = np.real(np.fft.ifft(np.fft.fft(turb) * (1 / (1 + (np.abs(np.fft.fftfreq(N, 1 / sr)) / 7000) ** 2)))); q = q + turb * q * (.8 if load_ else .5)
    w = np.fft.fftfreq(N, 1 / sr); Q = np.fft.fft(q); s = 2j * np.pi * w; H = 0  # risonanze di primari, collettore, terminale (periodico: niente giunte)
    for d, r in ((.00155, -.42), (.0029, -.35), (.0047, -.45)): H = H + 1 / (1 - r * np.exp(-s * d) / (1 + np.abs(w) / 4200))
    y = np.real(np.fft.ifft(Q * H * s / (1 + np.abs(w) / 900) / (1 + (np.abs(w) / (9000 if load_ else 3200)) ** 2))); y /= rms(y); y = np.tanh(y * (1.0 if load_ else .6)); Y = np.fft.fft(y); Y[np.abs(w) > 19000] = 0; return np.real(np.fft.ifft(Y))[::4]
# ---- 3. campioni reali portati a giri costanti e chiusi ad anello
X = np.arange(len(x)) / SR; fi = np.interp(X, t, F); ph = np.cumsum(fi) / SR
def real(rpm, on, n):
    tgt = rpm / 20; src = tgt * F[pk] / 640.; lo, hi = (int(11.4 / t[1]), pk - 8) if on else (pk + 22, int(31.5 / t[1])); seg = F[lo:hi]; c = t[lo + int(np.abs(seg - src).argmin())]; fires = tgt * n / SR; xf = max(24, fires * .22); need = fires + xf; c0 = np.interp(c, X, ph); a = np.clip(c0 - need / 2, np.interp(t[lo], X, ph), np.interp(t[hi], X, ph) - need); y = np.interp(np.interp(a + np.arange(int(round(n * need / fires))) * tgt / SR, ph, X), X, x)
    env = np.sqrt(np.convolve(y * y, np.ones(6001) / 6001, 'same') + 1e-9); y = y / env; m = len(y) - n; w = np.sin(np.linspace(0, np.pi / 2, m)); o = y[:n].copy(); o[:m] = y[:m] * w + y[n:n + m] * np.sqrt(1 - w * w); return o / rms(o)
# ---- 4. timbro: inviluppo spettrale della F1 vera (correzione limitata)
ref = load(181187, 7.2, 5.5); bands = np.geomspace(140, 12000, 26)
def envl(y): Y = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2; fr = np.fft.rfftfreq(len(y), 1 / SR); return np.array([10 * np.log10(Y[(fr > b / 1.12) & (fr < b * 1.12)].mean() + 1e-12) for b in bands])
E = envl(ref); E -= E.mean(); sm = lambda v: np.convolve(np.pad(v, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid')
def match(y, k): e = envl(np.tile(y, 2)); e -= e.mean(); g = np.clip(sm(E - e), -11, 11) * k; fr = np.fft.rfftfreq(len(y), 1 / SR); return np.fft.irfft(np.fft.rfft(y) * 10 ** (np.interp(np.log(fr + 1), np.log(bands), g) / 20), len(y))
seg, meta, G = [], {'on': [], 'off': [], 'fx': {}}, int(.06 * SR); pos = 0
def put(y, loop=True):
    global pos; z = np.concatenate([y[-G:], y, y[:G]]) if loop else np.concatenate([np.zeros(G), y, np.zeros(G)]); seg.append(z); a = (pos + G) / SR; pos += len(z); return [round(a, 5), round(len(y) / SR, 5)]
bank = {}
for key, rp in (('on', np.geomspace(4000, 12800, 11)), ('off', np.geomspace(4000, 12800, 7))):
    for r in rp:
        n = round(.95 * r / 240) * 240 / r * SR; n = int(round(n)); on = key == 'on'; a = real(r, on, n); b = synth(r, on, n); y = match(a * .80 + b * (.62 if on else .40), .75); y = y / rms(y) * .16; y = np.tanh(y * 1.5) / 1.5; meta[key].append([round(float(r), 1)] + put(y)); bank[key, round(float(r), 1)] = y
# ---- 5. effetti
def ring(y, n, m): w = np.sin(np.linspace(0, np.pi / 2, m)); o = y[:n].copy(); o[:m] = y[:m] * w + y[n:n + m] * np.sqrt(1 - w * w); return o
# minimo: coda della registrazione vera (motore che gira al banco) e strato sintetico zoppicante, di durate diverse perche' insieme non si ripetano
def rate(y, k): return np.interp(np.arange(int(len(y) / k)) * k, np.arange(len(y)), y)
def soft(y, v): y = hp(y, 45); e = np.sqrt(np.convolve(np.pad(y * y, 6000, 'reflect'), np.ones(12001) / 12001, 'valid') + 1e-9); return y / e ** .7 / rms(y / e ** .7) * v
r1 = soft(rate(load(496171, 28.7, 6.6), 1.36), .13); m = int(.7 * SR); meta['idle'] = [put(np.tanh(ring(r1, len(r1) - m, m) * 1.6) / 1.6)]
n = int(round(5.7 * 3300 / 120) * 120 / 3300 * SR); r2 = synth(3300, False, n, 1.); meta['idle'].append(put(np.tanh(soft(np.fft.irfft(np.fft.rfft(r2) / (1 + (np.fft.rfftfreq(n, 1 / SR) / 2600) ** 2), n), .13) * 1.6) / 1.6))
nrm = lambda y, v: y / np.abs(y).max() * v
def fade(y, a=.004, b=.15): y = y.copy(); i, j = int(a * SR), int(b * SR); y[:i] *= np.linspace(0, 1, i); y[-j:] *= np.linspace(1, 0, j) ** 2; return y
def flat(y, w=4001): return y / np.sqrt(np.convolve(y * y, np.ones(w) / w, 'same') + 1e-7)
sk = hp(load(178889, 4.45, 2.3), 500); meta['fx']['skid'] = put(ring(flat(sk), int(1.7 * SR), int(.4 * SR)) * .12)
s2 = hp(load(71738, 8.7, 1.25), 450); meta['fx']['lock'] = put(ring(flat(s2), int(.85 * SR), int(.3 * SR)) * .12)
cr = load(274516, .3, 7.6); meta['fx']['crowd'] = put(ring(flat(cr, 30001), int(6 * SR), int(1.4 * SR)) * .11)
for nme, i, s, d in (('hit1', 420356, 0, 2.2), ('hit2', 237375, 0, 2.4), ('hit3', 332059, 0, 1.5)):
    y = load(i); k = int(np.abs(y).argmax()); a = max(0, k - int(.02 * SR)); meta['fx'][nme] = put(fade(nrm(y[a:a + int(d * SR)], .8), b=.5), False)
meta['fx']['grid'] = put(fade(nrm(load(181187, 6.0, 12.5), .7), .1, 4), False)
y = np.concatenate(seg); y.astype('<f4').tofile('/dev/shm/bank.f32'); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','/dev/shm/bank.f32','-b:a','112k',OUT], check=True); json.dump(meta, open(MAP, 'w'), separators=(',', ':')); print('durata', round(len(y) / SR, 1), 's', 'picco', round(np.abs(y).max(), 2))
if len(sys.argv) > 4:   # prova: accelerazione con cambi marcia e rilascio, stessa miscela del gioco
    T = np.arange(int(9 * SR)) / SR; rpm = np.zeros(len(T)); th = np.ones(len(T)); r = 6000.; g = 1.
    for i in range(0, len(T), 64):
        s = i / SR
        if s < 6.5: r += 64 / SR * 4600 / g; 
        else: r = max(4200, r - 64 / SR * 5200); th[i:i + 64] = 0
        if r > 11800 and s < 6.5: r *= .80; g *= 1.45
        rpm[i:i + 64] = r
    k = 700; rpm = np.convolve(np.pad(rpm, k, 'edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid'); th = np.clip(np.convolve(np.pad(th, k, 'edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid'), 0, 1); o = np.zeros(len(T))
    for key in ('on', 'off'):
        rs = [m[0] for m in meta[key]]
        for j, r0 in enumerate(rs): l = np.log(rpm); a = np.log(rs[j - 1]) if j else -9; b = np.log(r0); c = np.log(rs[j + 1]) if j < len(rs) - 1 else 99; g = np.clip(np.where(l < b, (l - a) / (b - a), (c - l) / (c - b)), 0, 1); y0 = bank[key, r0]; o += np.interp(np.cumsum(rpm / r0) % len(y0), np.arange(len(y0)), y0) * np.sin(g * np.pi / 2) * (np.sqrt(th) if key == 'on' else np.sqrt(1 - th) * .6)
    import wave; w = wave.open(sys.argv[4], 'wb'); w.setparams((1, 2, SR, 0, 'NONE', '')); w.writeframes((np.clip(o * 2.2, -1, 1) * 32000).astype('<i2').tobytes()); w.close(); print('inviluppo F1  ', E.round().astype(int).tolist()); e = envl(o[:int(6 * SR)]); print('inviluppo gioco', (e - e.mean()).round().astype(int).tolist())
