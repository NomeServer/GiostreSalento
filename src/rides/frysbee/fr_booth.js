import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, tube, merge, mesh, xf, lerp, clamp, canvas, std, phys } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { buildDenon, vintageMic } from "../../engine/denon.js";
import { BOOTH_FR as BOOTH_DEF, TICK, CAS } from "./fr_kit.js";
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
                35: "Dondolio 35°",
                rallenta: "Rallenta",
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
// opt.booth: posto della cassa (BOOTH_FS o quello del Kamikaze); opt.kz: quadro del Kamikaze (disegno: strumenti, direzione, freno, acceleratore)
/* CASSA DEL FRYSBEE (dalla cassa del Kamikaze, girata: quadro verso la giostra, sportello verso la fine, scritta F.lli Marsico)
   CASSA DEL KAMIKAZE (foto 5, 6, 10): scatola bianca in alluminio senza ruote, su gambe (rialzata, si vede sopra le gondole),
   davanti la vetrata/sportello verso la giostra con la serranda, sotto il pannello a lampadine, sul bordo del tetto la fila di
   lampadine rosse. Dentro: banco con mixer, lettori, centralina luci e microfono; il quadro rosso col disegno sul banco davanti.
   (Funzionamento preso dalla cassa del Free Style: sportello, cassetti, sgabello, serrande, console.) */
