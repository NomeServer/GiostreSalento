import { clamp } from "./util.js";

// Schermo della console: niente pulsanti, si tocca a sinistra = brano prima, a destra = brano dopo, al centro = play/pausa, sotto l'elenco dei brani
export function buildDJ(canvas) {
  const g = canvas.getContext("2d"),
    W = 1024,
    H = 600,
    TOP = 318,
    ROW = 52,
    NR = 5;
  const D = { scroll: 0, hover: null };
  D.pick = (u, v, A) => {
    const x = u * W,
      y = (1 - v) * H;
    if (y < TOP) return { k: x < W * 0.33 ? "prev" : x > W * 0.67 ? "next" : "play" };
    const i = Math.floor((y - TOP - 4) / ROW);
    if (i < 0 || i >= NR) return null;
    const n = i + D.scroll;
    if (n === A.count()) return { k: "load" };
    return n < A.count() ? { k: "track", i: n } : null;
  };
  D.wheel = (s, A) => {
    D.scroll = clamp(D.scroll + s, 0, Math.max(0, A.count() + 1 - NR));
  };
  const seeds = {};
  const wf = (i, t) => {
    const s = i * 13.7 + 1;
    return (
      Math.abs(Math.sin(t * 2.1 + s) * Math.sin(t * 0.73 + s * 2) + 0.35 * Math.sin(t * 9.1 + s)) * 0.8 +
      (Math.abs((t * 2.3) % 1) < 0.18 ? 0.55 : 0.12)
    );
  };
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  D.draw = (A, on, mic) => {
    g.fillStyle = "#020203";
    g.fillRect(0, 0, W, H);
    if (!on) return;
    const [p, d] = A.pos(),
      N = A.names();
    g.fillStyle = "#0a0c10";
    g.fillRect(0, 0, W, 74);
    g.fillStyle = "#1b6bff";
    g.fillRect(16, 12, 50, 50);
    g.fillStyle = "#fff";
    g.font = 'bold 34px "Segoe UI"';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("♪", 41, 38);
    g.textAlign = "left";
    g.font = 'bold 34px "Segoe UI",Arial';
    g.fillText(A.title().slice(0, 34), 82, 30);
    g.font = '20px "Segoe UI",Arial';
    g.fillStyle = "#8fa4c4";
    g.fillText((A.playing ? "in riproduzione" : "in pausa") + "   " + mmss(p) + " / " + mmss(d), 82, 58);
    g.textAlign = "right";
    g.fillStyle = mic ? "#ff4030" : "#3a3f48";
    g.font = 'bold 24px "Segoe UI",Arial';
    g.fillText(mic ? "● MICROFONO ACCESO" : "microfono spento", W - 18, 38);
    // onda
    const yc = 168;
    for (let x = 0; x < W; x += 5) {
      const t = A.time + (x - W / 2) / 130,
        h = t < 0 ? 2 : wf(A.cur, t) * 62 * (A.playing ? 1 : 0.8);
      g.fillStyle = x < W / 2 ? "#1c8a5a" : "#37f0a0";
      g.fillRect(x, yc - h, 3, h * 2);
      g.fillStyle = x < W / 2 ? "#7a3a1c" : "#ff9a3a";
      const h2 = h * 0.45;
      g.fillRect(x, yc - h2, 3, h2 * 2);
    }
    g.fillStyle = "#fff";
    g.fillRect(W / 2 - 1.5, 90, 3, 156);
    g.fillStyle = "#202630";
    g.fillRect(18, 262, W - 36, 22);
    for (let x = 0; x < W - 36; x += 4) {
      const h = wf(A.cur, x * 0.21) * 8;
      g.fillStyle = x / (W - 36) < p / d ? "#3a4a6a" : "#6aa0ff";
      g.fillRect(18 + x, 273 - h, 2.5, h * 2);
    }
    g.fillStyle = "#ff3a2a";
    g.fillRect(18 + (W - 36) * clamp(p / d), 258, 3, 30);
    if (D.hover === "prev" || D.hover === "next") {
      const gr = g.createLinearGradient(D.hover === "prev" ? 0 : W, 0, D.hover === "prev" ? W * 0.33 : W * 0.67, 0);
      gr.addColorStop(0, "rgba(60,130,255,.40)");
      gr.addColorStop(1, "rgba(60,130,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 74, W, TOP - 74);
    }
    g.fillStyle = "rgba(255,255,255,.30)";
    g.font = '54px "Segoe UI Symbol"';
    g.textAlign = "center";
    g.fillText("‹", 40, yc);
    g.fillText("›", W - 40, yc);
    // elenco
    g.fillStyle = "#0c0f14";
    g.fillRect(0, TOP, W, H - TOP);
    for (let r = 0; r < NR; r++) {
      const n = r + D.scroll,
        y = TOP + 4 + r * ROW;
      if (n > A.count()) break;
      const cur = n === A.cur,
        hv = D.hover === "t" + n;
      if (cur || hv) {
        g.fillStyle = cur ? "#12408a" : "#1b222e";
        g.fillRect(6, y + 1, W - 12, ROW - 3);
      }
      g.textAlign = "left";
      if (n === A.count()) {
        g.fillStyle = "#7fb4ff";
        g.font = '26px "Segoe UI",Arial';
        g.fillText("＋  Carica i tuoi MP3…", 26, y + ROW / 2);
      } else {
        g.fillStyle = cur ? "#fff" : "#c3cad6";
        g.font = (cur ? "bold " : "") + '26px "Segoe UI",Arial';
        g.fillText(String(n + 1).padStart(2, "0") + "   " + N[n].slice(0, 46), 26, y + ROW / 2);
        if (A.tracks[n]) {
          g.textAlign = "right";
          g.fillStyle = "#7d8796";
          g.font = '22px "Segoe UI",Arial';
          g.fillText(A.tracks[n].bpm + " bpm", W - 30, y + ROW / 2);
        }
      }
    }
    if (A.count() + 1 > NR) {
      const h = ((H - TOP) * NR) / (A.count() + 1);
      g.fillStyle = "#39424f";
      g.fillRect(W - 8, TOP + ((H - TOP - h) * D.scroll) / (A.count() + 1 - NR), 5, h);
    }
  };
  return D;
}
