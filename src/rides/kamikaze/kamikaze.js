import * as THREE from "three";
import { funledColor, funledPoint } from "../../engine/funled.js";
import { V, box, cyl, rbox, beam, rod, mesh, merge, std, phys, clamp, lerp, smooth, L, tube, xf } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { KZ_CFG as C } from "./km_config.js";

/* ===== KAMIKAZE "CHALLENGER" su rimorchio (F.lli Marsico) =====
   Tutte le misure stanno in km_config.js (KZ_CFG), da tarare.
   x lungo il rimorchio (-x collo d'oca / cassa, +x coda / gruppo), z verso il pubblico, y in alto; origine = asse della torre a terra.
   Due bracci separati, uno per lato del corpo centrale (disegno 66), ognuno gira nel suo piano lungo il rimorchio, a forbice;
   in fondo l'attacco a L porta la gondola di fianco al rimorchio: A sul lato pubblico, B sul retro.
   Gondole a V molto aperta (boomerang), asse lungo parallelo al rimorchio, 4 panchine da 2 per semi-gondola (16 posti). */
const CR = C.rim,
  CP = C.ped,
  CS = C.pass,
  CT = C.torre,
  CH = C.testa,
  CA = C.braccio,
  CG = C.gondola,
  CW = C.rialzi;
export const KZ = C;
export const BY = CR.bedY, // pianale del rimorchio
  GNY = CR.neckY, // rialzo sopra l'attacco
  BY2 = CR.riseY, // pianale rialzato in coda
  RX0 = CR.riseX,
  RXL = CR.riseL,
  XF = CP.x0, // bordo pedana lato cassa
  XB0 = CR.neckEnd,
  XE = CP.x1, // fine della pedana, prima del gruppo
  ZT = CR.half,
  KPX = CR.front + 0.4,
  PY = CT.pivotY, // asse dei bracci
  AL = CA.L,
  AU = CA.tail,
  ZA = CH.armZ, // piani dei bracci a z = +ZA (A, pubblico) e -ZA (B, retro)
  ZG = CG.offZ, // centro delle gondole (di fianco al rimorchio)
  GW = CG.W / 2,
  HL = CG.L / 2 - CG.nose, // semi-gondola dritta, poi il muso
  NL = CG.nose,
  ANG = CG.V,
  DY = CP.y, // pedana
  LWY = CS.entY, // passerella d'entrata (piu' bassa)
  TY = CS.tickY, // pedanina dei biglietti
  SZ = CP.W / 2, // bordo pedana davanti (fra pedana e passerella d'entrata)
  PZF = SZ + CS.entW, // bordo esterno della passerella d'entrata
  PZR = -SZ - CS.retW, // bordo esterno della passerella sul retro
  PX0 = XF,
  PX1 = XE,
  TX0 = XF - CS.tickL, // pedana dei biglietti davanti alla cassa
  TZ0 = CS.tickZ0,
  GX = CS.gateX, // in fondo alla serpentina: gradini e cancello per salire sulla pedana
  WX = 7.2, // passaggio fra davanti e dietro (anche per l'uscita): la pedana vicino al gruppo
  UX = XF - CS.frontL, // scalini d'uscita dietro la cassa: in fondo alla pedana posteriore allungata
  UZ = CS.exitZ,
  FX0 = XF - CS.frontL, // pedana a livello rimorchio fra cassa e giostra (da FX0 a XF)
  EX = XF - CS.frontL - 1.55, // i biglietti si prendono da davanti: gradini davanti allo sportello
  EZ = (TZ0 + SZ) / 2, // gradini d'entrata alla pedana dei biglietti (lato sinistro)
  SEATX = CG.seatX;
// posti: 2 gondole x 2 meta' x 4 panchine x 2 posti (fila davanti piu' bassa, dietro piu' alta). Posa nel corpo della gondola
export const seatLocal = (k, c, r) => {
  const x = SEATX[c],
    z = r ? -0.36 : 0.36,
    y = -0.95, // file di due posti affiancati, guardano verso la punta
    ca = Math.cos(ANG),
    sa = Math.sin(ANG);
  return { x: k * (x * ca - y * sa), y: x * sa + y * ca, z, k };
};

const RED = 0xc8141c,
  GRN = 0x169a33,
  PINK = 0xe0308a;

function taper(wt, dt, wb, db, h, y0 = 0) {
  const g = new THREE.BoxGeometry(1, h, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, p.getX(i) * (top ? wt : wb));
    p.setZ(i, p.getZ(i) * (top ? dt : db));
    p.setY(i, p.getY(i) + y0 + h / 2);
  }
  g.computeVertexNormals();
  return g;
}
// ruota dentata: corona coi denti (R esterno, r foro), n denti, spessore th, altezza dente hd; asse z
function gearGeo(R, r, n, th, hd) {
  const sh = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2,
      d = (Math.PI * 2) / n,
      P4 = [
        [R - hd, a0],
        [R, a0 + d * 0.18],
        [R, a0 + d * 0.48],
        [R - hd, a0 + d * 0.66],
      ];
    P4.forEach(([rr, a], j) => (i === 0 && j === 0 ? sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)));
  }
  sh.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -th / 2);
  return g;
}
function uvs(g, su, sv) {
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
  return g;
}
const plate = (w, h, d, x, y, z) => uvs(box(w, h, d, x, y, z), Math.max(w, d) / 0.8, Math.min(w, d) / 0.8);
// lampadine: istanze con colore per lampadina (si accendono col programma luci)
function bulbs(list, r = 0.045) {
  const g = new THREE.SphereGeometry(r, 8, 6);
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const im = new THREE.InstancedMesh(g, m, Math.max(1, list.length));
  const mt = new THREE.Matrix4();
  list.forEach((l, i) => {
    mt.makeTranslation(l[0], l[1], l[2]);
    im.setMatrixAt(i, mt);
  });
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, list.length) * 3).fill(0.05), 3);
  im.instanceColor.setUsage(THREE.DynamicDrawUsage);
  im.count = list.length;
  im.frustumCulled = false;
  im.userData.base = list.map((l) => new THREE.Color(l[3] ?? 0xfff2d0));
  im.userData.k = list.map((l) => l[4] ?? 0);
  return im;
}

