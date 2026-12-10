import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, tube, merge, mesh, xf, lerp, clamp, canvas, std, phys } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { buildDenon, vintageMic } from "../../engine/denon.js";
import { BOOTH_FS as BOOTH } from "../../engine/booths.js";
import { buildDrawbar } from "../../engine/fs_van.js";

/* ===== CASSA DEL FREE STYLE =====
   Pianta a L sul carrello: davanti (+z) lo sportello con la serranda e il pannello MARSICO, dietro (-z) la porta, a sinistra (-x) il vano a vetri
   col quadro comandi da cui si vede la giostra anche in alto (vetro sul tetto). */
export function buildTouch(F) {
  // pannello touch Siemens
  const S = { canvas: canvas(960, 720), power: false, ready: false, hover: -1, boot: 0, dirty: true, page: 0, hits: [] },
    g = S.canvas.getContext("2d");
  let last = "";
  const hit = (k, x, y, w, h, i = 0) => ({ k, x, y, w, h, i });
  const P0 = [
      ...[0, 1, 2, 3].map((i) => hit("vett", i * 240, 180, 240, 120, i)),
      hit("man", 20, 340, 280, 220),
      hit("reset", 330, 340, 290, 220),
      hit("rot", 650, 340, 290, 220),
    ],
    NAV = [
      hit("prev", 0, 590, 240, 130),
      hit("home", 240, 590, 240, 130),
      hit("alarm", 480, 590, 240, 130),
      hit("next", 720, 590, 240, 130),
    ];
  S.pick = (u, v) => {
    if (!S.ready) return null;
    const x = u * 960,
      y = (1 - v) * 720,
      L = S.page === 0 ? [...P0, ...NAV] : NAV;
    return L.find((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) || null;
  };
  S.update = (dt, power) => {
    if (power !== S.power) {
      S.power = power;
      S.boot = 0;
      S.ready = false;
      S.dirty = true;
    }
    if (power && !S.ready) {
      S.boot += dt;
      S.dirty = true;
      if (S.boot > 2.4) S.ready = true;
    }
    const st = F.st,
      n = new Date(),
      key = [
        S.page,
        F.gondRot.join(),
        st.man,
        st.rot,
        st.alarm,
        st.auto,
        st.step,
        st.cnt,
        S.ready,
        st.emerg,
        S.msg,
        (st.phi * 57.3) | 0,
        (F.deckU * 100) | 0,
        n.getSeconds(),
      ].join("|");
    if (key !== last) {
      last = key;
      S.dirty = true;
    }
    if (!S.dirty) return false;
    S.dirty = false;
    draw(n);
    return true;
  };
  const T = (t, x, y, f = 34, c = "#7a2c00", al = "center") => {
    g.font = `${f}px "Segoe UI",Arial`;
    g.fillStyle = c;
    g.textAlign = al;
    g.textBaseline = "middle";
    g.fillText(t, x, y);
  };
  const sel = (x, y, a, on) => {
    for (const [k, t, dx] of [
      [0, "OFF", -70],
      [1, "ON", 70],
    ]) {
      g.fillStyle = on === !!k ? "#ffd27a" : "#e05a1a";
      g.fillRect(x + dx - 52, y - 62, 104, 46);
      T(t, x + dx, y - 38, 30, "#5a1400");
    }
    g.fillStyle = "#4a3aa0";
    g.beginPath();
    g.arc(x, y + 55, 58, 0, 7);
    g.fill();
    g.fillStyle = "#e8a060";
    g.beginPath();
    g.arc(x, y + 55, 46, 0, 7);
    g.fill();
    g.save();
    g.translate(x, y + 55);
    g.rotate(on ? 0.8 : -0.8);
    g.fillStyle = "#ffe9a0";
    g.fillRect(-13, -56, 26, 112);
    g.restore();
  };
  function draw(n) {
    if (!S.power) {
      g.fillStyle = "#05060a";
      g.fillRect(0, 0, 960, 720);
      return;
    }
    if (!S.ready) {
      g.fillStyle = "#101820";
      g.fillRect(0, 0, 960, 720);
      T("SIMATIC PANEL", 480, 330, 60, "#9fb8c8");
      T("avvio…", 480, 410, 36, "#9fb8c8");
      return;
    }
    const st = F.st;
    g.fillStyle = "#ffb41e";
    g.fillRect(0, 0, 960, 720);
    g.strokeStyle = "#8a3c00";
    g.lineWidth = 4;
    const z = (a) => String(a).padStart(2, "0");
    T(["002 INIZIO", "003 STATO GIRO", "004 ALLARMI"][S.page], 480, 62, 46);
    T(`${z(n.getHours())}:${z(n.getMinutes())}:${z(n.getSeconds())}`, 850, 44, 32);
    T(`${z(n.getDate())}/${z(n.getMonth() + 1)}/${String(n.getFullYear()).slice(2)}`, 850, 84, 30);
    g.fillStyle = "#ffd060";
    g.fillRect(0, 120, 960, 58);
    T(S.msg || "", 20, 149, 34, "#6a1c00", "left");
    g.strokeRect(0, 120, 960, 58);
    if (S.page === 0) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = F.gondRot[i] ? "#ffc04a" : "#e8641e";
        g.fillRect(i * 240, 180, 240, 120);
        g.strokeRect(i * 240, 180, 240, 120);
        T(`VETT.${i + 1}`, i * 240 + 120, 216, 36);
        T(F.gondRot[i] ? "INSERITA" : "ESCLUSA", i * 240 + 120, 262, 36);
      }
      g.fillStyle = "#e8521e";
      g.fillRect(20, 340, 280, 220);
      g.fillRect(650, 340, 290, 220);
      T("MAN / AUTO", 160, 320, 30);
      T("RESET ALLARMI", 475, 320, 30);
      T("ROTAZIONE VETT.", 795, 320, 30);
      sel(160, 420, 0, !st.man);
      sel(795, 420, 0, st.rot);
      g.strokeRect(330, 340, 290, 220);
      g.fillStyle = "#4a3aa0";
      g.beginPath();
      g.arc(475, 450, 96, 0, 7);
      g.fill();
      g.fillStyle = st.alarm ? "#ff3010" : "#f08a1a";
      g.beginPath();
      g.arc(475, 450, 82, 0, 7);
      g.fill();
    } else if (S.page === 1) {
      const L = [
        [
          "Programma",
          st.auto
            ? {
                forma: "Maniglioni in forma",
                scendi: "Discesa pedana",
                45: "Dondolio 45°",
                90: "Dondolio 90°",
                270: "Dondolio 270°",
                360: "Giri completi 360°",
                a90: "Arrivo a 90° avanti",
                flip: "Vetture libere",
                assesta: "Arresto dolce",
                frena: "Freno braccio",
                risali: "Salita pedana",
              }[st.step] || ""
            : st.man
              ? "Manuale"
              : "Fermo",
        ],
        ["Conteggio", String(st.cnt)],
        ["Angolo biella", `${(st.phi * 57.3).toFixed(0)}°`],
        ["Velocità", `${(Math.abs(st.w) * 9.55).toFixed(1)} giri/min`],
        ["Pedana", F.deckU > 0.99 ? "ALTA" : F.deckU < 0.03 ? "BASSA" : "IN MOVIMENTO"],
        ["Maniglioni", F.allClosed() ? "CHIUSI" : "APERTI"],
        ["Freni vetture", st.free ? "SGANCIATI" : "INSERITI"],
      ];
      L.forEach(([a, b], i) => {
        T(a, 40, 220 + i * 54, 36, "#7a2c00", "left");
        T(b, 920, 220 + i * 54, 38, "#4a1000", "right");
      });
    } else {
      T(st.alarm || "Nessun allarme", 480, 320, 46, st.alarm ? "#b00000" : "#7a2c00");
    }
    NAV.forEach((h) => {
      g.fillStyle = h.k === "alarm" && st.alarm ? "#ff5a20" : "#f6a01a";
      g.fillRect(h.x, h.y, h.w, h.h);
      g.strokeRect(h.x, h.y, h.w, h.h);
    });
    T("◀", 120, 655, 70, "#d02a10");
    T("⌂", 360, 655, 76, "#d02a10");
    T("ALLARME", 600, 655, 40);
    T("▶", 840, 655, 70, "#d07010");
  }
  return S;
}
export function buildBoothFS(scene, screen, S0, FL) {
  const B = { controls: [], group: new THREE.Group(), leds: [], wins: [], ctl: {} },
    g = B.group,
    ctl = B.ctl;
  g.position.copy(BOOTH);
  scene.add(g);
  const H = 2.35;
  const wh = [],
    alu = [],
    blk = [],
    glass = [],
    fl = [],
    galv = [],
    inox = [],
    pan = [];
  const col = (ax, az, bx, bz, r = 0.04, y1 = 3) => {
    const c = { L: [ax, az, bx, bz], y0: BOOTH.y - 0.3, y1: BOOTH.y + y1, r };
    colW(c);
    S0.col.push(c);
    B.cols.push(c);
    return c;
  };
  B.cols = [];
  const colW = (c) => {
    [c.ax, c.az] = BOOTH.w(c.L[0], c.L[1]);
    [c.bx, c.bz] = BOOTH.w(c.L[2], c.L[3]);
  };
  const reg = (o, c) => {
    o.traverse((m) => {
      if (m.isMesh) {
        m.userData.ctl = c;
        B.controls.push(m);
      }
    });
    c.obj = o;
    return o;
  };
  // pavimento, pareti bianche, spigoli
  fl.push(
    box(3.0, 0.06, 1.3, 0, -0.03, 0.65),
    box(1.3, 0.06, 0.62, 0.85, -0.03, -0.31),
    box(1.7, 0.06, 0.9, -0.65, -0.03, -0.45),
  );
  wh.push(
    box(0.05, H, 0.5, 1.5, H / 2, 1.05),
    box(0.05, H, 0.66, 1.5, H / 2, -0.29),
    box(0.05, 0.3, 0.76, 1.5, H - 0.15, 0.42),
    box(0.05, 0.92, 1.3, -1.5, 0.46, 0.65),
    box(0.05, 0.42, 1.3, -1.5, H - 0.21, 0.65),
  );
  alu.push(
    rbox(0.08, 2.06, 0.05, 0.006, 1.5, 1.03, 0.02),
    rbox(0.08, 2.06, 0.05, 0.006, 1.5, 1.03, 0.82),
    rbox(0.08, 0.05, 0.8, 0.006, 1.5, 2.07, 0.42),
    box(0.09, 0.02, 0.76, 1.5, 0.012, 0.42),
  ); // fianchi, porta a destra vicino allo sportello
  wh.push(
    box(3.04, 0.92, 0.05, 0, 0.46, 1.3),
    box(3.04, 0.4, 0.05, 0, H - 0.2, 1.3),
    box(0.25, H, 0.05, -1.4, H / 2, 1.3),
    box(0.25, H, 0.05, 1.4, H / 2, 1.3),
  ); // fronte con lo sportello
  wh.push(box(0.05, H, 0.66, 0.2, H / 2, -0.31));
  for (const [x, z] of [
    [-1.5, 1.3],
    [1.5, 1.3],
    [1.5, -0.62],
    [0.2, -0.62],
    [-1.5, 0],
  ])
    alu.push(rbox(0.07, H, 0.07, 0.02, x, H / 2, z));
  // vano estraibile col rack (PLC, inverter, morsettiere)
  {
    const E = (B.ext = new THREE.Group());
    g.add(E);
    B.extT = 1;
    B.extK = 1;
    const D2 = 0.72,
      h2 = H - 0.1,
      e = [
        box(0.04, h2, D2, 1.455, h2 / 2 + 0.02, -0.94),
        box(0.04, h2, D2, 0.245, h2 / 2 + 0.02, -0.94),
        box(1.25, h2, 0.04, 0.85, h2 / 2 + 0.02, -1.28),
        box(1.25, 0.04, D2, 0.85, h2 + 0.02, -0.94),
      ],
      f = [box(1.21, 0.04, D2, 0.85, 0.012, -0.94)],
      al2 = [];
    for (const x of [0.23, 1.47]) al2.push(rbox(0.05, h2, 0.05, 0.01, x, h2 / 2 + 0.02, -1.28));
    for (const x of [0.4, 1.3]) al2.push(box(0.06, 0.06, 1.1, x, -0.05, -0.8));
    E.add(mesh(e, M.sheetWhite), mesh(f, M.floorCarpet), mesh(al2, M.alu));
    const rk = [
        rbox(0.04, 1.95, 0.44, 0.006, 0.53, 1.0, -1.03),
        rbox(0.04, 1.95, 0.44, 0.006, 1.17, 1.0, -1.03),
        box(0.64, 0.05, 0.44, 0.85, 1.97, -1.03),
        box(0.64, 0.08, 0.44, 0.85, 0.06, -1.03),
        box(0.6, 1.9, 0.012, 0.85, 1.0, -1.24),
      ],
      gy = [],
      sl = [],
      bl2 = [],
      dk2 = [];
    for (let k = 0; k < 9; k++) sl.push(box(0.6, 0.008, 0.36, 0.85, 0.28 + k * 0.2, -1.06));
    for (const x of [0.56, 1.14]) sl.push(box(0.02, 1.85, 0.02, x, 1.0, -0.83));
    const face = (w, h, fn) => textTex(Math.round(900 * w), Math.round(900 * h), fn),
      unit = (y, h, fn, d = 0.3) => {
        gy.push(rbox(0.56, h, d, 0.006, 0.85, y + h / 2, -1.06));
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.555, h - 0.006),
          std({
            map: face(0.555, h, fn),
            roughness: 0.5,
            emissive: 0xffffff,
            emissiveMap: face(0.555, h, fn),
            emissiveIntensity: 0.12,
          }),
        );
        m.position.set(0.85, y + h / 2, -1.06 + d / 2 + 0.002);
        E.add(m);
        B.rackM = B.rackM || [];
        B.rackM.push(m.material);
      };
    const led = (q, x, y, c, r2 = 5) => {
      q.fillStyle = c;
      q.beginPath();
      q.arc(x, y, r2, 0, 7);
      q.fill();
    };
    unit(1.7, 0.17, (q, w, h) => {
      q.fillStyle = "#b9bcc0";
      q.fillRect(0, 0, w, h);
      q.fillStyle = "#1a8a8a";
      q.fillRect(10, 10, 110, 26);
      q.fillStyle = "#fff";
      q.font = "bold 20px Arial";
      q.fillText("SIEMENS", 18, 30);
      for (let k = 0; k < 8; k++) {
        q.fillStyle = k ? "#3a4046" : "#23282c";
        q.fillRect(14 + k * 59, 46, 54, h - 58);
        q.fillStyle = "#9aa0a6";
        q.fillRect(18 + k * 59, 52, 46, 10);
        for (let j = 0; j < 8; j++)
          led(
            q,
            24 + k * 59 + (j % 2) * 16,
            74 + (j >> 1) * 13,
            ["#3cff60", "#3cff60", "#203020", "#ffb020"][(k * 3 + j) % 4],
            4,
          );
      }
    });
    unit(1.5, 0.15, (q, w, h) => {
      q.fillStyle = "#d8dadc";
      q.fillRect(0, 0, w, h);
      for (let k = 0; k < 10; k++) {
        q.fillStyle = "#f2f2f0";
        q.fillRect(10 + k * 48, 12, 44, h - 24);
        q.fillStyle = k % 3 === 0 ? "#d01818" : "#20262c";
        q.fillRect(22 + k * 48, 40, 20, 40);
        q.fillStyle = "#333";
        q.font = "13px Arial";
        q.fillText("Q" + (k + 1), 20 + k * 48, 30);
      }
    });
    unit(1.09, 0.34, (q, w, h) => {
      q.fillStyle = "#2c3136";
      q.fillRect(0, 0, w, h);
      for (let k = 0; k < 2; k++) {
        q.fillStyle = "#4a5158";
        q.fillRect(14 + k * 240, 14, 226, h - 28);
        q.fillStyle = "#0a1a10";
        q.fillRect(60 + k * 240, 40, 130, 44);
        q.fillStyle = "#5dff7a";
        q.font = "bold 30px Consolas";
        q.fillText(k ? "50.0 Hz" : "rdY", 70 + k * 240, 73);
        q.fillStyle = "#c8ccd0";
        q.font = "bold 18px Arial";
        q.fillText(k ? "INVERTER GIRELLA" : "INVERTER BIELLA", 34 + k * 240, 118);
        for (let j = 0; j < 8; j++) {
          q.fillStyle = "#23272b";
          q.fillRect(30 + k * 240, 140 + j * 16, 190, 8);
        }
      }
    });
    unit(
      0.7,
      0.3,
      (q, w, h) => {
        q.fillStyle = "#cfd1d3";
        q.fillRect(0, 0, w, h);
        const c = ["#1a5fc0", "#1f8a3a", "#e0b020", "#c02020", "#8a8f96"];
        for (let r2 = 0; r2 < 3; r2++)
          for (let k = 0; k < 30; k++) {
            q.fillStyle = c[(k >> 2) % 5];
            q.fillRect(12 + k * 16, 22 + r2 * 82, 13, 34);
            q.strokeStyle = ["#333", "#a01818", "#1848a0"][k % 3];
            q.lineWidth = 3;
            q.beginPath();
            q.moveTo(18 + k * 16, 56 + r2 * 82);
            q.lineTo(18 + k * 16 + ((k % 5) - 2) * 3, 92 + r2 * 82);
            q.stroke();
          }
      },
      0.22,
    );
    unit(0.3, 0.34, (q, w, h) => {
      q.fillStyle = "#16181a";
      q.fillRect(0, 0, w, h);
      q.fillStyle = "#e8e8e8";
      q.font = "bold 24px Arial";
      q.fillText("UPS 24V", 30, 50);
      led(q, 180, 42, "#3cff60", 8);
      for (let k = 0; k < 14; k++) {
        q.fillStyle = "#2a2d31";
        q.fillRect(30, 84 + k * 15, w - 60, 7);
      }
    });
    for (let k = 0; k < 7; k++)
      dk2.push(
        tube(
          [
            [0.6 + k * 0.04, 0.3, -1.18],
            [0.56 + k * 0.015, 0.9, -1.2],
            [0.58 + k * 0.03, 1.5, -1.19],
          ],
          0.009,
          24,
          6,
        ),
      );
    E.add(mesh(rk, M.blackMetal), mesh(gy, M.alu), mesh(sl, M.galv), mesh(dk2, M.rubber));
    const gl = mesh([box(0.6, 1.82, 0.006, 0.85, 1.0, -0.805)], M.glass, false);
    gl.renderOrder = 6;
    const dfr = mesh(
      [
        box(0.62, 0.03, 0.02, 0.85, 1.92, -0.8),
        box(0.62, 0.03, 0.02, 0.85, 0.09, -0.8),
        box(0.03, 1.84, 0.02, 0.55, 1.0, -0.8),
        box(0.03, 1.84, 0.02, 1.15, 1.0, -0.8),
        box(0.02, 0.1, 0.03, 1.13, 1.0, -0.785),
      ],
      M.blackMetal,
    );
    E.add(gl, dfr);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.95, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0.85, 1.0, -0.79);
    E.add(hit);
    hit.userData.ctl = { id: "rack", type: "btn", label: "Rack: PLC, inverter, morsettiere, UPS" };
    B.controls.push(hit);
    // pulsante per estendere o rientrare il vano
    const pb = new THREE.Group();
    pb.position.set(1.465, 1.15, -0.16);
    g.add(pb);
    pb.add(mesh([rbox(0.02, 0.16, 0.1, 0.004, 0, 0, 0)], M.black));
    const t1 = textTex(128, 200, (q) => {
        q.fillStyle = "#e8e6e0";
        q.fillRect(0, 0, 128, 200);
        q.fillStyle = "#222";
        q.font = "bold 25px Arial";
        q.textAlign = "center";
        q.fillText("VANO", 64, 40);
        q.fillText("RACK", 64, 70);
        q.fillText("◄  ►", 64, 180);
      }),
      l1 = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.14), std({ map: t1, roughness: 0.5 }));
    l1.rotation.y = -Math.PI / 2;
    l1.position.x = -0.0105;
    pb.add(
      l1,
      mesh([cyl(0.018, 0.02, 0.016, 24, -0.018, -0.005, 0, 0, 0, Math.PI / 2)], std({ color: 0x1c8a5a, roughness: 0.4 })),
    );
    pb.children.forEach((m) => {
      m.userData.ctl = { id: "extB", type: "btn", label: "Vano del rack: estendi / rientra" };
      B.controls.push(m);
    });
  }
  // vano a vetri lato giostra
  wh.push(box(1.7, 0.72, 0.04, -0.65, 0.36, -0.9), box(0.04, 0.72, 0.9, -1.5, 0.36, -0.45));
  glass.push(
    box(1.62, 1.34, 0.012, -0.65, 1.4, -0.9),
    box(0.012, 0.78, 0.84, -1.5, 1.68, -0.45),
    box(0.012, 0.54, 0.2, -1.5, 1.02, -0.13),
    xf(box(1.66, 0.012, 0.92, -0.65, 2.22, -0.46), 0, 0, 0),
  );
  for (const [x, z] of [
    [-1.5, -0.9],
    [0.18, -0.9],
    [-0.65, -0.9],
  ])
    alu.push(rbox(0.05, 1.5, 0.05, 0.008, x, 1.45, z));
  alu.push(
    rbox(1.74, 0.05, 0.05, 0.008, -0.65, 0.73, -0.9),
    rbox(1.74, 0.05, 0.05, 0.008, -0.65, 2.2, -0.9),
    rbox(0.05, 0.05, 0.92, 0.008, -1.5, 0.73, -0.45),
    rbox(0.05, 0.05, 0.92, 0.008, -1.5, 2.2, -0.45),
    rbox(0.05, 0.05, 0.92, 0.008, -0.65, 2.21, -0.45),
  );
  for (let k = 0; k < 3; k++) alu.push(rbox(0.03, 0.05, 0.92, 0.008, -1.22 + k * 0.55, 2.215, -0.45));
  // tetto e cornice azzurra con le lampadine
  wh.push(box(3.1, 0.06, 1.36, 0, H + 0.02, 0.65), box(1.36, 0.06, 0.64, 0.85, H + 0.02, -0.31));
  const cor = std({ color: 0x1c6f9c, roughness: 0.6 });
  {
    const sh = new THREE.Shape();
    sh.moveTo(-1.62, 0);
    sh.quadraticCurveTo(0, 0.22, 1.62, 0);
    sh.lineTo(1.62, -0.02);
    sh.lineTo(-1.62, -0.02);
  }
  const cg = [
    rbox(3.24, 0.24, 0.16, 0.03, 0, H + 0.08, 1.4),
    rbox(0.16, 0.24, 2.1, 0.03, 1.58, H + 0.08, 0.42),
    rbox(0.16, 0.24, 1.4, 0.03, -1.58, H + 0.08, 0.68),
  ];
  g.add(mesh(cg, cor));
  B.bulbM = new THREE.MeshBasicMaterial({ color: 0x5a5040 });
  const bl = [];
  for (let k = 0; k < 14; k++)
    bl.push(xf(new THREE.SphereGeometry(0.038, 12, 8), -1.52 + k * 0.234, H + 0.08 + (k & 1 ? 0.05 : -0.05), 1.49));
  for (let k = 0; k < 8; k++)
    bl.push(xf(new THREE.SphereGeometry(0.038, 12, 8), 1.67, H + 0.08 + (k & 1 ? 0.05 : -0.05), 1.3 - k * 0.25));
  for (const x of [-1.42, 1.42])
    for (let k = 0; k < 11; k++) bl.push(xf(new THREE.SphereGeometry(0.036, 12, 8), x, 0.15 + k * 0.205, 1.345));
  for (let k = 0; k < 4; k++)
    bl.push(
      xf(new THREE.SphereGeometry(0.036, 12, 8), -0.9 + k * 0.6, H - 0.2, 1.345),
      xf(new THREE.SphereGeometry(0.036, 12, 8), -0.9 + k * 0.6, 0.72, 1.345),
      xf(new THREE.SphereGeometry(0.036, 12, 8), -0.9 + k * 0.6, 0.06, 1.36),
    );
  g.add(new THREE.Mesh(merge(bl), B.bulbM));
  // pannello MARSICO
  const letters = textTex(1200, 420, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 420);
    gr.addColorStop(0, "#2a6a9a");
    gr.addColorStop(0.55, "#c8d4da");
    gr.addColorStop(0.72, "#b02030");
    gr.addColorStop(1, "#8a1020");
    q.fillStyle = gr;
    q.fillRect(0, 0, 1200, 420);
    q.save();
    q.transform(1, 0, -0.14, 1, 40, 0);
    q.font = '900 250px "Arial Black",Impact,Arial';
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.lineJoin = "round";
    q.lineWidth = 30;
    q.strokeStyle = "#20100a";
    q.strokeText("MARSICO", 612, 222, 1080);
    q.fillStyle = "#e0c81e";
    q.fillText("MARSICO", 600, 210, 1080);
    q.restore();
  });
  B.signMat = new THREE.MeshBasicMaterial({ map: letters, color: 0x888888 });
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.5), B.signMat);
    o.position.set(0, 0.38, 1.334);
    g.add(o);
    pan.push(
      rbox(2.5, 0.05, 0.05, 0.01, 0, 0.65, 1.34),
      rbox(2.5, 0.05, 0.05, 0.01, 0, 0.11, 1.34),
      rbox(0.05, 0.58, 0.05, 0.01, -1.23, 0.38, 1.34),
      rbox(0.05, 0.58, 0.05, 0.01, 1.23, 0.38, 1.34),
    );
    const lb = [];
    for (let k = 0; k < 24; k++)
      lb.push(xf(new THREE.SphereGeometry(0.02, 10, 6), -1.0 + k * 0.087, 0.38 + Math.sin(k * 2.1) * 0.12, 1.345));
    g.add(new THREE.Mesh(merge(lb), B.bulbM));
  }
  // vetro dello sportello che scorre di 20 cm, mensola
  const SX = 0,
    SW = 1.0;
  glass.push(box(0.72, 1.02, 0.01, -0.88, 1.45, 1.3), box(0.72, 1.02, 0.01, 0.88, 1.45, 1.3));
  alu.push(
    rbox(2.5, 0.05, 0.07, 0.008, 0, 0.93, 1.3),
    rbox(2.5, 0.05, 0.07, 0.008, 0, 1.97, 1.3),
    rbox(0.04, 1.06, 0.06, 0.006, -0.5, 1.45, 1.3),
    rbox(0.04, 1.06, 0.06, 0.006, 0.5, 1.45, 1.3),
  );
  inox.push(rbox(1.1, 0.02, 0.26, 0.006, 0, 0.95, 1.42));
  const sash = new THREE.Group();
  sash.position.set(SX, 0, 1.262);
  g.add(sash);
  B.sash = sash;
  B.sashT = 0;
  sash.add(
    mesh(
      [
        rbox(SW - 0.04, 0.03, 0.02, 0.004, 0, 0.97, 0),
        rbox(SW - 0.04, 0.03, 0.02, 0.004, 0, 1.93, 0),
        rbox(0.025, 0.98, 0.02, 0.004, -0.46, 1.45, 0),
        rbox(0.025, 0.98, 0.02, 0.004, 0.46, 1.45, 0),
        rbox(0.16, 0.016, 0.035, 0.004, 0, 0.99, -0.02),
      ],
      M.alu,
    ),
    Object.assign(mesh([box(SW - 0.08, 0.94, 0.006, 0, 1.45, 0)], M.glass, false), { renderOrder: 5 }),
  );
  sash.children.forEach((m) => {
    m.userData.ctl = { id: "sash", type: "btn", label: "Vetro dello sportello: alza / abbassa" };
    B.controls.push(m);
  });
  // finestrino di pilotaggio verso la passerella: si alza quando l'operaio porge i biglietti
  {
    const q = (B.pil = new THREE.Group());
    q.position.set(-1.485, 0, -0.54);
    g.add(q);
    q.add(
      mesh(
        [
          rbox(0.02, 0.03, 0.6, 0.004, 0, 0.765, 0),
          rbox(0.02, 0.03, 0.6, 0.004, 0, 1.27, 0),
          rbox(0.02, 0.52, 0.025, 0.004, 0, 1.02, -0.3),
          rbox(0.02, 0.52, 0.025, 0.004, 0, 1.02, 0.3),
        ],
        M.alu,
      ),
      Object.assign(mesh([box(0.006, 0.48, 0.56, 0, 1.02, 0)], M.glass, false), { renderOrder: 5 }),
    );
    alu.push(rbox(0.05, 0.04, 0.9, 0.006, -1.5, 1.29, -0.45));
  }
  // serrande automatiche (sportello e vano a vetri)
  for (const w of [
    { x: 0, z: 1.335, w: 2.46, ry: 0, top: 1.96, h: 1.0 },
    { x: -0.65, z: -0.925, w: 1.64, ry: 0, top: 2.18, h: 1.42 },
    { x: -1.525, z: -0.45, w: 0.86, ry: Math.PI / 2, top: 2.18, h: 1.42 },
  ])
    B.wins.push(w);
  const SLH = 0.04;
  B.shut = 1;
  B.shutT = 1;
  const slg = rbox(1, SLH * 0.96, 0.012, 0.004);
  B.slats = B.wins.map((w) => {
    const n = Math.round(w.h / SLH),
      im = new THREE.InstancedMesh(slg, M.shutter, n);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    im.position.set(w.x, w.top, w.z);
    im.rotation.y = w.ry;
    g.add(im);
    return { im, w: w.w, n };
  });
  const sm = new THREE.Matrix4();
  B.drawShut = () =>
    B.slats.forEach(({ im, w, n }) => {
      for (let i = 0; i < n; i++) {
        const y = -B.shut * n * SLH + (i + 0.5) * SLH,
          v = y < 0.02;
        sm.makeScale(v ? w : 0, v ? 1 : 0, v ? 1 : 0);
        sm.setPosition(0, y, 0);
        im.setMatrixAt(i, sm);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  B.drawShut();
  // porta sul fianco destro
  const door = new THREE.Group();
  door.position.set(1.5, 0, 0.8);
  g.add(door);
  B.door = door;
  B.doorOpen = 0;
  door.add(
    mesh([rbox(0.045, 2.02, 0.74, 0.01, 0, 1.02, -0.38)], M.sheetWhite),
    mesh(
      [
        box(0.06, 0.03, 0.12, 0.045, 1.02, -0.66),
        box(0.06, 0.03, 0.12, -0.045, 1.02, -0.66),
        rbox(0.05, 0.46, 0.3, 0.01, 0, 1.55, -0.38),
      ],
      M.inox,
    ),
  );
  door.children.forEach((m) => {
    m.userData.ctl = { id: "door", type: "btn", label: "Porta della cassa: apri / chiudi" };
    B.controls.push(m);
  });
  B.doorCol = col(1.5, 0.06, 1.5, 0.78, 0.03);
  B.doorCol.door = true;
  col(1.5, -0.62, 1.5, 0.02);
  col(1.5, 0.84, 1.5, 1.3);
  col(0.22, -1.28, 0.22, -0.62);
  col(1.48, -1.28, 1.48, -0.62);
  B.backCol = col(0.22, -1.28, 1.48, -1.28);
  B.rackCol = col(0.6, -1.03, 1.1, -1.03, 0.24);
  col(-1.5, 1.3, 1.5, 1.3);
  col(-1.5, -0.9, -1.5, 1.3);
  col(-1.5, -0.9, 0.2, -0.9);
  col(0.2, -0.9, 0.2, -0.62);
  col(-1.3, -0.62, -0.1, -0.62, 0.2, 1);
  col(-1.15, 1.06, 1.15, 1.06, 0.2, 1);
  col(0, 0.46, 0, 0.46, 0.12, 0.7);
  col(-1.25, -0.2, -1.25, 0.9, 0.2, 0.8);
  // carrello con le ruote e scalette
  const base = (B.base = new THREE.Group());
  base.position.copy(BOOTH);
  scene.add(base);
  {
    const gl = [],
      bk = [],
      wd = [];
    for (const x of [-1.2, 1.2]) gl.push(box(0.1, 0.14, 2.7, x, -0.14, 0));
    for (const z of [-1.2, 0, 1.2]) gl.push(box(2.9, 0.12, 0.1, 0, -0.14, z));
    for (const x of [-1.0, 1.0])
      for (const z of [-0.55]) {
        bk.push(xf(new THREE.TorusGeometry(0.2, 0.07, 12, 26), x, -0.48, z, 0, Math.PI / 2));
        gl.push(cyl(0.14, 0.14, 0.1, 18, x, -0.48, z, 0, 0, Math.PI / 2));
      }
    gl.push(box(2.1, 0.06, 0.08, 0, -0.46, -0.55), beam([0, -0.2, -1.3], [0, -0.3, -2.0], 0.08));
    B.feet = new THREE.Group();
    const fg = [];
    for (const x of [-1.2, 1.2])
      for (const z of [-1.1, 1.1]) {
        fg.push(cyl(0.035, 0.035, 0.5, 12, x, -0.42, z));
        wd.push(rbox(0.36, 0.08, 0.3, 0.01, x, -0.71, z));
      }
    B.feet.add(mesh(fg, M.galv), mesh(wd, M.wood));
    base.add(mesh(gl, M.galv), mesh(bk, M.rubber), B.feet);
  }
  const steps = (B.steps = new THREE.Group());
  g.add(steps);
  {
    const tr = [],
      gz = [];
    for (let k = 0; k < 3; k++) {
      tr.push(rbox(2.5, 0.04, 0.3, 0.01, 0, -0.18 - k * 0.19, 1.56 + k * 0.3));
    }
    for (const x of [-1.25, 1.25])
      gz.push(beam([x, -0.12, 1.4], [x, -0.62, 2.22], 0.05, 0.08), beam([x, -0.74, 2.2], [x, -0.55, 2.2], 0.04));
    gz.push(beam([0, -0.2, 1.45], [0, -0.62, 2.2], 0.03));
    for (let k = 0; k < 3; k++) tr.push(rbox(0.28, 0.04, 0.9, 0.01, 1.7 + k * 0.27, -0.18 - k * 0.19, 0.42));
    for (const z of [-0.02, 0.86]) gz.push(beam([1.54, -0.1, z], [2.28, -0.62, z], 0.05, 0.08));
    steps.add(mesh(tr, M.galv), mesh(gz, M.galv));
  }
  // interno: bancone del quadro (lato giostra) e bancone dei biglietti
  pan.push(
    rbox(1.62, 0.06, 0.52, 0.015, -0.66, 0.74, -0.62),
    rbox(2.9, 0.06, 0.44, 0.015, 0, 0.74, 1.05),
    rbox(0.5, 0.06, 1.3, 0.015, -1.23, 0.74, 0.24),
  );
  wh.push(box(1.6, 0.66, 0.03, -0.66, 0.37, -0.4), box(2.8, 0.3, 0.03, 0, 0.55, 0.84), box(0.03, 0.66, 1.24, -0.99, 0.37, 0.22));
  // sgabello
  {
    const x = 0,
      z = 0.46,
      sg = [
        mesh([cyl(0.18, 0.18, 0.07, 32, x, 0.6, z), cyl(0.19, 0.17, 0.03, 32, x, 0.57, z)], M.leather),
        mesh(
          [
            cyl(0.03, 0.03, 0.5, 16, x, 0.32, z),
            xf(new THREE.TorusGeometry(0.2, 0.016, 8, 32), x, 0.07, z, Math.PI / 2),
            ...[0, 1, 2, 3, 4].map((k) =>
              rod([x, 0.09, z], [x + Math.cos(k * 1.256) * 0.2, 0.07, z + Math.sin(k * 1.256) * 0.2], 0.013),
            ),
          ],
          M.chrome,
        ),
      ];
    g.add(...sg);
    sg.forEach((m) => {
      m.userData.ctl = { id: "stool", type: "btn", label: "Sgabello: siediti allo sportello" };
      B.controls.push(m);
    });
    B.seat = V(x, 0, z).add(BOOTH);
    B.seatL = [x, z];
  }
  // cassetto, biglietti, pochette
  const dr = new THREE.Group();
  dr.position.set(-0.5, 0.6, 1.06);
  g.add(dr);
  B.drawerOpen = 0;
  dr.add(
    mesh(
      [
        rbox(0.56, 0.16, 0.025, 0.006, 0, 0, -0.2),
        box(0.54, 0.012, 0.4, 0, -0.07, 0),
        box(0.012, 0.12, 0.4, -0.27, -0.01, 0),
        box(0.012, 0.12, 0.4, 0.27, -0.01, 0),
      ],
      M.blackMetal,
    ),
    mesh([rbox(0.16, 0.02, 0.02, 0.006, 0, 0.02, -0.22)], M.chrome),
  );
  ["#7fb58a", "#c98a5a", "#8fa0c8", "#c87a8a"].forEach((c, i) =>
    dr.add(mesh([box(0.085, 0.03, 0.15, -0.19 + i * 0.12, -0.05, -0.08)], std({ color: c, roughness: 0.8 }))),
  );
  dr.add(
    mesh(
      [...Array(16)].map((_, k) => cyl(0.011, 0.011, 0.02, 12, -0.2 + (k % 8) * 0.055, -0.05, 0.06 + (k >> 3) * 0.05)),
      std({ color: 0xc8a860, metalness: 0.9, roughness: 0.35 }),
    ),
  );
  dr.children.forEach((m) => {
    m.userData.ctl = { id: "drawer", type: "btn", label: "Cassonetto dei soldi" };
    B.controls.push(m);
  });
  const tkM = std({
    map: textTex(256, 128, (q) => {
      q.fillStyle = "#58b8e8";
      q.fillRect(0, 0, 256, 128);
      q.fillStyle = "#7a1010";
      q.font = "bold 38px Arial Black";
      q.textAlign = "center";
      q.fillText("FREE STYLE", 128, 56);
      q.font = "bold 26px Arial";
      q.fillText("VALE 1 GIRO", 128, 98);
    }),
    roughness: 0.8,
  });
  B.tkOpen = 0;
  const td = new THREE.Group();
  td.position.set(0.1, 0.6, 1.06);
  g.add(td);
  td.add(
    mesh(
      [
        rbox(0.56, 0.16, 0.025, 0.006, 0, 0, -0.2),
        box(0.54, 0.012, 0.4, 0, -0.07, 0),
        box(0.012, 0.12, 0.4, -0.27, -0.01, 0),
        box(0.012, 0.12, 0.4, 0.27, -0.01, 0),
      ],
      M.blackMetal,
    ),
    mesh([rbox(0.16, 0.02, 0.02, 0.006, 0, 0.02, -0.22)], M.chrome),
    mesh(
      [...Array(12)].map((_, k) =>
        box(0.085, 0.05 + (k % 3) * 0.012, 0.1, -0.19 + (k % 4) * 0.125, -0.04, -0.12 + (k >> 2) * 0.12),
      ),
      tkM,
    ),
  );
  td.children.forEach((m) => {
    m.userData.ctl = { id: "tkDrawer", type: "btn", label: "Cassetto dei biglietti" };
    B.controls.push(m);
  });
  B.saleCash = mesh(
    [box(0.15, 0.004, 0.075, -0.06, 0.965, 1.42, 0, 0.25), box(0.14, 0.004, 0.07, -0.02, 0.969, 1.41, 0, -0.2)],
    std({ color: 0xc98a5a, roughness: 0.8 }),
  );
  B.saleTk = mesh([box(0.09, 0.003, 0.05, 0.1, 0.964, 1.4, 0, 0.2), box(0.09, 0.003, 0.05, 0.13, 0.967, 1.41, 0, -0.1)], tkM);
  B.saleCash.visible = B.saleTk.visible = false;
  g.add(B.saleCash, B.saleTk);
  B.tkT = 0;
  B.giveTk = () => {
    B.tkT = 1.1;
  };
  g.add(mesh([cyl(0.055, 0.055, 0.05, 28, 0.45, 0.795, 1.0), cyl(0.055, 0.055, 0.05, 28, 0.58, 0.795, 1.05)], tkM));
  B.tkPile = mesh([rbox(0.09, 0.03, 0.05, 0.004, 0.9, 0.785, 0.98)], tkM);
  B.tkPile.visible = false;
  g.add(B.tkPile);
  {
    const pm = std({ color: 0x3a2416, roughness: 0.55 });
    B.mkPouch = () => {
      const q = new THREE.Group();
      q.add(
        mesh([rbox(0.24, 0.15, 0.05, 0.02), rbox(0.235, 0.05, 0.056, 0.015, 0, 0.052, 0)], pm),
        mesh(
          [
            box(0.215, 0.006, 0.06, 0, 0.076, 0),
            cyl(0.006, 0.006, 0.03, 10, 0.1, 0.07, 0.032),
            box(0.02, 0.03, 0.006, 0, 0.03, 0.032),
          ],
          M.chrome,
        ),
      );
      return q;
    };
    B.pouch = B.mkPouch();
    B.pouch.position.set(-0.86, 0.8, 1.1);
    B.pouch.rotation.set(-Math.PI / 2, 0, 0.3);
    g.add(B.pouch);
    B.pouch.children.forEach((m) => {
      m.userData.ctl = { id: "pouch", type: "btn", label: "Pochette: prendi" };
      B.controls.push(m);
    });
  }
  // cartello del prezzo sul vetro, rotolo, calcolatrice: come nella cassa del Crazy Dance
  {
    B.priceC = canvas(512, 300);
    B.priceT = new THREE.CanvasTexture(B.priceC);
    B.priceT.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.27),
      new THREE.MeshStandardMaterial({
        map: B.priceT,
        roughness: 0.5,
        side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveMap: B.priceT,
        emissiveIntensity: 0.25,
      }),
    );
    m.position.set(0.86, 1.74, 1.318);
    g.add(m);
    let last = "";
    B.drawPrice = (v, promo) => {
      const k = v + "|" + promo;
      if (k === last) return;
      last = k;
      const q = B.priceC.getContext("2d");
      q.fillStyle = promo ? "#c01818" : "#f4e23a";
      q.fillRect(0, 0, 512, 300);
      q.strokeStyle = "#101010";
      q.lineWidth = 14;
      q.strokeRect(10, 10, 492, 280);
      q.fillStyle = promo ? "#fff" : "#b01010";
      q.textAlign = "center";
      q.font = '900 60px "Arial Black",Arial';
      q.fillText(promo ? "PROMOZIONE" : "1 GIRO", 256, 88, 460);
      q.font = '900 130px "Arial Black",Arial';
      q.fillText("€ " + v.toFixed(2).replace(".", ","), 256, 220, 460);
      q.font = "bold 34px Arial";
      q.fillText("BIGLIETTO PER PERSONA", 256, 272, 460);
      B.priceT.needsUpdate = true;
    };
    B.drawPrice(3, false);
    g.add(
      mesh([rbox(0.1, 0.03, 0.16, 0.008, 0.72, 0.785, 1.06, 0, 0.2), rbox(0.26, 0.12, 0.2, 0.03, -1.15, 0.83, 1.12)], M.black),
      mesh([cyl(0.05, 0.05, 0.22, 26, 1.22, 0.88, 1.14)], std({ color: 0xe8e8e4, roughness: 0.95 })),
    );
  }
  /* ---------- QUADRO: cassetta alta col touch, cassetta bassa coi pulsanti ---------- */
  const C = new THREE.Group();
  C.position.set(-0.78, 0.77, -0.5);
  C.rotation.y = 0.5;
  g.add(C);
  const boxM = std({ color: 0xb9bbbd, roughness: 0.42, metalness: 0.55 }),
    frM = std({ color: 0x1a1b1d, roughness: 0.6 });
  const U = (B.panel = new THREE.Group());
  U.position.set(0, 0.3, -0.1);
  U.rotation.x = -0.28;
  C.add(U);
  U.add(
    mesh([rbox(0.56, 0.42, 0.12, 0.015, 0, 0, -0.062)], boxM),
    mesh(
      [
        box(0.52, 0.003, 0.002, 0, 0.19, 0.001),
        box(0.52, 0.003, 0.002, 0, -0.19, 0.001),
        box(0.003, 0.38, 0.002, -0.26, 0, 0.001),
        box(0.003, 0.38, 0.002, 0.26, 0, 0.001),
      ],
      frM,
      false,
    ),
  );
  const crn = [];
  for (const x of [-0.27, 0.27]) for (const y of [-0.2, 0.2]) crn.push(rbox(0.03, 0.03, 0.125, 0.008, x, y, -0.06));
  U.add(mesh(crn, M.alu));
  U.add(
    mesh([rbox(0.335, 0.245, 0.012, 0.004, -0.085, 0.045, 0.004)], std({ color: 0xa8a6a4, roughness: 0.5 })),
    mesh([box(0.245, 0.175, 0.003, -0.085, 0.035, 0.011)], std({ color: 0x3c5560, roughness: 0.5 })),
  );
  const lbl = (w, h, txt, x, y, o = {}) => {
    const t = textTex(o.px || 320, Math.round(((o.px || 320) * h) / w), (q, cw, ch) => {
      q.fillStyle = o.bg || "#d9d6d0";
      q.fillRect(0, 0, cw, ch);
      q.fillStyle = o.c || "#1c1c1e";
      q.textAlign = "center";
      q.textBaseline = "middle";
      const ls = txt.split("\n"),
        fs = o.fs || ch / (ls.length + 0.6);
      q.font = `bold ${fs}px Arial`;
      ls.forEach((l, i) => q.fillText(l, cw / 2, ch / 2 + (i - (ls.length - 1) / 2) * fs * 1.1, cw - 12));
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.5 }));
    m.position.set(x, y, o.z || (o.p === B.low ? 0.0046 : 0.0015));
    (o.p || U).add(m);
    return m;
  };
  lbl(0.05, 0.014, "SIEMENS", -0.215, 0.15, { bg: "#1a8a8a", c: "#fff", z: 0.0112 });
  lbl(0.1, 0.014, "SIMATIC PANEL", -0.02, 0.15, { bg: "#a8a6a4", z: 0.0112 });
  B.screenTex = new THREE.CanvasTexture(screen.canvas);
  B.screenTex.colorSpace = THREE.SRGBColorSpace;
  B.screenTex.anisotropy = 16;
  B.screenMat = new THREE.MeshBasicMaterial({ map: B.screenTex });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.154), B.screenMat);
  sc.position.set(-0.085, 0.035, 0.0135);
  U.add(sc);
  sc.userData.ctl = { id: "screen", type: "screen", label: "" };
  B.controls.push(sc);
  B.screenMesh = sc;
  // emergenza, consenso operatore, apertura maniglioni
  const P3 = (x, y, p = U) => {
    const q = new THREE.Group();
    q.position.set(x, y, 0);
    q.rotation.x = Math.PI / 2;
    p.add(q);
    return q;
  }; // y del gruppo = fuori dal pannello
  {
    const q = P3(0.185, 0.12);
    q.add(
      mesh([cyl(0.052, 0.052, 0.004, 40, 0, 0.002, 0)], M.yellowPaint),
      mesh([cyl(0.018, 0.02, 0.02, 24, 0, 0.012, 0)], M.chrome),
    );
    const k = new THREE.Group(),
      rm = phys({ color: 0xb01010, roughness: 0.35, clearcoat: 0.6, emissive: 0xff1010, emissiveIntensity: 0 });
    k.add(
      mesh(
        [
          cyl(0.036, 0.032, 0.022, 36, 0, 0.034, 0),
          xf(new THREE.SphereGeometry(0.036, 28, 8, 0, 6.3, 0, 1.2), 0, 0.04, 0, 0, 0, 0, 1, 0.35, 1),
        ],
        rm,
      ),
    );
    q.add(k);
    B.emMat = rm;
    reg(q, (ctl.emerg = { id: "emerg", type: "latch", label: "EMERGENZA", on: false, knob: k }));
    lbl(0.085, 0.014, "EMERGENZA", 0.185, 0.186, { bg: "#e8b81a" });
  }
  const selector = (x, y, id, label, txt) => {
    lbl(0.075, 0.03, txt, x, y + 0.058, { fs: 40 });
    const q = P3(x, y);
    q.add(mesh([cyl(0.024, 0.026, 0.014, 32, 0, 0.007, 0)], M.chrome));
    const k = new THREE.Group();
    k.add(
      mesh([cyl(0.02, 0.02, 0.016, 28, 0, 0.012, 0), rbox(0.013, 0.018, 0.046, 0.003, 0, 0.026, 0)], M.black),
      mesh([box(0.003, 0.001, 0.016, 0, 0.036, -0.014)], M.sheetWhite, false),
    );
    q.add(k);
    reg(q, (ctl[id] = { id, type: "sel", label, on: false, knob: k, anim: 0 }));
  };
  selector(0.185, -0.005, "gen", "CONSENSO OPERATORE SA3", "Consenso\nOperatore SA3");
  selector(0.185, -0.13, "apri", "APERTURA MANIGLIONI SB9", "Apertura\nManiglioni SB9");
  // levetta dei 4+4 fari LED sotto allo schermetto
  {
    lbl(0.1, 0.022, "FARI LED", -0.085, -0.118, { fs: 46 });
    const q = P3(-0.085, -0.16);
    q.add(
      mesh(
        [
          cyl(0.0155, 0.0155, 0.004, 6, 0, 0.003, 0),
          cyl(0.01, 0.011, 0.012, 20, 0, 0.008, 0),
          xf(new THREE.TorusGeometry(0.011, 0.0026, 8, 20), 0, 0.01, 0, Math.PI / 2),
        ],
        M.chrome,
      ),
    );
    const k = new THREE.Group();
    k.position.y = 0.011;
    k.add(
      mesh([cyl(0.0062, 0.0036, 0.036, 16, 0, 0.018, 0), xf(new THREE.SphereGeometry(0.0064, 14, 10), 0, 0.036, 0)], M.chrome),
    );
    q.add(k);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.y = 0.03;
    q.add(h);
    reg(q, (ctl.led = { id: "led", type: "tog", label: "FARI LED (4 per lato)", on: false, knob: k, anim: 0 }));
  }
  // schermetto dei Fun-Led accanto al quadro
  {
    const q = (B.flG = new THREE.Group());
    q.position.set(-1.2, 0.8, -0.27);
    q.rotation.y = 1.0;
    g.add(q);
    const T = new THREE.Group();
    T.position.y = 0.15;
    T.rotation.x = -0.3;
    q.add(T);
    T.add(mesh([rbox(0.37, 0.245, 0.022, 0.006, 0, 0, -0.013)], M.blackGloss));
    q.add(mesh([rbox(0.2, 0.012, 0.14, 0.004, 0, -0.02, -0.02), beam([0, -0.02, -0.03], [0, 0.13, -0.04], 0.03)], M.black));
    B.flTex = new THREE.CanvasTexture(FL.canvas);
    B.flTex.colorSpace = THREE.SRGBColorSpace;
    B.flTex.anisotropy = 16;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, (0.34 * 614) / 1024), new THREE.MeshBasicMaterial({ map: B.flTex }));
    T.add(m);
    m.position.z = 0.0005;
    m.userData.ctl = { id: "fl", type: "screen", label: "" };
    B.controls.push(m);
    B.flMesh = m;
  }
  // pulsante SGANCIO VETTURE sotto allo schermo: in manuale sgancia e reinserisce i freni delle gondole (Y); acceso = libere
  {
    const x = 0.04,
      y = -0.16;
    lbl(0.1, 0.022, "SGANCIO VETTURE", x, -0.118, { fs: 40 });
    const q = P3(x, y);
    q.add(mesh([cyl(0.024, 0.025, 0.01, 36, 0, 0.005, 0)], M.chrome));
    const k = new THREE.Group(),
      m = new THREE.MeshStandardMaterial({ color: 0x1a50c8, emissive: 0x1a50c8, emissiveIntensity: 0.05, roughness: 0.4 });
    k.add(mesh([cyl(0.019, 0.019, 0.012, 32, 0, 0.014, 0)], m));
    q.add(k);
    reg(
      q,
      (ctl.sgancio = { id: "sgancio", type: "mom", label: "SGANCIO VETTURE SB10 (freni gondole)", on: false, knob: k, mat: m }),
    );
  }
  // cassetta bassa
  const Lw = (B.low = new THREE.Group());
  Lw.position.set(0, 0.055, 0.1);
  Lw.rotation.x = -1.05;
  C.add(Lw);
  Lw.add(
    mesh([rbox(0.56, 0.24, 0.11, 0.012, 0, 0, -0.057)], boxM),
    mesh(
      [
        box(0.53, 0.003, 0.002, 0, 0.108, 0.001),
        box(0.53, 0.003, 0.002, 0, -0.108, 0.001),
        box(0.003, 0.216, 0.002, -0.265, 0, 0.001),
        box(0.003, 0.216, 0.002, 0.225, 0, 0.001),
      ],
      frM,
      false,
    ),
    mesh([rbox(0.045, 0.235, 0.012, 0.004, 0.25, 0, 0.003)], M.alu),
  );
  {
    const cr = [];
    for (const x of [-0.27, 0.22])
      for (const y of [-0.1, 0.1]) cr.push(cyl(0.006, 0.006, 0.004, 12, x + 0.015, y, 0.002, Math.PI / 2));
    Lw.add(mesh(cr, M.black));
  }
  const bE = (c, e = 0.05) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.4 });
  const btn = (x, y, id, label, txt, c, face) => {
    lbl(0.062, 0.026, txt, x, y + 0.04, { p: Lw, fs: 34 });
    Lw.add(mesh([rbox(0.066, 0.088, 0.004, 0.003, x, y + 0.012, 0.001)], frM));
    const q = P3(x, y - 0.006, Lw);
    q.add(mesh([cyl(0.026, 0.027, 0.01, 36, 0, 0.007, 0)], M.chrome));
    const k = new THREE.Group(),
      m = bE(c);
    k.add(mesh([cyl(0.0205, 0.0205, 0.012, 32, 0, 0.015, 0)], m));
    if (face) {
      const t = textTex(128, 128, (q2) => {
        q2.fillStyle = face[1];
        q2.fillRect(0, 0, 128, 128);
        q2.fillStyle = face[2];
        q2.font = "bold 44px Arial";
        q2.textAlign = "center";
        q2.textBaseline = "middle";
        q2.fillText(face[0], 64, 66, 108);
      });
      const o = new THREE.Mesh(new THREE.CircleGeometry(0.018, 28), std({ map: t, roughness: 0.5 }));
      o.rotation.x = -Math.PI / 2;
      o.position.y = 0.0215;
      k.add(o);
    }
    q.add(k);
    if (id) reg(q, (ctl[id] = { id, type: "mom", label, on: false, knob: k, mat: m }));
    return { q, k, m };
  };
  {
    const m = (B.hl2 = bE(0x18c040, 0.05));
    const x = -0.205,
      y = 0.055;
    lbl(0.062, 0.026, "Abilitazione\nMarcia HL2", x, y + 0.04, { p: Lw, fs: 34 });
    Lw.add(mesh([rbox(0.066, 0.088, 0.004, 0.003, x, y + 0.012, 0.001)], frM));
    const q = P3(x, y - 0.006, Lw);
    q.add(
      mesh([cyl(0.026, 0.027, 0.01, 36, 0, 0.007, 0)], M.chrome),
      mesh(
        [
          cyl(0.021, 0.021, 0.014, 32, 0, 0.014, 0),
          xf(new THREE.SphereGeometry(0.021, 26, 8, 0, 6.3, 0, 1.4), 0, 0.018, 0, 0, 0, 0, 1, 0.4, 1),
        ],
        m,
      ),
    );
    reg(q, { id: "hl2", type: "lamp", label: "Spia MARCIA HL2" });
  }
  btn(-0.085, 0.055, "start", "START SB1: programma automatico", "Start\nSB1", 0x1c8a5a);
  btn(-0.085, -0.062, "stop", "STOP SB2: ferma il giro", "Stop\nSB2", 0xc01420);
  btn(0.165, 0.055, "su", "SALITA PEDANA", "Salita Pedana\nSB4", 0xd8d8d4, ["UP", "#dcdcd8", "#222"]);
  btn(0.165, -0.062, "giu", "DISCESA PEDANA", "Discesa Pedana\nSB3", 0x151517, ["DOWN", "#151517", "#e8e8e8"]);
  // girella: direzione e velocita'
  {
    const x = 0.04,
      dirP = P3(x, 0.05, Lw);
    lbl(0.062, 0.026, "Direzione\nGirella", x, 0.095, { p: Lw, fs: 34 });
    Lw.add(mesh([rbox(0.066, 0.088, 0.004, 0.003, x, 0.067, 0.001)], frM));
    dirP.add(mesh([cyl(0.024, 0.026, 0.014, 32, 0, 0.007, 0)], M.chrome));
    const k = new THREE.Group();
    k.add(
      mesh([cyl(0.02, 0.02, 0.016, 28, 0, 0.012, 0), rbox(0.013, 0.018, 0.046, 0.003, 0, 0.026, 0)], M.black),
      mesh([box(0.003, 0.001, 0.016, 0, 0.036, -0.014)], M.sheetWhite, false),
    );
    dirP.add(k);
    reg(dirP, (ctl.dirG = { id: "dirG", type: "sel", label: "DIREZIONE GIRELLA", on: false, knob: k, anim: 0 }));
    const q = P3(x, -0.072, Lw),
      t = textTex(256, 256, (g2) => {
        g2.fillStyle = "#8d8f91";
        g2.fillRect(0, 0, 256, 256);
        g2.strokeStyle = g2.fillStyle = "#1c1c1e";
        g2.font = "bold 26px Arial";
        g2.textAlign = "center";
        g2.textBaseline = "middle";
        for (let n = 0; n <= 12; n++) {
          const a = -Math.PI / 2 + ((-135 + n * 22.5) * Math.PI) / 180;
          g2.lineWidth = 4;
          g2.beginPath();
          g2.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
          g2.lineTo(128 + Math.cos(a) * 78, 128 + Math.sin(a) * 78);
          g2.stroke();
          g2.fillText(n, 128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
        }
      }),
      f = new THREE.Mesh(new THREE.CircleGeometry(0.039, 40), std({ map: t, roughness: 0.5 }));
    f.rotation.x = -Math.PI / 2;
    f.position.y = 0.0022;
    q.add(f);
    lbl(0.062, 0.014, "Vel. Girella", x, -0.016, { p: Lw, fs: 40 });
    const k2 = new THREE.Group();
    k2.add(
      mesh([cyl(0.021, 0.024, 0.026, 30, 0, 0.015, 0)], M.black),
      mesh([box(0.003, 0.001, 0.02, 0, 0.0285, -0.011)], M.sheetWhite, false),
    );
    q.add(k2);
    reg(q, (ctl.velG = { id: "velG", type: "pot", label: "VELOCITÀ GIRELLA", v: 6, max: 12, knob: k2 }));
  }
  {
    const x = -0.205,
      y = -0.062;
    lbl(0.062, 0.026, "Movimentazione\nBiella SC1", x, y + 0.04, { p: Lw, fs: 34 });
    Lw.add(mesh([rbox(0.066, 0.088, 0.004, 0.003, x, y + 0.012, 0.001)], frM));
    const q = P3(x, y - 0.006, Lw);
    q.add(mesh([cyl(0.026, 0.027, 0.01, 36, 0, 0.006, 0)], M.chrome));
    const k = new THREE.Group();
    const gom = [];
    for (let i = 0; i < 5; i++) gom.push(cyl(0.022 - i * 0.0034, 0.024 - i * 0.0034, 0.008, 24, 0, 0.014 + i * 0.007, 0));
    k.add(
      mesh(gom, M.rubber),
      mesh([cyl(0.005, 0.006, 0.05, 14, 0, 0.07, 0)], M.chrome),
      mesh([cyl(0.009, 0.007, 0.03, 18, 0, 0.1, 0)], M.black),
    );
    q.add(k);
    reg(q, (ctl.leva = { id: "leva", type: "joy", label: "LEVETTA BIELLA SC1: avanti / indietro", v: 0, knob: k }));
  }
  /* ---------- console DENON DJ (la stessa del Crazy Dance) sul banco di lato, girata verso il quadro ---------- */
  {
    Object.assign(ctl, buildDenon(B, g, { x: -1.18, y: 0.77, z: 0.4, ry: Math.PI / 2 }));
    col(-1.18, -0.12, -1.18, 0.92, 0.31, 1.0);
    // microfono vintage appeso sopra il quadro, come al Crazy Dance
    vintageMic(g, -0.66, 1.6, -0.42, H, ctl.mic.mat);
    B.micLed = ctl.mic.mat;
  }
  for (const [l, m] of [
    [wh, M.sheetWhite],
    [alu, M.alu],
    [pan, std({ color: 0x9a1c2c, roughness: 0.6 })],
    [fl, M.floorCarpet],
    [inox, M.inox],
    [blk, M.black],
  ])
    if (l.length) g.add(mesh(l, m));
  const gm = mesh(glass, M.glass, false);
  gm.renderOrder = 5;
  g.add(gm);
  // luce interna
  B.redMat = new THREE.MeshBasicMaterial({ color: 0x101010 });
  g.add(new THREE.Mesh(merge([box(1.2, 0.03, 0.08, 0, H - 0.02, 0.55), box(0.08, 0.03, 0.5, 0.85, H - 0.02, -0.3)]), B.redMat));
  B.red1 = new THREE.PointLight(0xffe8c8, 0, 5, 1.6);
  B.red1.position.set(0, 2.05, 0.5);
  B.red2 = new THREE.PointLight(0xffe8c8, 0, 5, 1.6);
  B.red2.position.set(0.85, 2.0, -0.35);
  g.add(B.red1, B.red2);
  B.scrL = new THREE.PointLight(0xffc060, 0, 1.4, 2);
  B.scrL.position.set(-0.86, 1.15, -0.35);
  g.add(B.scrL);
  B.neonMat = new THREE.MeshBasicMaterial();
  B.sofa = B.seat;
  B.animate = (dt, S, audio) => {
    if (B.drawJogs) B.drawJogs(dt, S, !!(audio && audio.playing));
    for (const c of Object.values(ctl)) {
      if (c.type === "tog") {
        c.anim += clamp((c.on ? 1 : 0) - c.anim, -dt * 9, dt * 9);
        c.knob.rotation.x = lerp(0.42, -0.42, c.anim);
      } else if (c.type === "sel") {
        c.anim += clamp((c.on ? 1 : 0) - c.anim, -dt * 8, dt * 8);
        c.knob.rotation.y = lerp(0.75, -0.75, c.anim);
      } else if (c.type === "pot") c.knob.rotation.y = (-(-135 + (c.v / c.max) * 270) * Math.PI) / 180;
      else if (c.type === "fader") c.knob.position.z = lerp(0.13, 0.01, c.v / c.max);
      else if (c.type === "mic") c.mat.emissiveIntensity = c.on ? 2.2 : 0.1;
      else if (c.type === "latch") c.knob.position.y = c.on ? -0.008 : 0;
      else if (c.type === "mom") {
        c.t = Math.max(0, (c.t || 0) - dt);
        c.knob.position.y = c.t > 0 ? -0.005 : 0;
        c.mat.emissiveIntensity = c.lit ? 1.6 : 0.05;
      } else if (c.type === "joy") c.knob.rotation.x = lerp(c.knob.rotation.x, c.v * -0.45, 1 - Math.exp(-dt * 14));
    }
    B.pil.position.y += clamp((B.pilT > 0 ? 0.34 : 0) - B.pil.position.y, -dt * 0.8, dt * 0.8);
    B.extK += clamp(B.extT - B.extK, -dt * 0.4, dt * 0.4);
    B.extPose();
    door.rotation.y += clamp(B.doorOpen * -1.7 - door.rotation.y, -dt * 2.6, dt * 2.6);
    B.doorCol.off = door.rotation.y < -0.7;
    dr.position.z += clamp(1.06 - B.drawerOpen * 0.26 - dr.position.z, -dt * 0.9, dt * 0.9);
    td.position.z += clamp(1.06 - B.tkOpen * 0.26 - td.position.z, -dt * 0.9, dt * 0.9);
    sash.position.y += clamp(B.sashT * 0.2 - sash.position.y, -dt * 0.5, dt * 0.5);
    B.tkT = Math.max(0, B.tkT - dt);
    B.saleTk.visible = B.tkT > 0;
    if (Math.abs(B.shutT - B.shut) > 1e-4) {
      B.shut += clamp(B.shutT - B.shut, -dt * 0.17, dt * 0.17);
      B.drawShut();
    }
  };
  // fianco sinistro: parete, oppure finestrone quando la cassa e' girata (cosi' si vede la giostra)
  {
    const w = (B.wallW = mesh([box(0.05, 1.03, 1.3, -1.5, 1.425, 0.65)], M.sheetWhite)),
      q = (B.wallG = new THREE.Group()),
      gl = mesh([box(0.012, 0.98, 1.2, -1.5, 1.425, 0.65)], M.glass, false);
    gl.renderOrder = 5;
    q.add(
      gl,
      mesh(
        [
          rbox(0.06, 0.05, 1.28, 0.006, -1.5, 0.94, 0.65),
          rbox(0.06, 0.05, 1.28, 0.006, -1.5, 1.92, 0.65),
          rbox(0.06, 1.0, 0.05, 0.006, -1.5, 1.43, 0.65),
          rbox(0.06, 1.0, 0.05, 0.006, -1.5, 1.43, 0.03),
        ],
        M.alu,
      ),
    );
    q.visible = false;
    g.add(w, q);
  }
  B.extPose = () => {
    const k = B.extK,
      d = 0.62 * (1 - k);
    B.ext.position.z = d;
    B.backCol.L[1] = B.backCol.L[3] = -1.28 + d;
    B.rackCol.L[1] = B.rackCol.L[3] = -1.03 + d;
    colW(B.backCol);
    colW(B.rackCol);
    B.backZ = -1.24 + d;
  };
  // due posti: normale (sportello verso il pubblico) o girata (sportello verso la passerella)
  B.SPOTS = [
    [8.5, 7.55, 0],
    [6.3, 9.45, -Math.PI / 2],
  ];
  B.rot = 0;
  B.place = (r) => {
    B.rot = r ? 1 : 0;
    B.wallW.visible = !r;
    B.wallG.visible = !!r;
    const p = B.SPOTS[B.rot];
    BOOTH.x = p[0];
    BOOTH.z = p[1];
    BOOTH.ry = p[2];
    B.cols.forEach(colW);
    const q = BOOTH.w(0, 0.46);
    B.seat.set(q[0], BOOTH.y, q[1]);
    for (const o of [B.group, B.base]) {
      o.position.copy(BOOTH);
      o.rotation.set(0, BOOTH.ry, 0);
    }
  };
  B.bar = buildDrawbar(base);
  B.bar.visible = false;
  B.drawMeter = () => {};
  return B;
}