export function buildBoothKM(scene, screen, S0, FL, opt = {}) {
  const BOOTH = opt.booth || BOOTH_DEF,
    KZ = true;
  let pbG = null;
  const B = { controls: [], group: new THREE.Group(), leds: [], wins: [], ctl: {}, boothRef: BOOTH },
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
  // (lato verso la giostra: nessuna porta, li' c'e' un finestrone unico)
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
    [1.5, -1.3],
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
    E.visible = false;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.95, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0.85, 1.0, -0.79);
    E.add(hit);
    hit.userData.ctl = { id: "rack", type: "btn", label: "Rack: PLC, inverter, morsettiere, UPS" };
    B.controls.push(hit);
    // pulsante per estendere o rientrare il vano
    const pb = (pbG = new THREE.Group());
    pb.position.set(1.465, 1.15, -0.16);
    g.add(pb);
    pb.visible = false;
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
  // cassa a scatola: parete sinistra e di fondo piene
  wh.push(box(0.05, H, 2.6, -1.5, H / 2, 0), box(3.0, H, 0.05, 0, H / 2, -1.3), box(0.05, H, 0.7, 1.5, H / 2, -0.95));
  for (const [x, z] of [
    [-1.5, -1.3],
    [1.5, -1.3],
  ])
    alu.push(rbox(0.07, H, 0.07, 0.02, x, H / 2, z));
  fl.push(box(3.0, 0.06, 2.6, 0, -0.035, 0));
  // tetto piatto, cassonetto della serranda, fila di lampadine rosse sul bordo (foto 10)
  wh.push(box(3.12, 0.08, 2.72, 0, H + 0.03, 0));
  alu.push(rbox(3.14, 0.05, 0.05, 0.01, 0, H + 0.07, 1.36), rbox(3.14, 0.05, 0.05, 0.01, 0, H + 0.07, -1.36), rbox(0.05, 0.05, 2.74, 0.01, 1.56, H + 0.07, 0), rbox(0.05, 0.05, 2.74, 0.01, -1.56, H + 0.07, 0));
  wh.push(box(2.6, 0.2, 0.18, 0, H - 0.11, 1.4));
  B.bulbM = new THREE.MeshBasicMaterial({ color: 0x5a5040 });
  B.redBulbM = new THREE.MeshBasicMaterial({ color: 0x6a1008 });
  {
    const rb = [];
    for (let k = 0; k <= 16; k++) for (const z of [1.37, -1.37]) rb.push(xf(new THREE.SphereGeometry(0.045, 12, 8, 0, 6.3, 0, 1.6), -1.52 + k * 0.19, H + 0.1, z));
    for (let k = 1; k < 14; k++) for (const x of [1.57, -1.57]) rb.push(xf(new THREE.SphereGeometry(0.045, 12, 8, 0, 6.3, 0, 1.6), x, H + 0.1, -1.3 + k * 0.2));
    g.add(new THREE.Mesh(merge(rb), B.redBulbM));
  }
  // pannello a lampadine sotto lo sportello
  const dots = textTex(1024, 256, (q) => {
    q.fillStyle = "#121214";
    q.fillRect(0, 0, 1024, 256);
    q.strokeStyle = "#9aa0a6";
    q.lineWidth = 10;
    q.strokeRect(6, 6, 1012, 244);
  });
  B.signMat = new THREE.MeshBasicMaterial({ map: dots, color: 0x888888 });
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.55), B.signMat);
    o.position.set(0, 0.42, 1.334);
    g.add(o);
    pan.push(rbox(2.45, 0.05, 0.05, 0.01, 0, 0.72, 1.34), rbox(2.45, 0.05, 0.05, 0.01, 0, 0.12, 1.34), rbox(0.05, 0.62, 0.05, 0.01, -1.2, 0.42, 1.34), rbox(0.05, 0.62, 0.05, 0.01, 1.2, 0.42, 1.34));
    // le lampadine disegnano una K e delle onde, come nella foto
    const lb = [],
      bit = (x, y) => lb.push(xf(new THREE.SphereGeometry(0.026, 10, 6), x, y, 1.346));
    for (let i = 0; i < 26; i++) for (let j = 0; j < 5; j++) if ((i * 7 + j * 3) % 4 !== 0 || (i > 9 && i < 15)) bit(-1.08 + i * 0.087, 0.22 + j * 0.1);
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
    q.visible = false; // (tolto: accanto alla porta non c'e'; i biglietti si danno dal finestrone lato guida)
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
  }
  // serrande automatiche (sportello e vano a vetri)
  for (const w of [
    { x: 0, z: 1.335, w: 2.46, ry: 0, top: 1.96, h: 1.0 },
    { x: 1.545, z: 0, w: 2.42, ry: Math.PI / 2, top: H - 0.19, h: H - 0.19 - 0.94 }, // finestrone verso la giostra
  ])
    B.wins.push(w);
  alu.push(box(0.2, 0.2, 2.56, 1.6, H - 0.1, 0)); // cassonetto della serranda del finestrone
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
        mesh([cyl(0.18, 0.18, 0.07, 32, x, 0.78, z), cyl(0.19, 0.17, 0.03, 32, x, 0.75, z)], M.leather),
        mesh(
          [
            cyl(0.03, 0.03, 0.68, 16, x, 0.41, z),
            xf(new THREE.TorusGeometry(0.15, 0.012, 8, 32), x, 0.36, z, Math.PI / 2), // poggiapiedi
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
    B.stoolEye = 1.42; // sgabello alto: il bancone dei biglietti e' alto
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
      q.fillText("KAMIKAZE", 128, 56);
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
  g.add(mesh([cyl(0.055, 0.055, 0.05, 28, -0.05, 0.795, 1.12), cyl(0.055, 0.055, 0.05, 28, 0.08, 0.795, 1.15)], tkM));
  B.tkPile = mesh([rbox(0.09, 0.03, 0.05, 0.004, 0.25, 0.785, 1.0)], tkM);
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
      mesh([rbox(0.1, 0.03, 0.16, 0.008, 0.38, 0.785, 1.1, 0, 0.2), rbox(0.26, 0.12, 0.2, 0.03, -1.15, 0.83, 1.12)], M.black),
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
    q.position.set(-1.2, 0.8, -0.13);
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
  /* ---------- QUADRO DEL KAMIKAZE (disegno foto 31): in alto voltmetro L1 L2 L3 Hz e amperometro; sotto direzione,
     freno, acceleratore e lo schermetto Fun-Led nello spazio libero vicino alla direzione ---------- */
  if (KZ) {
    const under = (o, g) => {
      for (let q = o; q; q = q.parent) if (q === g) return true;
      return false;
    };
    for (let i = B.controls.length - 1; i >= 0; i--) if (under(B.controls[i], C) || under(B.controls[i], B.flG)) B.controls.splice(i, 1);
    C.visible = false;
    B.flG.visible = false;
    // cassa del Kamikaze: senza ruote, su gambe alte (sta rialzata, si vede sopra le gondole), scaletta di lato fino a terra
    steps.visible = false;
    base.children.forEach((c) => {
      if (c === B.feet || c.material === M.rubber) c.visible = false;
    });
    {
      const H2 = BOOTH.y,
        lg = [],
        wd = [],
        tr = [];
      for (const x of [-1.3, 1.3])
        for (const z of [-1.2, 1.2]) {
          lg.push(box(0.1, H2 - 0.2, 0.1, x, -(H2 - 0.2) / 2 - 0.2, z));
          wd.push(rbox(0.4, 0.08, 0.34, 0.01, x, -H2 + 0.04, z));
        }
      for (const x of [-1.3, 1.3]) lg.push(beam([x, -0.25, -1.2], [x, -H2 + 0.15, 1.2], 0.05), beam([x, -0.25, 1.2], [x, -H2 + 0.15, -1.2], 0.05));
      // (gambe vere da ponteggio: vedi sotto)
      // (niente scaletta propria: la porta da' sulla pedana, in testa; davanti c'e' la pedana dei biglietti)
      void tr;
    }
    const kzRed = phys({ color: 0xc8161c, roughness: 0.38, clearcoat: 0.5 }); // cassetta rossa (foto 6)
    const KC = new THREE.Group();
    KC.position.set(1.16, 0.95, 0.36); // appoggiato sul davanzale del finestrone, verso la giostra (a destra della console)
    KC.rotation.set(0, -Math.PI / 2, 0);
    for (let i = B.controls.length - 1; i >= 0; i--) if (under(B.controls[i], B.ext) || !B.controls[i].visible || under(B.controls[i], pbG)) B.controls.splice(i, 1);
    B.rackCol.off = true;
    g.add(KC);
    // cassetta alta: i due strumenti, sotto emergenza, consenso, maniglioni, fari LED
    const KU = (B.panel = new THREE.Group());
    KU.position.set(0, 0.255, -0.093); // la parte rialzata (bassa), dietro al piano
    KU.rotation.x = -0.28;
    KC.add(KU);
    KU.add(mesh([rbox(0.56, 0.24, 0.12, 0.012, 0, 0, -0.062)], M.sheetWhite));
    // multimetro digitale L1 L2 L3 / Hz e ampere, sul lato destro della parte rialzata (come al Crazy Dance)
    {
      const mg = new THREE.Group();
      mg.position.set(0.185, 0, 0.0);
      KU.add(mg);
      mg.add(mesh([rbox(0.142, 0.165, 0.025, 0.006, 0, 0, 0.01)], M.black));
      const sc2 = new THREE.Mesh(new THREE.PlaneGeometry(0.134, 0.156), B.screenMat);
      sc2.position.z = 0.0235;
      mg.add(sc2);
      sc2.userData.ctl = { id: "screen", type: "screen", label: "" };
      B.controls.push(sc2);
      B.screenMesh = sc2;
    }
    {
      const q = P3(-0.19, -0.005, KU);
      q.add(mesh([cyl(0.045, 0.045, 0.004, 40, 0, 0.002, 0)], M.yellowPaint), mesh([cyl(0.016, 0.018, 0.02, 24, 0, 0.012, 0)], M.chrome));
      const k = new THREE.Group(),
        rm = phys({ color: 0xb01010, roughness: 0.35, clearcoat: 0.6, emissive: 0xff1010, emissiveIntensity: 0 });
      k.add(mesh([cyl(0.032, 0.028, 0.02, 36, 0, 0.032, 0), xf(new THREE.SphereGeometry(0.032, 28, 8, 0, 6.3, 0, 1.2), 0, 0.038, 0, 0, 0, 0, 1, 0.35, 1)], rm));
      q.add(k);
      B.emMat = rm;
      reg(q, (ctl.emerg = { id: "emerg", type: "latch", label: "EMERGENZA", on: false, knob: k }));
      lbl(0.08, 0.013, "EMERGENZA", -0.19, -0.088, { bg: "#e8b81a", p: KU });
    }
    const sel2 = (x, y, id, label, txt) => {
      lbl(0.075, 0.026, txt, x, y + 0.048, { fs: 38, p: KU });
      const q = P3(x, y, KU);
      q.add(mesh([cyl(0.022, 0.024, 0.012, 32, 0, 0.006, 0)], M.chrome));
      const k = new THREE.Group();
      k.add(mesh([cyl(0.018, 0.018, 0.014, 28, 0, 0.011, 0), rbox(0.012, 0.016, 0.042, 0.003, 0, 0.024, 0)], M.black), mesh([box(0.003, 0.001, 0.014, 0, 0.033, -0.013)], M.sheetWhite, false));
      q.add(k);
      reg(q, (ctl[id] = { id, type: "sel", label, on: false, knob: k, anim: 0 }));
    };
    sel2(-0.055, -0.04, "gen", "CONSENSO OPERATORE", "Consenso\nOperatore");
    sel2(0.06, -0.04, "apri", "APERTURA MANIGLIONI", "Apertura\nManiglioni");
    // sopra al quadro: barretta rossa con le due levette (impianto FUN-LED: aste, fari Fun-Led e luci dei braccetti; FARI LED bianchi)
    {
      const TB = new THREE.Group();
      TB.position.set(0, 0.135, -0.06);
      TB.rotation.x = -Math.PI / 2;
      KU.add(TB);
      TB.add(mesh([rbox(0.4, 0.13, 0.05, 0.01, 0, 0, -0.025)], M.sheetWhite), mesh([box(0.4, 0.012, 0.052, 0, -0.06, -0.025)], M.greenStripe));
      const tog = (x, id, label, txt, on) => {
        lbl(0.11, 0.022, txt, x, 0.045, { fs: 40, p: TB });
        const q = P3(x, -0.015, TB);
        q.add(mesh([cyl(0.0155, 0.0155, 0.004, 6, 0, 0.003, 0), cyl(0.01, 0.011, 0.012, 20, 0, 0.008, 0)], M.chrome));
        const k = new THREE.Group();
        k.position.y = 0.011;
        k.add(mesh([cyl(0.0062, 0.0036, 0.036, 16, 0, 0.018, 0), xf(new THREE.SphereGeometry(0.0064, 14, 10), 0, 0.036, 0)], M.chrome));
        q.add(k);
        const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
        h.position.y = 0.03;
        q.add(h);
        reg(q, (ctl[id] = { id, type: "tog", label, on, knob: k, anim: on ? 1 : 0 }));
      };
      tog(-0.1, "fun", "IMPIANTO FUN-LED (aste, fari Fun-Led, braccetti)", "FUN-LED", true);
      tog(0.1, "led", "FARI LED", "FARI LED", false);
    }
    // cassetta bassa: Fun-Led | direzione / freno | marcia | acceleratore
    const KL = (B.low = new THREE.Group());
    KL.position.set(0, 0.07, 0.12); // il piano sotto quasi piatto (come il Crazy Dance)
    KL.rotation.x = -1.3;
    KC.add(KL);
    KL.add(mesh([rbox(0.6, 0.36, 0.11, 0.012, 0, 0, -0.057)], M.sheetWhite));
    // fianchi rossi sagomati, frontalino bianco con la fascia verde, come il quadro del Crazy Dance
    {
      const at = (G, ly, lz) => {
        const r = G.rotation.x,
          c = Math.cos(r),
          n = Math.sin(r);
        return [G.position.z + ly * n + lz * c, G.position.y + ly * c - lz * n];
      };
      const pts = [at(KL, -0.18, 0.012), at(KL, 0.18, 0.012), at(KU, -0.12, 0.012), at(KU, 0.12, 0.012), at(KU, 0.12, -0.13)];
      const zf = pts[0][0],
        zb = pts[4][0];
      const sh = new THREE.Shape();
      [[zf + 0.02, 0], [pts[0][0] + 0.02, Math.max(0.02, pts[0][1])], ...pts.slice(1), [zb - 0.02, 0]].forEach((q2, i) => (i ? sh.lineTo(q2[0], q2[1]) : sh.moveTo(q2[0], q2[1])));
      sh.closePath();
      for (const sx of [-1, 1]) {
        const q = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
        q.rotateY(-Math.PI / 2);
        q.translate(sx > 0 ? 0.33 : -0.31, 0, 0);
        KC.add(mesh([q], M.redCheek));
      }
      const yf = Math.max(0.02, pts[0][1]);
      KC.add(mesh([box(0.62, yf + 0.01, 0.012, 0, yf / 2, zf + 0.012), box(0.62, 0.012, Math.abs(zb - zf), 0, 0.006, (zf + zb) / 2)], M.sheetWhite), mesh([box(0.62, 0.035, 0.004, 0, yf * 0.5, zf + 0.02)], M.greenStripe));
    }
    {
      KL.add(mesh([rbox(0.31, 0.19, 0.012, 0.004, -0.13, 0.07, 0.003)], M.blackGloss));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.29, (0.29 * 614) / 1024), new THREE.MeshBasicMaterial({ map: B.flTex }));
      m.position.set(-0.13, 0.07, 0.0102);
      KL.add(m);
      m.userData.ctl = { id: "fl", type: "screen", label: "" };
      B.controls.push(m);
      B.flMesh = m;
      lbl(0.12, 0.016, "FUN-LED", -0.13, -0.035, { fs: 40, p: KL });
    }
    {
      const x = 0.19,
        y = 0.075,
        q = P3(x, y, KL);
      lbl(0.09, 0.02, "DIREZIONE", x, y + 0.062, { p: KL, fs: 44 });
      lbl(0.026, 0.016, "◀", x - 0.045, y + 0.034, { p: KL, fs: 60 });
      lbl(0.026, 0.016, "▶", x + 0.045, y + 0.034, { p: KL, fs: 60 });
      q.add(mesh([cyl(0.03, 0.032, 0.014, 32, 0, 0.007, 0)], M.chrome));
      const k = new THREE.Group();
      k.add(mesh([cyl(0.026, 0.026, 0.016, 28, 0, 0.012, 0), rbox(0.016, 0.02, 0.06, 0.003, 0, 0.028, 0)], M.black), mesh([box(0.004, 0.001, 0.02, 0, 0.039, -0.018)], M.sheetWhite, false));
      q.add(k);
      reg(q, (ctl.dirG = { id: "dirG", type: "sel", label: "DIREZIONE (D)", on: false, knob: k, anim: 0 }));
    }
    {
      const x = -0.2,
        y = -0.115,
        q = P3(x, y, KL);
      lbl(0.07, 0.018, "FRENO", x, y + 0.058, { p: KL, fs: 44 });
      q.add(mesh([cyl(0.036, 0.037, 0.01, 36, 0, 0.006, 0)], M.chrome));
      const k = new THREE.Group(),
        m = bE(0xc01010, 0.08); // bottone rosso
      k.add(mesh([cyl(0.03, 0.03, 0.016, 32, 0, 0.016, 0), xf(new THREE.SphereGeometry(0.03, 24, 8, 0, 6.3, 0, 1.2), 0, 0.022, 0, 0, 0, 0, 1, 0.45, 1)], m));
      q.add(k);
      reg(q, (ctl.freno = { id: "freno", type: "mom", label: "FRENO (tieni premuto X o ↓)", on: false, knob: k, mat: m }));
    }
    {
      const m = (B.hl2 = bE(0x18c040, 0.05)),
        x = -0.05,
        y = -0.115,
        q = P3(x, y, KL);
      lbl(0.07, 0.018, "MARCIA", x, y + 0.05, { p: KL, fs: 44 });
      q.add(mesh([cyl(0.022, 0.023, 0.01, 32, 0, 0.006, 0)], M.chrome), mesh([cyl(0.017, 0.017, 0.012, 28, 0, 0.013, 0), xf(new THREE.SphereGeometry(0.017, 22, 8, 0, 6.3, 0, 1.4), 0, 0.016, 0, 0, 0, 0, 1, 0.4, 1)], m));
      reg(q, { id: "hl2", type: "lamp", label: "Spia MARCIA" });
    }
    {
      // ACCELERATORE: bottone rosso, come il freno; finche' lo tieni premuto il motore spinge nella direzione scelta
      const x = 0.17,
        y = -0.1,
        q = P3(x, y, KL);
      lbl(0.11, 0.018, "ACCELERATORE", x, y + 0.058, { p: KL, fs: 44 });
      q.add(mesh([cyl(0.036, 0.037, 0.01, 36, 0, 0.006, 0)], M.chrome));
      const k = new THREE.Group(),
        m = bE(0xc01010, 0.08);
      k.add(mesh([cyl(0.03, 0.03, 0.016, 32, 0, 0.016, 0), xf(new THREE.SphereGeometry(0.03, 24, 8, 0, 6.3, 0, 1.2), 0, 0.022, 0, 0, 0, 0, 1, 0.45, 1)], m));
      q.add(k);
      reg(q, (ctl.acc = { id: "acc", type: "mom", label: "ACCELERATORE (tieni premuto ↑)", on: false, knob: k, mat: m }));
      // (velocita' fissa: la vecchia manopola non c'e' piu', resta solo il valore per chi lo legge)
      ctl.velG = { id: "velG", type: "pot", label: "ACCELERATORE", v: 0, max: 10, knob: new THREE.Group() };
    }
  }
  /* ---------- console DENON DJ (la stessa del Crazy Dance) ---------- */
  {
    // sul bancone dei biglietti (alto, 0.95), sopra al cassetto dei soldi e a quello dei biglietti; guarda dentro la cassa
    // sul davanzale a sinistra del quadro, dritta verso chi guida (non sporge fuori dalla cassa)
    Object.assign(ctl, buildDenon(B, g, { x: 1.16, y: 0.95, z: -0.62, ry: -Math.PI / 2 }));
    // microfono vintage appeso sopra il quadro, come al Crazy Dance
    vintageMic(g, 1.3, 1.58, 0.36, H, ctl.mic.mat); // sopra il quadro comandi, basso come al Crazy Dance
    B.micLed = ctl.mic.mat;
  }
  /* ---------- CASSA DEL KAMIKAZE COM'E' NELLE FOTO (45, 56, 57, 26-28 e interno vecchie 05/06) ----------
     sistema locale: x -1.5..1.5, z -1.3..1.3, piano a 0; +z = verso la passerella dei biglietti e la giostra,
     -x = lato pubblico (serranda grande, vetrina di lampadine, insegna sul tetto), +x = porta con la scaletta. */
  {
    // via l'anello di lampadine rosse provvisorio: le lampadine ora stanno sulla fascia rossa del tetto
    for (const o of [...g.children]) if (o.isMesh && o.material === B.redBulbM) g.remove(o);
    const dWh = [],
      dAl = [],
      dRd = [],
      dBk = [],
      dGv = [],
      dIx = [],
      dCh = [],
      dGl = [],
      dWd = [],
      bR = [],
      bW = [],
      bY = [],
      redFascia = phys({ color: 0xb8121a, roughness: 0.42, clearcoat: 0.5 }),
      bulbG = (r) => new THREE.SphereGeometry(r, 12, 8),
      bulb = (arr, r, x, y, z) => arr.push(xf(bulbG(r), x, y, z));
    // pannelli sandwich: profili verticali di giunzione, zoccolo e angolari
    for (const z of [-0.65, 0, 0.65]) dAl.push(box(0.012, H - 0.06, 0.035, -1.53, H / 2, z));
    for (const x of [-0.75, 0, 0.75]) dAl.push(box(0.035, H - 0.06, 0.012, x, H / 2, -1.33));
    for (const z of [-0.6, 0.6]) dAl.push(box(0.012, 0.9, 0.035, 1.53, 0.47, z)); // lato giostra: giunzioni solo sotto il finestrone unico
    dAl.push(
      box(3.1, 0.06, 0.02, 0, 0.03, -1.335),
      box(3.1, 0.06, 0.02, 0, 0.03, 1.335),
      box(0.02, 0.06, 2.66, -1.535, 0.03, 0),
      box(0.02, 0.06, 2.66, 1.535, 0.03, 0),
    );
    for (const [x, z] of [
      [-1.53, -1.33],
      [-1.53, 1.33],
      [1.53, -1.33],
      [1.53, 1.33],
    ])
      dAl.push(box(0.07, H + 0.02, 0.07, x, H / 2, z));
    // tetto: sporto, fascia rossa con le lampadine rosse e bianche alternate (foto 45, 56)
    // tetto col lucernario sopra il quadro (per vedere il movimento della giostra): x 0.3..1.3, z -0.9..0.9
    const roof = (arr, w, h, d, y) => {
      const x0 = -w / 2,
        x1 = w / 2,
        z0 = -d / 2,
        z1 = d / 2;
      arr.push(box(0.3 - x0, h, d, (x0 + 0.3) / 2, y, 0), box(x1 - 1.3, h, d, (x1 + 1.3) / 2, y, 0), box(1.0, h, z1 - 0.9, 0.8, y, (z1 + 0.9) / 2), box(1.0, h, -0.9 - z0, 0.8, y, (z0 - 0.9) / 2));
    };
    roof(dWh, 3.36, 0.07, 2.96, H + 0.1);
    dGl.push(box(1.0, 0.01, 1.8, 0.8, H + 0.13, 0));
    dAl.push(box(1.04, 0.04, 0.04, 0.8, H + 0.14, 0.9), box(1.04, 0.04, 0.04, 0.8, H + 0.14, -0.9), box(0.04, 0.04, 1.84, 0.3, H + 0.14, 0), box(0.04, 0.04, 1.84, 1.3, H + 0.14, 0));
    dRd.push(box(3.4, 0.17, 0.03, 0, H + 0.05, 1.495), box(3.4, 0.17, 0.03, 0, H + 0.05, -1.495), box(0.03, 0.17, 3.0, 1.695, H + 0.05, 0), box(0.03, 0.17, 3.0, -1.695, H + 0.05, 0));
    // cornice del tetto a coppi rossi (foto 45): file di coppi sul bordo, le lampadine sotto in gronda
    for (let x = -1.64; x <= 1.65; x += 0.1) for (const z of [1.4, -1.4]) dRd.push(cyl(0.04, 0.046, 0.26, 8, x, H + 0.15, z, Math.PI / 2));
    for (let z = -1.3; z <= 1.31; z += 0.1) for (const x of [1.6, -1.6]) dRd.push(cyl(0.04, 0.046, 0.26, 8, x, H + 0.15, z, 0, 0, Math.PI / 2));
    let n = 0;
    for (let x = -1.6; x <= 1.61; x += 0.16, n++)
      for (const z of [1.525, -1.525]) bulb(n & 1 ? bW : bR, 0.038, x, H + 0.05, z);
    for (let z = -1.36; z <= 1.37; z += 0.16, n++) for (const x of [1.725, -1.725]) bulb(n & 1 ? bW : bR, 0.038, x, H + 0.05, z);
    // soffitto interno color legno scuro (vecchia foto 06)
    roof(dWd, 2.94, 0.012, 2.54, H - 0.012);
    // (sul lato sinistro ora c'e' la porta con la scala: serranda e vetrina di lampadine restano sul davanti, allo sportello)
    // INSEGNA "F.lli Marsico" (Frysbee): rossa, a led, accesa fissa; sul tetto, verso il pubblico (lato porta, -x locale)
    {
      const SW = 2.7,
        SH = 0.62,
        sg = new THREE.Group();
      sg.position.set(-1.62, H + 0.22 + SH / 2, 0.0);
      sg.rotation.y = -Math.PI / 2;
      g.add(sg);
      const face = textTex(1024, 236, (q, w, h) => {
        q.fillStyle = "#170404";
        q.fillRect(0, 0, w, h);
        q.font = 'italic 900 150px "Arial Black", Arial';
        q.textAlign = "center";
        q.textBaseline = "middle";
        q.shadowColor = "#ff2a1a";
        q.shadowBlur = 26;
        q.fillStyle = "#ff3a26";
        q.fillText("F.lli Marsico", w / 2, h / 2 + 6, w - 60);
        q.shadowBlur = 0;
        q.fillStyle = "#ffd0c8";
        q.font = 'italic 900 150px "Arial Black", Arial';
        q.globalAlpha = 0.35;
        q.fillText("F.lli Marsico", w / 2, h / 2 + 6, w - 60);
      });
      B.marsM = new THREE.MeshBasicMaterial({ map: face, color: 0x777777, toneMapped: false });
      const fp = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), B.marsM);
      fp.position.z = 0.03;
      sg.add(fp);
      sg.add(mesh([box(SW + 0.08, SH + 0.08, 0.05, 0, 0, 0)], M.black));
      const gv = [];
      for (const x of [-SW / 2 + 0.2, SW / 2 - 0.2]) gv.push(box(0.05, 0.35, 0.05, x, -SH / 2 - 0.15, -0.05));
      sg.add(mesh(gv, M.galv));
      B.chalFold = (f) => {
        sg.visible = f < 0.5;
      };
    }
    // SPECCHI per vedere la giostra dal lato guida: uno sul tetto (sporge in alto) e uno davanti, sullo spigolo verso la giostra
    {
      const mirM = std({ color: 0xdfe6ec, metalness: 1, roughness: 0.03, envMapIntensity: 1.6 }),
        eye = V(0.55, 1.55, 0.6),
        mirror = (pos, geo, arm) => {
          const o = new THREE.Group();
          o.position.copy(pos);
          o.quaternion.setFromUnitVectors(V(0, 0, 1), eye.clone().sub(pos).normalize());
          const fr = new THREE.Mesh(geo.frame, M.black),
            gl = new THREE.Mesh(geo.glass, mirM);
          gl.position.z = 0.012;
          o.add(fr, gl);
          g.add(o);
          dBk.push(rod(arm[0], arm[1], 0.018, 8), rod(arm[1], [pos.x, pos.y, pos.z], 0.015, 6));
        };
      mirror(V(1.86, H + 0.2, 1.62), { frame: rbox(0.56, 0.36, 0.03, 0.03), glass: new THREE.PlaneGeometry(0.5, 0.3) }, [[1.45, H + 0.04, 1.25], [1.76, H + 0.12, 1.5]]); // sotto l'insegna
      mirror(V(1.92, 1.86, 1.62), { frame: new THREE.CylinderGeometry(0.21, 0.21, 0.03, 32).rotateX(Math.PI / 2), glass: new THREE.CircleGeometry(0.19, 32) }, [[1.53, 1.92, 1.33], [1.78, 1.9, 1.5]]);
    }
    const sGv = [], // struttura sotto la cassa e scala: si montano con la cassa (in viaggio non ci sono)
      sWd = [],
      sCh = [];
    // STRUTTURA DI SOSTEGNO coi BINARI: la cassa sta all'altezza del rialzo dell'attacco e ci arriva scivolando sui binari
    // (travi sotto il pavimento con le ruotine), sotto il telaio zincato a cavalletto su tacchi e tavole
    {
      const H2 = BOOTH.y,
        rY = -0.075; // binari sotto il pavimento
      for (const z of [-0.95, 0.95]) {
        sGv.push(box(3.3, 0.06, 0.12, 0.05, rY - 0.06, z), box(3.3, 0.1, 0.03, 0.05, rY - 0.14, z), box(3.3, 0.04, 0.12, 0.05, rY - 0.21, z)); // putrella
        dBk.push(box(3.0, 0.05, 0.09, 0, -0.03, z)); // pattino sotto la cassa
        for (const x of [-1.2, -0.4, 0.4, 1.2]) dCh.push(cyl(0.035, 0.035, 0.05, 12, x, rY + 0.0, z, Math.PI / 2)); // ruotine
      }
      const yT = rY - 0.24;
      for (const x of [-1.3, 0, 1.3])
        for (const z of [-0.95, 0.95]) {
          sGv.push(box(0.12, H2 + yT - 0.12, 0.12, x, (yT - H2 + 0.12) / 2 + 0.0, z), box(0.3, 0.02, 0.3, x, -H2 + 0.13, z));
          sWd.push(box(0.4, 0.1, 0.34, x, -H2 + 0.05, z));
        }
      for (const z of [-0.95, 0.95]) sGv.push(rod([-1.3, -H2 + 0.2, z], [0, yT - 0.05, z], 0.03, 8), rod([0, -H2 + 0.2, z], [1.3, yT - 0.05, z], 0.03, 8), rod([-1.3, yT - 0.05, z], [0, -H2 + 0.2, z], 0.03, 8), rod([0, yT - 0.05, z], [1.3, -H2 + 0.2, z], 0.03, 8));
      for (const x of [-1.3, 1.3]) sGv.push(box(0.08, 0.08, 1.9, x, yT - 0.04, 0), rod([x, -H2 + 0.2, -0.95], [x, yT - 0.05, 0.95], 0.025, 8));
    }
    // PEDANA DEI BIGLIETTI davanti allo sportello (Frysbee): lamiera mandorlata su gambe, due gradini, ringhiere ai lati
    {
      const yT = TICK.y - BOOTH.y,
        dz = TICK.z1 - TICK.z0,
        zc = (TICK.z0 + TICK.z1) / 2;
      sGv.push(box(3.1, 0.06, dz, 0, yT - 0.03, zc));
      for (const x of [-1.45, 0, 1.45]) for (const z of [TICK.z0 + 0.08, TICK.z1 - 0.08]) sGv.push(box(0.08, TICK.y - 0.06, 0.08, x, yT - 0.06 - (TICK.y - 0.06) / 2, z));
      for (let k = 1; k <= 2; k++) {
        const y = (TICK.y * (3 - k)) / 3 - BOOTH.y;
        sGv.push(box(3.1, 0.05, 0.3, 0, y - 0.025, TICK.z1 + 0.15 + (k - 1) * 0.3), box(3.1, TICK.y / 3, 0.03, 0, y - TICK.y / 6, TICK.z1 + 0.3 + (k - 1) * 0.3));
      }
      for (const x of [-1.55, 1.55]) {
        sCh.push(rod([x, yT + 1.0, TICK.z0], [x, yT + 1.0, TICK.z1], 0.022, 8), rod([x, yT + 0.5, TICK.z0], [x, yT + 0.5, TICK.z1], 0.02, 8));
        for (const z of [TICK.z0, TICK.z1]) sCh.push(cyl(0.025, 0.025, 1.0, 8, x, yT + 0.5, z));
      }
    }
    // DENTRO: sul banco dei biglietti, sotto la vetrata verso la giostra, mixer e lettore (vecchia foto 05), tablet,
    // microfono cromato vintage appeso al braccio dal soffitto (vecchie foto 06)
    {
      const y0 = 0.95;
    }
    // CASSA DEL KAMIKAZE: davanti lo sportello dei biglietti; a sinistra (lato fuori) la porta con la scala; a destra (verso la
    // giostra) il finestrone col quadro comandi sotto; sopra il lucernario
    {
      {
        // il bancone dei biglietti sale: tutto quello che c'e' sopra e sotto (cassetti, rotoli, pochette, POS) sale con lui
        const DYB = 0.18,
          bb = new THREE.Box3(),
          cc = new THREE.Vector3();
        g.updateMatrixWorld(true);
        const inv = g.matrixWorld.clone().invert();
        for (const o of g.children) {
          if (o === (B.panel && B.panel.parent) || o === B.dj) continue;
          bb.setFromObject(o);
          if (bb.isEmpty()) continue;
          bb.applyMatrix4(inv).getCenter(cc);
          if (cc.z > 0.62 && cc.z < 1.29 && cc.y > 0.42 && cc.y < 1.12 && bb.max.y - bb.min.y < 0.7) o.position.y += DYB;
        }
      }
      wh.length = 0;
      wh.push(
        box(3.04, 0.92, 0.05, 0, 0.46, 1.3), box(3.04, 0.4, 0.05, 0, H - 0.2, 1.3), box(0.25, H, 0.05, -1.4, H / 2, 1.3), box(0.25, H, 0.05, 1.4, H / 2, 1.3), // davanti
        box(3.0, H, 0.05, 0, H / 2, -1.3), // dietro
        box(0.05, 0.95, 2.6, 1.5, 0.475, 0), box(0.05, 0.2, 2.6, 1.5, H - 0.1, 0), box(0.05, H, 0.12, 1.5, H / 2, 1.24), box(0.05, H, 0.12, 1.5, H / 2, -1.24), // destra: finestrone
        box(0.05, H, 1.74, -1.5, H / 2, 0.43), box(0.05, H, 0.08, -1.5, H / 2, -1.26), box(0.05, 0.3, 0.78, -1.5, H - 0.15, -0.83), // sinistra: porta
        box(2.6, 0.2, 0.18, 0, H - 0.11, 1.4), // cassonetto della serranda
        box(0.03, 0.88, 2.0, 0.845, 0.46, -0.2), box(2.8, 0.3, 0.03, 0, 0.75, 0.78), // banchi: a destra il davanzale, davanti il bancone dei biglietti alto
      );
      dGl.push(box(0.01, H - 1.17, 2.36, 1.5, 0.96 + (H - 1.17) / 2, 0));
      dAl.push(box(0.06, 0.05, 2.4, 1.5, 0.96, 0), box(0.06, 0.05, 2.4, 1.5, H - 0.21, 0)); // finestrone unico, senza montante in mezzo
      pan.length = 0;
      pan.push(rbox(2.9, 0.05, 0.5, 0.015, 0, 0.925, 1.02), rbox(0.66, 0.05, 2.0, 0.015, 1.16, 0.925, -0.2)); // bancone dei biglietti alto; davanzale col quadro
      for (const c of B.cols) c.off = true;
      for (const L of [
        [-1.5, 1.3, 1.5, 1.3],
        [-1.5, -1.3, 1.5, -1.3],
        [1.5, -1.3, 1.5, 1.3],
        [-1.5, -0.44, -1.5, 1.3],
        [-1.5, -1.3, -1.5, -1.22],
      ])
        col(...L);
      col(-1.15, 1.06, 1.15, 1.06, 0.2, 1);
      col(1.16, -1.15, 1.16, 0.75, 0.33, 0.95);
      B.doorCol = col(-1.5, -1.2, -1.5, -0.46, 0.03);
      B.doorCol.door = true;
      door.position.set(-1.5, 0, -0.46);
      B.doorSign = 1;
      // scala per entrare in cassa, sul lato fuori (non verso la giostra)
      const n = Math.ceil(BOOTH.y / 0.27),
        rise = BOOTH.y / n;
      for (let k = 0; k < n; k++) sGv.push(box(0.28, 0.04, 0.78, -1.55 - 0.14 - k * 0.27, -(k + 1) * rise + 0.0, -0.83));
      for (const z of [-1.24, -0.42]) {
        sGv.push(beam([-1.55, 0, z], [-1.55 - n * 0.27, -BOOTH.y + 0.02, z], 0.05, 0.16));
        sCh.push(rod([-1.55, 1.0, z], [-1.55 - n * 0.27, -BOOTH.y + 1.0, z], 0.02, 8), cyl(0.022, 0.022, 1.0, 8, -1.55 - n * 0.27, -BOOTH.y + 0.5, z));
      }
      B.stairN = n;
    }
    for (const [l, m] of [
      [dWh, M.sheetWhite],
      [dAl, M.alu],
      [dRd, redFascia],
      [dBk, M.black],
      [dGv, M.galv],
      [dIx, M.inox],
      [dCh, M.chrome],
      [dWd, std({ color: 0x5b3a22, roughness: 0.7 })],
    ])
      if (l.length) g.add(mesh(l, m));
    B.legs = new THREE.Group();
    g.add(B.legs);
    for (const [l, m] of [
      [sGv, M.galv],
      [sWd, std({ color: 0x5b3a22, roughness: 0.7 })],
      [sCh, M.chrome],
    ])
      if (l.length) B.legs.add(mesh(l, m));
    const dg = mesh(dGl, M.glass, false);
    dg.renderOrder = 5;
    g.add(dg);
    g.add(new THREE.Mesh(merge(bR), B.redBulbM));
    B.whBulbM = new THREE.MeshBasicMaterial({ color: 0x5a5448 });
    g.add(new THREE.Mesh(merge(bW), B.whBulbM));
  }
  for (const [l, m] of [
    [wh, M.sheetWhite],
    [alu, M.alu],
    [pan, std({ color: 0x55585c, roughness: 0.55 })],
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
  // divanetto trapuntato contro il muro chiuso (dietro), guarda verso lo sportello
  {
    const sx = 0.2,
      sz = -1.0,
      W = 1.2,
      D = 0.52,
      sm = M.leather,
      fr = [],
      cu = [],
      bt = [];
    fr.push(box(W, 0.3, D, sx, 0.15, sz), box(0.1, 0.62, D, sx - W / 2 + 0.05, 0.31, sz), box(0.1, 0.62, D, sx + W / 2 - 0.05, 0.31, sz));
    cu.push(rbox(W - 0.22, 0.14, D - 0.08, 0.05, sx, 0.37, sz + 0.03), rbox(W - 0.22, 0.5, 0.14, 0.05, sx, 0.62, sz - D / 2 + 0.1, -0.12));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) bt.push(cyl(0.012, 0.012, 0.01, 8, sx - 0.4 + i * 0.2, 0.52 + j * 0.18, sz - D / 2 + 0.18, Math.PI / 2 - 0.12));
    const ms = [mesh(fr, std({ color: 0x2a1d16, roughness: 0.6 })), mesh(cu, sm), mesh(bt, M.chrome)];
    g.add(...ms);
    ms.forEach((m) => {
      m.userData.ctl = { id: "sofa", type: "btn", label: "Divanetto: siediti" };
      B.controls.push(m);
    });
    B.sofaL = [sx, sz + 0.05];
    B.sofaYaw = Math.PI; // guarda verso +z (lo sportello)
    B.sofa = V(0, 0, 0);
    B.sofaStand = V(0, 0, 0);
    col(sx - W / 2, sz, sx + W / 2, sz, D / 2, 0.8);
  }
  B.animate = (dt, S, audio) => {
    if (B.ampNd) {
      // amperometro a lancetta (come al Crazy Dance): gli ampere del motore
      const n = B.ampNd,
        t = screen.power ? clamp((screen.amp || 0) / 150, 0, 1) : 0;
      n.v += (t - n.v) * Math.min(1, dt * 7);
      n.nd.rotation.z = 0.75 - n.v * 1.5;
    }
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
    door.rotation.y += clamp(B.doorOpen * (B.doorSign || -1) * 1.7 - door.rotation.y, -dt * 2.6, dt * 2.6);
    B.doorCol.off = Math.abs(door.rotation.y) > 0.7;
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
  B.SPOTS = opt.spots || [
    [8.5, 7.55, 0],
    [6.3, 9.45, -Math.PI / 2],
  ];
  B.rot = 0;
  B.place = (r) => {
    B.rot = r ? 1 : 0;
    B.wallW.visible = false;
    B.wallG.visible = !!r;
    const p = B.SPOTS[B.rot];
    BOOTH.x = p[0];
    BOOTH.z = p[1];
    BOOTH.ry = p[2];
    B.cols.forEach(colW);
    const q = BOOTH.w(CAS.seat[0], CAS.seat[1]);
    B.seat.set(q[0], BOOTH.y, q[1]);
    if (B.sofaL) {
      const s2 = BOOTH.w(B.sofaL[0], B.sofaL[1]),
        s3 = BOOTH.w(B.sofaL[0] + 0.55, B.sofaL[1]);
      B.sofa.set(s2[0], BOOTH.y, s2[1]);
      B.sofaStand.set(s3[0], BOOTH.y, s3[1]);
    }
    for (const o of [B.group, B.base]) {
      o.position.copy(BOOTH);
      o.rotation.set(0, BOOTH.ry, 0);
    }
  };
  B.bar = buildDrawbar(base);
  B.bar.visible = false;
  B.drawMeter = () => {};
  if (opt.shell) {
    reshell(B, g, opt.shell, door, colW, S0);
    frQuadro();
  }
  return B;
  /* QUADRO DEL FRYSBEE (quello del modellino, grande come il quadro del Crazy Dance) nell'angolo sinistro del bancone
     verso la giostra, coi comandi veri: sul piano emergenza, consenso, marcia, maniglioni, start, stop, direzione e la
     levetta (come al Free Style: avanti spinge, indietro frena); sopra gli switch FUN-LED e FARI LED; l'amperometro a
     lancetta e il multimetro volt / Hz. La console subito a destra del quadro, il monitor Fun-Led dopo la console. */
  function frQuadro() {
    const under = (o, p) => {
      for (let q = o; q; q = q.parent) if (q === p) return true;
      return false;
    };
    const old = B.panel.parent; // quadro rosso del Kamikaze
    for (let i = B.controls.length - 1; i >= 0; i--) if (under(B.controls[i], old)) B.controls.splice(i, 1);
    old.parent.remove(old);
    const Q = new THREE.Group();
    Q.position.set(...CAS.qd);
    g.add(Q);
    const C = opt.quadro(Q, null),
      { PN, TB, D, pc, mid, needle } = C.userData;
    // multimetro: volt e Hz veri
    mid.material = B.screenMat;
    mid.userData.ctl = { id: "screen", type: "screen", label: "" };
    B.controls.push(mid);
    B.screenMesh = mid;
    B.ampNd = { nd: needle, v: 0 };
    // per la telecamera "quadro"
    const A = (B.panel = new THREE.Group());
    A.position.set(0, pc[0] + 0.1, pc[1]);
    A.rotation.x = -0.65;
    C.add(A);
    const at = (x, u) => {
      const q = new THREE.Group();
      q.position.set(x, 0.001, -D / 2 + u * D);
      PN.add(q);
      return q;
    };
    const pb = (x, u, id, label, c) => {
      const q = at(x, u);
      q.add(mesh([cyl(0.024, 0.025, 0.01, 32, 0, 0.007, 0)], M.chrome));
      const k = new THREE.Group(),
        m = bE(c);
      k.add(mesh([cyl(0.019, 0.019, 0.012, 32, 0, 0.015, 0)], m));
      q.add(k);
      reg(q, (ctl[id] = { id, type: "mom", label, on: false, knob: k, mat: m }));
    };
    const sel = (x, u, id, label) => {
      const q = at(x, u);
      q.add(mesh([cyl(0.026, 0.028, 0.012, 32, 0, 0.006, 0)], M.chrome));
      const k = new THREE.Group();
      k.add(mesh([cyl(0.022, 0.022, 0.014, 28, 0, 0.011, 0), rbox(0.013, 0.018, 0.05, 0.003, 0, 0.025, 0)], M.black), mesh([box(0.004, 0.001, 0.016, 0, 0.035, -0.016)], M.sheetWhite, false));
      q.add(k);
      reg(q, (ctl[id] = { id, type: "sel", label, on: false, knob: k, anim: 0 }));
    };
    {
      const q = at(-0.21, 0.3);
      q.add(mesh([cyl(0.04, 0.04, 0.004, 40, 0, 0.002, 0)], M.yellowPaint), mesh([cyl(0.014, 0.016, 0.018, 24, 0, 0.011, 0)], M.chrome));
      const k = new THREE.Group(),
        rm = phys({ color: 0xb01010, roughness: 0.35, clearcoat: 0.6, emissive: 0xff1010, emissiveIntensity: 0 });
      k.add(mesh([cyl(0.028, 0.025, 0.018, 36, 0, 0.028, 0), xf(new THREE.SphereGeometry(0.028, 28, 8, 0, 6.3, 0, 1.2), 0, 0.034, 0, 0, 0, 0, 1, 0.35, 1)], rm));
      q.add(k);
      B.emMat = rm;
      reg(q, (ctl.emerg = { id: "emerg", type: "latch", label: "EMERGENZA", on: false, knob: k }));
    }
    sel(-0.07, 0.3, "gen", "CONSENSO OPERATORE");
    {
      const m = (B.hl2 = bE(0x18c040, 0.05)),
        q = at(0.06, 0.3);
      q.add(mesh([cyl(0.02, 0.021, 0.01, 32, 0, 0.006, 0)], M.chrome), mesh([cyl(0.015, 0.015, 0.012, 28, 0, 0.013, 0), xf(new THREE.SphereGeometry(0.015, 22, 8, 0, 6.3, 0, 1.4), 0, 0.016, 0, 0, 0, 0, 1, 0.4, 1)], m));
      reg(q, { id: "hl2", type: "lamp", label: "Spia MARCIA" });
    }
    sel(0.19, 0.3, "apri", "APERTURA MANIGLIONI");
    pb(-0.21, 0.74, "start", "START: programma automatico (C)", 0x1c8a5a);
    pb(-0.1, 0.74, "stop", "STOP: ferma il giro", 0xc01420);
    sel(0.04, 0.74, "dirG", "DIREZIONE (N)");
    {
      // levetta come al Free Style: avanti spinge (acceleratore, ↑), indietro frena (↓ o X)
      const q = at(0.19, 0.74);
      q.add(mesh([cyl(0.026, 0.027, 0.01, 36, 0, 0.006, 0)], M.chrome));
      const k = new THREE.Group(),
        gom = [];
      for (let i = 0; i < 5; i++) gom.push(cyl(0.022 - i * 0.0034, 0.024 - i * 0.0034, 0.008, 24, 0, 0.014 + i * 0.007, 0));
      k.add(mesh(gom, M.rubber), mesh([cyl(0.005, 0.006, 0.05, 14, 0, 0.07, 0)], M.chrome), mesh([cyl(0.009, 0.007, 0.03, 18, 0, 0.1, 0)], M.black));
      q.add(k);
      reg(q, (ctl.leva = { id: "leva", type: "joy", label: "LEVETTA: avanti spinge (↑), indietro frena (↓ o X)", v: 0, knob: k }));
    }
    // switch sopra: FUN-LED e FARI LED
    const tog = (x, id, label, on) => {
      const q = new THREE.Group();
      q.position.set(x, 0.06, 0);
      TB.add(q);
      q.add(mesh([cyl(0.0155, 0.0155, 0.004, 6, 0, 0.003, 0), cyl(0.01, 0.011, 0.012, 20, 0, 0.008, 0)], M.chrome));
      const k = new THREE.Group();
      k.position.y = 0.011;
      k.add(mesh([cyl(0.0062, 0.0036, 0.036, 16, 0, 0.018, 0), xf(new THREE.SphereGeometry(0.0064, 14, 10), 0, 0.036, 0)], M.chrome));
      q.add(k);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
      h.position.y = 0.03;
      q.add(h);
      reg(q, (ctl[id] = { id, type: "tog", label, on, knob: k, anim: on ? 1 : 0 }));
    };
    tog(-0.12, "fun", "IMPIANTO FUN-LED (aste, fari Fun-Led, braccetti)", ctl.fun ? ctl.fun.on : true);
    tog(0.12, "led", "FARI LED", ctl.led ? ctl.led.on : false);
    // console subito a destra del quadro
    const dw = B.dj.parent;
    dw.rotation.set(0, 0, 0);
    dw.position.set(0, 0, 0);
    B.dj.position.set(...CAS.dj);
    B.dj.rotation.set(0, 0, 0);
    // monitor del programma Fun-Led dopo la console, girato verso chi guida
    if (B.flMesh) {
      for (let i = B.controls.length - 1; i >= 0; i--) if (B.controls[i] === B.flMesh) B.controls.splice(i, 1);
      const Mo = new THREE.Group();
      Mo.position.set(CAS.fl[0], 0.76, CAS.fl[1]);
      Mo.rotation.y = -0.45;
      g.add(Mo);
      Mo.add(mesh([box(0.2, 0.012, 0.14, 0, 0.006, 0), box(0.035, 0.2, 0.025, 0, 0.11, -0.03), rbox(0.52, 0.33, 0.03, 0.008, 0, 0.36, -0.01)], M.black));
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.48, (0.48 * 614) / 1024), new THREE.MeshBasicMaterial({ map: B.flTex }));
      s.position.set(0, 0.36, 0.0065);
      Mo.add(s);
      s.userData.ctl = { id: "fl", type: "screen", label: "" };
      B.controls.push(s);
      B.flMesh = s;
    }
  }
}
/* LA CASSA DEL FRYSBEE: fuori e' quella del modellino (pareti, vetri, serrande, tetto, scritte CASSA e F.lli Marsico,
   gambe, pedana dei biglietti coi gradini, porta con la scala); dentro restano le parti vere della cassa del gioco,
   spostate al loro posto: sportello, cassetti e sgabello davanti, quadro e console sul bancone verso la giostra,
   divanetto contro il fianco sinistro, porta sul fianco destro. */
