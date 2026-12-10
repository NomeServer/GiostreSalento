import * as THREE from "three";
import { canvas, pixels, tex, heightToNormal, fbm, noise, std, phys, rng, L, clamp, smooth, lerp } from "./util.js";

export const T = {},
  M = {};
const N2 = (a, b = a) => new THREE.Vector2(a, b);
export function buildMaterials() {
  T.macro = tex(
    pixels(256, 256, (x, y) => [
      fbm(x / 32, y / 32, 5, 8) * 255,
      fbm(x / 16 + 9, y / 16, 5, 16) * 255,
      fbm(x / 8, y / 8 + 5, 4, 32) * 255,
    ]),
  );
  L.uMacro.value = T.macro;

  // ---- lamiera mandorlata alluminio "5 righe" ----
  const N = 1024,
    cells = 8,
    cs = N / cells;
  const hc = canvas(N, N, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, N, N);
    g.lineCap = "round";
    for (let j = -1; j <= cells; j++)
      for (let i = -1; i <= cells; i++) {
        g.save();
        g.translate((i + 0.5) * cs, (j + 0.5) * cs);
        g.rotate((((i + j) & 1 ? 1 : -1) * Math.PI) / 4);
        for (let k = -2; k <= 2; k++) {
          const len = cs * 0.4 * (1 - Math.abs(k) * 0.06),
            x = k * cs * 0.135,
            w = cs * 0.062;
          for (let q = 5; q >= 1; q--) {
            g.strokeStyle = `rgba(255,255,255,${0.16 + (0.16 * (6 - q)) / 2})`;
            g.lineWidth = (w * q) / 4;
            g.beginPath();
            g.moveTo(x, -len);
            g.quadraticCurveTo(x + cs * 0.02, 0, x, len);
            g.stroke();
          }
        }
        g.restore();
      }
  });
  T.treadN = tex(heightToNormal(hc, 3.0));
  const hd = hc.getContext("2d").getImageData(0, 0, N, N).data;
  const hAt = (x, y) => hd[(y * 2 * N + x * 2) * 4] / 255;
  T.treadR = tex(
    pixels(512, 512, (x, y) => {
      const h = hAt(x, y),
        n = fbm(x / 32, y / 32, 4, 16);
      return [0, clamp(0.52 - h * 0.2 + (n - 0.5) * 0.25) * 255, 255];
    }),
  );
  T.treadC = tex(
    pixels(512, 512, (x, y) => {
      const h = hAt(x, y),
        n = fbm(x / 16, y / 16, 4, 32);
      const v = 0.62 + h * 0.3 + (n - 0.5) * 0.12;
      return [v * 255, v * 250, v * 240];
    }),
    { srgb: true },
  );
  const tread = (color) =>
    std(
      { color, map: T.treadC, normalMap: T.treadN, roughnessMap: T.treadR, metalness: 0.62, roughness: 1, normalScale: N2(0.9) },
      { macro: { scale: 0.07, amount: 0.26, rough: 0.16, tint: [0.62, 0.53, 0.44] } },
    );
  M.tread = tread(0xd6cfc6);
  M.tread2 = tread(0xd8ccb6);
  M.treadDark = tread(0x8f8a84);
  M.treadBlack = tread(0x1c1c1e);
  M.under = std(
    { color: 0x77726b, metalness: 0.35, roughness: 0.75 },
    { macro: { scale: 0.5, amount: 0.6, rough: 0.2, tint: [0.6, 0.55, 0.5] } },
  );

  // ---- metalli ----
  T.brushed = tex(
    pixels(256, 256, (x, y) => {
      const v = 0.55 + noise(x * 0.5, y * 0.02 + 3) * 0.3 + noise(x * 2.1, y * 0.06) * 0.15;
      return [0, v * 255, 255];
    }),
  );
  M.alu = std(
    { color: 0xc8cacc, metalness: 1, roughness: 0.5, roughnessMap: T.brushed },
    { macro: { scale: 0.4, amount: 0.3, rough: 0.15 } },
  );
  M.chrome = std({ color: 0xe6e8ea, metalness: 1, roughness: 0.13, envMapIntensity: 1.3 });
  M.inox = std({ color: 0xc4c6c8, metalness: 1, roughness: 0.28 });
  M.galv = std({ color: 0x8e9192, metalness: 0.75, roughness: 0.6 }, { macro: { scale: 0.8, amount: 0.5, rough: 0.25 } });
  M.redPaint = phys(
    { color: 0xb50f12, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 },
    { macro: { scale: 0.3, amount: 0.4, rough: 0.3, tint: [0.45, 0.3, 0.28] } },
  );
  M.yellowPaint = std({ color: 0xe8a90e, roughness: 0.45 }, { macro: { scale: 0.4, amount: 0.35, rough: 0.25 } });
  M.blackGloss = phys({ color: 0x08080a, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  M.blackMetal = phys(
    { color: 0x0c0c0e, metalness: 0.3, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 },
    { macro: { scale: 0.5, amount: 0.4, rough: 0.25, tint: [1.6, 1.5, 1.4] } },
  );
  M.black = std({ color: 0x0b0b0c, roughness: 0.75 });
  M.rubber = std({ color: 0x0c0c0d, roughness: 0.9 });
  T.leatherN = tex(
    heightToNormal(
      pixels(512, 512, (x, y) => {
        const v = (noise(x / 5, y / 5, 102) * 0.6 + noise(x / 2.3, y / 2.3, 222) * 0.4) * 255;
        return [v, v, v];
      }),
      1.2,
    ),
    { repeat: [3, 3] },
  );
  M.leather = std({ color: 0x141416, roughness: 0.5, normalMap: T.leatherN, normalScale: N2(0.5) });
  M.quilt = std({ color: 0xb9a78f, roughness: 0.7, normalMap: T.leatherN });
  M.white = phys({ color: 0xe9e9ea, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  M.sheetWhite = std(
    { color: 0xd9d8d4, roughness: 0.45, metalness: 0.1 },
    { macro: { scale: 2.5, amount: 0.25, rough: 0.2, tint: [0.7, 0.66, 0.6] } },
  );
  M.redCheek = phys({ color: 0xc3090c, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M.greenStripe = std({ color: 0x3fae1c, roughness: 0.4 });
  const fl = canvas(512, 512, (g) => {
    g.fillStyle = "#888";
    g.fillRect(0, 0, 512, 512);
    const s = 64;
    for (let j = 12; j >= -1; j--)
      for (let i = -1; i < 10; i++) {
        const x = (i + (j & 1 ? 0.5 : 0)) * s,
          y = j * s * 0.6667 * 0.75;
        const gr = g.createRadialGradient(x, y, 2, x, y, 46);
        for (let k = 0; k <= 10; k++) {
          const v = 100 + (k & 1) * 70;
          gr.addColorStop(k / 10, `rgb(${v},${v},${v})`);
        }
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, 46, 0, 7);
        g.fill();
      }
  });
  T.fioret = tex(fl, { repeat: [2, 2] });
  M.fioret = std({ color: 0xbfc2c4, metalness: 1, roughness: 0.62, roughnessMap: T.fioret, bumpMap: T.fioret, bumpScale: 0.3 });

  // ---- asfalto ----
  const asr = rng(3);
  const ah = canvas(1024, 1024, (g) => {
    g.fillStyle = "#555";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 26000; i++) {
      const x = asr() * 1024,
        y = asr() * 1024,
        r = 0.8 + asr() * 3,
        v = (40 + asr() * 190) | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      for (const dx of [0, -1024, 1024])
        if (x + dx > -6 && x + dx < 1030) {
          g.beginPath();
          g.ellipse(x + dx, y, r, r * (0.6 + asr() * 0.5), asr() * 3, 0, 7);
          g.fill();
        }
    }
  });
  T.asphN = tex(heightToNormal(ah, 1.3));
  const ad = ah.getContext("2d").getImageData(0, 0, 1024, 1024).data;
  T.asphC = tex(
    pixels(1024, 1024, (x, y) => {
      const v = 40 + ad[(y * 1024 + x) * 4] * 0.2 + fbm(x / 64, y / 64, 4, 16) * 22;
      return [v * 1.02, v, v * 0.97];
    }),
    { srgb: true },
  );
  M.asphalt = std(
    { map: T.asphC, normalMap: T.asphN, roughness: 0.86 },
    {
      macro: {
        scale: 0.035,
        amount: 0.55,
        rough: 0.5,
        tint: [0.5, 0.5, 0.5],
        extra:
          "float wet=smoothstep(.56,.74,texture2D(uMacro,vWp.xz*.021+.37).g); roughnessFactor=mix(roughnessFactor,.22,wet*.7); diffuseColor.rgb*=1.-wet*.45;",
      },
    },
  );
  const wh = canvas(1024, 512, (g) => {
    g.fillStyle = "#999";
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = "#303030";
    for (let j = 0; j < 8; j++) {
      g.fillRect(0, j * 64, 1024, 4);
      for (let i = 0; i < 8; i++) g.fillRect((i + (j & 1) * 0.5) * 128, j * 64, 4, 64);
    }
  });
  const wd = wh.getContext("2d").getImageData(0, 0, 1024, 512).data;
  T.wallC = tex(
    pixels(1024, 512, (x, y) => {
      const b = wd[(y * 1024 + x) * 4] / 255,
        n = fbm(x / 64, y / 64, 6, 16),
        m = fbm(x / 16 + 4, y / 16, 4, 64);
      const lich = smooth(0.5, 0.62, m) * 0.35;
      const v = (0.3 + n * 0.26) * (0.7 + b * 0.5) * (1 - smooth(0.45, 0.7, n) * 0.45) + lich * 0.18;
      return [v * 255, v * 248, v * 228];
    }),
    { srgb: true },
  );
  T.wallN = tex(
    heightToNormal(
      pixels(1024, 512, (x, y) => {
        const v = wd[(y * 1024 + x) * 4] * 0.6 + fbm(x / 10, y / 10, 4, 102) * 110;
        return [v, v, v];
      }),
      2,
    ),
  );
  M.wall = std({ map: T.wallC, normalMap: T.wallN, roughness: 0.95 });
  M.plaster = std({ color: 0x9d9a92, roughness: 0.9 }, { macro: { scale: 0.2, amount: 0.5, rough: 0.1 } });
  M.wood = std({
    map: tex(
      pixels(256, 256, (x, y) => {
        const v = 0.35 + fbm(x / 40, y / 4, 5, 64) * 0.35;
        return [v * 175, v * 155, v * 130];
      }),
      { srgb: true },
    ),
    roughness: 0.9,
  });
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.03,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  M.shutter = std({ color: 0x0d0d0f, metalness: 0.4, roughness: 0.5 });
  M.floorCarpet = std(
    { color: 0x3a3a3b, roughness: 0.95, normalMap: T.asphN, normalScale: N2(0.5) },
    { macro: { scale: 0.8, amount: 0.5, rough: 0.2, tint: [0.55, 0.5, 0.45] } },
  );

  // ---- aerografie: R = maschera colore, G = ombra, B = filetti chiari ----
  // lingua di fiamma a S, affusolata
  const lick = (g, x, y, len, w, bend, ph) => {
    const L = [],
      R = [],
      n = 18;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        cx = x + bend * Math.sin(t * 4.2 + ph) * (0.25 + t),
        cy = y - len * t,
        hw = w * Math.pow(1 - t, 0.85) * (0.75 + 0.35 * Math.sin(t * 5 + ph * 2));
      L.push([cx - hw, cy]);
      R.push([cx + hw, cy]);
    }
    g.beginPath();
    g.moveTo(...L[0]);
    for (const p of L) g.lineTo(...p);
    for (const p of R.reverse()) g.lineTo(...p);
    g.closePath();
  };
  const curl = (g, x, y, len, bend, ph) => {
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20,
        cx = x + bend * Math.sin(t * 2.6 + ph) * (0.3 + t),
        cy = y - len * t;
      i ? g.lineTo(cx, cy) : g.moveTo(cx, cy);
    }
  };
  // h(u): quota (0..1) fino a cui arriva il colore pieno
  // disegna uno strato e lo sfuma una volta sola (veloce)
  const layer = (g, blur, fn) => {
    const w = g.canvas.width,
      h = g.canvas.height,
      c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const q = c.getContext("2d");
    q.lineCap = "round";
    fn(q, w, h);
    g.save();
    g.filter = blur ? `blur(${blur}px)` : "none";
    g.globalAlpha = 1;
    g.drawImage(c, 0, 0);
    g.restore();
  };
  const plain = (w, h, bg) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    return c;
  };
  const air = (w, h, seed, hf, o = {}) => {
    const sz = o.sz || 1,
      K = o.k || 1,
      m = plain(w, h, "#000"),
      s = plain(w, h, "#fff"),
      l = plain(w, h, "#000"),
      G = (c) => c.getContext("2d");
    {
      const r = rng(seed);
      layer(G(m), 5, (g) => {
        g.fillStyle = "#fff";
        g.beginPath();
        g.moveTo(-20, h + 20);
        for (let i = 0; i <= 60; i++) g.lineTo((i / 60) * (w + 40) - 20, h * (1 - hf(i / 60)) + (r() - 0.5) * 14);
        g.lineTo(w + 20, h + 20);
        g.fill();
      });
      const n = (o.licks ?? 46) * K;
      layer(G(m), 2.2, (g) => {
        g.fillStyle = "#fff";
        for (let i = 0; i < n; i++) {
          const u = (i + r() * 0.9) / n,
            x = u * w,
            y = h * (1 - hf(u)) + 26;
          g.globalAlpha = 0.55 + r() * 0.45;
          lick(g, x, y, (70 + r() * 150) * sz, (9 + r() * 15) * sz, (r() - 0.5) * 46 * sz, r() * 6);
          g.fill();
        }
      });
    }
    {
      const r = rng(seed + 1);
      layer(G(s), 9, (g) => {
        const n = 150 * K;
        g.fillStyle = "#000";
        for (let i = 0; i < n; i++) {
          const u = r(),
            x = u * w,
            top = hf(u),
            v = r() * (Math.min(top, 1) + 0.1);
          g.globalAlpha = 0.28 + r() * 0.5;
          lick(g, x, h * (1 - v) + 40 * sz, (80 + r() * 150) * sz, (10 + r() * 22) * sz, (r() - 0.5) * 60 * sz, r() * 6);
          g.fill();
        }
      });
      const g = G(s),
        q = g.createLinearGradient(0, h, 0, h * 0.72);
      q.addColorStop(0, "rgba(0,0,0,.85)");
      q.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    }
    {
      const n = 80 * K,
        go = (g, lw, ka) => {
          const r = rng(seed + 2);
          g.strokeStyle = "#fff";
          for (let i = 0; i < n; i++) {
            const u = (i + r()) / n,
              x = u * w,
              top = Math.min(hf(u), 1),
              y = h * (1 - Math.pow(r(), 0.8) * (top + 0.02)),
              al = 0.4 + r() * 0.6,
              rw = (22 + r() * 46) * sz,
              d = (40 + r() * 80) * sz,
              h1 = (50 + r() * 150) * sz,
              h2 = (50 + r() * 150) * sz,
              b = (r() - 0.5) * 40 * sz;
            g.globalAlpha = al * ka;
            g.lineWidth = lw * (0.6 + r() * 0.8) * sz;
            g.beginPath();
            if (r() < 0.68) {
              g.moveTo(x - rw + b, y - h1);
              g.bezierCurveTo(x - rw * 1.5, y - h1 * 0.2, x - rw * 0.9, y + d, x, y + d * 0.9);
              g.bezierCurveTo(x + rw * 1.0, y + d * 0.85, x + rw * 1.4, y - h2 * 0.3, x + rw + b, y - h2);
            } else {
              g.moveTo(x, y + d);
              g.bezierCurveTo(x + b * 1.6, y, x - b * 1.6, y - h1 * 0.6, x + b, y - h1 * 1.5);
            }
            g.stroke();
          }
        };
      if (hf(0.5) > 0) {
        layer(G(l), 7, (g) => go(g, 13, 0.3));
        layer(G(l), 2.2, (g) => go(g, 3.6, 0.5));
      }
    }
    o.after && o.after(m.getContext("2d"), s.getContext("2d"), l.getContext("2d"), w, h);
    const A = m.getContext("2d").getImageData(0, 0, w, h).data,
      B = s.getContext("2d").getImageData(0, 0, w, h).data,
      C = l.getContext("2d").getImageData(0, 0, w, h).data;
    return tex(
      pixels(w, h, (x, y) => {
        const k = (y * w + x) * 4;
        return [A[k], 255 - (255 - B[k]) * Math.min(1, A[k] / 200), C[k]];
      }),
    );
  };
  T.hull = air(1024, 512, 4, () => 2, { k: 1.1, sz: 0.9 });
  T.backp = air(
    1024,
    1024,
    8,
    (u) => {
      const a = Math.abs(u - 0.5) * 2;
      return lerp(0.82, 0.38, smooth(0.04, 0.44, a));
    },
    { licks: 40, sz: 1.15 },
  );
  T.cowl = air(1024, 1024, 12, () => -1, {
    licks: 0,
    after: (M2, S2, L2, w, h) => {
      const Y = (v) => h * (1 - v),
        r = rng(5);
      layer(M2, 2, (m) => {
        m.fillStyle = "#fff";
        m.beginPath();
        m.moveTo(-5, Y(1.05));
        m.lineTo(-5, Y(0.9));
        m.bezierCurveTo(w * 0.1, Y(0.97), w * 0.16, Y(0.8), w * 0.2, Y(0.84));
        m.bezierCurveTo(w * 0.25, Y(0.93), w * 0.33, Y(0.78), w * 0.37, Y(0.8));
        m.bezierCurveTo(w * 0.42, Y(0.86), w * 0.47, Y(0.8), w * 0.5, Y(0.66));
        m.bezierCurveTo(w * 0.53, Y(0.8), w * 0.58, Y(0.86), w * 0.63, Y(0.8));
        m.bezierCurveTo(w * 0.67, Y(0.78), w * 0.75, Y(0.93), w * 0.8, Y(0.84));
        m.bezierCurveTo(w * 0.84, Y(0.8), w * 0.9, Y(0.97), w + 5, Y(0.9));
        m.lineTo(w + 5, Y(1.05));
        m.fill();
        m.fillRect(0, Y(0.1), w, h);
        for (let i = 0; i < 26; i++) {
          lick(m, ((i + r()) / 26) * w, Y(0.07), 30 + r() * 50, 14 + r() * 18, (r() - 0.5) * 30, r() * 6);
          m.fill();
        }
      });
      layer(S2, 10, (s) => {
        s.fillStyle = "#000";
        s.globalAlpha = 0.9;
        s.fillRect(0, Y(1.02), w, h * 0.055);
        s.globalAlpha = 0.7;
        for (let i = 0; i < 26; i++) {
          lick(s, r() * w, Y(0.97), -(30 + r() * 80), 8 + r() * 12, (r() - 0.5) * 50, r() * 6);
          s.fill();
        }
      });
      layer(L2, 2, (l) => {
        l.strokeStyle = "#fff";
        for (let i = 0; i < 34; i++) {
          l.globalAlpha = 0.4 + r() * 0.5;
          l.lineWidth = 2 + r() * 3;
          curl(l, r() * w, Y(0.99), -(40 + r() * 130), (r() - 0.5) * 70, r() * 6);
          l.stroke();
        }
      });
    },
  });
  T.dome = air(1024, 512, 31, (u) => 0.4, { licks: 44, sz: 0.9 });
  const airSphere = () => {
    const W0 = 2048,
      H0 = 1024,
      c = plain(W0, H0, "#08080b"),
      g = c.getContext("2d"),
      w = W0,
      h = H0;
    {
      const r = rng(3);
      for (let i = 0; i < 26000; i++) {
        const v = (30 + r() * 140) | 0;
        g.fillStyle = `rgba(${v},${v},${v + 14},${0.25 + r() * 0.5})`;
        g.fillRect(r() * w, r() * h, 1.2, 1.2);
      }
      const gr = g.createLinearGradient(0, h, 0, h * 0.72);
      gr.addColorStop(0, "rgba(190,200,215,.85)");
      gr.addColorStop(1, "rgba(150,160,180,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    for (const [lw, bl, col, k] of [
      [26, 14, "120,140,190", 0.28],
      [12, 6, "165,180,220", 0.45],
      [4.5, 1.5, "225,234,255", 0.9],
    ])
      layer(g, bl, (q) => {
        const r = rng(9),
          st = (fn, al) => {
            q.strokeStyle = `rgba(${col},${k * al})`;
            q.lineWidth = lw;
            for (const dx of [-w, 0, w]) {
              q.save();
              q.translate(dx, 0);
              fn();
              q.stroke();
              q.restore();
            }
          };
        for (let i = 0; i < 46; i++) {
          const x = r() * w,
            b = (r() - 0.5) * 110,
            ph = r() * 6,
            L2 = 190 + r() * 250,
            y = h * (0.6 + r() * 0.06);
          st(() => curl(q, x, y, L2, b, ph), 0.6 + r() * 0.4);
        }
        for (let i = 0; i < 30; i++) {
          const x = ((i + r() * 0.7) / 30) * w,
            rw = 34 + r() * 60,
            d = 110 + r() * 120,
            y = h * (0.5 + r() * 0.08);
          st(
            () => {
              q.beginPath();
              q.moveTo(x - rw, y - 30);
              q.bezierCurveTo(x - rw * 1.6, y + d, x + rw * 1.5, y + d * 1.1, x + rw, y - 40);
            },
            0.6 + r() * 0.4,
          );
        }
      });
    return c;
  };
  const paint = (map) =>
    phys(
      { map, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.045, side: THREE.DoubleSide },
      {
        frag: [
          ["#include <map_fragment>", `vec3 pm=texture2D(map,vMapUv).rgb;`],
          [
            "#include <color_fragment>",
            `
      vec3 ic=vec3(1.);
      #if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
       ic=vColor.rgb;
      #endif
      vec3 pbase=mix(vec3(.80,.805,.82),ic,pm.r); diffuseColor.rgb=mix(pbase*mix(vec3(.012),vec3(1.),pm.g),min(ic*1.25+vec3(.16),vec3(1.)),pm.b*pm.r*.85);`,
          ],
        ],
      },
    );
  M.pHull = paint(T.hull);
  M.pBack = paint(T.backp);
  M.pCowl = paint(T.cowl);
  M.pDome = paint(T.dome);
  T.sphere = tex(airSphere(), { srgb: true });
  M.sphere = phys({
    map: T.sphere,
    roughness: 0.3,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  T.flake = tex(
    canvas(512, 512, (g) => {
      g.fillStyle = "#0b0b0e";
      g.fillRect(0, 0, 512, 512);
      const r = rng(17);
      for (let i = 0; i < 5200; i++) {
        const v = (30 + r() * 150) | 0;
        g.fillStyle = `rgba(${v},${v},${v + 12},${0.3 + r() * 0.5})`;
        g.fillRect(r() * 512, r() * 512, 1, 1);
      }
    }),
    { srgb: true, repeat: [3, 2] },
  );
  M.sphere2 = phys({
    map: T.flake,
    roughness: 0.3,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  // croce: nero con schizzi di vernice del colore della croce
  T.splat = tex(
    canvas(512, 512, (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 512, 512);
      const r = rng(23);
      for (let i = 0; i < 2600; i++) {
        const v = (60 + r() * 195) | 0,
          q = Math.pow(r(), 4) * 3.2 + 0.5;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath();
        g.ellipse(r() * 512, r() * 512, q, q * (0.6 + r() * 0.8), r() * 3, 0, 7);
        g.fill();
      }
      g.globalAlpha = 0.25;
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = "#999";
        g.lineWidth = 1;
        const x = r() * 512,
          y = r() * 512;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 20 + r() * 60, y + r() * 4);
        g.stroke();
      }
    }),
    { repeat: [1, 1] },
  );
  M.crossPaint = phys(
    { color: 0xffffff, map: T.splat, roughness: 0.3, metalness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.14 },
    {
      frag: [
        ["#include <map_fragment>", "float spl=texture2D(map,vMapUv*1.6).r;"],
        [
          "#include <color_fragment>",
          `
vec3 ic=vec3(1.);
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
 ic=vColor.rgb;
#endif
 diffuseColor.rgb=mix(vec3(.008,.009,.011)+ic*.012,ic*.45+.03,spl*.75);`,
        ],
      ],
    },
  );
  M.finBlack = std({ color: 0x0a0a0b, roughness: 0.45, metalness: 0.5 });
  T.ledDisc = textTex(256, 256, (g) => {
    g.fillStyle = "#b9bcc0";
    g.fillRect(0, 0, 256, 256);
    const dot = (x, y) => {
      const q = g.createRadialGradient(x, y, 2, x, y, 30);
      q.addColorStop(0, "#ffffff");
      q.addColorStop(0.55, "#f4f4f4");
      q.addColorStop(0.8, "#8d9196");
      q.addColorStop(1, "rgba(150,154,160,0)");
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, 30, 0, 7);
      g.fill();
    };
    dot(128, 128);
    for (let k = 0; k < 6; k++) dot(128 + Math.cos(k * 1.047) * 68, 128 + Math.sin(k * 1.047) * 68);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = "#55585c";
      g.beginPath();
      g.arc(128 + Math.cos(k * 2.094 + 0.5) * 108, 128 + Math.sin(k * 2.094 + 0.5) * 108, 6, 0, 7);
      g.fill();
    }
  });
  return M;
}
export const CAR_COL = { verde: 0x1c9a1a, blu: 0x0c34d8, giallo: 0xe0cc10, rosso: 0xd0150c };
export function textTex(w, h, fn, srgb = true) {
  const t = tex(canvas(w, h, fn), { srgb });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