export function buildKamikaze(scene) {
  const F = { root: new THREE.Group(), col: [], gond: [], seats: [], poles: [], bulbs: [], arms: [], ready: true, kz: true };
  scene.add(F.root);
  const R = F.root;
  // ---------- materiali ----------
  const Wt = phys({ color: 0xe9e7e0, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.25 }, { macro: { scale: 0.3, amount: 0.2, rough: 0.2, tint: [0.78, 0.75, 0.7] } }),
    Cream = phys({ color: 0xe6dccb, roughness: 0.45, clearcoat: 0.3 }, { macro: { scale: 0.3, amount: 0.3, rough: 0.2, tint: [0.7, 0.62, 0.52] } }),
    Gr = std({ color: 0x9da2a6, metalness: 0.55, roughness: 0.45 }, { macro: { scale: 0.5, amount: 0.3, rough: 0.2 } }),
    Dk = std({ color: 0x2b2e31, metalness: 0.4, roughness: 0.55 }),
    Alu = std({ color: 0xc9ccce, metalness: 0.85, roughness: 0.3 }, { macro: { scale: 0.4, amount: 0.25, rough: 0.15 } }),
    Red = phys({ color: RED, roughness: 0.32, clearcoat: 0.8 }),
    Yel = phys({ color: 0xf2c21a, roughness: 0.35, clearcoat: 0.6 }),
    Blu = phys({ color: 0x1d9fe0, roughness: 0.35, clearcoat: 0.6 }),
    Grn = phys({ color: GRN, roughness: 0.3, clearcoat: 0.8 }),
    Blk = std({ color: 0x141416, roughness: 0.55 }),
    Mot = std({ color: 0x1d4f9a, metalness: 0.3, roughness: 0.45 });
  const MAT = { wt: Wt, cr: Cream, gr: Gr, dk: Dk, alu: Alu, inox: M.inox, galv: M.galv, rub: M.rubber, red: Red, yel: Yel, blu: Blu, grn: Grn, blk: Blk, mot: Mot, tread: M.tread2, wood: M.wood, chr: M.chrome };
  const P = () => Object.fromEntries(Object.keys(MAT).map((k) => [k, []]));
  const flush = (grp, p) => {
    for (const k in p) if (p[k].length) grp.add(mesh(merge(p[k]), MAT[k]));
  };
  const texM = (t, o = {}) => std({ map: t, roughness: 0.45, metalness: 0.1, ...o });
  const quad = (w, h, m, x, y, z, ry = 0, rx = 0) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0, "YXZ");
    o.receiveShadow = true;
    return o;
  };
  // ---------- texture ----------
  const skirtT = textTex(512, 64, (g, w, h) => {
    g.fillStyle = "#eeeae2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c4161c";
    g.fillRect(0, h * 0.42, w, h * 0.16);
  });
  const wedgeT = textTex(256, 128, (g, w, h) => {
    g.fillStyle = "#f2efe8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c4161c";
    g.beginPath();
    g.moveTo(0, h * 0.55);
    g.lineTo(w, h * 0.3);
    g.lineTo(w, h * 0.45);
    g.lineTo(0, h * 0.7);
    g.fill();
  });
  const noseT = textTex(256, 256, (g, w, h) => {
    g.fillStyle = "#c9cbcd";
    g.fillRect(0, 0, w, h);
    const tri = (c, a) => {
      g.fillStyle = c;
      g.beginPath();
      a.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
      g.fill();
    };
    tri("#d0141c", [[0.05, 0.08], [0.95, 0.08], [0.95, 0.3]]);
    tri("#f2c21a", [[0.05, 0.16], [0.95, 0.34], [0.95, 0.56], [0.05, 0.42]]);
    tri("#1d9fe0", [[0.05, 0.46], [0.95, 0.6], [0.05, 0.9]]);
    g.fillStyle = "#d0141c";
    g.fillRect(0, 0, w * 0.04, h);
    g.fillRect(w * 0.96, 0, w * 0.04, h);
  });
  const sideT = textTex(1024, 128, (g, w, h) => {
    g.fillStyle = "#c6c8ca";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d0141c";
    for (const s of [0, 1]) {
      g.beginPath();
      const x = s ? w : 0,
        d = s ? -1 : 1;
      g.moveTo(x, 0);
      g.lineTo(x + d * w * 0.05, h * 0.5);
      g.lineTo(x, h);
      g.fill();
    }
    g.fillStyle = "#888";
    for (let i = 0; i < 10; i++) g.fillRect(w * (0.08 + i * 0.093), h * 0.82, w * 0.06, 2);
  });
  const arrowT = textTex(128, 256, (g, w, h) => {
    g.fillStyle = "#c6c8ca";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d0141c";
    g.beginPath();
    g.moveTo(w * 0.1, 0);
    g.lineTo(w * 0.9, 0);
    g.lineTo(w * 0.5, h);
    g.fill();
    g.fillStyle = "#f2c21a";
    g.beginPath();
    g.moveTo(w * 0.32, 0);
    g.lineTo(w * 0.68, 0);
    g.lineTo(w * 0.5, h * 0.8);
    g.fill();
  });
  const seatT = textTex(128, 128, (g, w, h) => {
    g.fillStyle = "#c8141c";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.2);
    g.lineTo(w * 0.72, h * 0.5);
    g.lineTo(w * 0.5, h * 0.8);
    g.lineTo(w * 0.28, h * 0.5);
    g.fill();
  });
  // rosone (foto 24, 25): cerchio scuro con le lampadine, raggi verdi, stella bianca a 8 punte piena di lampadine
  const rosT = textTex(512, 512, (g, w) => {
    // anello scuro con le lampadine; dentro la stella a 8 punte piena di lampadine; fra le punte e l'anello VUOTO (foto 72)
    const c = w / 2,
      dot = (x, y, r, f, s) => {
        g.fillStyle = f;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        g.strokeStyle = s;
        g.lineWidth = 1.5;
        g.stroke();
      };
    g.clearRect(0, 0, w, w);
    g.fillStyle = "#17191b";
    g.beginPath();
    g.arc(c, c, c, 0, Math.PI * 2);
    g.moveTo(c + c * 0.86, c);
    g.arc(c, c, c * 0.86, 0, Math.PI * 2);
    g.fill("evenodd");
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      dot(c + Math.cos(a) * c * 0.93, c + Math.sin(a) * c * 0.93, 8, "#efeee8", "#555");
    }
    const star = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2,
        r = i % 2 ? c * 0.47 : c * 0.85;
      star.push([c + Math.cos(a) * r, c + Math.sin(a) * r]);
    }
    g.fillStyle = "#4a4c4e";
    g.beginPath();
    star.forEach((p) => g.lineTo(p[0], p[1]));
    g.closePath();
    g.fill();
    g.fillStyle = "#d9d7d0";
    g.beginPath();
    star.forEach((p) => g.lineTo(c + (p[0] - c) * 0.95, c + (p[1] - c) * 0.95));
    g.closePath();
    g.fill();
    // lampadine fitte dentro la stella
    g.save();
    g.clip();
    for (let y = 10; y < w; y += 19)
      for (let x = 10 + ((y / 19) % 2) * 9; x < w; x += 19) dot(x, y, 5.2, "#fbfaf4", "#8a8a86");
    g.restore();
  });
  const signT = textTex(1024, 300, (g, w, h) => {
    // pannello a led: fondo grigio scuro, lettere fatte di led bianchi fitti, cornice di led (foto 1, 2, 5, 6)
    g.fillStyle = "#2b2d30";
    g.fillRect(0, 0, w, h);
    const m = document.createElement("canvas");
    m.width = w;
    m.height = h;
    const q = m.getContext("2d");
    q.font = '900 172px "Arial Black", Arial';
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.fillText("KAMIKAZE", w / 2, h / 2 + 6, w - 90);
    const d = q.getImageData(0, 0, w, h).data,
      led = (x, y, r, c) => {
        const gr = g.createRadialGradient(x, y, 0.5, x, y, r);
        gr.addColorStop(0, "#ffffff");
        gr.addColorStop(0.55, c);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
    const CH2 = 58, // spigoli tagliati agli estremi (foto 1, 5)
      cut = (x, y) => Math.min(x + y, w - x + y, x + h - y, w - x + h - y);
    for (let y = 8; y < h; y += 13)
      for (let x = 8; x < w; x += 13) {
        const ins = d[(y * w + x) * 4 + 3] > 120,
          edge = x < 26 || x > w - 26 || y < 26 || y > h - 26 || cut(x, y) < CH2 + 30;
        if (ins) led(x, y, 6.2, "#f6f1e2");
        else if (edge) led(x, y, 5.6, "#f2e6c2");
        else {
          g.fillStyle = "#1a1b1d";
          g.beginPath();
          g.arc(x, y, 3.2, 0, 7);
          g.fill();
        }
      }
    g.globalCompositeOperation = "destination-out";
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + sx * CH2, y);
      g.lineTo(x, y + sy * CH2);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
  });
  // quadro con la X (foto 1, 5): spigoli tagliati, fondo chiaro, X magenta coperta di led rossi, al centro i led bianchi,
  // cornice di led rossi
  const xT = textTex(256, 256, (g, w, h) => {
    const C2 = 36;
    g.fillStyle = "#e9e6df";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b3245e";
    g.lineWidth = 30;
    g.beginPath();
    g.moveTo(44, 44);
    g.lineTo(w - 44, h - 44);
    g.moveTo(w - 44, 44);
    g.lineTo(44, h - 44);
    g.stroke();
    g.strokeStyle = "#7c7a76";
    g.lineWidth = 3;
    g.strokeRect(30, 30, w - 60, h - 60);
    const led = (x, y, r, c) => {
      const gr = g.createRadialGradient(x, y, 0.4, x, y, r);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.5, c);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let y = 8; y < h; y += 12)
      for (let x = 8; x < w; x += 12) {
        const u = x / w - 0.5,
          v = y / h - 0.5,
          dX = Math.min(Math.abs(u - v), Math.abs(u + v)) / 1.414,
          cut = Math.min(x + y, w - x + y, x + h - y, w - x + h - y);
        if (x < 20 || x > w - 20 || y < 20 || y > h - 20 || cut < C2 + 22) led(x, y, 5.4, "#ff4636");
        else if (Math.abs(u) + Math.abs(v) < 0.12) led(x, y, 5.6, "#fffdf2");
        else if (dX < 0.055 && Math.abs(u) < 0.36) led(x, y, 5.2, "#ff2a40");
        else {
          g.fillStyle = "#9c9993";
          g.beginPath();
          g.arc(x, y, 2.2, 0, 7);
          g.fill();
        }
      }
    g.globalCompositeOperation = "destination-out";
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + sx * C2, y);
      g.lineTo(x, y + sy * C2);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
  });
  const vT = textTex(128, 512, (g, w, h) => {
    g.fillStyle = "#e9e7e0";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1e9a3a";
    g.beginPath();
    g.moveTo(w * 0.08, 0);
    g.lineTo(w * 0.92, 0);
    g.lineTo(w * 0.5, h * 0.98);
    g.fill();
    g.fillStyle = "#d8338c";
    g.beginPath();
    g.moveTo(w * 0.3, 0);
    g.lineTo(w * 0.7, 0);
    g.lineTo(w * 0.5, h * 0.55);
    g.fill();
  });
  // punta della gondola (foto 19, 20, 38): alluminio, ventaglio rosso-giallo-azzurro e saetta rossa
  const noseFT = textTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#c9c8c2");
    gr.addColorStop(1, "#a9aaa6");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const fan = (c, a, b) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(w * 0.98, h * 0.18);
      g.lineTo(w * 0.04, h * a);
      g.lineTo(w * 0.04, h * b);
      g.closePath();
      g.fill();
    };
    fan("#d3221c", 0.04, 0.22);
    fan("#f2c51c", 0.3, 0.5);
    fan("#22a3dc", 0.58, 0.8);
    g.fillStyle = "#c81c18";
    g.beginPath();
    g.moveTo(w * 0.62, h * 0.38);
    g.lineTo(w * 0.7, h * 0.42);
    g.lineTo(w * 0.36, h * 0.98);
    g.lineTo(w * 0.3, h * 0.95);
    g.closePath();
    g.fill();
    g.strokeStyle = "#8e8f8c";
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
  });
  const noseSideT = textTex(512, 256, (g, w, h) => {
    g.fillStyle = "#bdbcb7";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#cc1d1a";
    g.beginPath();
    g.moveTo(0, h * 0.35);
    g.lineTo(w, h * 0.05);
    g.lineTo(w, h * 0.25);
    g.lineTo(0, h * 0.55);
    g.fill();
    g.strokeStyle = "#8e8f8c";
    g.lineWidth = 5;
    g.strokeRect(2, 2, w - 4, h - 4);
  });
  const arrow2T = textTex(128, 512, (g, w, h) => {
    g.fillStyle = "#c4c3be";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c81c18";
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.02);
    g.lineTo(w * 0.92, h * 0.98);
    g.lineTo(w * 0.08, h * 0.98);
    g.fill();
    g.fillStyle = "#f2c51c";
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.12);
    g.lineTo(w * 0.66, h * 0.98);
    g.lineTo(w * 0.34, h * 0.98);
    g.fill();
  });
  const skirtM = texM(skirtT),
    wedgeM = texM(wedgeT),
    noseM = texM(noseT, { metalness: 0.4, roughness: 0.35 }),
    sideM = texM(sideT, { metalness: 0.5, roughness: 0.32 }),
    arrowM = texM(arrowT, { metalness: 0.4 }),
    noseFM = texM(noseFT, { metalness: 0.45, roughness: 0.35, side: THREE.DoubleSide }),
    noseSM = texM(noseSideT, { metalness: 0.45, roughness: 0.35, side: THREE.DoubleSide }),
    arrow2M = texM(arrow2T, { metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }),
    seatM = texM(seatT),
    rosM = texM(rosT, { roughness: 0.3 }),
    signM = new THREE.MeshBasicMaterial({ map: signT, color: 0x888888, alphaTest: 0.5 }),
    xM = new THREE.MeshBasicMaterial({ map: xT, color: 0x888888, alphaTest: 0.5 }),
    vM = texM(vT, { roughness: 0.35 });
  const signMB = new THREE.MeshBasicMaterial({ map: signT, color: 0x888888, side: THREE.BackSide, alphaTest: 0.5 });
  rosM.alphaTest = 0.5;
  F.signM = [signM, signMB, xM];
  // pannello LED sul braccio (foto 40, 46): una V lunga verde col bordo fucsia, fondo bianco, lampadine bianche fitte
  const vRep = textTex(256, 1536, (g, w, h) => {
    g.fillStyle = "#e9e7e0";
    g.fillRect(0, 0, w, h);
    const dot = (x, y, r = 7) => {
      g.fillStyle = "#fbfbf6";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.strokeStyle = "#8d8f90";
      g.lineWidth = 2;
      g.stroke();
    };
    g.fillStyle = "#d8338c";
    g.beginPath();
    g.moveTo(w * 0.04, h * 0.01);
    g.lineTo(w * 0.96, h * 0.01);
    g.lineTo(w * 0.5, h * 0.99);
    g.closePath();
    g.fill();
    g.fillStyle = "#14913a";
    g.beginPath();
    g.moveTo(w * 0.17, h * 0.025);
    g.lineTo(w * 0.83, h * 0.025);
    g.lineTo(w * 0.5, h * 0.93);
    g.closePath();
    g.fill();
    // lampadine: lungo i bordi e a griglia dentro la V
    for (let t = 0; t <= 1; t += 0.04) {
      dot(w * (0.1 + 0.4 * t), h * (0.02 + 0.95 * t), 5);
      dot(w * (0.9 - 0.4 * t), h * (0.02 + 0.95 * t), 5);
    }
    for (let y = 70; y < h * 0.85; y += 80) {
      const half = (w * 0.3 * (h * 0.93 - y)) / (h * 0.93);
      for (let x = w / 2 - half + 22; x < w / 2 + half - 16; x += 52) dot(x, y, 5);
    }
    for (let y = 30; y < h; y += 70) {
      dot(9, y, 5);
      dot(w - 9, y, 5);
    }
  });
  const vPan = texM(vRep, { roughness: 0.55, metalness: 0 });

  // =====================================================================
  // RIMORCHIO: 3 assi, pianale in lamiera mandorlata, collo d'oca lato cassa, ruota di scorta, piedistallo della torre
  // =====================================================================
  const TR = (F.trailer = new THREE.Group());
  R.add(TR);
  {
    const p = P(),
      x0 = CR.front,
      xn = XB0,
      xt = CR.tail;
    // collo d'oca e pianale
    p.wt.push(box(xn - x0, 0.42, ZT * 2, (x0 + xn) / 2, GNY - 0.21 - 0.02, 0));
    // collo d'oca: il gradino fra il rialzo dell'attacco e il pianale basso. Fianchi in lamiera sagomata (davanti inclinato,
    // sotto il raccordo dei longheroni), sul gradino la lamiera mandorlata, i longheroni che scendono dal collo al pianale
    {
      const sh = new THREE.Shape(),
        GS = (F.GS = 1.6); // discesa lunga e dolce dal rialzo al pianale (foto 31)
      [
        [xn - 0.3, GNY - 0.02],
        [xn, GNY - 0.02],
        [xn + GS, BY],
        [xn + GS + 0.3, BY],
        [xn + GS + 0.3, BY - 0.3],
        [xn + GS * 0.6, BY - 0.3],
        [xn - 0.3, GNY - 0.44],
      ].forEach((q, i) => (i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])));
      sh.closePath();
      const gq = new THREE.ExtrudeGeometry(sh, { depth: ZT * 2, bevelEnabled: false });
      gq.translate(0, 0, -ZT);
      p.wt.push(gq);
      p.tread.push(beam([xn + 0.01, GNY - 0.005, 0], [xn + GS + 0.01, BY + 0.015, 0], ZT * 2 - 0.04, 0.02));
      p.chr.push(beam([xn - 0.01, GNY + 0.005, 0], [xn + 0.02, GNY + 0.005, 0], ZT * 2, 0.03)); // spigolo battuto in alto
      for (const s of [-1, 1]) {
        // fascia rossa che segue il gradino
        p.red.push(beam([xn, GNY - 0.14, s * (ZT + 0.005)], [xn + GS + 0.06, BY - 0.12, s * (ZT + 0.005)], 0.01, 0.05));
        // longheroni che scendono dal collo al pianale, coi fazzoletti di rinforzo
        p.gr.push(beam([xn - 0.45, GNY - 0.52, s * 0.55], [xn + GS * 0.8, BY - 0.48, s * 0.55], 0.18, 0.35));
        p.gr.push(box(0.02, 0.3, 0.16, xn + GS * 0.35, (GNY + BY) / 2 - 0.55, s * 0.55));
        p.yel.push(cyl(0.035, 0.035, 0.02, 12, xn + GS * 0.5, (GNY + BY) / 2 - 0.12, s * (ZT + 0.01), Math.PI / 2)); // luce d'ingombro arancio
      }
      // traversa sotto il gradino
      p.gr.push(box(0.14, 0.16, ZT * 2 - 0.3, xn + GS * 0.7, BY - 0.4, 0));
    }
    const xs = CR.tailS, // inizio della coda in discesa (foto 31: addolcita, piu' bassa)
      TD = 0; // la coda resta dritta (non scende)
    // basso solo sotto il corpo centrale e le gondole; poi risale (meta' del rialzo dell'attacco) fino alla coda
    p.wt.push(box(RX0 - xn, 0.3, ZT * 2, (RX0 + xn) / 2, BY - 0.15, 0));
    p.tread.push(plate(RX0 - xn, 0.03, ZT * 2 - 0.04, (RX0 + xn) / 2, BY + 0.01, 0));
    {
      const sh = new THREE.Shape();
      [
        [RX0, BY],
        [RX0 + RXL, BY2],
        [xs, BY2],
        [xs, BY - 0.3],
        [RX0, BY - 0.3],
      ].forEach((q, i) => (i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])));
      sh.closePath();
      const gq = new THREE.ExtrudeGeometry(sh, { depth: ZT * 2, bevelEnabled: false });
      gq.translate(0, 0, -ZT);
      p.wt.push(gq);
      p.tread.push(beam([RX0, BY + 0.01, 0], [RX0 + RXL, BY2 + 0.01, 0], ZT * 2 - 0.04, 0.02));
      p.tread.push(plate(xs - RX0 - RXL, 0.03, ZT * 2 - 0.04, (xs + RX0 + RXL) / 2, BY2 + 0.01, 0));
      p.chr.push(beam([RX0 + RXL - 0.02, BY2 + 0.015, 0], [RX0 + RXL + 0.02, BY2 + 0.015, 0], ZT * 2, 0.03)); // spigolo battuto
      for (const s of [-1, 1]) {
        p.red.push(beam([RX0, BY - 0.12, s * (ZT + 0.005)], [RX0 + RXL, BY2 - 0.12, s * (ZT + 0.005)], 0.01, 0.05));
        p.red.push(box(xs - RX0 - RXL, 0.05, 0.01, (xs + RX0 + RXL) / 2, BY2 - 0.12, s * (ZT + 0.005)));
        p.yel.push(box(xs - RX0 - RXL - 0.4, 0.04, 0.012, (xs + RX0 + RXL) / 2, BY2 - 0.04, s * (ZT + 0.008)));
      }
    }
    {
      const sh = new THREE.Shape();
      [
        [xs - 0.02, BY2],
        [xt, BY2 - TD],
        [xt, BY2 - TD - 0.24],
        [xs - 0.02, BY - 0.3],
      ].forEach((q, i) => (i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])));
      sh.closePath();
      const gq = new THREE.ExtrudeGeometry(sh, { depth: ZT * 2, bevelEnabled: false });
      gq.translate(0, 0, -ZT);
      p.wt.push(gq);
      p.tread.push(beam([xs, BY2 + 0.01, 0], [xt, BY2 - TD + 0.01, 0], ZT * 2 - 0.04, 0.03));
      for (const s of [-1, 1]) p.red.push(beam([xs, BY2 - 0.12, s * (ZT + 0.005)], [xt, BY2 - TD - 0.12, s * (ZT + 0.005)], 0.01, 0.05));
    }
    for (const s of [-1, 1]) {
      p.red.push(box(RX0 - xn - F.GS, 0.05, 0.01, (RX0 + xn + F.GS) / 2, BY - 0.12, s * (ZT + 0.005)));
      p.red.push(box(xn - x0, 0.05, 0.01, (x0 + xn) / 2, GNY - 0.14, s * (ZT + 0.005)));
      p.yel.push(box(RX0 - xn - F.GS - 0.4, 0.04, 0.012, (RX0 + xn + F.GS) / 2, BY - 0.04, s * (ZT + 0.008))); // catarifrangente
      p.gr.push(box(xt - xn - 0.5, 0.35, 0.18, (xt + xn + 0.5) / 2, BY - 0.48, s * 0.55));
    }
    for (let x = xn + 1.0; x < xt; x += 1.3) p.gr.push(box(0.12, 0.2, ZT * 2 - 0.2, x, BY - 0.4, 0));
    for (const ax of CR.axles) {
      p.dk.push(cyl(0.07, 0.07, ZT * 2 + 0.2, 10, ax, CR.wheelR, 0, Math.PI / 2));
      for (const s of [-1, 1]) {
        p.rub.push(cyl(CR.wheelR, CR.wheelR, 0.32, 24, ax, CR.wheelR, s * 0.98, Math.PI / 2));
        p.alu.push(cyl(CR.wheelR * 0.6, CR.wheelR * 0.6, 0.33, 16, ax, CR.wheelR, s * 0.99, Math.PI / 2));
      }
      p.dk.push(box(1.15, 0.05, 0.4, ax, CR.wheelR * 2 + 0.06, 0.98), box(1.15, 0.05, 0.4, ax, CR.wheelR * 2 + 0.06, -0.98)); // parafanghi
    }
    // ringhiera inox fissa sui due bordi, dove il pianale sale al piano rialzato (foto 75, 17): corrimano inclinato,
    // traverso basso che segue la salita, colonnine e un traverso a meta'; c'e' sempre, montata o smontata
    {
      const x0 = RX0,
        x1 = RX0 + RXL + 1.4,
        deck = (x) => (x < RX0 ? BY : x < RX0 + RXL ? lerp(BY, BY2, (x - RX0) / RXL) : BY2),
        top = (x) => BY + 0.55 + ((x - x0) / (x1 - x0)) * (BY2 + 1.0 - BY - 0.55);
      for (const sz of [-1, 1]) {
        const z = sz * (ZT - 0.01);
        p.inox.push(rod([x0, top(x0), z], [x1, top(x1), z], 0.024, 8));
        p.inox.push(rod([x0, deck(x0) + 0.08, z], [RX0 + RXL, BY2 + 0.08, z], 0.018, 6), rod([RX0 + RXL, BY2 + 0.08, z], [x1, BY2 + 0.08, z], 0.018, 6));
        p.inox.push(rod([x0 + 0.3, deck(x0 + 0.3) + 0.3, z], [x1, (top(x1) + BY2) / 2 + 0.05, z], 0.013, 5));
        for (let i = 0; i <= 7; i++) {
          const x = x0 + (i / 7) * (x1 - x0);
          p.inox.push(rod([x, deck(x) + 0.01, z], [x, top(x), z], i % 7 ? 0.014 : 0.024, 6));
        }
      }
      // ringhiera di mezzo, di traverso fra le due ringhiere fisse vicino alle gondole, all'inizio della salita. Bassa
      // abbastanza da non toccare le gondole in volo (li' non scendono sotto 1,95 m da terra: corrimano a 1,72 m)
      const xm = RX0 + 0.03,
        y0 = BY,
        yt = BY + 0.72,
        zz = ZT - 0.01;
      p.inox.push(rod([xm, yt, -zz], [xm, yt, zz], 0.024, 8), rod([xm, y0 + 0.08, -zz], [xm, y0 + 0.08, zz], 0.018, 6), rod([xm, y0 + 0.4, -zz], [xm, y0 + 0.4, zz], 0.013, 5));
      for (let i = 0; i <= 8; i++) {
        const z = -zz + (i / 8) * 2 * zz;
        p.inox.push(rod([xm, y0 + 0.01, z], [xm, yt, z], i % 8 ? 0.014 : 0.024, 6));
      }
    }
    // ruota di scorta sotto il pianale, nel cestello
    p.rub.push(cyl(0.42, 0.42, 0.26, 24, CR.spareX, BY - 0.52, 0));
    p.alu.push(cyl(0.24, 0.24, 0.27, 16, CR.spareX, BY - 0.52, 0));
    p.galv.push(box(1.0, 0.04, 0.06, CR.spareX, BY - 0.67, 0.4), box(1.0, 0.04, 0.06, CR.spareX, BY - 0.67, -0.4));
    // paraurti e fanali
    p.dk.push(box(0.12, 0.18, ZT * 2 - 0.3, xt + 0.05, 0.62, 0));
    for (const s of [-1, 1]) {
      p.red.push(box(0.05, 0.12, 0.3, xt + 0.03, BY2 - TD - 0.12, s * 0.95));
      p.yel.push(box(0.05, 0.08, 0.12, xt + 0.03, BY2 - TD - 0.12, s * 0.7));
      // gambe d'appoggio del collo d'oca
      p.gr.push(box(0.16, GNY - 0.45, 0.16, xn - 0.4, (GNY - 0.45) / 2 + 0.05, s * 0.85));
      p.dk.push(box(0.35, 0.05, 0.35, xn - 0.4, 0.03, s * 0.85));
    }
    // ralla
    p.dk.push(cyl(0.05, 0.05, 0.2, 10, KPX, GNY - 0.52, 0));
    // piedistallo con la cerniera della torre
    {
      // la parte fissa continua la torre (stessa rastremazione), si ferma poco sopra le gondole: li' la cerniera
      const hb = CT.hingeY - BY,
        kx = (CT.baseX - CT.topX) / (CT.pivotY - CT.hingeY - 0.55),
        kz = (CT.baseZ - CT.topZ) / (CT.pivotY - CT.hingeY - 0.55),
        bx = CT.baseX + kx * hb,
        bz = CT.baseZ + kz * hb;
      p.wt.push(taper(CT.baseX, CT.baseZ, bx, bz, hb, BY));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.alu.push(beam([sx * (bx / 2 + 0.01), BY + 0.05, sz * (bz / 2 + 0.01)], [sx * (CT.baseX / 2 + 0.01), CT.hingeY - 0.08, sz * (CT.baseZ / 2 + 0.01)], 0.05, 0.05));
      p.gr.push(box(bx + 0.3, 0.1, bz + 0.5, 0, BY + 0.05, 0), box(CT.baseX + 0.08, 0.07, CT.baseZ + 0.08, 0, CT.hingeY - 0.035, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.gr.push(beam([sx * (bx / 2), BY + 0.1, sz * (bz / 2 + 0.2)], [sx * (bx / 2 - 0.02), BY + 0.6, sz * (bz / 2)], 0.03, 0.12)); // fazzoletti al piede
    }
    for (const s of [-1, 1]) p.gr.push(cyl(0.13, 0.13, 0.22, 16, CT.hingeX, CT.hingeY, s * (CT.baseZ / 2 + 0.11), Math.PI / 2), box(0.36, 0.42, 0.1, CT.hingeX + 0.06, CT.hingeY - 0.14, s * (CT.baseZ / 2 + 0.05)));
    flush(TR, p);
  }
  // stabilizzatori grandi (foto 31): 4 travi zincate che escono dai lati del rimorchio fino al bordo della pedana,
  // col martinetto a vite in fondo su tacco e tavola (passo 1 del montaggio)
  F.outriggers = new THREE.Group();
  R.add(F.outriggers);
  for (const x of CR.outX)
    for (const s2 of [-1, 1]) {
      const g = new THREE.Group(),
        q = P(),
        y = 0.62,
        L2 = SZ - 0.15 - ZT;
      q.galv.push(box(0.2, 0.22, L2 + 0.5, 0, y, s2 * (ZT + L2 / 2 - 0.25)));
      q.gr.push(box(0.28, 0.3, 0.5, 0, y, s2 * (ZT - 0.1)));
      const ze = s2 * (SZ - 0.2);
      q.blu.push(cyl(0.08, 0.1, 0.3, 12, 0, y - 0.25, ze), cyl(CP.jackR + 0.03, CP.jackR + 0.03, 0.025, 18, 0, 0.17, ze));
      q.chr.push(cyl(0.035, 0.035, y - 0.5, 10, 0, (y - 0.4 + 0.18) / 2, ze));
      q.wood.push(box(0.4, 0.1, 0.32, 0, 0.11, ze), box(0.7, 0.05, 0.3, 0, 0.025, ze));
      flush(g, q);
      g.position.x = x;
      F.outriggers.add(g);
    }
  // stabilizzatori piccoli: martinetti a vite (azzurri) sotto il rimorchio, su tacchi e tavole (passo 2)
  F.rimJacks = new THREE.Group();
  R.add(F.rimJacks);
  for (const x of CR.jacks)
    for (const s of [-1, 1]) {
      const g = new THREE.Group(),
        q = P(),
        top = x < XB0 ? GNY - 0.45 : BY - 0.3;
      q.blu.push(cyl(0.07, 0.09, 0.42, 12, 0, top - 0.25, 0), box(0.24, 0.06, 0.24, 0, top - 0.03, 0));
      q.chr.push(cyl(0.03, 0.03, Math.max(0.1, top - 0.62), 10, 0, (top - 0.46 + 0.16) / 2, 0));
      q.blu.push(cyl(CP.jackR, CP.jackR, 0.025, 18, 0, 0.17, 0));
      q.wood.push(box(0.36, 0.1, 0.3, 0, 0.11, 0), box(0.62, 0.05, 0.26, 0, 0.025, 0));
      flush(g, q);
      g.position.set(x, 0, s * (ZT - 0.18));
      g.userData.top = top;
      F.rimJacks.add(g);
    }

  // =====================================================================
  // TORRE (corpo centrale): scatolare rastremata, scaletta, strisce luminose, 2 proiettori, motoriduttore a meta' altezza,
  // tiranti, pistoni. Gruppo con origine sulla cerniera alla base (lato gruppo): si corica verso il gruppo, sul sostegno.
  // I due bracci girano ai lati (z = +-ZA): sulle facce verso i bracci solo le strisce luminose, il resto sulle facce +-x.
  // =====================================================================
  const PZP = 0.14; // il pistone e il suo attacco un po' di lato (z), accanto al motore
  const TOW = (F.tower = new THREE.Group());
  TOW.position.set(CT.hingeX, CT.hingeY, 0);
  R.add(TOW);
  const X0 = -CT.hingeX, // asse della torre nel gruppo
    HT = PY - CT.hingeY - 0.55, // altezza del fusto
    tw = (y) => lerp(CT.baseX, CT.topX, y / HT) / 2, // mezza larghezza lungo x
    td = (y) => lerp(CT.baseZ, CT.topZ, y / HT) / 2; // mezza profondita' lungo z
  {
    const p = P(),
      g = taper(CT.topX, CT.topZ, CT.baseX, CT.baseZ, HT, 0);
    g.translate(X0, 0, 0);
    p.wt.push(g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.alu.push(beam([X0 + sx * tw(0.05), 0.05, sz * td(0.05)], [X0 + sx * tw(HT - 0.05), HT - 0.05, sz * td(HT - 0.05)], 0.05, 0.05));
    for (const y of [HT * 0.33, HT * 0.66]) p.gr.push(box(tw(y) * 2 + 0.08, 0.1, td(y) * 2 + 0.04, X0, y, 0));
    // scaletta di servizio sulla faccia lato cassa (-x)
    for (const sz of [-0.2, 0.2]) p.inox.push(rod([X0 - tw(0.3) - 0.12, 0.3, sz], [X0 - tw(HT - 0.4) - 0.12, HT - 0.4, sz], 0.022, 6));
    for (let y = 0.6; y < HT - 0.5; y += 0.3) p.inox.push(cyl(0.014, 0.014, 0.4, 6, X0 - tw(y) - 0.12, y, 0, Math.PI / 2));
    // MOTORE DEI BRACCI (foto 49, 50): sulla faccia lato gruppo (+x), a meta' altezza. Motoriduttore verticale nero con la
    // scatola bianca sotto, giunto bianco e flangia imbullonata alla mensola; sopra il motore l'attacco del pistone (staffa a
    // triangolo, disegno 70); poi la scatola dei rinvii: dal motore un albero entra sotto, ne escono due che salgono in testa;
    // in cima ogni albero ha il rinvio angolare col pignone (ruota dentata piccola) che ingrana la ruota dentata grande del braccio.
    {
      const F0 = (y) => X0 + tw(y), // faccia +x della torre
        yM = 3.55, // centro del motore
        xm = F0(yM) + 0.27,
        zm = -0.2,
        fin = [];
      // mensola del motore
      p.gr.push(box(0.06, 0.7, 0.5, F0(yM) + 0.03, yM + 0.3, zm), box(0.52, 0.05, 0.46, F0(yM) + 0.26, 4.13, zm));
      for (const sz of [-0.2, 0.2]) p.gr.push(beam([F0(yM) + 0.05, 3.75, zm + sz], [F0(yM) + 0.46, 4.1, zm + sz], 0.03, 0.1));
      // motore nero alettato, scatola bianca sotto (foto 49), flangia color crema e giunto bianco
      p.blk.push(cyl(0.17, 0.17, 0.62, 24, xm, yM, zm));
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * Math.PI * 2;
        fin.push(box(0.012, 0.56, 0.035, xm + Math.cos(an) * 0.18, yM, zm + Math.sin(an) * 0.18, 0, -an));
      }
      p.blk.push(...fin);
      p.wt.push(rbox(0.3, 0.34, 0.26, 0.02, xm + 0.05, yM - 0.42, zm), rbox(0.12, 0.1, 0.1, 0.015, xm + 0.22, yM - 0.05, zm + 0.08));
      p.rub.push(tube([[xm + 0.22, yM - 0.05, zm + 0.14], [xm + 0.12, yM + 0.3, zm + 0.26], [F0(yM) + 0.04, yM + 0.7, zm + 0.25]], 0.02, 12, 6));
      p.wt.push(cyl(0.13, 0.15, 0.24, 20, xm, 4.0, zm));
      p.cr.push(cyl(0.2, 0.2, 0.05, 24, xm, 4.17, zm));
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * Math.PI * 2;
        p.chr.push(cyl(0.014, 0.014, 0.04, 6, xm + Math.cos(an) * 0.17, 4.2, zm + Math.sin(an) * 0.17));
      }
      // attacco del pistone: staffa a triangolo (due piastre) col perno, sopra il motore (foto 49 in verde)
      {
        const yP = CT.pistonY,
          xf0 = F0(yP),
          sh = new THREE.Shape();
        sh.moveTo(0, -0.38);
        sh.lineTo(0.34, 0);
        sh.lineTo(0, 0.38);
        sh.closePath();
        for (const dz of [-0.13, 0.13]) {
          const gq = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false });
          gq.translate(xf0, yP, PZP + dz - 0.015);
          p.gr.push(gq);
        }
        p.gr.push(box(0.04, 0.8, 0.32, xf0 + 0.02, yP, PZP));
        p.chr.push(cyl(0.05, 0.05, 0.36, 14, xf0 + 0.26, yP, PZP, Math.PI / 2));
      }
      // albero dal motore alla scatola dei rinvii
      const yB = 5.35,
        xb = F0(yB) + 0.22;
      p.chr.push(rod([xm, 4.2, zm], [xb, yB - 0.15, zm], 0.035, 12));
      p.gr.push(cyl(0.07, 0.07, 0.1, 12, xm, 4.32, zm), cyl(0.07, 0.07, 0.1, 12, xb, yB - 0.25, zm));
      // scatola dei rinvii (foto 49 in blu, in mezzo) sulla sua mensola
      p.gr.push(rbox(0.36, 0.3, 0.56, 0.04, xb, yB, 0), box(0.24, 0.06, 0.6, F0(yB) + 0.1, yB - 0.18, 0), box(0.04, 0.5, 0.6, F0(yB) + 0.02, yB, 0));
      for (const sz of [-0.2, 0, 0.2]) p.chr.push(cyl(0.014, 0.014, 0.03, 6, xb + 0.181, yB + 0.08, sz, 0, 0, Math.PI / 2));
      // due alberi in testa, coi supporti e le crociere; rinvio angolare in cima
      const yR = PY - CT.hingeY, // asse dei bracci (dalla cerniera)
        RG = CH.gearR,
        rp = CH.pinR,
        aP = 0.87, // pignone in basso verso +x
        xp = X0 + Math.sin(aP) * (RG + rp),
        yp = yR - Math.cos(aP) * (RG + rp);
      F.pins = [];
      for (const s of [1, -1]) {
        const zs = s * 0.16,
          zp = s * (ZA - CH.gearZ);
        p.chr.push(rod([xb, yB + 0.15, zs], [xp + 0.04, yp - 0.16, s * 0.18], 0.04, 12));
        for (const t of [0.12, 0.9]) {
          const x = lerp(xb, xp + 0.04, t),
            y = lerp(yB + 0.15, yp - 0.16, t),
            z = lerp(zs, s * 0.18, t);
          p.gr.push(cyl(0.06, 0.06, 0.08, 12, x, y, z), box(0.13, 0.04, 0.04, x, y + 0.05, z), box(0.04, 0.04, 0.13, x, y + 0.1, z));
        }
        {
          const y = lerp(yB + 0.15, yp - 0.16, 0.5),
            x = lerp(xb, xp + 0.04, 0.5);
          p.gr.push(rbox(0.16, 0.1, 0.14, 0.02, x, y, s * 0.17), box(x - F0(y), 0.05, 0.05, (x + F0(y)) / 2, y, s * 0.17));
        }
        // rinvio angolare (in cima all'albero) e pignone sul suo alberino
        p.gr.push(rbox(0.22, 0.24, 0.2, 0.03, xp + 0.04, yp - 0.04, s * 0.17), box(xp + 0.04 - F0(yp), 0.06, 0.16, (xp + 0.04 + F0(yp)) / 2, yp - 0.04, s * 0.17));
        p.chr.push(cyl(0.035, 0.035, Math.abs(zp - s * 0.17) + 0.06, 10, xp, yp, (zp + s * 0.17) / 2, Math.PI / 2));
        // coperture (foto 18): carter bianco tondo imbullonato sulla corona (si vede solo la dentatura nera sul bordo) e carter
        // sul pignone col rinvio, la presa CEE rossa sotto
        {
          const ring = new THREE.Shape();
          ring.absarc(0, 0, RG - 0.05, 0, Math.PI * 2, false);
          const hl = new THREE.Path();
          hl.absarc(0, 0, CH.redR + 0.01, 0, Math.PI * 2, true);
          ring.holes.push(hl);
          const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.04, bevelEnabled: false, curveSegments: 40 });
          rg.translate(X0, yR, s * (ZA - CH.gearZ) - s * 0.06 - 0.02);
          p.wt.push(rg);
          for (let i = 0; i < 16; i++) {
            const an = (i / 16) * Math.PI * 2;
            p.chr.push(cyl(0.016, 0.016, 0.05, 6, X0 + Math.cos(an) * (RG - 0.1), yR + Math.sin(an) * (RG - 0.1), s * (ZA - CH.gearZ) - s * 0.06, Math.PI / 2));
          }
          // fascia di protezione tutt'attorno alla corona (non si vedono i denti)
          {
            const band = new THREE.CylinderGeometry(RG + 0.05, RG + 0.05, 0.17, 56, 1, true);
            band.rotateX(Math.PI / 2);
            band.translate(X0, yR, s * (ZA - CH.gearZ));
            p.wt.push(band);
            const lip = new THREE.Shape();
            lip.absarc(0, 0, RG + 0.06, 0, Math.PI * 2, false);
            const lh = new THREE.Path();
            lh.absarc(0, 0, RG - 0.12, 0, Math.PI * 2, true);
            lip.holes.push(lh);
            const lg = new THREE.ExtrudeGeometry(lip, { depth: 0.02, bevelEnabled: false, curveSegments: 48 });
            lg.translate(X0, yR, s * (ZA - CH.gearZ) + s * 0.075 - 0.01);
            p.wt.push(lg);
          }
          p.wt.push(rbox(0.36, 0.38, 0.26, 0.06, xp + 0.02, yp - 0.04, zp - s * 0.02));
          p.wt.push(xf(new THREE.CylinderGeometry(0.2, 0.12, 0.3, 20), xp - 0.08, yp + 0.12, zp - s * 0.02, 0, 0, -0.6));
          p.red.push(box(0.08, 0.1, 0.07, xp + 0.12, yp - 0.26, zp - s * 0.02));
        }
        const pin = new THREE.Group();
        pin.position.set(xp, yp, zp);
        pin.add(new THREE.Mesh(gearGeo(rp, 0.04, CH.pinN, 0.09, 0.03), M.chrome));
        TOW.add(pin);
        F.pins.push({ g: pin, s });
      }
      // supporto del giunto del motore che gira (si vede girare quando lavora)
      const ms = (F.motSpin = new THREE.Group());
      ms.position.set(xm, 4.27, zm);
      {
        const q = P();
        q.wt.push(cyl(0.09, 0.09, 0.08, 16, 0, 0, 0));
        for (let i = 0; i < 6; i++) {
          const an = (i / 6) * Math.PI * 2;
          q.dk.push(box(0.04, 0.06, 0.02, Math.cos(an) * 0.08, 0, Math.sin(an) * 0.08, 0, -an));
        }
        flush(ms, q);
      }
      TOW.add(ms);
    }
    // attacchi dei tiranti
    flush(TOW, p);
  }
  // niente tiranti da montato: la torre resta sul pistone idraulico
  F.stays = new THREE.Group();
  R.add(F.stays);
  // sostegno del corpo centrale in trasporto (disegno 65: la scatola con la X vicino al gruppo)
  F.towerRest = new THREE.Group();
  R.add(F.towerRest);
  {
    const p = P(),
      x = CT.restX,
      h = CT.hingeY - BY;
    for (const sz of [-0.45, 0.45]) {
      p.gr.push(box(0.12, h, 0.12, x - 0.4, BY + h / 2, sz), box(0.12, h, 0.12, x + 0.4, BY + h / 2, sz));
      p.gr.push(rod([x - 0.4, BY + 0.05, sz], [x + 0.4, CT.hingeY - 0.08, sz], 0.035, 6), rod([x + 0.4, BY + 0.05, sz], [x - 0.4, CT.hingeY - 0.08, sz], 0.035, 6));
    }
    p.gr.push(box(1.0, 0.1, 1.1, x, CT.hingeY - 0.05, 0));
    p.rub.push(box(0.9, 0.04, 0.9, x, CT.hingeY + 0.005, 0));
    flush(F.towerRest, p);
  }
  // PISTONE (foto 16, 35, 37): uno solo, bianco, telescopico (gli stadi entrano ed escono uno dentro l'altro); dal pianale
  // alla faccia lato gruppo della torre. Alza la torre e da montata la tiene (niente tiranti)
  const PIST = { a: V(CT.pistonX, BY + 0.28, PZP), st: [] };
  {
    const base = new THREE.Group(),
      p = P();
    p.gr.push(box(0.6, 0.12, 0.5, CT.pistonX, BY + 0.06, 0), box(0.1, 0.32, 0.36, CT.pistonX - 0.18, BY + 0.24, 0), box(0.1, 0.32, 0.36, CT.pistonX + 0.18, BY + 0.24, 0));
    p.chr.push(cyl(0.05, 0.05, 0.5, 12, CT.pistonX, BY + 0.28, 0, Math.PI / 2));
    flush(base, p);
    base.position.z = PZP;
    R.add(base);
    // stadi: r, colore
    for (const [r, m] of [
      [0.17, Wt],
      [0.13, Wt],
      [0.095, M.chrome],
    ]) {
      const o = new THREE.Mesh(cyl(r, r, 1, 20), m);
      o.castShadow = true;
      R.add(o);
      const ring = new THREE.Mesh(cyl(r + 0.025, r + 0.025, 0.08, 20), Gr);
      R.add(ring);
      PIST.st.push({ o, ring, r });
    }
    const head = new THREE.Mesh(box(0.3, 0.22, 0.34), Gr);
    R.add(head);
    PIST.head = head;
  }
  const ramPose = () => {
    TOW.updateMatrix();
    const b = V(X0 + tw(CT.pistonY) + 0.26, CT.pistonY, PZP).applyMatrix4(TOW.matrix),
      a = PIST.a,
      d = b.clone().sub(a),
      len = d.length(),
      u = d.clone().normalize(),
      q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), u),
      n = PIST.st.length,
      seg = Math.max(0.6, (len + 0.3 * (n - 1)) / n); // ogni stadio, con la sovrapposizione
    PIST.st.forEach((S, i) => {
      const t0 = Math.min(len - seg, i * (seg - 0.3));
      S.o.scale.set(1, seg, 1);
      S.o.quaternion.copy(q);
      S.o.position.copy(a).addScaledVector(u, t0 + seg / 2);
      S.ring.quaternion.copy(q);
      S.ring.position.copy(a).addScaledVector(u, t0 + seg - 0.03);
    });
    PIST.head.position.copy(b);
    PIST.head.quaternion.copy(q);
  };

  // =====================================================================
  // TESTA: due riduttori coassiali affiancati, asse orizzontale (z) fra i due bracci
  // =====================================================================
  const HEAD = (F.head = new THREE.Group());
  HEAD.position.set(X0, PY - CT.hingeY, 0);
  TOW.add(HEAD);
  {
    const p = P();
    p.wt.push(box(CT.topX + 0.1, 0.9, CT.topZ + 0.1, 0, -0.35, 0));
    p.gr.push(cyl(0.12, 0.12, ZA * 2 + 0.5, 14, 0, 0, 0, Math.PI / 2)); // albero
    for (const s of [-1, 1]) {
      p.gr.push(cyl(CH.redR, CH.redR, 0.3, 28, 0, 0, s * CH.redZ, Math.PI / 2), cyl(CH.redR * 0.72, CH.redR * 0.72, 0.42, 24, 0, 0, s * CH.redZ, Math.PI / 2));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        p.chr.push(cyl(0.022, 0.022, 0.34, 6, Math.cos(a) * (CH.redR - 0.05), Math.sin(a) * (CH.redR - 0.05), s * CH.redZ, Math.PI / 2));
      }
    }
    p.red.push(box(0.12, 0.1, 0.08, CT.topX / 2 + 0.07, -0.55, 0.15)); // presa CEE
    flush(HEAD, p);
  }
  // ---------- bracci: ognuno nel suo piano (z = +-ZA), girano a forbice ----------
  function buildArm(s) {
    // s = +1 braccio A (lato pubblico, coda con l'insegna KAMIKAZE, rosone); s = -1 braccio B (retro, punta piu' piccola, ruota verde)
    const A = new THREE.Group();
    A.position.set(0, 0, s * ZA);
    HEAD.add(A);
    const p = P(),
      t = CA.tZ,
      w0 = CA.wX,
      w1 = CA.wX1;
    p.wt.push(taper(w0, t, w1, t, AL, -AL));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.alu.push(beam([sx * (w0 / 2 + 0.01), 0, sz * (t / 2 + 0.01)], [sx * (w1 / 2 + 0.01), -AL + 0.05, sz * (t / 2 + 0.01)], 0.04, 0.04));
    for (let y = -1.4; y > -AL + 0.6; y -= 1.5) {
      const k = (y + AL) / AL,
        hw = lerp(w1, w0, k) / 2;
      p.gr.push(box(hw * 2 + 0.06, 0.08, t + 0.06, 0, y, 0));
      for (const sx of [-1, 1]) for (const kk of [-1, 1]) p.chr.push(cyl(0.018, 0.018, 0.03, 8, sx * (hw + 0.035), y, kk * 0.09, 0, 0, Math.PI / 2));
    }
    // mozzo
    p.gr.push(cyl(0.42, 0.42, t + 0.12, 28, 0, 0, 0, Math.PI / 2));
    // ruota dentata grande del braccio (corona), dal lato della torre: la fa girare il pignone dell'albero (foto 49 in alto)
    {
      const gg = gearGeo(CH.gearR, CH.redR + 0.04, CH.gearN, 0.07, 0.04);
      gg.translate(0, 0, -s * CH.gearZ);
      p.blk.push(gg);
      for (let i = 0; i < 12; i++) {
        const an = (i / 12) * Math.PI * 2;
        p.chr.push(cyl(0.014, 0.014, 0.09, 6, Math.cos(an) * (CH.redR + 0.08), Math.sin(an) * (CH.redR + 0.08), -s * CH.gearZ, Math.PI / 2));
      }
    }
    // testa in fondo al braccio (giunto a L)
    p.wt.push(box(w1 + 0.12, 0.5, t + 0.1, 0, -AL + 0.25, 0));
    flush(A, p);
    // pannello LED a V solo sulla faccia larga verso fuori (non verso il corpo centrale)
    for (const sz of [s]) {
      const v1 = new THREE.Mesh(new THREE.PlaneGeometry((w0 + w1) / 2 - 0.08, AL - 1.4), vPan);
      v1.position.set(0, -AL / 2 - 0.3, sz * (t / 2 + 0.012));
      if (sz < 0) v1.rotation.y = Math.PI;
      A.add(v1);
    }
    const AL2 = [];
    for (let y = -AL + 0.5; y < -0.6; y += 0.26) {
      const k = (y + AL) / AL,
        hw = lerp(w1, w0, k) / 2;
      for (const sx of [-1, 1]) for (const sz of [s]) AL2.push([sx * (hw - 0.02), y, sz * (t / 2 + 0.03), (y * 3.3) % 2 < 1 ? 0x30e060 : PINK, k]);
    }
    const ab = bulbs(AL2, 0.034);
    A.add(ab);
    F.bulbs.push(ab);
    // coda corta decorata e illuminata (si monta col passo 3)
    const top = new THREE.Group(),
      q = P();
    // tutti e due i bracci uguali (foto 1, 2, 5): in cima l'insegna KAMIKAZE a tetto (due meta' inclinate, piu' basse agli
    // estremi, spigoli tagliati) coi tiranti; sotto, attaccato al braccio, il quadro con la X a spigoli tagliati
    const chamf = (w, h, cl, cr) => {
      const x0 = -w / 2,
        x1 = w / 2,
        y0 = -h / 2,
        y1 = h / 2,
        pts = [[x0 + cl, y0], [x1 - cr, y0], [x1, y0 + cr], [x1, y1 - cr], [x1 - cr, y1], [x0 + cl, y1], [x0, y1 - cl], [x0, y0 + cl]],
        out = [];
      for (const p of pts) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 1e-4) out.push(p);
      if (Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-4) out.pop();
      return out;
    };
    const slab = (pts, d) => {
      const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
      const g2 = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
      g2.translate(0, 0, -d / 2);
      return g2;
    };
    const perim = (pts, step) => {
      const o = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.max(1, Math.round(L / step));
        for (let j = 0; j < n; j++) o.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
      }
      return o;
    };
    q.wt.push(taper(w0 * 0.75, t, w0, t, AU, 0.1)); // coda sopra il mozzo: in trasporto ripiegata verso il rimorchio
    q.gr.push(xf(slab(chamf(0.9, 0.9, 0.13, 0.13), t + 0.1), 0, AU - 0.45)); // davanti al braccio, da tutte e due le facce
    flush(top, q);
    const SG = new THREE.Group(),
      YS = AU + 0.62,
      SA = 0.15, // inclinazione di ogni meta'
      HW2 = 1.42, // larghezza di una meta'
      SH2 = 0.78,
      CF = 0.16, // spigolo tagliato
      qs = P(),
      qr = P(),
      SFOLD = []; // meta' sinistra: in trasporto l'insegna si richiude su se stessa (a libro)
    SG.position.set(0, YS, 0);
    SG.rotation.y = s > 0 ? 0 : Math.PI; // si legge dal lato del suo braccio; dall'altra parte a rovescio
    top.add(SG);
    for (const sx of [-1, 1]) {
      const h = new THREE.Group(),
        cx = (sx * Math.cos(SA) * HW2) / 2,
        cy = (-Math.sin(SA) * HW2) / 2,
        rz = -sx * SA;
      h.position.set(cx, cy, 0);
      h.rotation.z = rz;
      const hg = new THREE.Group(),
        HB = [];
      SG.add(hg);
      hg.add(h);
      if (sx < 0) SFOLD.push(hg);
      const qh = P();
      qh.gr.push(slab(chamf(HW2 + 0.02, SH2 + 0.06, sx < 0 ? CF : 0, sx > 0 ? CF : 0), 0.14));
      flush(h, qh);
      const pg = new THREE.PlaneGeometry(HW2, SH2),
        uv = pg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (sx > 0 ? 0.5 : 0));
      const f1 = new THREE.Mesh(pg, signM),
        f2 = new THREE.Mesh(pg, signMB);
      f1.position.z = 0.075 + (sx > 0 ? 0.003 : 0);
      f2.position.z = -0.075 - (sx > 0 ? 0.003 : 0);
      h.add(f1, f2);
      // lampadine sul bordo della meta' (in coordinate dell'insegna)
      const c = Math.cos(rz),
        n = Math.sin(rz);
      perim(chamf(HW2 + 0.02, SH2 + 0.06, sx < 0 ? CF : 0, sx > 0 ? CF : 0), 0.1).forEach(([x, y], i, A2) => {
        if (Math.abs(x - (-sx * (HW2 + 0.02)) / 2) < 0.02) return; // non sul giunto in mezzo
        for (const sz of [-1, 1]) HB.push([cx + x * c - y * n, cy + x * n + y * c, sz * 0.085, 0xfff2c8, i / A2.length]);
      });
      const hb = bulbs(HB, 0.034);
      hg.add(hb);
      F.bulbs.push(hb);
    }
    qs.gr.push(box(0.12, SH2 * 0.92, 0.13, 0, -0.04, 0)); // giunto in mezzo
    const yE = -Math.sin(SA) * HW2 - SH2 / 2 + 0.05;
    for (const sx of [-1, 1]) qr.inox.push(rod([sx * 1.3, yE, 0], [0, AU - 1.9 - YS, 0], 0.012, 4));
    flush(SG, qs);
    const rods = new THREE.Group();
    flush(rods, qr);
    SG.add(rods);
    top.add(quad(0.84, 0.84, xM, 0, AU - 0.45, t / 2 + 0.054, 0), quad(0.84, 0.84, xM, 0, AU - 0.45, -t / 2 - 0.054, Math.PI));
    for (const sz of [-1, 1]) {
      const v2 = new THREE.Mesh(new THREE.PlaneGeometry(CA.wX * 0.6, AU - 1.3), vPan);
      v2.position.set(0, AU / 2 - 0.3, sz * (t / 2 + 0.012));
      if (sz < 0) v2.rotation.y = Math.PI;
      top.add(v2);
    }
    const TL = [];
    for (let y = 0.6; y < AU - 0.9; y += 0.26) for (const sx of [-1, 1]) for (const sz of [-1, 1]) TL.push([sx * (CA.wX * 0.36), y, sz * (t / 2 + 0.03), (y * 3.3) % 2 < 1 ? 0x2ce060 : PINK, 0.5 + y / 20]);
    // LED attorno al quadro con la X (foto 5): rossi
    perim(chamf(0.9, 0.9, 0.13, 0.13), 0.075).forEach(([x, y], i, A2) => {
      for (const sz of [-1, 1]) TL.push([x, AU - 0.45 + y, sz * (t / 2 + 0.06), 0xff4a3a, i / A2.length]);
    });
    const tb = bulbs(TL, 0.036);
    top.add(tb);
    F.bulbs.push(tb);
    A.add(top);
    return { g: A, top, sign: SG, fold: SFOLD, rods, t, s };
  }
  F.arms = [buildArm(1), buildArm(-1)];
  // trasporto (foto 16, 17): la coda sopra il mozzo ripiegata verso il rimorchio, di fianco al braccio; l'insegna richiusa a libro
  F.armFold = (f) => {
    for (const A of F.arms) {
      A.top.rotation.z = Math.PI * f;
      A.top.position.z = A.s * (A.t + 0.1) * f;
      for (const hg of A.fold) {
        hg.rotation.y = Math.PI * f;
        hg.position.z = -0.17 * f;
      }
      A.rods.visible = f < 0.05;
    }
  };
  // rosone (sul mozzo del braccio A, guarda il pubblico) e ruota a raggi verde liscia (sul braccio B, guarda il retro)
  const ROS = (F.rosone = new THREE.Group());
  const rosDisc = (ROSG) => {
    const d = new THREE.Group();
    ROSG.add(d);
    {
      // anello e stella a 8 punte in lamiera; fra le punte e l'anello e' vuoto (foto 72)
      const pr = P(),
        an = new THREE.Shape();
      an.absarc(0, 0, CH.rosR, 0, Math.PI * 2, false);
      const ho = new THREE.Path();
      ho.absarc(0, 0, (CH.rosR - 0.02) * 0.86, 0, Math.PI * 2, true);
      an.holes.push(ho);
      pr.dk.push(xf(new THREE.ExtrudeGeometry(an, { depth: 0.12, bevelEnabled: false, curveSegments: 40 }), 0, 0, -0.055));
      const st = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + Math.PI / 2,
          r = (i % 2 ? 0.47 : 0.85) * (CH.rosR - 0.02);
        st.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
      }
      pr.gr.push(xf(new THREE.ExtrudeGeometry(new THREE.Shape(st), { depth: 0.09, bevelEnabled: false }), 0, 0, -0.025));
      // le 8 punte attaccate all'anello con una piastrina
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 2,
          r = (CH.rosR - 0.02) * 0.855;
        pr.dk.push(box(0.05, 0.05, 0.06, Math.cos(a) * r, Math.sin(a) * r, 0.0, 0, 0, a));
      }
      flush(d, pr);
    }
    const rf = new THREE.Mesh(new THREE.CircleGeometry(CH.rosR - 0.02, 48), rosM);
    rf.position.z = 0.068;
    d.add(rf);
    const RL = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      RL.push([Math.cos(a) * (CH.rosR - 0.02), Math.sin(a) * (CH.rosR - 0.02), 0.07, C.livrea === "2025" ? 0xfff6dc : i % 2 ? 0x30ff70 : 0xffffff, i / 40]);
    }
    // lampadine sul contorno della stella
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2 + Math.PI / 2,
        a1 = ((i + 1) / 16) * Math.PI * 2 + Math.PI / 2,
        r0 = (i % 2 ? 0.47 : 0.85) * (CH.rosR - 0.02) * 0.93,
        r1 = (i % 2 ? 0.85 : 0.47) * (CH.rosR - 0.02) * 0.93;
      for (let j = 0; j < 3; j++) {
        const t = j / 3,
          x = Math.cos(a0) * r0 * (1 - t) + Math.cos(a1) * r1 * t,
          y = Math.sin(a0) * r0 * (1 - t) + Math.sin(a1) * r1 * t;
        RL.push([x, y, 0.075, 0xfff6dc, i / 16]);
      }
    }
    const rb = bulbs(RL, 0.045);
    d.add(rb);
    F.bulbs.push(rb);
    // dietro: la ruota a raggi verde (da dietro il rosone si vede cosi')
    const pg = P();
    pg.grn.push(xf(new THREE.TorusGeometry(CH.rosR - 0.06, 0.05, 10, 48), 0, 0, -0.1), cyl(0.18, 0.18, 0.16, 20, 0, 0, -0.1, Math.PI / 2));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pg.grn.push(rod([0, 0, -0.1], [Math.cos(a) * (CH.rosR - 0.1), Math.sin(a) * (CH.rosR - 0.1), -0.1], 0.035, 8));
    }
    flush(d, pg);
  };
  rosDisc(ROS);
  {
    ROS.userData.home = { arm: F.arms[0].g, pos: V(0, 0, CA.tZ / 2 + 0.12) };
    F.arms[0].g.add(ROS);
    ROS.position.copy(ROS.userData.home.pos);
  }
  {
    // secondo rosone, uguale, sul braccio B: guarda il retro
    const R2 = (F.ros2 = new THREE.Group());
    rosDisc(R2);
    R2.position.set(0, 0, -(CA.tZ / 2 + 0.12));
    R2.rotation.y = Math.PI;
    F.arms[1].g.add(R2);
  }

  // =====================================================================
  // GONDOLE A V: origine al centro in alto; +z locale = verso cui guardano i passeggeri (fuori)
  // =====================================================================
  const ca = Math.cos(ANG),
    sa = Math.sin(ANG);
  const seatG = merge([rbox(0.46, 0.78, 0.1, 0.04, 0, 0.42, -0.22), rbox(0.44, 0.09, 0.4, 0.03, 0, -0.04, 0), rbox(0.08, 0.3, 0.36, 0.03, -0.22, 0.1, 0), rbox(0.08, 0.3, 0.36, 0.03, 0.22, 0.1, 0)]);
  const barG = merge([rbox(0.09, 0.48, 0.08, 0.035, -0.13, -0.24, 0.05), rbox(0.09, 0.48, 0.08, 0.035, 0.13, -0.24, 0.05), rbox(0.36, 0.1, 0.12, 0.04, 0, -0.46, 0.14)]);
  F.gLedM = new THREE.MeshBasicMaterial({ color: 0x151515, toneMapped: false }); // fari bianchi sotto le gondole
  const hoodPts = [
    [-0.72, 0.25],
    [-0.25, 0.33],
    [0.25, 0.23],
    [0.62, -0.12],
    [0.83, -0.55],
    [0.85, -1.15],
  ];
  for (const hq of hoodPts) hq[0] *= GW / 0.85; // la cupola segue la larghezza della gondola
  function buildHalf(k, body, q) {
    const H = new THREE.Group();
    H.rotation.z = k * ANG;
    body.add(H);
    const p = P(),
      X = (x) => k * x;
    // vasca (bassa: sopra si vedono le basi rosse dei sedili)
    p.alu.push(box(HL, 0.45, GW * 2, X(HL / 2), -1.425, 0));
    p.alu.push(beam([X(0), -1.65, GW - 0.05], [X(HL), -1.65, GW - 0.05], 0.06, 0.06), beam([X(0), -1.65, -GW + 0.05], [X(HL), -1.65, -GW + 0.05], 0.06, 0.06));
    p.gr.push(beam([X(0), -1.19, GW + 0.02], [X(HL + 0.05), -1.19, GW + 0.02], 0.05, 0.05), beam([X(0), -1.19, -GW - 0.02], [X(HL + 0.05), -1.19, -GW - 0.02], 0.05, 0.05));
    // punta
    // (la punta a facce si costruisce sotto, con le decorazioni)
    // fianco interno: pannello + barre fino in cima
    // fianco interno (verso il corpo centrale): pannello basso + griglia fino in cima; PIENO solo al centro della gondola,
    // dove sopra c'e' l'attacco del braccio (foto 74): lamiera dal fondo al tetto, con la cornice
    p.alu.push(box(HL, 0.45, 0.04, X(HL / 2), -0.95, -GW + 0.02));
    const AW = 0.5; // meta' larghezza del tratto pieno dell'attacco
    for (const y of [-0.45, -0.15, 0.1]) p.inox.push(rod([X(AW), y, -GW + 0.03], [X(HL - 0.05), y, -GW + 0.03], 0.018, 6));
    for (let i = 0; i <= 4; i++) {
      const x = X(AW + 0.1 + i * ((HL - AW - 0.2) / 4));
      p.inox.push(rod([x, -0.26, -GW + 0.03], [x, 0.25, -GW + 0.03], 0.02, 6));
    }
    p.wt.push(box(AW, 1.42, 0.06, X(AW / 2), -0.5, -GW + 0.03));
    p.gr.push(box(0.07, 1.42, 0.08, X(AW), -0.5, -GW + 0.04), box(AW, 0.08, 0.1, X(AW / 2), 0.2, -GW + 0.05), box(AW, 0.06, 0.08, X(AW / 2), -0.7, -GW + 0.05));
    // fanali tondi sulla punta e lungo il fondo
    for (const z of [-0.22, 0.22]) p.wt.push(cyl(0.05, 0.05, 0.04, 10, X(HL + NL - 0.05), -1.42, z, 0, 0, Math.PI / 2));
    for (const x of [0.8, 2.2]) p.wt.push(cyl(0.04, 0.04, 0.03, 10, X(x), -1.55, GW + 0.02, Math.PI / 2));
    // 4 file da 2 posti affiancati per semi-gondola: tutti guardano verso la punta (foto 29, 30, 38-40); base rossa col rombo
    const yaw = (k * Math.PI) / 2;
    for (const x of SEATX) {
      p.red.push(box(0.5, 0.27, GW * 2 - 0.16, X(x), -1.07, 0));
      for (const r of [0, 1]) {
        const sg = seatG.clone();
        sg.rotateY(yaw); // inclinati come la semi-gondola
        sg.translate(X(x), -0.95, r ? -0.36 : 0.36);
        p.blk.push(sg);
      }
    }
    flush(H, p);
    // PUNTA A FACCE (foto 19, 20, 38): tronco di piramide dal fondo della vasca fin sotto la gabbia, faccia davanti col ventaglio,
    // facce di lato con la riga rossa, sotto i fanali tondi a coppie
    {
      const Pt = (d, y, z) => [X(HL + d), y, z],
        y0 = -1.66,
        y1 = -0.42,
        ty0 = -1.36,
        ty1 = -1.0,
        tz = 0.15;
      const face = (a, b, c, d, m) => {
        const gq = new THREE.BufferGeometry();
        gq.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
        gq.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        gq.setIndex([0, 1, 2, 0, 2, 3]);
        gq.computeVertexNormals();
        const o = new THREE.Mesh(gq, m);
        o.castShadow = o.receiveShadow = true;
        H.add(o);
      };
      const B0 = Pt(0, y0, -GW),
        B1 = Pt(0, y0, GW),
        B2 = Pt(0, y1, GW),
        B3 = Pt(0, y1, -GW),
        T0 = Pt(NL, ty0, -tz),
        T1 = Pt(NL, ty0, tz),
        T2 = Pt(NL, ty1, tz),
        T3 = Pt(NL, ty1, -tz);
      face(T0, T1, T2, T3, noseFM); // davanti
      face(B1, T1, T2, B2, noseFM); // fianco esterno (verso la pedana)
      face(T0, B0, B3, T3, noseSM); // fianco interno
      face(B3, B2, T2, T3, noseSM); // sopra
      face(B0, B1, T1, T0, Alu); // sotto
      // sotto la punta: 2 file da 4 lucine a led bianchi quadrate, verso il basso e la punta (foto 77): 8 per meta' gondola
      {
        const nx = k * 0.3,
          ny = -0.8,
          nl = Math.hypot(nx, ny),
          o = new THREE.Object3D(),
          cells = [],
          lens = [];
        for (const f of [0.27, 0.62]) {
          const hw = GW + (tz - GW) * f,
            x = X(f * NL + HL),
            y = y0 + f * (ty0 - y0);
          for (const u of [-0.72, -0.24, 0.24, 0.72]) {
            const z = u * hw;
            o.position.set(x + (nx / nl) * 0.012, y + (ny / nl) * 0.012, z);
            o.lookAt(x + nx, y + ny, z);
            o.updateMatrix();
            cells.push(new THREE.BoxGeometry(0.12, 0.12, 0.03).applyMatrix4(o.matrix));
            lens.push(new THREE.PlaneGeometry(0.095, 0.095).translate(0, 0, 0.016).applyMatrix4(o.matrix));
          }
        }
        H.add(mesh(merge(cells), Blk), new THREE.Mesh(merge(lens), F.gLedM));
      }
      // fanali tondi a coppie sulla faccia davanti e su quella esterna (foto 19)
      const L = [];
      for (const [d, y, z] of [
        [NL + 0.005, -1.18, -0.07],
        [NL + 0.005, -1.18, 0.07],
        [NL * 0.55, -1.36, GW * 0.66],
        [NL * 0.55, -1.36, GW * 0.48],
        [NL * 0.55, -0.9, GW * 0.6],
        [NL * 0.55, -0.9, GW * 0.42],
      ]) {
        const c = Pt(d, y, z);
        L.push(xf(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), c[0], c[1], c[2], 0, 0, Math.PI / 2));
      }
      const lm = new THREE.Mesh(merge(L), M.chrome);
      H.add(lm);
      // GRATA A PUNTA (foto 19-21), FISSA: dall'arco in fondo alla cupola le barre scendono e convergono sul bordo alto della
      // punta; due archi intermedi. Non si apre: sotto c'e' lo spazio del primo posto.
      {
        const p3 = P(),
          prof = hoodPts.filter((q2) => q2[1] > -0.5),
          tip = (z) => Pt(NL - 0.03, ty1 + 0.03, clamp(z, -tz, tz) * 0.9),
          x0 = X(HL + 0.01);
        for (const [z, y] of prof) p3.inox.push(rod([x0, y, z], tip(z), 0.017, 6));
        for (const t of [0, 0.36, 0.7, 1]) {
          const Lp = prof.map(([z, y]) => {
            const e = tip(z);
            return [lerp(x0, e[0], t), lerp(y, e[1], t), lerp(z, e[2], t)];
          });
          for (let j = 0; j < Lp.length - 1; j++) p3.inox.push(rod(Lp[j], Lp[j + 1], t === 0 || t === 1 ? 0.02 : 0.015, 5));
        }
        // fianchi: dall'ultimo punto dell'arco al bordo della punta, i due lati chiusi
        const zo = prof[prof.length - 1],
          zi = prof[0];
        p3.inox.push(rod([x0, zo[1], zo[0]], Pt(0, y1, GW - 0.02), 0.017, 6), rod([x0, zi[1], zi[0]], Pt(0, y1, -GW + 0.02), 0.017, 6));
        p3.inox.push(rod(Pt(0, y1, GW - 0.02), tip(GW), 0.017, 6), rod(Pt(0, y1, -GW + 0.02), tip(-GW), 0.017, 6));
        flush(H, p3);
      }
    }
    H.add(quad(HL - 0.9, 0.2, noseSM, X((HL - 0.9) / 2 + 0.45), -1.32, GW + 0.006, 0));
    for (const x of SEATX) H.add(quad(0.32, 0.24, seatM, X(x), -1.07, GW - 0.075));
    // griglia a cupola: SOPRA e' fissa, con la sua struttura; si apre SOLO la griglia di lato (verso la pedana),
    // incernierata in mezzo, sopra la griglia laterale, sulla trave della struttura
    const HI = 2; // punto del profilo dove sta la cerniera
    {
      const fp = P(),
        top = hoodPts.slice(0, HI + 1);
      for (const [z, y] of top) fp.inox.push(rod([X(0.04), y, z], [X(HL - 0.02), y, z], 0.018, 6));
      for (let i = 0; i <= 6; i++) {
        const x = X(0.04 + i * ((HL - 0.06) / 6));
        for (let j = 0; j < top.length - 1; j++) fp.inox.push(rod([x, top[j][1], top[j][0]], [x, top[j + 1][1], top[j + 1][0]], 0.016, 5));
      }
      // struttura sopra: trave della cerniera, trave di colmo e traversi alle testate e in mezzo
      const [zh, yh] = hoodPts[HI],
        [zc, yc] = hoodPts[1];
      fp.gr.push(box(HL - 0.02, 0.07, 0.07, X(HL / 2), yh + 0.03, zh));
      fp.gr.push(box(HL - 0.02, 0.06, 0.06, X(HL / 2), yc + 0.03, zc));
      for (const x of [0.06, HL / 2, HL - 0.04]) {
        fp.gr.push(beam([X(x), hoodPts[0][1] + 0.02, hoodPts[0][0]], [X(x), yc + 0.03, zc], 0.05, 0.05));
        fp.gr.push(beam([X(x), yc + 0.03, zc], [X(x), yh + 0.03, zh], 0.05, 0.05));
      }
      // cardini sulla trave
      for (const x of [0.3, HL / 2, HL - 0.3]) fp.gr.push(cyl(0.035, 0.035, 0.12, 8, X(x), yh + 0.03, zh, 0, 0, Math.PI / 2));
      flush(H, fp);
    }
    const hood = new THREE.Group();
    hood.position.set(0, hoodPts[HI][1], hoodPts[HI][0]);
    H.add(hood);
    const hp = P();
    const pts = hoodPts.slice(HI).map(([z, y]) => [z - hoodPts[HI][0], y - hoodPts[HI][1]]);
    for (const [z, y] of pts.slice(1)) hp.inox.push(rod([X(0.04), y, z], [X(HL - 0.02), y, z], 0.018, 6));
    hp.inox.push(rod([X(0.04), -0.02, 0], [X(HL - 0.02), -0.02, 0], 0.02, 6));
    for (let i = 0; i <= 6; i++) {
      const x = X(0.04 + i * ((HL - 0.06) / 6));
      for (let j = 0; j < pts.length - 1; j++) hp.inox.push(rod([x, pts[j][1] - (j ? 0 : 0.02), pts[j][0]], [x, pts[j + 1][1], pts[j + 1][0]], 0.016, 5));
    }
    flush(hood, hp);
    // maniglioni a scatto (ad aria)
    const bars = [];
    for (const x of SEATX)
      for (const r of [0, 1]) {
        const b = new THREE.Mesh(barG, Blk);
        b.rotation.order = "YXZ";
        b.rotation.y = yaw;
        b.position.set(X(x), -0.95 + 0.78, r ? -0.36 : 0.36);
        b.castShadow = true;
        H.add(b);
        bars.push(b);
      }
    q.hoods.push(hood);
    q.bars.push(...bars);
    return H;
  }
  function buildGondola(k, s) {
    const G = new THREE.Group(),
      body = new THREE.Group();
    G.add(body);
    const q = { g: G, body, bars: [], hoods: [], s, open: 0, bar: 0, tight: 0, lock: 1, w: 0 };
    buildHalf(1, body, q);
    buildHalf(-1, body, q);
    // centro: freccia rossa e gialla fuori, attacco al braccio in alto
    {
      const p = P();
      // pezzo centrale alto fino alla gabbia, freccia rossa e gialla (foto 29, 40)
      p.alu.push(box(0.56, 0.5, GW * 2 + 0.02, 0, -1.42, 0), box(0.5, 1.5, 0.12, 0, -0.45, GW - 0.04), box(0.5, 1.5, 0.12, 0, -0.45, -GW + 0.04));
      p.gr.push(box(0.7, 0.24, 0.5, 0, 0.12, -(ZG - ZA) * 0));
      flush(body, p);
      body.add(quad(0.46, 1.9, arrow2M, 0, -0.72, GW + 0.022, 0), quad(0.46, 1.9, arrow2M, 0, -0.72, -GW - 0.022, Math.PI));
    }
    body.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    if (s < 0) G.rotation.y = Math.PI;
    F.gond.push(q);
    for (const kk of [1, -1]) for (let c = 0; c < 4; c++) for (const r of [0, 1]) F.seats.push({ car: k, q: F.seats.filter((x) => x.car === k).length, agent: null, k: kk, c, r, x: seatLocal(kk, c, r).x });
    return q;
  }
  // =====================================================================
  // GIUNTO GONDOLA-BRACCIO (foto 74): il braccio scende accanto al corpo centrale e finisce in un blocco squadrato che si
  // imbullona sul tetto della gondola, sul suo lato interno (la gondola sta di fianco, verso fuori). Gondola solidale al braccio.
  // =====================================================================
  function attachGondola(arm, q) {
    const dz = arm.s * (ZG - ZA), // centro della gondola, in fuori rispetto al braccio
      J = new THREE.Group(),
      p = P(),
      yT = -CG.lDown; // tetto della gondola
    J.position.set(0, -AL, 0);
    arm.g.add(J);
    p.wt.push(box(CA.wX1 + 0.1, CG.lDown + 0.3, CA.tZ + 0.12, 0, yT / 2 + 0.05, 0)); // blocco in fondo al braccio
    p.gr.push(box(CA.wX1 + 0.3, 0.06, CA.tZ + 0.4, 0, yT + 0.03, arm.s * 0.08)); // piastra sul tetto della gondola
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.chr.push(cyl(0.025, 0.025, 0.05, 8, x * (CA.wX1 / 2 + 0.08), yT + 0.07, arm.s * 0.08 + z * (CA.tZ / 2 + 0.12)));
    // fazzoletti di rinforzo e la trave sul tetto lungo la gondola
    for (const x of [-1, 1]) p.gr.push(beam([x * (CA.wX1 / 2 + 0.05), yT + 0.35, 0], [x * (CA.wX1 / 2 + 0.6), yT + 0.06, 0], 0.08, 0.04));
    p.gr.push(box(1.6, 0.1, 0.22, 0, yT + 0.05, arm.s * 0.05));
    // le 2 aste che legano la gondola al braccio: dal braccio (piu' su) al tetto delle due semi-gondole, lato interno
    {
      const zi = dz + (arm.s > 0 ? -GW + 0.06 : GW - 0.06),
        ca = Math.cos(ANG),
        sa = Math.sin(ANG);
      for (const sx of [-1, 1]) {
        const P2 = [CG.offX + sx * 1.75 * ca, yT + 1.75 * sa + 0.02, zi];
        p.inox.push(rod([0, 2.1, 0], P2, 0.035, 10));
        p.gr.push(box(0.12, 0.06, 0.12, P2[0], P2[1], P2[2]), cyl(0.06, 0.06, 0.1, 12, 0, 2.1, 0, Math.PI / 2));
      }
    }
    flush(J, p);
    q.joint = { arm, J, pos: V(CG.offX, yT, dz), ry: arm.s > 0 ? 0 : Math.PI };
    J.add(q.g);
    q.g.position.copy(q.joint.pos);
    q.g.rotation.set(0, q.joint.ry, 0);
  }
  F.arms.forEach((A, k) => {
    const q = buildGondola(k, A.s);
    attachGondola(A, q);
    // in trasporto le gondole fanno da vano di carico: tacchi, tubi, cavi, manichette
    const c = (q.cargo = new THREE.Group()),
      p = P();
    for (let i = 0; i < 7; i++) p.wood.push(box(0.36, 0.12, 0.28, -1.6 + i * 0.5, -1.38, 0.25 * ((i % 2) * 2 - 1)));
    p.galv.push(rod([-2, -1.25, -0.4], [2, -1.25, -0.4], 0.05, 8), rod([-2, -1.18, -0.3], [2, -1.18, -0.3], 0.05, 8));
    p.rub.push(xf(new THREE.TorusGeometry(0.3, 0.05, 8, 20), 1.2, -1.3, 0.3, Math.PI / 2), xf(new THREE.TorusGeometry(0.25, 0.04, 8, 20), -1.0, -1.3, -0.1, Math.PI / 2));
    flush(c, p);
    c.visible = false;
    q.body.add(c);
    // carrellini (azzurri) sotto la gondola, per spostarla quando non e' agganciata
    const cr = (q.cart = new THREE.Group()),
      pc = P();
    for (const x of [-1.6, 1.6])
      for (const z of [-0.55, 0.55]) {
        pc.blu.push(box(0.5, 0.08, 0.16, x, -CG.drop - 0.06 + Math.abs(x) * Math.sin(CG.V), z));
        pc.blk.push(cyl(0.06, 0.06, 0.05, 12, x - 0.15, -CG.drop - 0.1 + Math.abs(x) * Math.sin(CG.V), z, Math.PI / 2), cyl(0.06, 0.06, 0.05, 12, x + 0.15, -CG.drop - 0.1 + Math.abs(x) * Math.sin(CG.V), z, Math.PI / 2));
      }
    flush(cr, pc);
    cr.visible = false;
    q.body.add(cr);
  });
  // in trasporto e in montaggio le gondole restano al loro posto, sui carrellini; prima di alzare la torre si spostano un
  // po' in fuori (F.gOut), poi rientrano sotto gli attacchi e si agganciano (F.gondK)
  // da smontate stanno strette al corpo centrale (lato interno a filo del piedistallo), il piu' possibile dentro il rimorchio
  const ZGT = 0.42 + GW;
  const GT = [
    { pos: V(CG.offX, PY - AL - CG.lDown, ZGT), ry: 0, s: 1 },
    { pos: V(CG.offX, PY - AL - CG.lDown, -ZGT), ry: Math.PI, s: -1 },
  ];
  F.gOut = 0;
  const _m = new THREE.Matrix4(),
    _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    _p = V(0, 0, 0),
    _s = V(1, 1, 1);
  F.gondK = 1; // 1 = appese ai bracci, 0 = sul pianale (trasporto)
  const _ri = new THREE.Matrix4();
  const gondPose = () => {
    F.gond.forEach((q, i) => {
      const j = q.joint;
      if (F.gondK >= 0.999) {
        if (q.g.parent !== j.J) j.J.add(q.g);
        q.g.position.copy(j.pos);
        q.g.rotation.set(0, j.ry, 0);
      } else {
        if (q.g.parent !== R) R.add(q.g);
        j.J.updateWorldMatrix(true, false);
        R.updateWorldMatrix(true, false);
        _m.compose(j.pos, _q.setFromEuler(_e.set(0, j.ry, 0)), _s.set(1, 1, 1)).premultiply(j.J.matrixWorld).premultiply(_ri.copy(R.matrixWorld).invert());
        _m.decompose(_p, _q, _s);
        const k = smooth(0, 1, F.gondK),
          t = GT[i];
        q.g.position.copy(t.pos).lerp(_p, k);
        q.g.position.z += t.s * (ZG - ZGT) * smooth(0, 1, F.gOut) * (1 - k); // in avanti fino sotto l'attacco
        q.g.quaternion.copy(_q2.setFromEuler(_e.set(0, t.ry, 0))).slerp(_q, k);
        _s.set(1, 1, 1);
      }
      q.cargo.visible = F.gondK < 0.05 && F.asmK[2] < 0.05;
      if (q.cart) q.cart.visible = F.gondK < 0.999;
    });
  };
  const _qY = new THREE.Quaternion();
  F.seatM = (s, out, sc) => {
    const gd = F.gond[s.car],
      L0 = seatLocal(s.k, s.c, s.r);
    _q2.setFromAxisAngle(V(0, 0, 1), s.k * ANG).multiply(_qY.setFromAxisAngle(V(0, 1, 0), (s.k * Math.PI) / 2)); // inclinato come il sedile, guarda la punta
    out.compose(V(L0.x, L0.y + 0.05 - 0.93 * sc, L0.z), _q2, V(1, 1, 1));
    return out.premultiply(gd.body.matrixWorld);
  };
  // punto dove si sta in piedi davanti al posto: sul camminamento di fuori, accanto alla gondola appesa
  F.standAt = (s) => {
    const L0 = seatLocal(s.k, s.c, s.r),
      sg = s.car === 0 ? 1 : -1;
    return { x: CG.offX + (s.car === 0 ? L0.x : -L0.x), z: sg * 2.85 };
  };
  F.allClosed = () => F.gond.every((q) => q.open < 0.5);

  // =====================================================================
  // PEDANA: telaio zincato (correnti + traverse) su martinetti a vite con piattello, tacchi e tavole; numerazione rosa;
  // fasce bianco/rosso su telaietti a X; pannelli mandorlati nelle campate; passerella d'entrata piu' bassa (pubblico),
  // passerella sul retro piu' stretta; rialzi a cuneo; rialzo dell'attacco; pali luce in bussola; recinzione; cavi e prese CEE.
  // Ogni pezzo e' un gruppo a se': il montaggio li fa comparire uno a uno.
  // =====================================================================
  const PD = (F.ped = new THREE.Group());
  R.add(PD);
  const PC = (F.pieces = { jacks: [], frame: [], skirts: [], deck: [], panels: [], wedges: [], poles: [], fence: [], cables: [], tick: [] });
  const piece = (list, p, extra) => {
    const g = new THREE.Group();
    flush(g, p);
    if (extra) extra(g);
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    PD.add(g);
    list.push(g);
    return g;
  };
  // ---------- numerazione rosa a vernice (atlante di scritte) ----------
  const ATL = document.createElement("canvas");
  ATL.width = 1024;
  ATL.height = 512;
  const atx = ATL.getContext("2d"),
    LBL = [],
    atlT = new THREE.CanvasTexture(ATL);
  atlT.colorSpace = THREE.SRGBColorSpace;
  const lblM = new THREE.MeshBasicMaterial({ map: atlT, transparent: true, alphaTest: 0.2, color: 0xffffff, side: THREE.DoubleSide });
  const lblIdx = (s) => {
    let i = LBL.indexOf(s);
    if (i >= 0) return i;
    i = LBL.push(s) - 1;
    const cx = (i % 16) * 64,
      cy = ((i / 16) | 0) * 64;
    atx.save();
    atx.translate(cx + 32, cy + 34);
    atx.rotate(((i * 37) % 11) * 0.02 - 0.1);
    atx.font = 'bold 30px "Arial Narrow",Arial';
    atx.textAlign = "center";
    atx.textBaseline = "middle";
    atx.shadowColor = "rgba(255,60,170,0.7)";
    atx.shadowBlur = 5;
    atx.fillStyle = "#ff3aa6";
    atx.fillText(s, 0, 0, 60);
    atx.restore();
    atlT.needsUpdate = true;
    return i;
  };
  const decal = (s, x, y, z, ry) => {
    const i = lblIdx(s),
      g = new THREE.PlaneGeometry(0.24, 0.24),
      u = g.attributes.uv,
      u0 = (i % 16) / 16,
      v0 = 1 - (((i / 16) | 0) + 1) / 8;
    for (let k = 0; k < u.count; k++) u.setXY(k, u0 + u.getX(k) / 16, v0 + u.getY(k) / 8);
    g.rotateY(ry);
    g.translate(x, y, z);
    return g;
  };
  const withDecals = (ds) => (g) => {
    if (ds.length) g.add(new THREE.Mesh(merge(ds), lblM));
  };
  // ---------- martinetto a vite (azzurro) con piattello tondo, su tacco e tavola ----------
  const jack = (p, x, z, y) => {
    const h = y - 0.14;
    p.wood.push(box(0.62, 0.04, 0.24, x, 0.02, z), box(0.3, 0.1, 0.26, x, 0.09, z));
    p.blu.push(cyl(CP.jackR, CP.jackR, 0.02, 18, x, 0.15, z), cyl(0.05, 0.075, Math.max(0.1, h * 0.45), 10, x, 0.16 + h * 0.22, z));
    p.chr.push(cyl(0.022, 0.022, h * 0.5, 8, x, 0.16 + h * 0.62, z));
    p.blu.push(box(0.14, 0.04, 0.14, x, h + 0.02, z), cyl(0.012, 0.012, 0.22, 6, x, 0.16 + h * 0.42, z, 0, 0, Math.PI / 2));
  };
  const XS = [];
  {
    const nb = Math.max(1, Math.round((XE - XF) / CP.bayX));
    for (let i = 0; i <= nb; i++) XS.push(+(XF + ((XE - XF) * i) / nb).toFixed(3));
  }
  const NB = XS.length - 1;
  let nA = 0,
    nN = 40;
  // file di nodi: [z, y]; ogni fila ha i suoi correnti, le traverse uniscono le file vicine
  const ROWS = [
    { z: PZF, y: LWY }, // passerella d'entrata, bordo fuori
    { z: SZ + 0.05, y: LWY },
    ...CP.rowsZ.map((z) => ({ z: z === SZ ? SZ - 0.03 : z, y: DY })).reverse(), // pedana davanti
    ...CP.rowsZ.map((z) => ({ z: -z, y: DY })), // pedana dietro
    ...(CS.retW > 0 ? [{ z: PZR, y: DY }] : []), // passerella sul retro (se c'e')
  ];
  // telaio: per ogni campata lungo x, i correnti di tutte le file (A..), poi le traverse di ogni nodo (numeri)
  for (let i = 0; i <= NB; i++) {
    // martinetti della colonna i
    const pj = P();
    for (const r of ROWS) if (r.y < DY - 0.1) jack(pj, XS[i], r.z, r.y); // sotto la pedana alta non si vedono (dietro le fasce)
    piece(PC.jacks, pj);
    // correnti fra la colonna i e i+1
    if (i < NB) {
      const p = P(),
        ds = [],
        xm = (XS[i] + XS[i + 1]) / 2;
      for (const r of ROWS) {
        p.galv.push(box(XS[i + 1] - XS[i], 0.12, 0.08, xm, r.y - 0.08, r.z));
        const out = r.z >= 0 ? 1 : -1;
        ds.push(decal("A" + ++nA, xm - 0.6, r.y - 0.08, r.z + out * 0.042, out > 0 ? 0 : Math.PI));
      }
      piece(PC.frame, p, withDecals(ds));
    }
    // traverse della colonna i
    {
      const p = P(),
        ds = [];
      const tr = (za, zb, y) => {
        p.galv.push(box(0.08, 0.12, Math.abs(zb - za), XS[i], y - 0.08, (za + zb) / 2));
        ds.push(decal(String(++nN), XS[i] + 0.042, y - 0.08, (za + zb) / 2, Math.PI / 2));
      };
      tr(SZ + 0.05, PZF, LWY);
      tr(CP.rowsZ[0], SZ - 0.03, DY);
      tr(-CP.rowsZ[0], -SZ, DY);
      if (CS.retW > 0) tr(-SZ, PZR, DY);
      if (i === NB) tr(-ZT, ZT, DY); // in coda la traversa chiude sopra la fine del rimorchio
      // controventi a X fra i martinetti delle file esterne
      for (const r of [ROWS[0], ROWS[ROWS.length - 1]]) if (i < NB) p.galv.push(rod([XS[i], 0.2, r.z], [XS[i + 1], r.y - 0.16, r.z], 0.018, 5), rod([XS[i], r.y - 0.16, r.z], [XS[i + 1], 0.2, r.z], 0.018, 5));
      piece(PC.frame, p, withDecals(ds));
    }
  }
  // ---------- pannelli mandorlati nelle campate ----------
  for (let i = 0; i < NB; i++) {
    const xm = (XS[i] + XS[i + 1]) / 2;
    for (const [za, zb, y] of [
      [SZ + 0.05, PZF, LWY],
      [ZT + 0.02, CP.rowsZ[1], DY],
      [CP.rowsZ[1], SZ - 0.03, DY],
      [-ZT - 0.02, -CP.rowsZ[1], DY],
      [-CP.rowsZ[1], -SZ, DY],
      ...(CS.retW > 0 ? [[-SZ, PZR, DY]] : []),
    ]) {
      const p = P();
      p.tread.push(plate(XS[i + 1] - XS[i] - 0.02, 0.035, Math.abs(zb - za) - 0.02, xm, y - 0.0175, (za + zb) / 2));
      piece(y === LWY ? PC.panels : PC.deck, p); // la serpentina si posa dopo
    }
  }
  // gradini al cancello (dalla passerella bassa alla pedana) e scaletta d'uscita sul retro
  const stairs = (p, x, z, dir, n, top, rise, rail = true) => {
    for (let k = 0; k < n; k++) p.tread.push(plate(1.0, 0.04, 0.3, x, top - (k + 1) * rise, z + dir * (0.16 + k * 0.28)));
    const run = 0.16 + n * 0.28;
    for (const s of [-0.52, 0.52]) {
      p.galv.push(beam([x + s, top, z], [x + s, Math.max(0.02, top - (n + 0.5) * rise), z + dir * run], 0.05, 0.2));
      if (rail) p.inox.push(rod([x + s, top + 1.0, z], [x + s, top - n * rise + 1.0, z + dir * run], 0.022, 8), cyl(0.025, 0.025, 1.0, 8, x + s, top - n * rise + 0.5, z + dir * run));
    }
  };
  {
    const p = P();
    // in fondo alla serpentina: 3 gradini fino alla pedana
    for (let k = 0; k < 3; k++) p.tread.push(plate(1.0, 0.04, 0.28, GX, LWY + (k + 1) * ((DY - LWY) / 3) - 0.02, SZ + 0.82 - k * 0.28));
    p.galv.push(box(1.0, DY - LWY, 0.04, GX, (DY + LWY) / 2, SZ + 0.97));
    piece(PC.panels, p);
    // scalini d'uscita dietro la cassa: dalla pedana (in testa, lato retro) giu' verso -x
    const q = P(),
      nU = 4,
      rU = DY / nU;
    for (let k = 0; k < nU; k++) q.tread.push(plate(0.3, 0.04, 1.0, UX - (0.16 + k * 0.28), DY - (k + 1) * rU, UZ));
    for (const s of [-0.52, 0.52]) {
      const run = 0.16 + nU * 0.28;
      q.galv.push(beam([UX, DY, UZ + s], [UX - run, 0.02, UZ + s], 0.05, 0.2));
      q.inox.push(rod([UX, DY + 1.0, UZ + s], [UX - run, 1.0, UZ + s], 0.022, 8), cyl(0.025, 0.025, 1.0, 8, UX - run, 0.5, UZ + s));
    }
    piece(PC.panels, q);
  }
  // ---------- fasce perimetrali bianco/rosso sui telaietti a X ----------
  const skirt = (x0, z0, x1, z1, y0, y1, out) => {
    const p = P(),
      Ls = Math.hypot(x1 - x0, z1 - z0),
      xm = (x0 + x1) / 2,
      zm = (z0 + z1) / 2,
      ry = Math.atan2(-(z1 - z0), x1 - x0),
      nx = Math.sin(ry) * out,
      nz = Math.cos(ry) * out,
      h = y1 - y0;
    p.galv.push(rod([x0 - nx * 0.06, y0 + 0.02, z0 - nz * 0.06], [x1 - nx * 0.06, y1 - 0.04, z1 - nz * 0.06], 0.014, 5), rod([x0 - nx * 0.06, y1 - 0.04, z0 - nz * 0.06], [x1 - nx * 0.06, y0 + 0.02, z1 - nz * 0.06], 0.014, 5));
    p.galv.push(box(0.035, h, 0.035, x0 - nx * 0.06, y0 + h / 2, z0 - nz * 0.06), box(0.035, h, 0.035, x1 - nx * 0.06, y0 + h / 2, z1 - nz * 0.06));
    return piece(PC.skirts, p, (g) => g.add(quad(Ls, h, skirtM, xm + nx * 0.005, y0 + h / 2, zm + nz * 0.005, ry + (out < 0 ? Math.PI : 0))));
  };
  for (let i = 0; i < NB; i++) {
    skirt(XS[i], PZF + 0.04, XS[i + 1], PZF + 0.04, 0.02, LWY - 0.04, 1);
    skirt(XS[i], SZ + 0.03, XS[i + 1], SZ + 0.03, LWY, DY - 0.04, 1);
    skirt(XS[i], PZR - 0.04, XS[i + 1], PZR - 0.04, 0.02, DY - 0.04, -1);
  }
  {
    const sk2 = (z0, z1, y1) => {
      const p = P(),
        h = y1 - 0.02,
        zm = (z0 + z1) / 2;
      p.galv.push(rod([XE - 0.02, 0.04, z0], [XE - 0.02, y1 - 0.04, z1], 0.014, 5), rod([XE - 0.02, y1 - 0.04, z0], [XE - 0.02, 0.04, z1], 0.014, 5));
      piece(PC.skirts, p, (g) => g.add(quad(Math.abs(z1 - z0), h, skirtM, XE + 0.045, 0.02 + h / 2, zm, Math.PI / 2)));
    };
    sk2(PZR, -ZT, DY - 0.04);
    sk2(-ZT, ZT, DY - 0.04);
    sk2(ZT, SZ, DY - 0.04);
    sk2(SZ, PZF, LWY - 0.04);
  }
  // ---------- 4 rialzi a cuneo (bianco, riga rossa a V) a ridosso delle estremita' in pendenza ----------
  const wedgeAt = [];
  for (const s of [1, -1])
    for (const k of [1, -1]) {
      const xc = CG.offX + k * CW.dx,
        zc = s * CW.z,
        p = P(),
        wg = new THREE.BoxGeometry(CW.L, 1, CW.W),
        pa = wg.attributes.position;
      // piu' alto verso l'estremita' della gondola (k)
      for (let i = 0; i < pa.count; i++) pa.setY(i, pa.getY(i) > 0 ? lerp(CW.h0, CW.h1, (pa.getX(i) * k) / CW.L + 0.5) : 0);
      wg.computeVertexNormals();
      wg.translate(xc, DY, zc);
      p.wt.push(wg);
      p.tread.push(...[]);
      const out = s;
      for (const dz of [CW.W / 2 + 0.006, -CW.W / 2 - 0.006]) {
        p.red.push(beam([xc - CW.L / 2 + 0.05, DY + CW.h0 * 0.45, zc + dz], [xc, DY + 0.06, zc + dz], 0.06, 0.006), beam([xc, DY + 0.06, zc + dz], [xc + CW.L / 2 - 0.05, DY + CW.h1 * 0.45, zc + dz], 0.06, 0.006));
      }
      void out;
      piece(PC.wedges, p);
      wedgeAt.push({ xc, zc, k });
    }
  // copri foro attorno all'attacco del rimorchio: lamiere sul passaggio in testa e sulle fessure ai lati del collo d'oca
  {
    const p = P(),
      xa = CR.front + 0.1;
    p.tread.push(plate(xa - XF + 0.02, 0.035, ZT * 2 + 0.16, (XF + xa) / 2, DY - 0.0175, 0));
    for (const sz of [-1, 1]) p.tread.push(plate(XB0 - xa + F.GS, 0.03, 0.12, (xa + XB0 + F.GS) / 2, DY - 0.015, sz * (ZT + 0.05)));
    for (const sz of [-1, 1]) p.galv.push(box(xa - XF, 0.12, 0.08, (XF + xa) / 2, DY - 0.08, sz * (ZT + 0.04)));
    piece(PC.deck, p);
  }
  // rialzo grande sopra l'attacco del trattore: fronte inclinato, bordo a strisce giallo/nere
  {
    const hz = (w, h) =>
      textTex(512, 64, (g2, W2, H2) => {
        g2.fillStyle = "#f2c21a";
        g2.fillRect(0, 0, W2, H2);
        g2.fillStyle = "#111";
        for (let x = -H2; x < W2 + H2; x += 48) {
          g2.beginPath();
          g2.moveTo(x, H2);
          g2.lineTo(x + 24, H2);
          g2.lineTo(x + 24 + H2, 0);
          g2.lineTo(x + H2, 0);
          g2.fill();
        }
      });
    const hzM = texM(hz(), { roughness: 0.5 }),
      p = P(),
      x0 = CR.front + 1.0, // davanti resta il passaggio in testa (a livello della pedana)
      x1 = XB0 + 0.1;
    p.wt.push(box(x1 - x0, GNY - DY, ZT * 2, (x0 + x1) / 2, (GNY + DY) / 2, 0));
    p.tread.push(plate(x1 - x0, 0.03, ZT * 2, (x0 + x1) / 2, GNY + 0.015, 0));
    p.tread.push(beam([x0 - 0.9, DY, 0], [x0, GNY + 0.02, 0], ZT * 2, 0.03)); // fronte inclinato
    piece(PC.wedges, p, (g) => {
      const L1 = Math.hypot(x0 - XF, GNY - DY);
      for (const s of [-1, 1]) g.add(quad(x1 - x0, 0.1, hzM, (x0 + x1) / 2, GNY - 0.05, s * (ZT + 0.004), s > 0 ? 0 : Math.PI));
      g.add(quad(ZT * 2, 0.1, hzM, x1 + 0.004, GNY - 0.05, 0, Math.PI / 2));
      const e = quad(ZT * 2, 0.1, hzM, x0 - 0.86, DY + 0.05, 0, -Math.PI / 2, 0);
      g.add(e);
      void L1;
    });
  }
  // ---------- pali luce in bussola con presa CEE, colonna luminosa e proiettori in testa ----------
  const poleAt = [...C.pali.front.map((x) => [x, SZ - 0.16]), ...C.pali.rear.map((x) => [x, -SZ + 0.16])];
  const tubeMats = (F.tubeMats = []);
  F.ledM = new THREE.MeshBasicMaterial({ color: 0x151515, toneMapped: false }); // fari LED bianchi
  for (const [x, z] of poleAt) {
    const p = P(),
      h = C.pali.h,
      y0 = DY,
      out = z > 0 ? 1 : -1, // verso il pubblico
      PLb = [];
    p.gr.push(box(0.26, 0.32, 0.26, x, y0 - 0.12, z), box(0.32, 0.02, 0.32, x, y0 + 0.01, z)); // bussola nel pavimento
    // palo cromato coi collari (come al Crazy Dance), piu' grosso
    p.chr.push(cyl(0.075, 0.075, h + 0.3, 20, x, y0 + (h - 0.3) / 2, z), cyl(0.1, 0.1, 0.06, 20, x, y0 + 1.0, z), cyl(0.095, 0.095, 0.05, 20, x, y0 + h - 0.06, z), cyl(0.13, 0.13, 0.02, 20, x, y0 + 0.012, z));
    // colonna LED a cabochon: profilo d'alluminio largo, guarda il pubblico (solo sui pali davanti)
    const L1 = h - 1.35,
      yc = y0 + 0.95 + L1 / 2;
    if (out > 0) p.alu.push(rbox(0.27, L1, 0.08, 0.01, x, yc, z + out * 0.105), box(0.016, L1, 0.12, x + 0.137, yc, z + out * 0.11), box(0.016, L1, 0.12, x - 0.137, yc, z + out * 0.11));
    for (let y = y0 + 1.05; out > 0 && y < y0 + h - 0.45; y += 0.15) {
      const f = (y - y0 - 1.05) / (L1 - 0.2);
      for (const sx of [-0.066, 0.066]) PLb.push([x + sx, y, z + out * 0.15, f < 0.34 ? 0x20ff60 : f < 0.67 ? 0xffffff : 0xff2020, f]);
    }
    p.red.push(rbox(0.12, 0.16, 0.1, 0.02, x + 0.16, y0 + 0.35, z), box(0.05, 0.06, 0.05, x + 0.16, y0 + 0.23, z)); // presa CEE rossa
    p.rub.push(tube([[x + 0.16, y0 + 0.2, z], [x + 0.22, y0 + 0.05, z + 0.05], [x + 0.34, y0 + 0.02, z + 0.2]], 0.015, 10, 6));
    // in cima: traversa nera, due fari LED bianchi e sopra il faro Fun-Led, tutti verso la giostra
    p.blk.push(box(0.95, 0.04, 0.04, x, y0 + h - 0.04, z), cyl(0.04, 0.04, 0.55, 14, x, y0 + h + 0.22, z));
    p.blk.push(tube([[x + 0.05, y0 + h, z - out * 0.05], [x + 0.1, y0 + h - 0.4, z - out * 0.12], [x + 0.03, y0 + h - 0.9, z - out * 0.07], [x, y0 + 1.2, z - out * 0.065]], 0.012, 24, 5));
    piece(PC.poles, p, (g2) => {
      const b = bulbs(PLb, 0.042);
      g2.add(b);
      F.bulbs.push(b);
      const aim = (o, tilt) => {
        o.lookAt(o.position.x + (o.position.x > 0 ? -0.25 : 0.25), o.position.y - Math.tan(tilt), o.position.z - out); // verso la giostra, inclinato in giu'
      };
      // due fari LED bianchi sulla traversa
      for (const sx of [-0.3, 0.3]) {
        const w = new THREE.Group(),
          wm = P();
        wm.blk.push(rbox(0.4, 0.28, 0.06, 0.012, 0, 0, 0));
        for (let i = 0; i < 8; i++) wm.blk.push(box(0.01, 0.24, 0.05, -0.17 + i * 0.048, 0, -0.05));
        wm.dk.push(box(0.03, 0.12, 0.03, 0, -0.17, 0));
        flush(w, wm);
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.23), F.ledM);
        f.position.z = 0.032;
        w.add(f);
        w.position.set(x + sx, y0 + h + 0.06, z - out * 0.06);
        aim(w, 0.62);
        g2.add(w);
      }
      // faro Fun-Led (come al Crazy Dance): verticale, 8x12 led, dissipatori sopra e sotto, staffa a U, inclinato verso la giostra
      const head = new THREE.Group(),
        hm = P(),
        lm = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false });
      hm.blk.push(rbox(0.4, 0.5, 0.1, 0.01, 0, 0, 0));
      for (const sy of [-1, 1]) {
        hm.blk.push(box(0.38, 0.13, 0.03, 0, sy * 0.315, -0.03));
        for (let k = 0; k < 22; k++) hm.blk.push(box(0.006, 0.13, 0.1, -0.185 + k * 0.01762, sy * 0.315, 0));
      }
      for (const sx of [-1, 1]) hm.blk.push(box(0.012, 0.34, 0.045, sx * 0.225, -0.16, -0.01), cyl(0.035, 0.035, 0.03, 16, sx * 0.215, 0, -0.01, 0, 0, Math.PI / 2));
      hm.blk.push(box(0.46, 0.012, 0.05, 0, -0.33, -0.01));
      flush(head, hm);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.335, 0.445), lm);
      lens.position.z = 0.054;
      head.add(lens);
      const top = V(x, y0 + h + 0.78, z - out * 0.07);
      head.position.copy(top);
      aim(head, 0.46);
      g2.add(head);
      F.poles.push({ p: top, c: new THREE.Color(), lm, head });
    });
  }
  // ---------- recinzione inox: montanti, pannelli a motivo geometrico, corrimano, tratti tubolari blu, catene gialle ----------
  const railSeg = [];
  const fence = (a, b, y, blue = false) => {
    const p = P(),
      Ln = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(Ln / C.recinto.step)),
      H2 = C.recinto.h,
      at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
      mat = blue ? p.blu : p.inox;
    railSeg.push([a, b, y]);
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(i / n);
      p.inox.push(box(0.045, H2, 0.045, x, y + H2 / 2, z));
    }
    p.inox.push(rod([a[0], y + H2, a[1]], [b[0], y + H2, b[1]], 0.024, 8), rod([a[0], y + 0.1, a[1]], [b[0], y + 0.1, b[1]], 0.018, 6));
    for (let i = 0; i < n; i++) {
      const [xa, za] = at(i / n),
        [xb, zb] = at((i + 1) / n),
        P2 = (u, v) => [xa + (xb - xa) * u, y + 0.1 + (H2 - 0.1) * v, za + (zb - za) * u];
      if (blue) for (const v of [0.33, 0.66]) mat.push(rod(P2(0.02, v), P2(0.98, v), 0.02, 6));
      else {
        // motivo geometrico: esagono allungato con le barrette verticali
        const hx = [P2(0.12, 0.5), P2(0.3, 0.86), P2(0.7, 0.86), P2(0.88, 0.5), P2(0.7, 0.14), P2(0.3, 0.14)];
        for (let j = 0; j < 6; j++) mat.push(rod(hx[j], hx[(j + 1) % 6], 0.011, 5));
        for (const u of [0.04, 0.96]) mat.push(rod(P2(u, 0.02), P2(u, 0.98), 0.011, 5));
        mat.push(rod(P2(0.02, 0.5), hx[0], 0.011, 5), rod(hx[3], P2(0.98, 0.5), 0.011, 5));
      }
    }
    return piece(PC.fence, p);
  };
  const chain = (a, b, y) => {
    const p = P(),
      L2 = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      L2.push([a[0] + (b[0] - a[0]) * t, y + 0.85 - Math.sin(t * Math.PI) * 0.12, a[1] + (b[1] - a[1]) * t]);
    }
    p.yel.push(tube(L2, 0.018, 24, 6));
    for (const q of [a, b]) p.inox.push(box(0.05, 1.0, 0.05, q[0], y + 0.5, q[1]));
    return piece(PC.fence, p);
  };
  // davanti: bordo esterno della passerella d'entrata (bassa)
  fence([XF + 0.02, PZF], [XE, PZF], LWY);
  // fra passerella e pedana davanti, cancello al gruppo
  fence([FX0 + 0.02, SZ], [-1.25, SZ], DY);
  fence([-1.25, SZ], [GX - 0.55, SZ], DY, true);
  fence([GX + 0.55, SZ], [XE, SZ], DY);
  // retro
  fence([XF, PZR], [-1.0, PZR], DY); // (in testa la continua la pedana fra cassa e rimorchio)
  fence([-1.0, PZR], [2.5, PZR], DY, true);
  fence([2.5, PZR], [XE, PZR], DY);
  // in coda
  fence([XE, PZR], [XE, -ZT - 0.02], DY);
  fence([XE, ZT + 0.02], [XE, SZ], DY);
  fence([XE, SZ], [XE, PZF], LWY);
  // in testa: verso la pedana dei biglietti (piu' bassa) chiuso; in mezzo si prosegue sulla pedana davanti alla cassa;
  // dietro, l'uscita col cancelletto
  fence([UX + 0.02, UZ + 0.55], [UX + 0.02, -1.35], DY);
  fence([UX + 0.02, PZR], [UX + 0.02, UZ - 0.55], DY);
  // davanti: barriera dallo spigolo della cassa alla ringhiera della pedana alta (non si sale dalla pedana dei biglietti)
  fence([FX0 + 0.02, TZ0 + 0.04], [FX0 + 0.02, SZ], DY);
  const gate = (x, z, y, ry = 0) => {
    const o = new THREE.Group(),
      g = new THREE.Group(),
      q = P();
    q.inox.push(rod([0, 0.12, 0], [1.0, 0.12, 0], 0.02, 6), rod([0, 1.0, 0], [1.0, 1.0, 0], 0.02, 6), rod([1.0, 0.12, 0], [1.0, 1.0, 0], 0.02, 6), rod([0, 0.12, 0], [0, 1.0, 0], 0.025, 6));
    const hx = [[0.12, 0.56], [0.3, 0.9], [0.7, 0.9], [0.88, 0.56], [0.7, 0.22], [0.3, 0.22]];
    for (let j = 0; j < 6; j++) q.inox.push(rod([hx[j][0], hx[j][1], 0], [hx[(j + 1) % 6][0], hx[(j + 1) % 6][1], 0], 0.011, 5));
    flush(g, q);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    g.position.x = -0.5;
    o.add(g);
    PD.add(o);
    PC.fence.push(o);
    return g;
  };
  F.gateE = gate(GX, SZ, DY); // cancello in fondo alla serpentina (vicino al gruppo)
  F.gateU = gate(UX, UZ, DY, Math.PI / 2); // cancelletto dell'uscita, dietro la cassa
  // ---------- cavi sotto la pedana e scatole di derivazione con prese CEE rosse ----------
  {
    const runs = [
      [[C.gruppo.x - 0.8, DY - 0.2, 0.3], [4.6, 0.35, 0.8], [3.5, 0.25, 1.8], [-6.5, 0.25, 1.8]],
      [[C.gruppo.x - 0.8, DY - 0.2, -0.3], [4.6, 0.35, -0.8], [3.5, 0.25, -1.8], [-6.5, 0.25, -1.8]],
      [[0.5, BY - 0.3, 0.4], [0.6, 0.3, 1.0], [0.4, 0.25, 2.6]],
    ];
    runs.forEach((pts, i) => {
      const p = P();
      p.rub.push(tube(pts, 0.025, 48, 6));
      const e = pts[pts.length - 1];
      p.gr.push(rbox(0.3, 0.22, 0.16, 0.02, e[0], e[1] + 0.05, e[2]));
      for (const dx of [-0.08, 0.08]) p.red.push(cyl(0.045, 0.045, 0.06, 12, e[0] + dx, e[1] + 0.05, e[2] + Math.sign(e[2] || 1) * 0.1, Math.PI / 2));
      for (let k = 1; k < 4; k++) {
        const x = lerp(5, -6.5, k / 4);
        if (i < 2) p.gr.push(rbox(0.22, 0.16, 0.12, 0.02, x, 0.3, pts[2][2]));
      }
      piece(PC.cables, p);
    });
  }
  // ---------- gruppo elettrogeno nel cassone grigliato, SUL RIMORCHIO in coda, col lato corto verso il pubblico ----------
  {
    const p = P(),
      G2 = C.gruppo,
      x = G2.x,
      y0 = BY2 + 0.02;
    p.gr.push(box(G2.L + 0.1, 0.12, G2.W + 0.1, x, y0 + 0.06, 0));
    p.dk.push(box(G2.L, G2.H, G2.W, x, y0 + 0.12 + G2.H / 2, 0));
    for (const s2 of [-1, 1]) {
      for (let i = 0; i <= 26; i++) p.galv.push(box(0.012, G2.H - 0.1, 0.012, x + s2 * (G2.L / 2 + 0.012), y0 + 0.12 + G2.H / 2, -G2.W / 2 + 0.05 + (i / 26) * (G2.W - 0.1)));
      for (let j = 0; j <= 10; j++) p.galv.push(box(0.012, 0.012, G2.W - 0.08, x + s2 * (G2.L / 2 + 0.018), y0 + 0.17 + (j / 10) * (G2.H - 0.12), 0));
    }
    p.gr.push(box(G2.L + 0.06, 0.06, G2.W + 0.06, x, y0 + 0.12 + G2.H + 0.03, 0));
    p.dk.push(cyl(0.07, 0.07, 0.5, 10, x + 0.25, y0 + 0.12 + G2.H + 0.25, -G2.W / 2 + 0.3));
    flush(TR, p);
    F.genAt = V(x + G2.L / 2 + 0.02, BY2 + 0.42, 0.2); // retro del cassone, verso la fine del rimorchio: da terra
  }
  // ---------- davanti alla cassa (sale col passo 9), disegni 64, 65 e 67 ----------
  // fra rimorchio e cassa la pedana a livello della pedana del rimorchio, per tutta la larghezza (dietro ci si arriva per l'uscita);
  // davanti alla cassa (larga quanto la cassa): scalino della cassa + pedana prima dello scalino = profondita' della pedana della
  // giostra (fino al bordo SZ); poi scalino + pedana piccola = profondita' della serpentina (fino a PZF); gradino da terra davanti
  const SC = 0.35; // scalino della cassa (profondita')
  {
    const p = P(),
      w = FX0 - TX0, // larga quanto la cassa
      xc = (TX0 + FX0) / 2,
      PB = 0.8, // pedana rialzata dei biglietti (davanti allo sportello)
      z1 = TZ0 + PB + SC, // inizio della pedana prima dei gradini
      zs = SZ + 0.3; // fine dello scalino in basso
    // davanti allo sportello: pedana rialzata dei biglietti (cosi' il banco arriva al petto) e un gradino per salirci
    const yP = DY + 0.7,
      yS = DY + 0.35;
    p.wt.push(box(w, yP - DY, PB, xc, (yP + DY) / 2, TZ0 + PB / 2));
    p.tread.push(plate(w, 0.04, PB, xc, yP - 0.02, TZ0 + PB / 2));
    p.wt.push(box(w, yS - DY, SC, xc, (yS + DY) / 2, TZ0 + PB + SC / 2));
    p.tread.push(plate(w, 0.04, SC, xc, yS - 0.02, TZ0 + PB + SC / 2));
    // pedana prima dello scalino: a livello della pedana del rimorchio
    p.tread.push(plate(w, 0.04, SZ - z1, xc, DY - 0.02, (z1 + SZ) / 2));
    p.galv.push(box(w, 0.12, 0.08, xc, DY - 0.08, SZ));
    // scalino basso e pedana piccola: la profondita' della serpentina (davanti alla cassa e alla pedana fra cassa e rimorchio)
    p.wt.push(box(w, (DY + LWY) / 2 - LWY, 0.3, xc, (3 * LWY + DY) / 4, SZ + 0.15));
    p.tread.push(plate(w, 0.04, 0.3, xc, (DY + LWY) / 2 - 0.02, SZ + 0.15));
    p.tread.push(plate(XF - TX0, 0.04, PZF - zs, (TX0 + XF) / 2, LWY - 0.02, (zs + PZF) / 2));
    p.tread.push(plate(XF - FX0, 0.04, 0.3, (FX0 + XF) / 2, LWY - 0.02, SZ + 0.15));
    for (const x of [TX0 + 0.1, xc, FX0, XF - 0.1]) jack(p, x, PZF - 0.1, LWY);
    p.galv.push(box(XF - TX0, 0.12, 0.08, (TX0 + XF) / 2, LWY - 0.08, PZF));
    // gradino da terra davanti allo sportello (i biglietti si prendono da davanti)
    p.tread.push(plate(1.6, 0.04, 0.3, EX, LWY / 2 - 0.02, PZF + 0.15));
    // pedana fra rimorchio e cassa, a livello della pedana del rimorchio, per tutta la larghezza
    p.tread.push(plate(XF - FX0, 0.04, SZ * 2, (FX0 + XF) / 2, DY - 0.02, 0));
    p.galv.push(box(XF - FX0, 0.12, 0.08, (FX0 + XF) / 2, DY - 0.08, -SZ), box(XF - FX0, 0.12, 0.08, (FX0 + XF) / 2, DY - 0.08, SZ));
    piece(PC.tick, p, (g) => {
      g.add(quad(SZ - TZ0, DY - 0.06, skirtM, TX0 - 0.005, (DY - 0.06) / 2 + 0.02, (TZ0 + SZ) / 2, -Math.PI / 2));
      g.add(quad(PZF - SZ, LWY - 0.06, skirtM, TX0 - 0.005, (LWY - 0.06) / 2 + 0.02, (SZ + PZF) / 2, -Math.PI / 2));
      g.add(quad(XF - TX0, LWY - 0.06, skirtM, (TX0 + XF) / 2, (LWY - 0.06) / 2 + 0.02, PZF + 0.005, 0));
      g.add(quad(XF - FX0, DY - 0.06, skirtM, (FX0 + XF) / 2, (DY - 0.06) / 2 + 0.02, -SZ - 0.005, Math.PI));
      g.add(quad(XF - FX0, DY - LWY, skirtM, (FX0 + XF) / 2, (DY + LWY) / 2, SZ + 0.005, 0));
    });
    const r = P();
    for (const [a, b, y] of [
      [[TX0, PZF], [EX - 0.85, PZF], LWY],
      [[EX + 0.85, PZF], [XF, PZF], LWY],
      [[TX0, SZ + 0.02], [TX0, PZF], LWY],
      [[TX0, TZ0], [TX0, SZ - 0.02], DY],
      [[FX0, -SZ], [XF, -SZ], DY],
    ]) {
      railSeg.push([a, b, y]);
      r.inox.push(rod([a[0], y + 1.0, a[1]], [b[0], y + 1.0, b[1]], 0.022, 8), rod([a[0], y + 0.5, a[1]], [b[0], y + 0.5, b[1]], 0.016, 6));
      for (const q2 of [a, b]) r.inox.push(box(0.045, 1.0, 0.045, q2[0], y + 0.5, q2[1]));
    }
    piece(PC.tick, r);
  }
  // ---------- messa a terra: sotto la cassa, puntazza piantata profonda e filo giallo-verde dalla struttura della cassa ----------
  {
    const ex = FX0 - 0.9,
      ez = -0.45,
      g = (F.earth = new THREE.Group()),
      p = P(),
      rod2 = new THREE.Group();
    p.chr.push(cyl(0.014, 0.014, 1.75, 12, 0, -0.72, 0), cyl(0.024, 0.022, 0.04, 12, 0, 0.165, 0));
    p.gr.push(box(0.06, 0.035, 0.05, 0, 0.1, 0));
    flush(rod2, p);
    rod2.position.set(ex, 0, ez);
    g.add(rod2);
    F.earthRod = rod2;
    const w = [
      [ex + 0.35, C.cassa.y - 0.35, ez + 0.5],
      [ex + 0.3, 1.0, ez + 0.4],
      [ex + 0.2, 0.3, ez + 0.2],
      [ex + 0.08, 0.04, ez + 0.08],
      [ex, 0.1, ez + 0.02],
    ];
    const wm = new THREE.Mesh(tube(w, 0.011, 40, 7), std({ color: 0x2f9a3a, roughness: 0.5 })),
      wy = new THREE.Mesh(tube(w.map((q) => [q[0] + 0.004, q[1] + 0.004, q[2] + 0.004]), 0.0095, 40, 7), std({ color: 0xe8c81c, roughness: 0.5 }));
    g.add(wm, wy);
    F.earthWire = [wm, wy];
    R.add(g);
  }
  // ---------- carico di trasporto: rastrelliere coi pannelli di costa, fasce e parapetti piatti, martinetti azzurri,
  // cassone dei tacchi, scale sopra i martinetti ----------
  const CARGO = (F.cargo = { g: new THREE.Group(), racks: [], flats: [], jacks: [], misc: [], rail: [] });
  R.add(CARGO.g);
  {
    // subito dopo le gondole, sul pianale basso: i martinetti azzurri in piedi, a file (foto 23, 16; ci passa il pistone);
    // sul pianale rialzato, davanti al gruppo: la rastrelliera coi pannelli della pedana legata con le cinghie nere e con la
    // barriera inclinata gia' infilata sui fianchi (foto 17), poi fasce e parapetti piatti con sopra scale e passerelle
    const yb = BY2,
      xr = 6.1;
    {
      const p = P();
      for (const x of [xr - 0.75, xr + 0.75]) for (const z of [-1.2, 1.2]) p.galv.push(box(0.06, 0.9, 0.06, x, yb + 0.45, z));
      p.galv.push(box(1.56, 0.06, 0.06, xr, yb + 0.88, 1.2), box(1.56, 0.06, 0.06, xr, yb + 0.88, -1.2), box(1.6, 0.08, 2.5, xr, yb + 0.04, 0));
      flush(CARGO.g, p);
      for (let i = 0; i < 36; i++) {
        const q = new THREE.Mesh(plate(0.035, 0.74, 2.3, xr - 0.67 + i * 0.039, yb + 0.46, 0), M.tread2);
        CARGO.g.add(q);
        CARGO.racks.push(q);
      }
      const c = P();
      for (const z of [-0.6, 0.6]) c.blk.push(box(1.5, 0.82, 0.05, xr, yb + 0.46, z), box(1.52, 0.04, 0.05, xr, yb + 0.88, z));
      for (const x of [xr - 0.35, xr + 0.35]) c.blk.push(box(0.05, 0.04, 2.5, x, yb + 0.92, 0), box(0.05, 0.9, 0.02, x, yb + 0.46, 1.26), box(0.05, 0.9, 0.02, x, yb + 0.46, -1.26));
      flush(CARGO.g, c);
    }
    for (let i = 0; i < 12; i++) {
      const q = new THREE.Mesh(box(0.62, 0.05, 1.7, 7.45, yb + 0.03 + i * 0.055, 0.0), i % 2 ? Wt : M.galv);
      CARGO.g.add(q);
      CARGO.flats.push(q);
    }
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(),
        p = P();
      p.blu.push(cyl(0.06, 0.08, 0.6, 10, 0, 0, 0, Math.PI / 2), cyl(CP.jackR, CP.jackR, 0.02, 14, 0, 0, -0.31, Math.PI / 2));
      p.chr.push(cyl(0.022, 0.022, 0.4, 8, 0, 0, 0.45, Math.PI / 2));
      flush(g, p);
      g.rotation.x = -Math.PI / 2; // in piedi
      g.position.set(3.66 + (i % 2) * 0.22, BY + 0.33, [-1.05, -0.75, -0.45, 0.45, 0.75, 1.05][(i / 2) | 0]);
      CARGO.g.add(g);
      CARGO.jacks.push(g);
    }
    {
      const p = P();
      // scale e passerelle appoggiate sopra le fasce
      p.galv.push(box(0.9, 0.06, 1.9, 7.45, yb + 0.74, 0), box(0.9, 0.06, 1.9, 7.45, yb + 0.81, 0));
      const m = new THREE.Group();
      flush(m, p);
      CARGO.g.add(m);
      CARGO.misc.push(m);
    }
  }

  // =====================================================================
  // COLLISIONI e PAVIMENTO
  // =====================================================================
  const col = (ax, az, bx, bz, y0, y1, r, t) => {
    const c = { ax, az, bx, bz, y0, y1, r, t };
    F.col.push(c);
    return c;
  };
  const XN0 = CR.front + 0.1; // inizio del fronte inclinato del rialzo dell'attacco (prima: passaggio in testa)
  col(XB0, 0, CR.tail, 0, 0, BY - 0.02, ZT, "rig");
  F.towerCol = col(-0.05, 0, 0.05, 0, 0, PY + 1, 0.72, "rig");
  col(0.8, 0, CT.pistonX, 0, BY, BY + 3.5, 0.3, "rig"); // pistone
  col(C.gruppo.x, -C.gruppo.W / 2 + 0.5, C.gruppo.x, C.gruppo.W / 2 - 0.5, BY2 - 0.1, BY2 + 1.8, C.gruppo.L / 2 + 0.5, "rig");
  F.stayCol = [];
  // recinzione: si attiva quando e' montata (passo 11)
  F.fenceCol = [];
  for (const [a, b, y] of railSeg) F.fenceCol.push(col(a[0], a[1], b[0], b[1], y - 0.2, y + 1.3, 0.06, "pedana"));
  // sotto le pedane: il telaio (da terra non si entra), e il gradino fra serpentina e pedana
  F.skirtCol = [
    col(XF, PZF, XE, PZF, 0, LWY - 0.12, 0.08, "pedana"),
    col(XF, SZ, GX - 0.5, SZ, LWY - 0.1, DY - 0.15, 0.06, "pedana"),
    col(XF, PZR, XE, PZR, 0, DY - 0.3, 0.08, "pedana"),
    col(XE, PZR, XE, PZF, 0, DY - 0.3, 0.08, "pedana"),
    col(UX, PZR, UX, UZ - 0.55, 0, DY - 0.3, 0.08, "pedana"),
    col(UX, UZ + 0.55, UX, -1.35, 0, DY - 0.3, 0.08, "pedana"),
    col(XF, TZ0, XF, SZ, TY, DY - 0.1, 0.06, "pedana"),
    col(FX0, PZR, XF, PZR, 0, DY - 0.2, 0.08, "pedana"),
    col(TX0, PZF, EX - 0.85, PZF, 0, LWY - 0.12, 0.08, "pedana"), // (in mezzo il gradino da terra: si sale)
    col(EX + 0.85, PZF, XF, PZF, 0, LWY - 0.12, 0.08, "pedana"),
    col(TX0, TZ0, TX0, PZF, 0, LWY - 0.12, 0.08, "pedana"),
    col(FX0, SZ, XF, SZ, LWY - 0.1, DY - 0.15, 0.06, "pedana"),
  ];
  for (const s of [-0.55, 0.55]) F.fenceCol.push(col(UX, UZ + s, UX - 1.3, UZ + s, 0, 2.2, 0.05, "pedana"));
  // sotto la cassa (sulle sue gambe) non si passa: chiuso tutt'attorno fino al pavimento della cassa (dal lato fuori resta la
  // scala della porta, piu' in alto)
  F.cassaCol = [
    col(TX0, 1.3, FX0, 1.3, 0, C.cassa.y - 0.08, 0.06, "pedana"),
    col(TX0, -1.3, FX0, -1.3, 0, C.cassa.y - 0.08, 0.06, "pedana"),
    col(FX0, -1.3, FX0, 1.3, 0, C.cassa.y - 0.08, 0.06, "pedana"),
    col(TX0, -1.3, TX0, 1.3, 0, 1.5, 0.06, "pedana"),
  ];
  F.gateColE = { ax: GX - 0.5, az: SZ, bx: GX + 0.5, bz: SZ, y0: DY - 0.3, y1: DY + 1.2, r: 0.05, t: "pedana" };
  F.gateColU = { ax: UX, az: UZ - 0.5, bx: UX, bz: UZ + 0.5, y0: DY - 0.3, y1: DY + 1.2, r: 0.05, t: "pedana" };
  F.col.push(F.gateColE, F.gateColU);
  const inR = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= Math.min(z0, z1) && z <= Math.max(z0, z1);
  // cosa e' montato (lo cambia il montaggio): pavimento della pedana, rialzi, pedana dei biglietti
  F.has = { deck: true, wedges: true, tick: true };
  F.rideFloor = (x, z, cur) => {
    const c = [];
    // pianale del rimorchio (stesso livello della pedana) e rialzo dell'attacco
    if (inR(x, z, XB0 + F.GS, RX0, -ZT, ZT)) c.push(BY);
    if (inR(x, z, RX0, RX0 + RXL, -ZT, ZT)) c.push(lerp(BY, BY2, (x - RX0) / RXL)); // salita al pianale rialzato
    if (inR(x, z, RX0 + RXL, CR.tailS, -ZT, ZT)) c.push(BY2);
    if (inR(x, z, XB0, XB0 + F.GS, -ZT, ZT)) c.push(lerp(CR.neckY, BY, (x - XB0) / F.GS)); // discesa del collo d'oca
    if (inR(x, z, CR.tailS, CR.tail, -ZT, ZT)) c.push(BY2); // coda dritta
    if (inR(x, z, XN0 + 0.9, XB0, -ZT, ZT)) c.push(F.has.wedges ? GNY + 0.03 : CR.neckY);
    if (F.has.wedges && inR(x, z, XN0, XN0 + 0.9, -ZT, ZT)) c.push(DY + ((x - XN0) / 0.9) * (GNY + 0.03 - DY));
    if (F.has.deck) {
      if (inR(x, z, XF, XE, SZ + 0.01, PZF)) {
        c.push(LWY);
        // gradini in fondo alla serpentina
        if (Math.abs(x - GX) < 0.5) {
          const o = SZ + 0.96 - z;
          if (o > 0) c.push(LWY + clamp(Math.floor(o / 0.28) + 1, 1, 3) * ((DY - LWY) / 3));
        }
      } else if (inR(x, z, XF, XE, PZR, SZ + 0.01) && (Math.abs(z) >= ZT || x > CR.tail || x < XN0)) c.push(DY);
      // scalini d'uscita dietro la cassa (verso -x)
      if (Math.abs(z - UZ) < 0.5) {
        const o = UX - x;
        if (o > 0 && o < 0.16 + 4 * 0.28) c.push(DY - (DY / 4) * clamp(Math.floor((o - 0.02) / 0.28) + 1, 1, 4));
      }
    }
    if (F.has.tick) {
      if (inR(x, z, FX0, XF, -SZ, SZ)) c.push(DY); // pedana fra rimorchio e cassa
      if (inR(x, z, TX0, FX0, TZ0, TZ0 + 0.8)) c.push(DY + 0.7); // pedana rialzata dei biglietti
      if (inR(x, z, TX0, FX0, TZ0 + 0.8, TZ0 + 1.15)) c.push(DY + 0.35); // gradino
      if (inR(x, z, TX0, FX0, TZ0 + 1.15, SZ)) c.push(DY); // pedana prima dei gradini (livello rimorchio)
      if (inR(x, z, TX0, FX0, SZ, SZ + 0.3)) c.push((DY + LWY) / 2); // scalino basso
      if (inR(x, z, TX0, XF, SZ, PZF)) c.push(LWY); // pedana piccola / inizio serpentina
      if (Math.abs(x - EX) < 0.8 && z > PZF && z < PZF + 0.3) c.push(LWY / 2); // gradino da terra
    }
    if (F.has.wedges)
      for (const w of wedgeAt)
        if (inR(x, z, w.xc - CW.L / 2, w.xc + CW.L / 2, w.zc - CW.W / 2, w.zc + CW.W / 2)) c.push(DY + lerp(CW.h0, CW.h1, ((x - w.xc) * w.k) / CW.L + 0.5));
    let f = 0;
    for (const y of c) if (y <= cur + 0.45 && y > f) f = y;
    return f;
  };

  // =====================================================================
  // STATO DEL MONTAGGIO: 12 passi (KZ_CFG.steps), ognuno da 0 a 1. Fuori dal montaggio tutti a 1.
  // =====================================================================
  F.asmK = Array(12).fill(1);
  F.towerK = 1;
  F.rosK = 1;
  // in trasporto i due rosoni stanno legati in piedi dietro al gruppo, uno davanti all'altro (foto 25)
  const RGY = BY2 + 0.16 + CH.rosR,
    RGX = C.gruppo.x + C.gruppo.L / 2;
  const ROSL = [
    { o: ROS, arm: F.arms[0].g, pos: ROS.userData.home.pos, ry: 0, T: V(RGX + 0.22, RGY, 0) },
    { o: F.ros2, arm: F.arms[1].g, pos: F.ros2.position.clone(), ry: Math.PI, T: V(RGX + 0.5, RGY, 0) },
  ];
  const reveal = (list, k) => {
    const n = list.length,
      m = Math.round(clamp(k) * n);
    list.forEach((g, i) => (g.visible = i < m));
  };
  const rosPose = () => {
    const k = smooth(0, 1, F.rosK);
    for (const r of ROSL) {
      if (F.rosK >= 0.999) {
        if (r.o.parent !== r.arm) r.arm.add(r.o);
        r.o.position.copy(r.pos);
        r.o.rotation.set(0, r.ry, 0);
        continue;
      }
      if (r.o.parent !== R) R.add(r.o);
      r.arm.updateWorldMatrix(true, false);
      R.updateWorldMatrix(true, false);
      _m.compose(r.pos, _q.setFromEuler(_e.set(0, r.ry, 0)), _s.set(1, 1, 1)).premultiply(r.arm.matrixWorld).premultiply(_ri.copy(R.matrixWorld).invert());
      _m.decompose(_p, _q, _s);
      r.o.position.copy(r.T).lerp(_p, k);
      r.o.quaternion.copy(_q2.setFromEuler(_e.set(0, Math.PI / 2, 0))).slerp(_q, k);
    }
  };
  // i pezzi della pedana non li tocca l'unione automatica: li unisce la giostra stessa quando e' montata
  PD.traverse((o) => {
    if (o.isMesh) o.userData.mergeSkip = true;
  });
  const BAKE = new THREE.Group();
  R.add(BAKE);
  F.baked = null;
  const unbake = () => {
    if (!F.baked) return;
    for (const [o, m] of F.baked) o.layers.mask = m;
    F.baked = null;
    for (const c of BAKE.children) c.geometry.dispose();
    BAKE.clear();
  };
  const bake = () => {
    if (F.baked) return;
    R.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(R.matrixWorld).invert(),
      m4 = new THREE.Matrix4(),
      by = new Map(),
      list = [];
    const skipUnder = new Set([F.gateE && F.gateE.parent, F.gateU && F.gateU.parent].filter(Boolean));
    const vis = (o) => {
      for (let q = o; q && q !== R; q = q.parent) if (!q.visible || skipUnder.has(q)) return false;
      return true;
    };
    PD.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.ctl || o.userData.isMerge || !vis(o) || Array.isArray(o.material)) return;
      const g = o.geometry.clone().applyMatrix4(m4.copy(inv).multiply(o.matrixWorld));
      if (!by.has(o.material)) by.set(o.material, []);
      by.get(o.material).push(g);
      list.push([o, o.layers.mask]);
    });
    for (const [mat, gs] of by) {
      const mm = mesh(merge(gs), mat);
      mm.userData.isMerge = true;
      mm.userData.mergeSkip = true;
      BAKE.add(mm);
    }
    for (const [o] of list) o.layers.mask = 0;
    F.baked = list;
  };
  F.setAsm = (ks) => {
    for (let i = 0; i < 12; i++) F.asmK[i] = ks ? clamp(ks[i] ?? 1) : 1;
    const k = F.asmK,
      full = k.every((v) => v >= 0.999);
    if (!full) unbake();
    // 1. stabilizzatori grandi  2. stabilizzatori piccoli
    reveal(F.outriggers.children, k[0]);
    reveal(F.rimJacks.children, k[1]);
    // 3. la cassa (la muove il montaggio)
    // 4. pedana a livello rimorchio: martinetti, telaio numerato, fasce, pannelli (la serpentina e' al passo 9)
    reveal(PC.jacks, k[3] * 3);
    reveal(PC.frame, k[3] * 3 - 1);
    reveal(PC.skirts, k[3] * 3 - 2);
    reveal(PC.deck, k[3] * 3 - 2);
    F.has.deck = k[3] >= 0.999;
    // 5. gondole un po' in fuori  8. rientrano e si agganciano
    F.gOut = k[4];
    F.gondK = k[7];
    F.gond.forEach((q) => q.joint.J.children.forEach((o) => o !== q.g && (o.visible = k[7] > 0.3 || k[6] > 0.999)));
    // 6. code dei bracci con l'insegna e rosone
    F.armFold(1 - smooth(0, 1, k[5]));
    F.rosK = k[5];
    // 7. si alza il corpo centrale col pistone (0 = coricato verso il gruppo)
    F.towerK = k[6];
    TOW.rotation.z = -(1 - smooth(0, 1, k[6])) * (Math.PI / 2);
    F.towerRest.visible = k[6] < 0.999;
    F.towerCol.off = k[6] < 0.999;
    F.stays.visible = false;
    for (const c of F.stayCol) c.off = true;
    // 9. serpentina, pedana dei biglietti, rialzi, scalini d'uscita
    reveal(PC.panels, k[8]);
    reveal(PC.wedges, k[8]);
    reveal(PC.tick, k[8]);
    F.has.wedges = F.has.tick = k[8] >= 0.999;
    F.has.serp = k[8] >= 0.999;
    // 10. pali luce
    reveal(PC.poles, k[9]);
    // 11. recinzione e cancelli
    reveal(PC.fence, k[10]);
    for (const c of F.fenceCol) c.off = k[10] < 0.999;
    F.gateColE.off = F.gateColU.off = k[10] < 0.999;
    for (const c of F.skirtCol) c.off = k[3] < 0.999;
    for (const c of F.cassaCol) c.off = k[2] < 0.999;
    // 12. cavi, gruppo, messa a terra (la puntazza scende a colpi di mazza), collaudo
    reveal(PC.cables, k[11] * 2);
    {
      const kt = clamp(k[11] * 4 - 2); // terzo lavoro del passo
      F.earth.visible = k[11] > 0.5;
      F.earthRod.position.y = (1 - Math.min(1, Math.floor(kt * 11) / 11)) * 1.42;
      for (const o of F.earthWire) o.visible = kt >= 0.999;
    }
    // carico di trasporto: sparisce man mano che i pezzi vengono montati
    const left = (kk, list) => list.forEach((o, i) => (o.visible = i >= Math.round(clamp(kk) * list.length)));
    left(Math.max(k[3], k[8]), CARGO.racks);
    left(Math.max(k[3], k[10]), CARGO.flats);
    left(k[3], CARGO.jacks);
    CARGO.misc.forEach((o) => (o.visible = k[3] < 0.999));
    CARGO.rail.forEach((o) => (o.visible = k[10] < 0.999));
    if (full) {
      if (!F.baked) bake();
      else for (const [o] of F.baked) o.layers.mask = 0;
    }
    CARGO.g.visible = k[3] < 0.999 || k[8] < 0.999 || k[10] < 0.999;
    ramPose();
    gondPose();
    rosPose();
  };

  // =====================================================================
  // FISICA E PROGRAMMA
  // =====================================================================
  const st = (F.st = { phi: 0, w: 0, mot: 0, power: false, emerg: false, lever: 0, man: false, auto: 0, step: "", cnt: 0, deckT: 1, rot: true, free: false, t: 0, vett: [1, 1], alarm: "", acc: 0, dir: 1, brake: false, amp: 0, rest: 1 });
  const W0 = 1.05, // pendolo (gondole piu' pesanti delle cime): un dondolio completo in 6 s
    KM = 0.62, // coppia massima del motore
    WMAX = 1.95, // giri a 360: circa 18 al minuto
    BRK = 0.9;
  F.W0 = W0;
  F.deckU = 1;
  F.wingU = 1;
  F.giN = 0;
  F.giA = 0;
  F.giM = 0;
  F.giV = 0;
  F.giD = 1;
  F.gondRot = [1, 1];
  F.deck = { position: { y: 99 } };
  F.deckCol = [];
  F.gateCol = [];
  F.full = false;
  F.still = true;
  F.ladder = () => null;
  F.manOff = () => {};
  F.manStart = () => "no";
  F.manUp = () => "no";
  F.setFree = () => {};
  F.giReset = () => {};
  F.deckPose = () => {};
  let tm = 0,
    over = 0;
  const E = () => 0.5 * st.w * st.w + W0 * W0 * (1 - Math.cos(st.phi));
  // programma del giro (gradi, quanti): 35/45/90 = fin dove arriva il braccio, 270 = arco intero (135 per parte), 360 = giri
  const PROG = [
    [35, 3],
    [45, 2],
    [90, 4],
    [270, 3],
    [360, 3],
    [270, 3],
    [90, 4],
    [45, 2],
    [35, 3],
  ];
  F.PROG = PROG;
  F.start = () => {
    if (st.auto) return "gia";
    if (!st.power || st.emerg) return "corrente";
    if (Math.abs(st.w) > 0.05 || Math.abs(Math.sin(st.phi / 2)) > 0.05) return "braccio";
    st.auto = 1;
    // in automatico (anche il collaudo): maniglioni e griglie si chiudono da soli
    for (const q of F.gond) q.open = 0;
    st.step = String(PROG[0][0]);
    F.pi = 0;
    F.pk = 0;
    F.ls = 0;
    tm = 0;
    over = 0;
    F.round = 0;
    F.full = false;
    F.run = 0;
    return "ok";
  };
  F.stop = () => {
    if (st.auto && st.step !== "frena") {
      st.step = "rallenta";
      tm = 0;
    }
  };
  F.update = (dt) => {
    const n = Math.max(1, Math.ceil(dt / 0.01)),
      h = dt / n;
    tm += dt;
    st.t += dt;
    let acc = 0,
      dir = st.dir,
      brake = st.brake || st.emerg || !st.power;
    if (st.auto) {
      brake = st.emerg || !st.power;
      if (F.pi !== undefined && F.pi < PROG.length && st.step !== "rallenta" && st.step !== "frena") {
        const [deg, cnt] = PROG[F.pi],
          next = () => {
            F.pi++;
            F.pk = 0;
            F.ls = 0;
            tm = 0;
            if (F.pi >= PROG.length) {
              st.step = "rallenta";
              F.round = 1;
            } else st.step = String(PROG[F.pi][0]);
          };
        if (Math.abs(st.w) >= 0.04) F.pdir = Math.sign(st.w);
        if (deg >= 360) {
          // giri completi: spinge sempre nel verso in cui va
          acc = Math.abs(st.w) < 0.04 && Math.abs(st.phi) > 0.1 ? 0 : 1; // fermo in cima: lascia ricadere, poi spinge nel verso in cui va
          dir = F.pdir || 1;
          if (over) {
            over = 0;
            F.pk++;
          }
          st.cnt = F.pk;
          if (F.pk >= cnt || tm > 70) next();
        } else {
          const A = ((deg >= 270 ? deg / 2 : deg) * Math.PI) / 180,
            Et = W0 * W0 * (1 - Math.cos(A)),
            e = E();
          if (e < Et * 0.96) {
            acc = Math.abs(st.w) < 0.04 && Math.abs(st.phi) > 0.1 ? 0 : 1; // in cima al dondolio non spinge (lo terrebbe fermo contro il peso)
            dir = F.pdir || 1;
          } else if (e > Et * 1.06) {
            acc = 1;
            dir = -(Math.sign(st.w) || 1); // frena col motore (contro il verso)
          } else acc = 0;
          over = 0;
          const sg = Math.sign(st.w);
          if (F.ls && sg && sg !== F.ls && Math.abs(st.phi) > A * 0.85 && Math.abs(st.phi) < A * 1.15) F.pk++; // un'andata o un ritorno, gia' alla misura giusta
          if (sg) F.ls = sg;
          st.cnt = Math.floor(F.pk / 2);
          if (F.pk >= cnt * 2 || tm > 90) next();
        }
      } else if (st.step === "pompa") {
        acc = 1;
        if (Math.abs(st.w) >= 0.04) F.pdir = Math.sign(st.w);
        dir = F.pdir || 1; // spinge sempre nel verso in cui va: il dondolio cresce
        if (over) {
          st.step = "giri";
          tm = 0;
          over = 0;
        }
      } else if (st.step === "giri") {
        acc = 1;
        dir = Math.sign(st.w) || 1;
        st.cnt = F.round + 1;
        if (tm > (F.round ? 11 : 14)) {
          // primo giro di giri: si inverte il verso (controcoppia, si riprende slancio dall'altra parte)
          st.step = F.round ? "rallenta" : "inverti";
          F.round++;
          F.dirInv = -Math.sign(st.w) || 1;
          tm = 0;
        }
      } else if (st.step === "inverti") {
        acc = 1;
        dir = F.dirInv;
        if (Math.sign(st.w) === F.dirInv && Math.abs(st.w) > 0.2) {
          st.step = "pompa";
          tm = 0;
          over = 0;
        }
      } else if (st.step === "rallenta") {
        acc = 1;
        dir = -Math.sign(st.w) || 1;
        if (E() < W0 * W0 * 0.6 && Math.abs(st.w) < 0.5) {
          st.step = "frena";
          tm = 0;
        }
      } else if (st.step === "frena") {
        brake = true;
        if (Math.abs(st.w) < 0.01 && Math.abs(Math.sin(st.phi / 2)) < 0.02) {
          st.auto = 0;
          st.step = "";
          st.w = 0;
          F.gond.forEach((q) => {
            q.open = 1;
          });
          if (F.onEnd) F.onEnd();
        }
      }
    } else if (st.power && !st.emerg && F.allClosed()) {
      acc = st.acc;
      if (acc > 0.02 && F.still) F.full = false; // giro nuovo
    }
    {
      const busy = st.auto || (st.power && !st.emerg && st.acc > 0.02) || !F.still;
      const tgt = F.asmK[2] < 1 ? F.asmK[2] : busy ? 0 : 1;
      if (F.asmK[2] < 1) st.rest = tgt;
      else st.rest += clamp(tgt - st.rest, -dt / 2.2, dt / 2.2);
      if (CG.rest > 0 && st.rest > 0.01) acc = 0; // prima si chiude la V, poi si spinge
    }
    st.mot = acc * dir;
    for (let i = 0; i < n; i++) {
      const sp = st.w * dir,
        fall = sp > 0 ? Math.max(0, 1 - sp / WMAX) : 1;
      let a = -W0 * W0 * Math.sin(st.phi) + KM * acc * dir * fall - 0.025 * st.w - 0.004 * st.w * Math.abs(st.w);
      if (brake) {
        // freno: smorza il dondolio finche' si ferma in basso
        a -= 1.6 * st.w + Math.sign(st.w) * Math.min(Math.abs(st.w) / h, 0.05);
        if (Math.abs(st.w) < 0.02 && Math.abs(Math.sin(st.phi / 2)) < 0.03) {
          st.w = 0;
          st.phi *= 1 - h * 2;
          a = 0;
        }
      }
      st.w += a * h;
      const p0 = st.phi;
      st.phi += st.w * h;
      if (Math.abs(st.phi) > Math.PI) {
        st.phi -= Math.sign(st.phi) * Math.PI * 2;
        over = 1;
        F.full = true;
      }
      if (Math.abs(p0) < 2.6 && Math.abs(st.phi) >= 2.6) F.full = F.full || Math.abs(st.phi) > 2.9;
    }
    st.amp = Math.max(st.amp * Math.exp(-dt * 0.2), Math.abs(st.phi));
    F.still = Math.abs(st.w) < 0.02 && Math.abs(Math.sin(st.phi / 2)) < 0.02;
    // a riposo i bracci si aprono a V (gondola A sul lato pubblico, B sul retro); si chiudono prima di partire
    const ang = st.phi + CG.rest * smooth(0, 1, st.rest);
    F.arms[0].g.rotation.z = ang;
    F.arms[1].g.rotation.z = -ang;
    // trasmissione: il pignone gira al contrario della corona (rapporto intero: niente salti quando il braccio fa il giro)
    for (const pn of F.pins) pn.g.rotation.z = -pn.s * ang * (CH.gearN / CH.pinN) + Math.PI / CH.pinN;
    F.motSpin.rotation.y = ang * 24;
    gondPose();
    if (F.rosK < 0.999) rosPose();
    for (const q of F.gond) {
      q.bar += clamp(q.open - q.bar, -dt * 1.6, dt * 1.6);
      for (const b of q.bars) b.rotation.x = -q.bar * 1.75;
      for (const h of q.hoods) h.rotation.x = -1.45 * clamp(q.bar * 1.3 - 0.15);
    }
  };

  // =====================================================================
  // LUCI: lampadine dei bracci, rosoni, cime, fari Fun-Led sulle aste
  // =====================================================================
  const cc = new THREE.Color(),
    hsl = (h, s, l) => cc.setHSL(((h % 1) + 1) % 1, s, l);
  const vA = V(0, 0, 0),
    vB = V(0, 0, 0);
  const fo = new THREE.Color();
  let npt = 0;
  F.lit = (t, fun, flood, on, prog, sw, beat) => {
    for (const im of F.bulbs) {
      const B = im.userData.base,
        K = im.userData.k,
        c = im.instanceColor;
      // punti luce per gli effetti comuni (posizione lungo il pezzo, gruppo = pezzo)
      if (!im.userData.pt) {
        const sg = npt++;
        im.userData.pt = K.map((k, i) => funledPoint(sg * 1000 + i, k, (i % 8) / 8, sg));
      }
      const PT = im.userData.pt;
      for (let i = 0; i < B.length; i++) {
        // spente: vetro chiaro
        let r = 0.3,
          g = 0.3,
          b = 0.28;
        if (on) {
          if (!fun) {
            r = B[i].r * 1.6;
            g = B[i].g * 1.6;
            b = B[i].b * 1.6;
          } else {
            const col = funledColor(fo, prog, PT[i], t, sw), // effetti Fun-Led comuni a tutte le giostre
              m = 1.9 + (beat || 0) * 0.8;
            r = col.r * m;
            g = col.g * m;
            b = col.b * m;
          }
        }
        c.setXYZ(i, r, g, b);
      }
      c.needsUpdate = true;
    }
    for (const m of F.signM) m.color.setScalar(on ? 1.15 : 0.75);
    F.poles.forEach((p, i) => {
      if (!fun) p.c.setRGB(0, 0, 0);
      else if (sw) p.c.copy(sw);
      else {
        // fari Fun-Led sulle aste: stesso programma delle altre giostre (un punto per asta, in fila lungo la giostra)
        p.pt = p.pt || funledPoint(900 + i, i / Math.max(1, F.poles.length - 1), 0.5, i);
        funledColor(fo, prog, p.pt, t, null);
        p.c.lerp(cc.setRGB(fo.r, fo.g, fo.b), 0.55);
      }
      p.lm.color.setRGB(p.c.r * 3, p.c.g * 3, p.c.b * 3);
    });
    F.ledM.color.setScalar(0.08 + flood * 2.6);
    F.gLedM.color.setScalar(on ? 2.4 : 0.08);
    // livrea 2026: tubi RGB sui pali
    for (const tb of F.tubeMats) {
      if (!on) tb.m.color.setRGB(0.04, 0.04, 0.04);
      else if (!fun) tb.m.color.copy(tb.c).multiplyScalar((Math.floor(t * 3) + tb.i) % 3 === 0 ? 1.6 : 0.9);
      else if (sw) tb.m.color.copy(sw).multiplyScalar(2);
      else {
        tb.pt = tb.pt || funledPoint(950 + tb.i, tb.i / 3, 0.5, tb.i);
        funledColor(fo, prog, tb.pt, t, null);
        tb.m.color.setRGB(fo.r * 2, fo.g * 2, fo.b * 2);
      }
    }
    // luci lineari lungo i bracci (bagliore sulla pedana)
    F.arms.forEach((A, i) => {
      A.g.updateWorldMatrix(true, false);
      vA.set(0, -1, 0).applyMatrix4(A.g.matrixWorld);
      vB.set(0, -AL + 0.6, 0).applyMatrix4(A.g.matrixWorld);
      L.uLA.value[i].copy(vA);
      L.uLB.value[i].copy(vB);
      const k = on ? (fun ? 7 : 4) : 0;
      if (fun && !sw) {
        A.pt = A.pt || funledPoint(980 + i, i, 0.5, i);
        funledColor(cc, prog, A.pt, t, null);
      } else if (sw) cc.copy(sw);
      else cc.setRGB(0.4, 1, 0.5);
      L.uLC.value[i].set(cc.r * k, cc.g * k, cc.b * k);
    });
  };
  // gioco in due: stato del braccio e dei maniglioni
  F.netGet = () => ({ p: Math.round(st.phi * 1e4) / 1e4, w: Math.round(st.w * 1e4) / 1e4, a: st.auto, s: st.step, o: F.gond.map((q) => q.open), f: F.full ? 1 : 0 });
  F.netSet = (o) => {
    if (!o) return;
    st.phi = o.p;
    st.w = o.w;
    st.auto = o.a;
    st.step = o.s;
    F.full = !!o.f;
    (o.o || []).forEach((v, i) => {
      if (F.gond[i]) F.gond[i].open = v;
    });
  };
  F.setAsm(null);
  return F;
}