function reshell(B, g, shell, door, colW, S0) {
  g.updateMatrixWorld(true);
  const keepNames = new Set(["sash", "door", "saleCash", "saleTk", "tkPile", "pouch", "dj", "ext", "pil", "flG"]),
    named = new Map();
  for (const [k, v] of Object.entries(B)) if (v && v.isObject3D && keepNames.has(k)) named.set(v, k);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(),
    bb = new THREE.Box3(),
    tmp = new THREE.Box3();
  const boxOf = (o) => {
    bb.makeEmpty();
    o.updateMatrixWorld(true);
    o.traverse((m) => {
      if (m.isMesh && m.geometry) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        tmp.copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        bb.union(tmp);
      }
    });
    return bb;
  };
  const wrap = (o, ry, x, z) => {
    const w = new THREE.Group();
    w.rotation.y = ry;
    w.position.set(x, 0, z);
    g.remove(o);
    w.add(o);
    g.add(w);
  };
  const ctlId = (o) => {
    let id = null;
    o.traverse((m) => {
      if (!id && m.userData.ctl) id = m.userData.ctl.id;
    });
    return id;
  };
  // le serrande del Kamikaze si tolgono: quelle nuove coprono tutti i vetri per tutta la misura (non il tetto ne' la diagonale)
  const slG = B.slats[0].im.geometry,
    slM = B.slats[0].im.material;
  for (const s of B.slats) s.im.parent && s.im.parent.remove(s.im);
  for (const o of [...g.children]) {
    if (o.isLight) continue;
    const id = ctlId(o),
      nm = named.get(o);
    if (o === door) {
      // (foto 63) l'anta copre tutto il vano del telaio della cassa: cerniera sul bordo del vano, larga 0,90
      wrap(o, Math.PI, 0.26, -1.41);
      o.scale.z = 0.9 / 0.75;
      const orM = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.5 }); // porta arancione come la cassa
      o.traverse((m) => {
        if (m.isMesh && m.material && m.material.color && m.material.color.getHex() > 0xc0c0c0 && !m.material.transparent) m.material = orM;
      });
      continue;
    }
    if (id === "sofa") {
      wrap(o, Math.PI / 2, -0.45, 0.6);
      continue;
    }
    if (o === B.legs || o === B.wallW || o === B.wallG) {
      g.remove(o);
      continue;
    }
    const b = boxOf(o);
    if (b.isEmpty()) continue;
    const c = b.getCenter(new THREE.Vector3()),
      sz = b.getSize(new THREE.Vector3());
    if (!id && !nm && (Math.max(sz.x, sz.z) > 1.8 || Math.abs(c.x) > 1.56 || c.z > 1.6 || c.z < -1.4 || c.y > 2.3 || b.min.y < -0.2)) {
      g.remove(o); // guscio della cassa del Kamikaze
      continue;
    }
    if (c.x > 0.8 && c.z < 0.75) wrap(o, Math.PI / 2, -0.2, 0); // quadro, console, microfono: dal davanzale al bancone verso la giostra
    else if (id === "stool" || c.z > 0.2) wrap(o, 0, 0, 0.16); // sportello, cassetti, sgabello
  }
  for (const L of [B.red2, B.scrL]) if (L) L.position.set(L.position.z - 0.2, L.position.y, -L.position.x);
  if (B.red1) B.red1.position.z += 0.16;
  const S = new THREE.Group();
  S.position.y = -1.0; // il modellino ha il pavimento della cassa a 1 m da terra
  g.add(S);
  const C = shell(S);
  S.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  B.legs = C.userData.legs;
  {
    // (nel gioco il pavimento della cassa e' a 0: y del modello - 1) davanti biglietteria, dietro vetro di guida, sinistra
    const W = [
      { x: 0, z: CAS.hz + 0.09, w: 3.4, ry: 0, top: 1.95, h: 1.1 },
      { x: -0.05, z: -CAS.hz - 0.07, w: 3.5, ry: 0, top: 2.1, h: 1.25 },
      { x: -CAS.hx - 0.07, z: -0.015, w: 2.83, ry: Math.PI / 2, top: 2.1, h: 1.0 },
    ];
    B.wins = W;
    B.slats = W.map((w) => {
      const n = Math.round(w.h / 0.04),
        im = new THREE.InstancedMesh(slG, slM, n);
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      im.position.set(w.x, w.top, w.z);
      im.rotation.y = w.ry;
      g.add(im);
      return { im, w: w.w, n };
    });
    B.drawShut();
  }
  B.stairN = 0;
  B.sofaL = CAS.sofa.slice();
  B.sofaYaw = -Math.PI / 2; // guarda verso +x
  // urti: tutto nuovo (anche sotto la cassa e attorno alla pedana, da terra)
  for (const c of B.cols) c.off = true;
  const BOOTH = B.boothRef;
  const hx = CAS.hx - 0.035,
    hz = CAS.hz - 0.035,
    [d0, d1] = CAS.door;
  const colG = (ax, az, bx, bz, r = 0.04, y0 = -0.5, y1 = 3.6) => {
    const c = { L: [ax, az, bx, bz], y0: BOOTH.y + y0, y1: BOOTH.y + y1, r };
    colW(c);
    S0.col.push(c);
    B.cols.push(c);
    return c;
  };
  colG(-hx, hz, hx, hz);
  colG(-hx, -hz, hx, -hz);
  colG(-hx, -hz, -hx, hz);
  colG(hx, -hz, hx, d0);
  colG(hx, d1, hx, hz);
  B.doorCol = colG(hx, d0, hx, d1, 0.03, -0.3, 3);
  B.doorCol.door = true;
  colG(-1.1, 1.15, 1.7, 1.15, 0.2, -0.3, 1.0); // bancone dei biglietti
  colG(-1.7, -1.1, 1.7, -1.1, 0.27, -0.3, 0.95); // bancone del quadro
  colG(-1.7, -0.8, -1.03, -0.8, 0.05, -0.3, 1.2); // il quadro sporge un poco dal bancone
  colG(-1.45, -0.1, -1.45, 0.9, 0.28, -0.3, 0.8); // divanetto
  colG(CAS.seat[0], CAS.seat[1], CAS.seat[0], CAS.seat[1], 0.12, -0.3, 0.7); // sgabello
  // pedana dei biglietti: ringhiere sui fianchi e davanti ai lati dei gradini, poi i fianchi dei gradini
  const T = TICK;
  for (const s of [-1, 1]) {
    colG(s * T.hw, hz + 0.05, s * T.hw, T.z1, 0.04, -1.1, 1.0);
    colG(s * T.hw, T.z1, s * T.sw, T.z1, 0.04, -1.1, 1.0);
    colG(s * T.sw, T.z1, s * T.sw, T.z1 + T.st - 0.3, 0.04, -1.1, 0.7);
  }
  // scala della porta: ringhiere ai due lati
  const zc = (d0 + d1) / 2;
  for (const s of [-1, 1]) colG(CAS.hx, zc + s * 0.55, CAS.hx + 0.9 + 5 * 0.28, zc + s * 0.55, 0.04, -1.1, 1.0);
}
