import { canvas, clamp } from "./util.js";
import { PROGRAMS, SWATCH } from "./lightsfx.js";

// Touch-screen: ricostruzione dell'interfaccia del gestore luci (Fun-Led) come da foto
export function buildScreen() {
  const S = { canvas: canvas(1024, 614), dirty: true, boot: 0, power: false, ready: false, hover: -1, hits: [] };
  const g = S.canvas.getContext("2d");
  let last = "";
  const rr = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const PX = (x) => (x - 110) * 1.19,
    PY = (y) => (y - 533) * 1.229;
  // aree sensibili
  const sw = [];
  for (let i = 0; i < 16; i++) {
    const r = i < 11 ? 0 : 1,
      c = r ? i - 11 : i;
    sw.push({ k: "sw", i, x: PX(128 + c * 70.8), y: PY(628 + r * 49), w: 63 * 1.19, h: 41 * 1.229 });
  }
  const bt = PROGRAMS.map((name, i) => {
    const r = Math.min(4, Math.floor(i / 9)),
      c = i - r * 9;
    return { k: "pg", name, i, x: PX(239 + c * 72.2), y: PY(733 + r * 48.8), w: 66 * 1.19, h: 43 * 1.229 };
  });
  const play = { k: "all", x: PX(128), y: PY(732), w: 66 * 1.19, h: 46 * 1.229 },
    start = { k: "start", x: PX(379), y: PY(566), w: 40 * 1.19, h: 28 * 1.229 };
  const tool = [
    ["spd-", 505, "Vel −"],
    ["spd+", 555, "Vel +"],
  ].map(([k, x, l]) => ({ k, l, x: PX(x + 85), y: PY(566), w: 44 * 1.19, h: 28 * 1.229 }));
  S.hits = [...sw, ...bt, play, start, ...tool];
  S.pick = (u, v) => {
    if (!S.ready) return null;
    const x = u * 1024,
      y = (1 - v) * 614;
    return S.hits.find((h) => x >= h.x - 2 && x <= h.x + h.w + 2 && y >= h.y - 2 && y <= h.y + h.h + 2) || null;
  };
  S.update = (dt, power, X) => {
    if (power !== S.power) {
      S.power = power;
      S.boot = 0;
      S.ready = false;
      S.dirty = true;
    }
    if (power && !S.ready) {
      S.boot += dt;
      S.dirty = true;
      if (S.boot > 3.2) S.ready = true;
    }
    const now = new Date();
    const key = [X.program, X.swatch, X.running, X.auto, X.current, S.hover, now.getMinutes(), S.ready, X.speed.toFixed(2)].join(
      "|",
    );
    if (key !== last) {
      last = key;
      S.dirty = true;
    }
    if (!S.dirty) return false;
    S.dirty = false;
    draw(X, now);
    return true;
  };
  function draw(X, now) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    if (!S.power) {
      g.fillStyle = "#050506";
      g.fillRect(0, 0, 1024, 614);
      return;
    }
    if (!S.ready) {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 1024, 614);
      if (S.boot > 0.5) {
        g.fillStyle = "#1683d8";
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          g.fillRect(462 + a * 52, 190 + b * 52, 48, 48);
        for (let i = 0; i < 5; i++) {
          const a = S.boot * 5 - i * 0.35;
          g.fillStyle = "#fff";
          g.beginPath();
          g.arc(512 + Math.cos(a) * 26, 420 + Math.sin(a) * 26, 4, 0, 7);
          g.fill();
        }
      }
      return;
    }
    g.fillStyle = "#f7f7f9";
    g.fillRect(0, 0, 1024, 614);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1024, 34);
    g.fillStyle = "#111";
    g.font = '15px "Segoe UI",Arial';
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = "#2a86c8";
    g.fillRect(18, 10, 15, 15);
    g.fillStyle = "#111";
    g.fillText(
      "Fun-Led Manager Plus v6.0.4",
      40,
      18,
    );
    g.font = "20px Arial";
    g.fillText("—", 884, 18);
    g.strokeStyle = "#333";
    g.strokeRect(930, 12, 11, 11);
    g.fillText("✕", 968, 18);
    // barra strumenti
    g.fillStyle = "#eef0f3";
    g.fillRect(0, 34, 1024, 42);
    const icons = ["📂", "💾", "➕", "⛙", "🌓", "📡", "⚙️"];
    icons.forEach((ic, i) => {
      const x = 22 + i * 43.5;
      g.fillStyle = "#fff";
      g.strokeStyle = "#6a89a8";
      g.lineWidth = 1.5;
      g.fillRect(x, 38, 38, 34);
      g.strokeRect(x, 38, 38, 34);
      g.font = '22px "Segoe UI Emoji","Segoe UI Symbol"';
      g.textAlign = "center";
      g.fillStyle = "#222";
      g.fillText(ic, x + 19, 56);
    });
    g.fillStyle = X.running ? "#d9f5d9" : "#fff";
    g.fillRect(start.x, start.y, start.w, start.h);
    g.strokeStyle = "#6a89a8";
    g.strokeRect(start.x, start.y, start.w, start.h);
    g.fillStyle = "#111";
    g.font = 'bold 17px "Segoe UI"';
    g.fillText(X.running ? "Stop" : "Start", start.x + start.w / 2, start.y + start.h / 2);
    g.fillStyle = "#fff";
    g.fillRect(PX(424), 41, 34, 34);
    g.strokeRect(PX(424), 41, 34, 34);
    g.fillRect(PX(462), 41, 38, 34);
    g.strokeRect(PX(462), 41, 38, 34);
    g.fillStyle = "#2a86c8";
    g.font = "bold 13px Arial";
    g.fillText("1 2", PX(462) + 19, 51);
    g.fillText("3 4", PX(462) + 19, 66);
    g.fillStyle = "#3a9a3a";
    g.font = "bold 24px Arial";
    g.fillText("⬇", PX(424) + 17, 58);
    g.fillStyle = "#fff";
    g.fillRect(PX(504), 41, 78, 34);
    g.strokeRect(PX(504), 41, 78, 34);
    g.fillStyle = "#111";
    g.font = '15px "Segoe UI"';
    g.fillText("Opzioni ⚙", PX(504) + 39, 58);
    tool.forEach((t) => {
      g.fillStyle = "#fff";
      g.fillRect(t.x, t.y, t.w, t.h);
      g.strokeRect(t.x, t.y, t.w, t.h);
      g.fillStyle = "#111";
      g.font = '15px "Segoe UI"';
      g.fillText(t.l, t.x + t.w / 2, t.y + t.h / 2);
    });
    g.textAlign = "left";
    g.fillStyle = "#555";
    g.font = '14px "Segoe UI"';
    g.fillText(
      `x${X.speed.toFixed(2)}   ▶ ${X.running ? (X.swatch >= 0 ? "Telecomando" : X.current) : "fermo"}`,
      tool[1].x + 64,
      58,
    );
    g.fillStyle = "#4a4d52";
    g.fillRect(0, 78, 1024, 3);
    g.fillStyle = "#222";
    g.font = 'bold 18px "Segoe UI"';
    g.fillText("⌃  Telecomando", 20, 100);
    sw.forEach((h) => {
      g.fillStyle = SWATCH[h.i];
      g.fillRect(h.x, h.y, h.w, h.h);
      g.lineWidth = X.swatch === h.i ? 5 : 2;
      g.strokeStyle = X.swatch === h.i ? "#ff2020" : "#555b63";
      g.strokeRect(h.x, h.y, h.w, h.h);
    });
    g.fillStyle = "#6a6e74";
    g.fillRect(0, 233, 1024, 2);
    g.fillStyle = X.auto ? "#bfe8bf" : "#d4d6da";
    g.fillRect(play.x, play.y, play.w, play.h);
    g.strokeStyle = "#8a8e94";
    g.lineWidth = 2;
    g.strokeRect(play.x, play.y, play.w, play.h);
    g.fillStyle = "#2c9a2c";
    g.beginPath();
    g.moveTo(play.x + 30, play.y + 6);
    g.lineTo(play.x + 52, play.y + 19);
    g.lineTo(play.x + 30, play.y + 32);
    g.fill();
    g.fillStyle = "#111";
    g.font = 'bold 12px "Segoe UI"';
    g.textAlign = "center";
    g.fillText("Play Tutto", play.x + play.w / 2, play.y + 46);
    ["🔓", "🪄", "➕", "🎵"].forEach((ic, i) => {
      g.font = '20px "Segoe UI Emoji"';
      g.fillStyle = "#333";
      g.fillText(ic, PX(216), PY(747 + i * 29));
    });
    bt.forEach((h) => {
      const sel = X.swatch < 0 && (X.program === h.name || (X.auto && h.i === 0)),
        cur = X.auto && X.current === h.name;
      const gr = g.createLinearGradient(0, h.y, 0, h.y + h.h);
      gr.addColorStop(0, "#6d7076");
      gr.addColorStop(0.42, "#b9bbc0");
      gr.addColorStop(0.55, "#e2e3e6");
      gr.addColorStop(0.62, "#8f9298");
      gr.addColorStop(1, "#74777d");
      g.fillStyle = gr;
      g.fillRect(h.x, h.y, h.w, h.h);
      if (cur) {
        g.fillStyle = "rgba(80,220,80,.35)";
        g.fillRect(h.x, h.y, h.w, h.h);
      }
      g.lineWidth = sel ? 4 : 2;
      g.strokeStyle = sel ? "#e02020" : S.hover === h.i ? "#2a86ff" : "#c9ccd2";
      g.strokeRect(h.x + 1, h.y + 1, h.w - 2, h.h - 2);
      g.fillStyle = "#0c0c0e";
      g.font = 'bold 13.5px "Segoe UI",Arial';
      const ws = h.name.split(" "),
        lines = [];
      let cl = "";
      ws.forEach((w) => {
        const t = cl ? cl + " " + w : w;
        if (g.measureText(t).width > h.w - 6 && cl) {
          lines.push(cl);
          cl = w;
        } else cl = t;
      });
      lines.push(cl);
      lines.forEach((l, k) => g.fillText(l, h.x + h.w / 2, h.y + h.h / 2 + (k - (lines.length - 1) / 2) * 15, h.w - 4));
    });
    // barra applicazioni
    g.fillStyle = "#1b2a3c";
    g.fillRect(0, 566, 1024, 48);
    g.fillStyle = "#fff";
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      g.fillRect(16 + a * 9, 581 + b * 9, 8, 8);
    g.fillStyle = "#f2f3f5";
    g.fillRect(50, 570, 318, 40);
    g.fillStyle = "#555";
    g.font = '18px "Segoe UI"';
    g.textAlign = "left";
    g.fillText("🔍  Cerca", 62, 590);
    g.font = '22px "Segoe UI Emoji"';
    ["⭕", "▤", "💻", "🗂️", "✉️", "🌐", "🛍️", "📁"].forEach((ic, i) => {
      g.fillStyle = "#fff";
      g.fillText(ic, 384 + i * 45, 590);
    });
    g.fillStyle = "#2a86c8";
    g.fillRect(742, 575, 30, 30);
    g.fillStyle = "#7cc4ff";
    g.fillRect(738, 609, 38, 4);
    g.fillStyle = "#fff";
    g.font = '15px "Segoe UI"';
    g.fillText("🌤 11°C   ⌃", 812, 590);
    g.textAlign = "center";
    g.fillText(now.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }), 945, 580);
    g.fillText(now.toLocaleDateString("it-IT"), 945, 600);
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.strokeRect(996, 581, 18, 15);
  }
  return S;
}
