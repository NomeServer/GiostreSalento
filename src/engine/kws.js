// Riconoscimento frasi in locale (senza internet): MFCC + DTW sulle frasi insegnate dall'operatore
const SR = 16000,
  N = 512,
  HOP = 160,
  WIN = 400,
  NM = 24,
  NC = 13;
const ham = Float32Array.from({ length: WIN }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WIN - 1)));
const mel = (f) => 1127 * Math.log(1 + f / 700),
  imel = (m) => 700 * (Math.exp(m / 1127) - 1);
const fb = (() => {
  const a = mel(120),
    b = mel(6500),
    p = Array.from({ length: NM + 2 }, (_, i) => (imel(a + ((b - a) * i) / (NM + 1)) * N) / SR),
    F = [];
  for (let m = 1; m <= NM; m++) {
    const w = new Float32Array(N / 2 + 1);
    for (let k = 0; k <= N / 2; k++)
      w[k] =
        k < p[m - 1] || k > p[m + 1] ? 0 : k < p[m] ? (k - p[m - 1]) / (p[m] - p[m - 1]) : (p[m + 1] - k) / (p[m + 1] - p[m]);
    F.push(w);
  }
  return F;
})();
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = (-2 * Math.PI) / l,
      wr = Math.cos(a),
      wi = Math.sin(a);
    for (let i = 0; i < n; i += l) {
      let cr = 1,
        ci = 0;
      for (let k = 0; k < l / 2; k++) {
        const x = i + k,
          y = x + l / 2,
          tr = re[y] * cr - im[y] * ci,
          ti = re[y] * ci + im[y] * cr;
        re[y] = re[x] - tr;
        im[y] = im[x] - ti;
        re[x] += tr;
        im[x] += ti;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}
export function resample(x, from) {
  if (from === SR) return x;
  const r = from / SR,
    n = Math.floor(x.length / r),
    o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * r,
      b = Math.min(x.length, a + r);
    let s = 0,
      c = 0;
    for (let k = Math.floor(a); k < b; k++) {
      s += x[k];
      c++;
    }
    o[i] = s / (c || 1);
  }
  return o;
}
// matrice di caratteristiche: 13 MFCC normalizzati + 13 delta
export function features(x) {
  const T = Math.floor((x.length - WIN) / HOP) + 1;
  if (T < 10) return null;
  const M = [];
  let mx = 0;
  for (const v of x) mx = Math.max(mx, Math.abs(v));
  const g = mx > 1e-5 ? 0.7 / mx : 1;
  for (let t = 0; t < T; t++) {
    const re = new Float64Array(N),
      im = new Float64Array(N);
    for (let i = 0; i < WIN; i++) {
      const k = t * HOP + i;
      re[i] = (x[k] - 0.97 * (k ? x[k - 1] : 0)) * g * ham[i];
    }
    fft(re, im);
    const e = fb.map((w) => {
      let s = 1e-8;
      for (let k = 2; k <= N / 2; k++) if (w[k]) s += w[k] * (re[k] * re[k] + im[k] * im[k]);
      return Math.log(s);
    });
    const c = new Float32Array(NC);
    for (let k = 0; k < NC; k++) {
      let s = 0;
      for (let m = 0; m < NM; m++) s += e[m] * Math.cos((Math.PI * k * (m + 0.5)) / NM);
      c[k] = s;
    }
    M.push(c);
  }
  // taglia il silenzio ai bordi con l'energia (c0)
  const e0 = M.map((c) => c[0]),
    hi = Math.max(...e0),
    lo = Math.min(...e0),
    th = lo + (hi - lo) * 0.32;
  let a = 0,
    b = T - 1;
  while (a < b && e0[a] < th) a++;
  while (b > a && e0[b] < th) b--;
  a = Math.max(0, a - 3);
  b = Math.min(T - 1, b + 3);
  const R = M.slice(a, b + 1);
  if (R.length < 10) return null;
  for (let k = 0; k < NC; k++) {
    let m = 0,
      s = 0;
    for (const c of R) m += c[k];
    m /= R.length;
    for (const c of R) s += (c[k] - m) ** 2;
    s = Math.sqrt(s / R.length) + 1e-3;
    for (const c of R) c[k] = (c[k] - m) / s;
  }
  return R.map((c, t) => {
    const p = R[Math.max(0, t - 2)],
      n = R[Math.min(R.length - 1, t + 2)],
      o = new Float32Array(NC * 2);
    for (let k = 0; k < NC; k++) {
      o[k] = c[k] * (k ? 1 : 0.6);
      o[NC + k] = (n[k] - p[k]) * 0.6;
    }
    return o;
  });
}
export function dtw(A, B) {
  const n = A.length,
    m = B.length,
    rat = n / m;
  if (rat > 2.1 || rat < 0.48) return 9;
  const w = Math.max(14, Math.abs(n - m) + 8);
  let prev = new Float64Array(m + 1).fill(1e9),
    cur = new Float64Array(m + 1);
  prev[0] = 0;
  for (let i = 1; i <= n; i++) {
    cur.fill(1e9);
    const c = Math.round(i / rat),
      a = Math.max(1, c - w),
      b = Math.min(m, c + w);
    for (let j = a; j <= b; j++) {
      let d = 0;
      const p = A[i - 1],
        q = B[j - 1];
      for (let k = 0; k < p.length; k++) {
        const e = p[k] - q[k];
        d += e * e;
      }
      d = Math.sqrt(d);
      cur[j] = d + Math.min(prev[j] + 0.0, cur[j - 1], prev[j - 1] - d * 0.0);
    }
    [prev, cur] = [cur, prev];
  }
  return ((prev[m] / (n + m)) * 2) / 5;
}
export class KWS {
  constructor(saved) {
    this.t = {};
    for (const k in saved || {}) this.t[k] = saved[k].map((s) => unpack(s));
  }
  teach(k, F) {
    (this.t[k] = this.t[k] || []).push(F);
    if (this.t[k].length > 3) this.t[k].shift();
  }
  count(k) {
    return (this.t[k] || []).length;
  }
  any() {
    return Object.values(this.t).some((a) => a.length);
  }
  match(F) {
    const r = Object.entries(this.t)
      .filter(([, a]) => a.length)
      .map(([k, a]) => [k, Math.min(...a.map((T) => dtw(F, T)))])
      .sort((a, b) => a[1] - b[1]);
    if (!r.length) return null;
    const [k, d] = r[0],
      d2 = r[1] ? r[1][1] : 9;
    return { k, d, d2, ok: d < 0.82 && d < d2 * 0.93 };
  }
  save() {
    const o = {};
    for (const k in this.t) o[k] = this.t[k].map(pack);
    return o;
  }
}
const pack = (F) => {
  const a = new Int8Array(F.length * NC * 2);
  F.forEach((f, i) =>
    f.forEach((v, k) => {
      a[i * NC * 2 + k] = Math.max(-127, Math.min(127, Math.round(v * 28)));
    }),
  );
  let s = "";
  for (const v of new Uint8Array(a.buffer)) s += String.fromCharCode(v);
  return btoa(s);
};
const unpack = (s) => {
  const b = atob(s),
    a = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = (b.charCodeAt(i) << 24) >> 24;
  const n = a.length / (NC * 2),
    F = [];
  for (let i = 0; i < n; i++) F.push(Float32Array.from({ length: NC * 2 }, (_, k) => a[i * NC * 2 + k] / 28));
  return F;
};
// ritaglia le frasi dal flusso del microfono
export class Segmenter {
  constructor(cb) {
    this.cb = cb;
    this.buf = [];
    this.pre = [];
    this.on = false;
    this.quiet = 0;
    this.len = 0;
    this.floor = 0.006;
  }
  push(x) {
    let e = 0;
    for (const v of x) e += v * v;
    e = Math.sqrt(e / x.length);
    const d = x.length / SR;
    if (!this.on) {
      this.floor = Math.min(0.03, this.floor * 0.97 + e * 0.03);
      this.pre.push(x);
      if (this.pre.length > 4) this.pre.shift();
      if (e > Math.max(0.014, this.floor * 2.6)) {
        this.on = true;
        this.buf = [...this.pre];
        this.pre = [];
        this.quiet = 0;
        this.len = 0;
      }
    } else {
      this.buf.push(x);
      this.len += d;
      this.quiet = e < Math.max(0.01, this.floor * 1.8) ? this.quiet + d : 0;
      if (this.quiet > 0.6 || this.len > 5) {
        const n = this.buf.reduce((a, b) => a + b.length, 0),
          o = new Float32Array(n);
        let k = 0;
        for (const b of this.buf) {
          o.set(b, k);
          k += b.length;
        }
        this.on = false;
        this.buf = [];
        if (this.len - this.quiet > 0.16) this.cb(o);
      }
    }
  }
}
