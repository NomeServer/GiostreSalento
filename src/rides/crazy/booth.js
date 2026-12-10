import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, tube, merge, mesh, xf, lerp, clamp, smooth, rng, canvas, tex, std, phys } from "../../engine/util.js";
import { M, T, textTex } from "../../engine/materials.js";
import { BOOTH, CAB_Q } from "./structure.js";
import { buildDenon } from "../../engine/denon.js";
export { BOOTH };

const K = 0.00043; // pixel della foto -> metri
const PX = (x, y) => [(x - 755) * K, (y - 640) * K];

export function buildBooth(scene, screen, S0) {
  const B = { controls: [], group: new THREE.Group(), leds: [] };
  const g = B.group;
  g.position.copy(BOOTH);
  scene.add(g);
  const HX = 1.2,
    HZ = 1.4,
    H = 2.45;
  const alu = [],
    blk = [],
    glass = [],
    white = [],
    carpet = [],
    sh = [],
    inox = [],
    galv = [];
  const col = (ax, az, bx, bz, r = 0.04, y1 = 3) => {
    const c = { ax: ax + BOOTH.x, az: az + BOOTH.z, bx: bx + BOOTH.x, bz: bz + BOOTH.z, y0: BOOTH.y - 0.3, y1: BOOTH.y + y1, r };
    S0.col.push(c);
    return c;
  };
  // ---- struttura (poggia su un telaio suo, nessuna pedana intorno) ----
  carpet.push(box(HX * 2, 0.05, HZ * 2, 0, -0.02, 0));
  blk.push(box(HX * 2 + 0.24, 0.14, HZ * 2 + 0.24, 0, H + 0.05, 0));
  blk.push(box(HX * 2, 0.04, HZ * 2, 0, H - 0.04, 0));
  const bGal = [],
    bWh = [];
  for (const z of [-HZ, 0, HZ]) bGal.push(box(HX * 2, 0.14, 0.1, 0, -0.12, z));
  for (const x of [-HX + 0.05, HX - 0.05]) {
    bGal.push(box(0.1, 0.14, HZ * 2, x, -0.12, 0));
    for (const z of [-HZ + 0.1, HZ - 0.1]) {
      bGal.push(box(0.09, BOOTH.y - 0.18, 0.09, x, -(BOOTH.y + 0.12) / 2 - 0.03, z));
      bWh.push(rbox(0.34, 0.12, 0.34, 0.02, x, -BOOTH.y + 0.06, z));
    }
  }
  bGal.push(
    rod([-HX + 0.05, -0.2, HZ - 0.1], [HX - 0.05, -0.65, HZ - 0.1], 0.018),
    rod([HX - 0.05, -0.2, HZ - 0.1], [-HX + 0.05, -0.65, HZ - 0.1], 0.018),
  );
  for (const x of [-HX, HX]) for (const z of [-HZ, HZ]) alu.push(rbox(0.07, H, 0.07, 0.008, x, H / 2, z));
  const base = (B.base = new THREE.Group());
  base.position.copy(BOOTH);
  scene.add(base);
  base.add(mesh(bGal, M.galv), mesh(bWh, M.sheetWhite));
  // quadro bianco dei fili (entra la 3 fasi dal gruppo, escono potenza e comandi): sulla parete di sinistra
  // (guardando il bancone), con le prese verso l'interno. Costruito attorno all'origine e poi girato e messo al suo posto
  {
    const cx = 0,
      cz = 0,
      w = [rbox(0.13, 0.42, 0.36, 0.012, cx, 0.36, cz), box(0.012, 0.36, 0.3, cx - 0.068, 0.37, cz)],
      rd = [],
      bk = [cyl(0.011, 0.011, 0.02, 12, cx - 0.08, 0.48, cz - 0.11, 0, 0, Math.PI / 2)],
      mR = std({ color: 0xc01020, roughness: 0.4 });
    for (const z of [-0.11, 0.01])
      rd.push(cyl(0.036, 0.04, 0.07, 24, cx, 0.13, cz + z), cyl(0.046, 0.046, 0.016, 24, cx, 0.1, cz + z));
    bk.push(rbox(0.09, 0.08, 0.07, 0.008, cx, 0.12, cz + 0.12), box(0.004, 0.05, 0.05, cx - 0.076, 0.44, cz + 0.08));
    const t = textTex(256, 128, (q) => {
      q.fillStyle = "#f3c81a";
      q.fillRect(0, 0, 256, 128);
      q.fillStyle = "#111";
      q.font = "bold 40px Arial";
      q.textAlign = "center";
      q.fillText("380 V  3F+N", 128, 56);
      q.font = "bold 34px Arial";
      q.fillText("⚡ QUADRO", 128, 104);
    });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), std({ map: t, roughness: 0.5 }));
    l.rotation.y = -Math.PI / 2;
    l.position.set(cx - 0.0755, 0.34, cz);
    const q = new THREE.Group();
    q.rotation.y = Math.PI / 2; // la faccia che guardava il bancone (-x) ora guarda dentro la cassa (+z)
    q.position.set(CAB_Q.x, 0, CAB_Q.z);
    q.add(mesh(w, std({ color: 0xeceeec, roughness: 0.4 })), mesh(rd, mR), mesh(bk, M.black), l);
    g.add(q);
  }
  B.wins = [];
  const wallX = (z0, z1, x) => {
    const c = (z0 + z1) / 2,
      w = z1 - z0;
    blk.push(box(0.05, 0.96, w, x, 0.48, c));
    alu.push(
      rbox(0.07, 0.05, w, 0.006, x, 0.98, c),
      rbox(0.075, 0.06, w, 0.008, x, 1.42, c),
      rbox(0.07, 0.06, w, 0.006, x, 2.12, c),
    );
    glass.push(box(0.008, 0.4, w - 0.04, x, 1.2, c));
    blk.push(box(0.06, 0.3, w, x, 2.3, c));
    alu.push(rbox(0.06, 1.24, 0.05, 0.006, x, 1.5, z0 + 0.03), rbox(0.06, 1.24, 0.05, 0.006, x, 1.5, z1 - 0.03));
    sh.push(box(0.07, 0.16, w - 0.05, x, 2.2, c));
    B.wins.push({ x: x + Math.sign(x) * 0.035, z: c, w: w - 0.07, ry: Math.PI / 2 });
  };
  const SX = -0.05,
    SW = 0.86; // sportello: vetro centrale che scorre in su di 20 cm
  const wallZ = (x0, x1, z, sportello) => {
    const c = (x0 + x1) / 2,
      w = x1 - x0;
    blk.push(box(w, 0.96, 0.05, c, 0.48, z));
    alu.push(
      rbox(w, 0.05, 0.07, 0.006, c, 0.98, z),
      rbox(w, 0.06, 0.075, 0.008, c, 1.42, z),
      rbox(w, 0.06, 0.07, 0.006, c, 2.12, z),
    );
    if (sportello) {
      const a = SX - SW / 2,
        b = SX + SW / 2;
      glass.push(box(a - x0 - 0.04, 0.4, 0.008, (a + x0) / 2, 1.2, z), box(x1 - b - 0.04, 0.4, 0.008, (b + x1) / 2, 1.2, z));
      for (const m of [a, b])
        alu.push(
          rbox(0.04, 0.44, 0.06, 0.006, m, 1.2, z),
          rbox(0.03, 0.62, 0.02, 0.004, m + (m < SX ? 0.012 : -0.012), 1.31, z - 0.045),
        );
    } else glass.push(box(w - 0.04, 0.4, 0.008, c, 1.2, z));
    blk.push(box(w, 0.3, 0.06, c, 2.3, z));
    alu.push(rbox(0.05, 1.24, 0.06, 0.006, x0 + 0.03, 1.5, z), rbox(0.05, 1.24, 0.06, 0.006, x1 - 0.03, 1.5, z));
    sh.push(box(w - 0.05, 0.16, 0.07, c, 2.2, z));
    B.wins.push({ x: c, z: z + Math.sign(z) * 0.035, w: w - 0.07, ry: 0 });
  };
  wallX(-HZ, 0, HX);
  wallX(0, HZ, HX);
  wallZ(-HX, HX, HZ, true);
  wallZ(-0.2, HX, -HZ);
  const sash = new THREE.Group();
  sash.position.set(SX, 0, HZ - 0.042);
  g.add(sash);
  B.sash = sash;
  B.sashT = 0;
  sash.add(
    mesh(
      [
        rbox(SW - 0.05, 0.03, 0.02, 0.004, 0, 1.012, 0),
        rbox(SW - 0.05, 0.022, 0.02, 0.004, 0, 1.4, 0),
        rbox(0.022, 0.41, 0.02, 0.004, -SW / 2 + 0.035, 1.205, 0),
        rbox(0.022, 0.41, 0.02, 0.004, SW / 2 - 0.035, 1.205, 0),
        rbox(0.14, 0.016, 0.035, 0.004, 0, 1.032, -0.02),
      ],
      M.alu,
    ),
    Object.assign(mesh([box(SW - 0.09, 0.37, 0.006, 0, 1.205, 0)], M.glass, false), { renderOrder: 5 }),
  );
  sash.children.forEach((m) => {
    m.userData.ctl = { id: "sash", type: "btn", label: "Vetro dello sportello: alza / abbassa" };
    B.controls.push(m);
  });
  inox.push(rbox(SW + 0.1, 0.02, 0.24, 0.006, SX, 1.0, HZ + 0.11));
  for (const x of [-0.36, 0.36]) galv.push(rod([SX + x, 0.99, HZ + 0.2], [SX + x, 0.8, HZ + 0.04], 0.01));
  // parete di fondo chiusa
  blk.push(box(0.05, H, HZ * 2, -HX, H / 2, 0));
  white.push(box(0.012, 1.5, HZ * 2 - 0.1, -HX + 0.035, 1.55, 0));
  // porta: accanto alla console, si apre verso la scaletta
  blk.push(box(0.1, H, 0.05, -1.16, H / 2, -HZ), box(0.92, 0.38, 0.05, -0.66, H - 0.19, -HZ));
  alu.push(
    rbox(0.05, 2.06, 0.08, 0.006, -0.215, 1.03, -HZ),
    rbox(0.05, 2.06, 0.08, 0.006, -1.115, 1.03, -HZ),
    rbox(0.92, 0.05, 0.08, 0.006, -0.66, 2.07, -HZ),
    box(0.9, 0.02, 0.09, -0.66, 0.012, -HZ),
  );
  const door = new THREE.Group();
  door.position.set(-1.09, 0, -HZ);
  g.add(door);
  door.add(
    mesh(
      [
        rbox(0.85, 1.0, 0.045, 0.01, 0.43, 0.53, 0),
        rbox(0.85, 0.14, 0.045, 0.01, 0.43, 1.97, 0),
        rbox(0.11, 0.95, 0.045, 0.01, 0.06, 1.45, 0),
        rbox(0.11, 0.95, 0.045, 0.01, 0.8, 1.45, 0),
      ],
      M.blackGloss,
    ),
    mesh(
      [
        box(0.12, 0.03, 0.06, 0.76, 1.02, 0.045),
        box(0.12, 0.03, 0.06, 0.76, 1.02, -0.045),
        box(0.04, 0.14, 0.055, 0.8, 1.02, 0),
        box(0.64, 0.02, 0.05, 0.43, 1.04, 0),
        box(0.64, 0.02, 0.05, 0.43, 1.9, 0),
      ],
      M.inox,
    ),
    Object.assign(mesh([box(0.62, 0.86, 0.008, 0.43, 1.47, 0)], M.glass, false), { renderOrder: 5 }),
  );
  B.door = door;
  B.doorOpen = 0;
  door.children.forEach((m) => {
    m.userData.ctl = { id: "door", type: "btn", label: "Porta della cassa: apri / chiudi" };
    B.controls.push(m);
  });
  const dc = col(-1.1, -HZ, -0.22, -HZ, 0.03);
  dc.door = true;
  B.doorCol = dc;
  col(HX, -HZ, HX, HZ);
  col(-HX, HZ, HX, HZ);
  col(-HX, -HZ, -HX, HZ);
  col(-0.2, -HZ, HX, -HZ);
  col(-HX, -HZ, -1.12, -HZ);
  col(0.9, -1.2, 0.9, 1.3, 0.25, 1.0);
  col(0.3, -1.06, 0.9, -1.06, 0.27, 1.0);
  col(-0.92, -0.28, -0.92, 0.4, 0.24, 0.7);
  col(-1.0, 1.1, 0.9, 1.1, 0.26, 1.0);
  col(SX, 0.42, SX, 0.42, 0.13, 0.7);
  // ---- tapparelle di protezione dei vetri (automatiche) ----
  const NS = 26,
    SLH = 0.0385,
    slg = rbox(1, SLH * 0.96, 0.012, 0.004);
  B.shut = 1;
  B.shutT = 1;
  B.slats = B.wins.map((w) => {
    const im = new THREE.InstancedMesh(slg, M.shutter, NS);
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.position.set(w.x, 2.14, w.z);
    im.rotation.y = w.ry;
    g.add(im);
    return { im, w: w.w };
  });
  const sm4 = new THREE.Matrix4();
  B.drawShut = () =>
    B.slats.forEach(({ im, w }) => {
      for (let i = 0; i < NS; i++) {
        const y = -B.shut * NS * SLH + (i + 0.5) * SLH,
          v = y < 0.02;
        sm4.makeScale(v ? w : 0, v ? 1 : 0, v ? 1 : 0);
        sm4.setPosition(0, y, 0);
        im.setMatrixAt(i, sm4);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  B.drawShut();
  // ---- rivestimento esterno aerografato ----
  const art = textTex(1024, 512, (q) => {
    q.fillStyle = "#08080a";
    q.fillRect(0, 0, 1024, 512);
    const r = rng(5);
    q.lineCap = "round";
    for (let k = 0; k < 70; k++) {
      const c = ["#4a86e8", "#c9d2e0", "#e0402a", "#39c070", "#e8c030"][(r() * 5) | 0];
      let x = r() * 1024,
        y = 60 + r() * 400,
        a = r() * 6;
      q.strokeStyle = c;
      for (let p = 0; p < 34; p++) {
        const nx = x + Math.cos(a) * 12,
          ny = y + Math.sin(a) * 7;
        q.globalAlpha = 0.3 * (1 - p / 34);
        q.lineWidth = 8 * (1 - p / 34) + 0.5;
        q.beginPath();
        q.moveTo(x, y);
        q.lineTo(nx, ny);
        q.stroke();
        x = nx;
        y = ny;
        a += Math.sin(p * 0.4 + k) * 0.35;
      }
    }
    q.globalAlpha = 0.75;
    q.font = '90px "Segoe UI Symbol"';
    for (let k = 0; k < 9; k++) {
      q.fillStyle = ["#3a7ae0", "#c03050", "#c8b040"][k % 3];
      q.fillText(["♫", "𝄞", "♪"][k % 3], 40 + k * 112, 200 + r() * 240);
    }
    q.globalAlpha = 1;
  });
  const artM = phys({ map: art, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  g.add(
    mesh(
      [
        box(0.02, 0.3, HZ * 2, HX + 0.036, 2.3, 0),
        box(0.02, 0.94, HZ * 2, HX + 0.032, 0.48, 0),
        box(HX * 2, 0.3, 0.02, 0, 2.3, HZ + 0.036),
        box(1.36, 0.94, 0.02, 0.52, 0.48, -HZ - 0.032),
        box(0.02, H, HZ * 2, -HX - 0.03, H / 2, 0),
        box(HX * 2, 0.32, 0.02, 0, 0.8, HZ + 0.032),
      ],
      artM,
    ),
  );
  const sign = textTex(1024, 300, (q) => {
    const gr = q.createRadialGradient(512, 150, 40, 512, 150, 600);
    gr.addColorStop(0, "#fff6f0");
    gr.addColorStop(1, "#ff8a70");
    q.fillStyle = gr;
    q.fillRect(0, 0, 1024, 300);
    q.font = 'italic 128px "Segoe Script","Brush Script MT",cursive';
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.lineWidth = 10;
    q.strokeStyle = "#4a0808";
    q.strokeText("F.lli Marsico", 512, 150);
    q.fillStyle = "#c01818";
    q.fillText("F.lli Marsico", 512, 150);
  });
  B.signMat = new THREE.MeshBasicMaterial({ map: sign, color: 0x333333 });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.56), B.signMat);
  sp.position.set(0, 0.36, HZ + 0.05);
  g.add(sp);
  alu.push(
    rbox(2.14, 0.06, 0.05, 0.01, 0, 0.67, HZ + 0.05),
    rbox(2.14, 0.06, 0.05, 0.01, 0, 0.05, HZ + 0.05),
    rbox(0.06, 0.66, 0.05, 0.01, 1.05, 0.36, HZ + 0.05),
    rbox(0.06, 0.66, 0.05, 0.01, -1.05, 0.36, HZ + 0.05),
  );
  const nm = textTex(1024, 128, (q) => {
    q.clearRect(0, 0, 1024, 128);
    q.font = 'italic 82px "Segoe Script","Brush Script MT",cursive';
    q.fillStyle = "#dfe6f2";
    q.textAlign = "center";
    q.fillText("Marsico Divier", 512, 98);
    const W = q.measureText("Marsico Divier").width,
      x0 = 512 - W / 2,
      wM = q.measureText("M").width,
      wR = q.measureText("r").width,
      crown = (x, y, w) => {
        const h = w * 0.62;
        q.fillStyle = "#ffd873";
        q.strokeStyle = "#8a6410";
        q.lineWidth = 2;
        q.beginPath();
        q.moveTo(x - w / 2, y);
        q.lineTo(x - w * 0.56, y - h * 0.75);
        q.lineTo(x - w * 0.24, y - h * 0.38);
        q.lineTo(x, y - h);
        q.lineTo(x + w * 0.24, y - h * 0.38);
        q.lineTo(x + w * 0.56, y - h * 0.75);
        q.lineTo(x + w / 2, y);
        q.closePath();
        q.fill();
        q.stroke();
        q.fillRect(x - w / 2, y - 1, w, h * 0.18);
        for (const [dx, dy] of [
          [-0.56, 0.75],
          [0, 1],
          [0.56, 0.75],
        ]) {
          q.beginPath();
          q.arc(x + dx * w, y - dy * h, w * 0.07, 0, 7);
          q.fill();
        }
      };
    crown(x0 + wM * 0.62, 33, 42);
    crown(x0 + W - wR * 0.42, 58, 34);
  });
  const np = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.21),
    std({ map: nm, transparent: true, roughness: 0.3, metalness: 0.6 }),
  );
  np.rotation.y = Math.PI / 2;
  np.position.set(HX + 0.049, 2.3, 0);
  g.add(np);
  // ---- interno: bancone verso la giostra ----
  carpet.push(
    rbox(0.58, 0.07, 2.12, 0.015, HX - 0.31, 0.66, 0.31),
    rbox(HX + 0.575, 0.07, 0.56, 0.015, (0.6 - HX + 0.025) / 2, 0.66, 1.095),
  );
  white.push(
    rbox(0.04, 0.62, 0.5, 0.01, -HX + 0.07, 0.33, 1.1),
    rbox(0.8, 0.14, 0.02, 0.006, -0.775, 0.555, 0.845),
    rbox(0.34, 0.14, 0.02, 0.006, 0.43, 0.555, 0.845),
  );
  blk.push(box(HX + 0.5, 0.5, 0.02, -0.31, 0.36, 1.36));
  white.push(rbox(0.04, 0.46, 1.04, 0.01, 0.63, 0.38, -0.255), rbox(0.04, 0.22, 0.56, 0.01, 0.63, 0.26, 0.6));
  blk.push(box(0.5, 0.14, HZ * 2 - 0.1, HX - 0.3, 0.07, 0));
  const lab = textTex(256, 80, (q) => {
    q.fillStyle = "#d8a02a";
    q.fillRect(0, 0, 256, 80);
    q.strokeStyle = "#221";
    q.lineWidth = 6;
    q.strokeRect(5, 5, 246, 70);
    q.fillStyle = "#221";
    q.font = "bold 50px Georgia";
    q.textAlign = "center";
    q.fillText("ARROW", 128, 58);
  });
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), std({ map: lab, roughness: 0.5 }));
  lp.rotation.y = -Math.PI / 2;
  lp.position.set(0.607, 0.46, -0.15);
  g.add(lp);
  // ---- cassonetto dei soldi (cassetto sotto il banco) ----
  const dr = new THREE.Group();
  dr.position.set(SX, 0.54, 1.1);
  dr.rotation.y = -Math.PI / 2;
  dr.scale.set(0.9, 1, 1);
  g.add(dr);
  B.drawer = dr;
  B.drawerOpen = 0;
  dr.add(
    mesh(
      [
        rbox(0.025, 0.16, 0.58, 0.006, -0.28, 0, 0),
        box(0.5, 0.012, 0.56, 0, -0.07, 0),
        box(0.5, 0.12, 0.012, 0, -0.01, 0.275),
        box(0.5, 0.12, 0.012, 0, -0.01, -0.275),
        box(0.012, 0.12, 0.56, 0.25, -0.01, 0),
      ],
      M.blackMetal,
    ),
    mesh(
      [rbox(0.02, 0.02, 0.16, 0.006, -0.305, 0.02, 0), cyl(0.014, 0.014, 0.012, 16, -0.295, 0.05, 0.18, 0, 0, Math.PI / 2)],
      M.chrome,
    ),
  );
  {
    const t = [];
    for (let k = 0; k < 4; k++) t.push(box(0.22, 0.06, 0.006, -0.14, -0.03, -0.135 + k * 0.135 - 0.07));
    t.push(box(0.006, 0.06, 0.54, -0.02, -0.03, 0));
    for (let k = 0; k < 5; k++) t.push(box(0.2, 0.05, 0.006, 0.1, -0.035, -0.22 + k * 0.11));
    dr.add(mesh(t, M.black));
    const bills = [
      ["#7fb58a", -0.205],
      ["#c98a5a", -0.07],
      ["#8fa0c8", 0.065],
      ["#c87a8a", 0.2],
    ].map(([c, z]) => mesh([box(0.15, 0.03, 0.085, -0.15, -0.05, z)], std({ color: c, roughness: 0.8 })));
    dr.add(...bills);
    const co = [];
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 5; i++)
        co.push(cyl(0.011, 0.011, 0.02, 14, 0.04 + (i % 3) * 0.04, -0.05, -0.165 + k * 0.11 + (i & 1) * 0.03));
    dr.add(mesh(co, std({ color: 0xc8a860, metalness: 0.9, roughness: 0.35 })));
  }
  dr.children.forEach((m) => {
    m.userData.ctl = { id: "drawer", type: "btn", label: "Cassonetto dei soldi" };
    B.controls.push(m);
  });
  // ---- cassetto dei biglietti ----
  const tkT = textTex(256, 128, (q) => {
      q.fillStyle = "#e8d24a";
      q.fillRect(0, 0, 256, 128);
      q.fillStyle = "#7a1010";
      q.font = "bold 34px Arial Black";
      q.textAlign = "center";
      q.fillText("CRAZY DANCE", 128, 56);
      q.font = "bold 26px Arial";
      q.fillText("VALE 1 GIRO", 128, 98);
    }),
    tkM = std({ map: tkT, roughness: 0.8 });
  const td = new THREE.Group();
  td.position.set(0.9, 0.54, 0.6);
  g.add(td);
  B.tkOpen = 0;
  td.add(
    mesh(
      [
        rbox(0.025, 0.16, 0.52, 0.006, -0.28, 0, 0),
        box(0.5, 0.012, 0.5, 0, -0.07, 0),
        box(0.5, 0.12, 0.012, 0, -0.01, 0.245),
        box(0.5, 0.12, 0.012, 0, -0.01, -0.245),
        box(0.012, 0.12, 0.5, 0.25, -0.01, 0),
      ],
      M.blackMetal,
    ),
    mesh(
      [rbox(0.02, 0.02, 0.16, 0.006, -0.305, 0.02, 0), cyl(0.014, 0.014, 0.012, 16, -0.295, 0.05, 0.18, 0, 0, Math.PI / 2)],
      M.chrome,
    ),
  );
  {
    const t = [];
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 4; i++)
        t.push(box(0.1, 0.05 + ((k + i) % 3) * 0.012, 0.085, -0.19 + k * 0.12, -0.04, -0.18 + i * 0.12));
    td.add(
      mesh(t, tkM),
      mesh(
        [
          cyl(0.06, 0.06, 0.05, 28, 0.17, -0.035, -0.12),
          cyl(0.06, 0.06, 0.05, 28, 0.17, -0.035, 0.05),
          cyl(0.06, 0.06, 0.05, 28, 0.17, -0.035, 0.18),
        ],
        tkM,
      ),
    );
  }
  td.children.forEach((m) => {
    m.userData.ctl = { id: "tkDrawer", type: "btn", label: "Cassetto dei biglietti" };
    B.controls.push(m);
  });
  // soldi e biglietti che passano sotto al vetro
  B.saleCash = mesh(
    [box(0.15, 0.004, 0.075, SX - 0.06, 1.014, HZ + 0.09, 0, 0.25), box(0.14, 0.004, 0.07, SX - 0.02, 1.018, HZ + 0.08, 0, -0.2)],
    std({ color: 0xc98a5a, roughness: 0.8 }),
  );
  B.saleTk = mesh(
    [box(0.09, 0.003, 0.05, SX + 0.1, 1.013, HZ + 0.07, 0, 0.2), box(0.09, 0.003, 0.05, SX + 0.13, 1.016, HZ + 0.08, 0, -0.1)],
    tkM,
  );
  B.saleCash.visible = B.saleTk.visible = false;
  g.add(B.saleCash, B.saleTk);
  B.tkT = 0;
  B.giveTk = () => {
    B.tkT = 1.1;
  };
  // ---- divano trapuntato dietro l'operatore + sgabello ----
  const qn = canvas(512, 512, (q) => {
    q.fillStyle = "#888";
    q.fillRect(0, 0, 512, 512);
    for (let i = -4; i < 8; i++)
      for (const s of [1, -1]) {
        const gr = [14, 9, 5];
        gr.forEach((w, k) => {
          q.strokeStyle = `rgba(0,0,0,${0.16 + k * 0.12})`;
          q.lineWidth = w;
          q.beginPath();
          q.moveTo(i * 128, 0);
          q.lineTo(i * 128 + s * 512, 512);
          q.stroke();
        });
      }
  });
  const qm = std({ color: 0xb5a48d, roughness: 0.75, bumpMap: tex(qn), bumpScale: 5 });
  g.add(
    mesh(
      [
        rbox(0.56, 0.16, 0.83, 0.07, -HX + 0.33, 0.4, 0.07),
        rbox(0.16, 0.58, 0.83, 0.07, -HX + 0.12, 0.7, 0.07, 0, 0, -0.12),
        rbox(0.56, 0.42, 0.14, 0.06, -HX + 0.33, 0.42, -0.43),
        rbox(0.56, 0.42, 0.14, 0.06, -HX + 0.33, 0.42, 0.56),
      ],
      qm,
    ),
    mesh([rbox(0.54, 0.24, 1.0, 0.02, -HX + 0.32, 0.2, 0.065)], std({ color: 0x3a3733, roughness: 0.8 })),
  );
  g.children.slice(-2).forEach((m) => {
    m.userData.ctl = { id: "sofa", type: "btn", label: "Divano: siediti" };
    B.controls.push(m);
  });
  B.sofa = V(-HX + 0.4, 0, 0.07).add(BOOTH);
  B.sofaL = [-HX + 0.4, 0.07];
  {
    const sg = [
      mesh([cyl(0.18, 0.18, 0.07, 32, SX, 0.6, 0.42), cyl(0.19, 0.17, 0.03, 32, SX, 0.57, 0.42)], M.leather),
      mesh(
        [
          cyl(0.03, 0.03, 0.5, 16, SX, 0.32, 0.42),
          xf(new THREE.TorusGeometry(0.2, 0.016, 8, 32), SX, 0.07, 0.42, Math.PI / 2),
          ...[0, 1, 2, 3, 4].map((k) =>
            rod([SX, 0.09, 0.42], [SX + Math.cos(k * 1.256) * 0.2, 0.07, 0.42 + Math.sin(k * 1.256) * 0.2], 0.013),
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
    B.seat = V(SX, 0, 0.42).add(BOOTH);
    B.seatL = [SX, 0.42];
  }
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
        mesh([xf(new THREE.TorusGeometry(0.045, 0.006, 8, 20), -0.145, 0.03, 0)], pm),
      );
      return q;
    };
    B.pouch = B.mkPouch();
    B.pouch.position.set(-0.72, 0.725, 1.14);
    B.pouch.rotation.set(-Math.PI / 2, 0, 0.3);
    g.add(B.pouch);
    B.pouch.children.forEach((m) => {
      m.userData.ctl = { id: "pouch", type: "btn", label: "Pochette: prendi" };
      B.controls.push(m);
    });
  }
  // oggetti sul banco
  g.add(
    mesh([rbox(0.26, 0.12, 0.22, 0.03, 0.95, 0.76, 0.62, 0, 0.15)], phys({ color: 0x3f9a1a, roughness: 0.45, clearcoat: 0.3 })),
    mesh([box(0.05, 0.03, 0.12, 0.82, 0.76, 0.6)], M.black),
  );
  g.add(
    mesh([cyl(0.06, 0.06, 0.25, 28, 1.02, 0.82, 1.12)], std({ color: 0xe8e8e4, roughness: 0.95 })),
    mesh([cyl(0.035, 0.035, 0.22, 24, 1.04, 0.81, 0.88)], phys({ color: 0xc81010, roughness: 0.3, clearcoat: 1 })),
    mesh([cyl(0.036, 0.036, 0.07, 24, 1.04, 0.84, 0.88)], M.yellowPaint),
    mesh([rbox(0.075, 0.009, 0.15, 0.004, 0.75, 0.702, 0.55, 0, 0.5)], M.black),
  );
  {
    const tm = tkM;
    g.add(mesh([cyl(0.055, 0.055, 0.05, 28, 0.8, 0.725, 0.8)], tm));
    for (let k = 0; k < 3; k++) {
      const o2 = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.04), tm);
      o2.rotation.set(-Math.PI / 2, 0, 0.2 + k * 0.12);
      o2.position.set(0.72, 0.698 + k * 0.001, 0.7 - k * 0.02);
      g.add(o2);
    }
  }
  // biglietti ritirati dall'operaio (mazzetto sul banco)
  B.tkPile = mesh([rbox(0.09, 0.03, 0.05, 0.004, 0.86, 0.715, 1.22)], std({ color: 0xe8d24a, roughness: 0.8 }));
  B.tkPile.visible = false;
  g.add(B.tkPile);
  // microfono vintage appeso proprio sopra il quadro
  const MX = 0.78,
    MZ = -0.46,
    MY = 1.6;
  const mic = [
    cyl(0.036, 0.036, 0.11, 24, MX, MY, MZ),
    xf(new THREE.SphereGeometry(0.036, 20, 10), MX, MY + 0.055, MZ),
    xf(new THREE.SphereGeometry(0.036, 20, 10), MX, MY - 0.055, MZ),
    cyl(0.018, 0.024, 0.05, 16, MX, MY + 0.105, MZ),
  ];
  for (let k = 0; k < 9; k++)
    mic.push(xf(new THREE.TorusGeometry(0.038, 0.0035, 6, 28), MX, MY - 0.05 + k * 0.0125, MZ, Math.PI / 2));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283;
    mic.push(cyl(0.003, 0.003, 0.1, 6, MX + Math.cos(a) * 0.039, MY, MZ + Math.sin(a) * 0.039));
  }
  inox.push(...mic);
  blk.push(
    tube(
      [
        [MX + 0.02, 2.4, MZ],
        [MX - 0.01, 2.15, MZ],
        [MX + 0.015, 1.85, MZ],
        [MX, MY + 0.12, MZ],
      ],
      0.016,
      30,
      8,
    ),
  );
  g.add(mesh([xf(new THREE.TorusGeometry(0.028, 0.007, 8, 24), MX, MY + 0.135, MZ, Math.PI / 2)], M.leather));
  B.micLed = new THREE.MeshBasicMaterial({ color: 0x200000 });
  {
    const o2 = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), B.micLed);
    o2.position.set(MX - 0.039, MY + 0.075, MZ);
    g.add(o2);
  }
  B.micPos = V(MX, MY, MZ).add(BOOTH);
  // cartello ATTENZIONE e neon "LIVE DJ" sul vetro (da dentro si leggono al contrario)
  const mir = (w, h, fn) =>
    textTex(w, h, (q) => {
      q.translate(w, 0);
      q.scale(-1, 1);
      fn(q);
    });
  {
    const t = mir(512, 680, (q) => {
      q.fillStyle = "#e9e7e2";
      q.fillRect(0, 0, 512, 680);
      q.fillStyle = "#c01818";
      q.font = "bold 62px Arial";
      q.textAlign = "center";
      q.fillText("ATTENZIONE!!", 256, 90);
      q.fillStyle = "#222";
      q.font = "bold 34px Arial";
      [
        "È VIETATO TENERE I",
        "MANIGLIONI APERTI",
        "",
        "È OBBLIGATORIO TENERE",
        "LA TESTA APPOGGIATA",
        "ALLO SCHIENALE",
        "",
        "SI PREGA DI STARE",
        "COMPOSTI NELLA VETTURA",
      ].forEach((l, i) => q.fillText(l, 256, 160 + i * 46));
      q.font = "20px Arial";
      [
        "La ditta non risponde di oggetti smarriti",
        "Vietato ai cardiopatici e claustrofobici",
        "Sotto i 12 anni accompagnati da un adulto",
      ].forEach((l, i) => q.fillText(l, 256, 590 + i * 28));
    });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.255, 0.34),
      new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.8,
        side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.04,
      }),
    );
    m.rotation.y = -Math.PI / 2;
    m.position.set(HX - 0.012, 1.2, 0.95);
    g.add(m);
  }
  {
    const t = mir(512, 512, (q) => {
      q.clearRect(0, 0, 512, 512);
      q.lineCap = "round";
      const nb = (c, w, fn) => {
        q.shadowColor = c;
        q.shadowBlur = 26;
        q.strokeStyle = c;
        q.lineWidth = w;
        fn();
        q.stroke();
        q.shadowBlur = 0;
        q.strokeStyle = "#fff";
        q.lineWidth = w * 0.35;
        fn();
        q.stroke();
      };
      nb("#ff1430", 14, () => {
        q.beginPath();
        q.arc(256, 256, 226, 0, 7);
      });
      nb("#ff1430", 12, () => {
        q.beginPath();
        q.arc(256, 256, 150, 0.5, 2.64);
      });
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.shadowBlur = 24;
      "LIVE".split("").forEach((c, i) => {
        q.save();
        q.translate(256, 256);
        q.rotate((i - 1.5) * 0.36);
        q.shadowColor = "#ff6080";
        q.fillStyle = "#fff";
        q.font = "900 92px Arial";
        q.fillText(c, 0, -165);
        q.restore();
      });
      q.shadowColor = "#ff60d0";
      q.fillStyle = "#ffd0f0";
      q.font = "900 130px Arial";
      q.fillText("DJ", 256, 262);
    });
    B.neonMat = new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: 0x222222,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), B.neonMat);
    m.rotation.y = -Math.PI / 2;
    m.position.set(HX - 0.03, 1.225, -0.56);
    m.renderOrder = 6;
    g.add(m);
    g.add(
      mesh(
        [cyl(0.175, 0.175, 0.008, 48, HX - 0.02, 1.225, -0.56, 0, 0, Math.PI / 2)],
        new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false }),
        false,
      ),
    );
  }
  const mkBtn = (parent, geo, m, pos, c) => {
    const o = new THREE.Mesh(geo, m);
    o.position.copy(pos);
    parent.add(o);
    o.userData.ctl = c;
    B.controls.push(o);
    return o;
  };
  const bE = (c, k = 1.2) =>
    new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: k, roughness: 0.4 });

  /* ================= CONSOLE DENON DJ (denon.js, la stessa in tutte le casse) ================= */
  const DS = 1.22,
    DY = 0.83,
    DX = 0.56,
    DZ = -1.045;
  const ctlF = buildDenon(B, g, { x: DX, y: DY, z: DZ, s: DS });
  for (const x of [DX - 0.46, DX + 0.46])
    for (const z of [DZ - 0.26, DZ + 0.24]) blk.push(box(0.035, DY - 0.03, 0.035, x, (DY - 0.03) / 2, z));
  blk.push(
    box(0.86 * DS - 0.04, 0.03, 0.5 * DS - 0.04, DX, DY - 0.015, DZ),
    box(0.92, 0.03, 0.03, DX, 0.25, DZ - 0.26),
    box(0.03, 0.03, 0.5, DX - 0.46, 0.25, DZ),
  ); // supporto
  // ---- mixer luci nero a 16 cursori ----
  const mx = new THREE.Group();
  mx.position.set(0.9, 0.696, 0.16);
  mx.rotation.y = -Math.PI / 2;
  g.add(mx);
  const keys = [],
    wf = [];
  for (let k = 0; k < 16; k++) {
    wf.push(box(0.004, 0.002, 0.09, -0.255 + k * 0.03, 0.0525, -0.085));
    keys.push(box(0.018, 0.016, 0.014, -0.255 + k * 0.03, 0.058, -0.07 + ((k * 37) % 5) * 0.003));
  }
  for (let k = 0; k < 8; k++) keys.push(box(0.016, 0.01, 0.012, -0.02 + (k % 4) * 0.024, 0.056, 0.06 + ((k / 4) | 0) * 0.022));
  for (let k = 0; k < 4; k++) keys.push(box(0.014, 0.01, 0.01, -0.27, 0.056, -0.1 + k * 0.04));
  {
    const t = textTex(1024, 560, (q) => {
      q.fillStyle = "#0d0e10";
      q.fillRect(0, 0, 1024, 560);
      q.strokeStyle = "#3a3d42";
      q.lineWidth = 2;
      q.strokeRect(14, 14, 996, 532);
      q.fillStyle = "#aeb2b8";
      q.textAlign = "center";
      for (let k = 0; k < 16; k++) {
        const x = ((-0.255 + k * 0.03 + 0.3) / 0.6) * 1024;
        q.font = "18px Arial";
        q.fillText(k + 1, x, 40);
        for (let j = 0; j < 9; j++) q.fillRect(x - 13, 62 + j * 18, 8, 2);
        q.fillStyle = "#000";
        q.fillRect(x - 3, 56, 6, 160);
        q.fillStyle = "#aeb2b8";
      }
      q.strokeStyle = "#c8a84a";
      q.lineWidth = 4;
      for (const x of [776, 912]) {
        q.beginPath();
        q.arc(x, 400, 82, 0, 7);
        q.stroke();
      }
      q.font = "22px Arial";
      q.fillText("PAN", 776, 306);
      q.fillText("TILT", 912, 306);
      q.fillText("SCENE", 520, 340);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.322), std({ map: t, roughness: 0.45 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.0525;
    mx.add(m);
  }
  mx.add(
    mesh([rbox(0.6, 0.05, 0.33, 0.01, 0, 0.027, 0)], M.black),
    mesh(wf, M.rubber, false),
    mesh(keys, M.sheetWhite),
    mesh([cyl(0.036, 0.038, 0.02, 32, 0.155, 0.06, 0.075), cyl(0.036, 0.038, 0.02, 32, 0.235, 0.06, 0.065)], M.chrome),
    mesh([box(0.09, 0.004, 0.026, 0.05, 0.054, 0.02)], bE(0x9ae010, 1.1), false),
  );

  /* ================= QUADRO COMANDI ================= */
  const C = new THREE.Group();
  C.position.set(0.85, 0.695, -0.46);
  C.rotation.y = -Math.PI / 2;
  g.add(C);
  B.console = C;
  const tl = 0.3; // inclinazione piano
  const PN = new THREE.Group();
  PN.position.set(0, 0.165, 0.03);
  PN.rotation.x = tl;
  C.add(PN);
  B.panel = PN;
  const W = 1150 * K,
    D = 800 * K;
  C.add(
    mesh(
      [xf(box(W, 0.012, D), 0, 0.165, 0.03, tl)].map((q) => {
        q.translate(0, -0.006, 0);
        return q;
      }),
      M.sheetWhite,
    ),
  );
  // fianchi rossi
  const side = new THREE.Shape();
  const p2 = (z, y) => [z, y];
  const zf = 0.03 + (D / 2) * Math.cos(tl),
    yf = 0.165 - (D / 2) * Math.sin(tl),
    zb = 0.03 - (D / 2) * Math.cos(tl),
    yb = 0.165 + (D / 2) * Math.sin(tl);
  const uz = zb - 0.075,
    uy = yb + 0.2;
  [
    [zf + 0.02, 0],
    [zf + 0.02, yf + 0.02],
    [zb + 0.01, yb + 0.03],
    [uz + 0.012, uy + 0.02],
    [uz - 0.05, uy + 0.015],
    [uz - 0.05, 0],
  ].forEach((p, i) => (i ? side.lineTo(...p) : side.moveTo(...p)));
  side.closePath();
  for (const s of [-1, 1]) {
    const q = new THREE.ExtrudeGeometry(side, {
      depth: 0.022,
      bevelEnabled: true,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      bevelSegments: 2,
    });
    q.rotateY(-Math.PI / 2);
    q.translate(s > 0 ? W / 2 + 0.024 : -W / 2, 0, 0);
    q.scale(1, 1, 1);
    C.add(mesh(q, M.redCheek));
  }
  // frontalino: bianco + fascia verde
  C.add(
    mesh([box(W, yf + 0.0, 0.012, 0, yf / 2, zf + 0.004)], M.sheetWhite),
    mesh([box(W, 0.045, 0.004, 0, yf * 0.52, zf + 0.012)], M.greenStripe),
  );
  // pannello strumenti
  const UP = new THREE.Group();
  const ua = Math.atan2(0.2, 0.075);
  UP.position.set(0, (yb + uy) / 2, (zb + uz) / 2);
  UP.rotation.x = Math.PI / 2 - (Math.PI / 2 - ua) - 0.0;
  C.add(UP);
  const uh = Math.hypot(0.2, 0.075);
  UP.add(mesh([box(W, 0.012, uh, 0, -0.006, 0)], M.sheetWhite));
  C.add(mesh([box(W, 0.012, 0.06, 0, uy + 0.006, uz - 0.02), box(W, uy, 0.012, 0, uy / 2, uz - 0.045)], M.sheetWhite));
  // amperometri
  const meterFace = (max) =>
    textTex(512, 400, (q) => {
      q.fillStyle = "#eef0ea";
      q.fillRect(0, 0, 512, 400);
      q.strokeStyle = "#111";
      q.fillStyle = "#111";
      q.lineWidth = 4;
      q.beginPath();
      q.arc(256, 430, 300, Math.PI * 1.22, Math.PI * 1.78);
      q.stroke();
      for (let k = 0; k <= 60; k++) {
        const a = Math.PI * lerp(1.22, 1.78, k / 60),
          L = k % 10 === 0 ? 46 : k % 5 === 0 ? 32 : 20;
        q.lineWidth = k % 10 === 0 ? 5 : 2.5;
        q.beginPath();
        q.moveTo(256 + Math.cos(a) * 300, 430 + Math.sin(a) * 300);
        q.lineTo(256 + Math.cos(a) * (300 + L), 430 + Math.sin(a) * (300 + L));
        q.stroke();
        if (k % 10 === 0) {
          q.font = "bold 34px Arial";
          q.textAlign = "center";
          q.fillText(String(Math.abs(k / 10 - 3) * 50), 256 + Math.cos(a) * 375, 440 + Math.sin(a) * 375);
        }
      }
      q.font = "bold 62px Arial";
      q.textAlign = "center";
      q.fillText(max, 256, 320);
      q.font = "22px Arial";
      q.fillText("60mV  ⏤  cl.1,5", 400, 385);
      q.fillText("+", 30, 320);
    });
  B.needles = [];
  for (const [x, t] of [
    [-0.185, "A"],
    [0.185, "A"],
  ]) {
    const mg = new THREE.Group();
    mg.position.set(x, 0, -0.005);
    mg.rotation.x = -Math.PI / 2;
    UP.add(mg);
    mg.add(mesh([rbox(0.125, 0.165, 0.03, 0.006, 0, 0, 0.012)], M.black));
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(0.112, 0.088),
      new THREE.MeshStandardMaterial({
        map: meterFace(t),
        roughness: 0.6,
        emissive: 0xffe8c0,
        emissiveMap: meterFace(t),
        emissiveIntensity: 0,
      }),
    );
    f.position.set(0, 0.028, 0.0285);
    mg.add(f);
    const nd = new THREE.Group();
    nd.position.set(0, -0.022, 0.031);
    const nm2 = mesh([box(0.0016, 0.072, 0.001, 0, 0.036, 0)], new THREE.MeshStandardMaterial({ color: 0x101010 }), false);
    nd.add(nm2);
    mg.add(nd);
    mg.add(
      mesh(
        [cyl(0.006, 0.006, 0.006, 14, 0, -0.048, 0.03, Math.PI / 2), box(0.112, 0.05, 0.003, 0, -0.045, 0.0285)],
        M.blackGloss,
        false,
      ),
    );
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.114, 0.09), M.glass);
    gl.position.set(0, 0.028, 0.036);
    mg.add(gl);
    B.needles.push({ nd, f, v: 0 });
  }
  // multimetro digitale
  B.mmCanvas = canvas(512, 512);
  B.mmTex = new THREE.CanvasTexture(B.mmCanvas);
  B.mmTex.colorSpace = THREE.SRGBColorSpace;
  B.mmTex.anisotropy = 8;
  const mg = new THREE.Group();
  mg.position.set(-0.005, 0, -0.005);
  mg.rotation.x = -Math.PI / 2;
  UP.add(mg);
  mg.add(mesh([rbox(0.142, 0.165, 0.025, 0.006, 0, 0, 0.01)], M.black));
  const mmf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.134, 0.156),
    new THREE.MeshStandardMaterial({
      map: B.mmTex,
      emissiveMap: B.mmTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.45,
    }),
  );
  mmf.position.z = 0.0235;
  mg.add(mmf);
  B.mmMat = mmf.material;
  mmf.userData.ctl = { id: "mm", type: "btn", label: "Multimetro: cambia V / Hz" };
  B.controls.push(mmf);
  const holes = [];
  for (const [x, z, r] of [
    [-0.095, 0.03, 0.016],
    [0.093, -0.055, 0.01],
    [0.092, -0.03, 0.0045],
    [0.092, -0.005, 0.01],
    [0.09, 0.03, 0.005],
  ])
    holes.push(cyl(r, r, 0.004, 20, x, 0.001, z));
  UP.add(mesh(holes, M.black));
  const tgh = textTex(1024, 150, (g2) => {
    g2.fillStyle = "#c9cac6";
    g2.fillRect(0, 0, 1024, 150);
    g2.strokeStyle = "#555";
    g2.lineWidth = 3;
    g2.strokeRect(30, 26, 960, 98);
    g2.fillStyle = "#2b2d2c";
    g2.font = '24px "Courier New",monospace';
    g2.textAlign = "left";
    g2.fillText("Comune di", 46, 56);
    g2.fillText("Denominazione attività tipologia elenco", 46, 82);
    g2.fillText("GIOSTRA TAZZE", 640, 70);
    g2.fillText("codice", 46, 112);
    g2.fillText("MAGLIE", 640, 46);
  });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.235, 0.036), std({ map: tgh, roughness: 0.4, metalness: 0.4 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(-0.1, uy + 0.0126, uz - 0.018);
    C.add(m);
  }
  // ---- piano: etichette, interruttori, potenziometri ----
  const strip = textTex(2048, 150, (q) => {
    q.fillStyle = "#cfcdbf";
    q.fillRect(0, 0, 2048, 150);
    const names = ["GENERALE", "MOTORI", "LUCI LED", "FARI AUTO", "PALLA", "FUMO", "CASSA", "FARI LED"];
    const cols = ["#3f7a2c", "#3f7a2c", "#3f7a2c", "#3f7a2c", "#3f7a2c", "#3f7a2c", "#3f7a2c", "#b0205a"];
    for (let i = 0; i < 8; i++) {
      const x = i * 256;
      q.strokeStyle = "#8a887c";
      q.lineWidth = 4;
      q.strokeRect(x + 4, 6, 248, 138);
      q.fillStyle = cols[i];
      q.fillRect(x + 8, 10, 240, 24);
      q.fillStyle = "#23251c";
      q.font = "bold 42px Arial";
      q.textAlign = "center";
      q.fillText(names[i], x + 128, 104, 236);
    }
  });
  const st = new THREE.Mesh(new THREE.PlaneGeometry(864 * K, 78 * K), std({ map: strip, roughness: 0.5 }));
  st.rotation.x = -Math.PI / 2;
  {
    const [x, z] = PX(858, 268);
    st.position.set(x, 0.0015, z);
  }
  PN.add(st);
  const fl = (w, h, txt, px, py, o = {}) => {
    const t = textTex(256, ((256 * h) / w) | 0, (q, cw, ch) => {
      q.fillStyle = o.bg || "#1a1b1c";
      q.fillRect(0, 0, cw, ch);
      q.fillStyle = o.in || "#c4c8c8";
      q.fillRect(12, 12, cw - 24, ch - 24);
      q.fillStyle = "#16181a";
      q.textAlign = "center";
      q.textBaseline = "middle";
      const ls = txt.split("\n");
      q.font = `bold ${o.fs || 46}px Arial`;
      ls.forEach((l, i) => q.fillText(l, cw / 2, ch / 2 + (i - (ls.length - 1) / 2) * (o.fs || 46) * 1.1));
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * K, h * K), std({ map: t, roughness: 0.5 }));
    m.rotation.x = -Math.PI / 2;
    const [x, z] = PX(px, py);
    m.position.set(x, o.y || 0.006, z);
    PN.add(m);
  };
  const at = (o, px, py, y = 0) => {
    const [x, z] = PX(px, py);
    o.position.set(x, y, z);
    PN.add(o);
    return o;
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
  const ctl = (B.ctl = {});
  const lever = (x, id, label) => {
    const grp = new THREE.Group();
    grp.position.set(x, uy + 0.012, uz - 0.018);
    C.add(grp);
    grp.add(
      mesh(
        [
          rbox(0.024, 0.003, 0.03, 0.001, 0, 0.0015, 0),
          cyl(0.0115, 0.0115, 0.004, 6, 0, 0.004, 0),
          cyl(0.008, 0.009, 0.01, 20, 0, 0.009, 0),
          xf(new THREE.TorusGeometry(0.009, 0.002, 8, 20), 0, 0.011, 0, Math.PI / 2),
        ],
        M.chrome,
      ),
    );
    const k = new THREE.Group();
    k.position.y = 0.011;
    k.add(
      mesh([cyl(0.0054, 0.0032, 0.034, 16, 0, 0.017, 0), xf(new THREE.SphereGeometry(0.0056, 14, 10), 0, 0.034, 0)], M.chrome),
    );
    grp.add(k);
    if (!id) return;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.04), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.025;
    grp.add(hit);
    const c = (ctl[id] = { id, type: "tog", label, on: false, knob: k, anim: 0 });
    reg(grp, c);
  };
  lever(0.085, null);
  lever(0.122, "crociA", "ALZA CROCI ROSSA + BLU");
  lever(0.16, "crociB", "ALZA CROCI VERDE + GIALLA");
  lever(0.198, null);
  const tiny = (x, t, c) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.032, 0.009),
      std({
        map: textTex(160, 45, (g2) => {
          g2.fillStyle = "#d9d8d4";
          g2.fillRect(0, 0, 160, 45);
          c.forEach((k, i) => {
            g2.fillStyle = k;
            g2.beginPath();
            g2.arc(52 + i * 56, 22, 17, 0, 7);
            g2.fill();
          });
        }),
        roughness: 0.5,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, uy + 0.0128, uz + 0.004);
    C.add(m);
  };
  tiny(0.122, "", ["#c01810", "#1038d0"]);
  tiny(0.16, "", ["#1c9a1a", "#e0cc10"]);
  // selettori FRENO
  const selector = (px, py, id, label, txt, lx, ly) => {
    const grp = new THREE.Group();
    at(grp, px, py);
    grp.add(mesh([cyl(0.021, 0.023, 0.016, 32, 0, 0.008, 0)], M.chrome));
    const k = new THREE.Group();
    k.add(
      mesh([cyl(0.0175, 0.0175, 0.018, 28, 0, 0.014, 0)], M.black),
      mesh([rbox(0.01, 0.014, 0.034, 0.003, 0, 0.026, 0)], M.black),
      mesh([box(0.002, 0.001, 0.012, 0, 0.0335, -0.01)], M.sheetWhite, false),
    );
    grp.add(k);
    const c = (ctl[id] = { id, type: "sel", label, on: false, knob: k, anim: 0 });
    reg(grp, c);
    if (txt) fl(98, 66, txt, lx, ly, { fs: 52 });
  };
  selector(268, 358, "frenoP", "FRENO PIATTO", "FRENO\nPIATTO", 268, 264);
  selector(380, 360, "frenoS", "FRENO STELLE (croci)", "FRENO\nSTELLE", 373, 264);
  selector(397, 602, "dir", "DIREZIONE CROCI", "CROCI\nDX  SX", 402, 520);
  // levette
  const tg = [
    ["gen", 480, "GENERALE quadro"],
    ["mot", 583, "Consenso MOTORI"],
    ["luci", 690, "LUCI LED (colonne, gradini, Fun-Led)"],
    ["auto", 797, "FARI VETTURE e cupole"],
    ["palla", 902, "PALLA CENTRALE (sfera LED)"],
    ["fumo", 1016, "MACCHINA DEL FUMO"],
    ["cassa", 1121, "LUCI ROSSE cassa"],
    ["led", 1235, "FARI LED BIANCHI"],
  ];
  const tag = textTex(128, 128, (q) => {
    q.clearRect(0, 0, 128, 128);
    q.fillStyle = "#b01818";
    q.fillRect(30, 2, 68, 30);
    q.fillStyle = "#151515";
    q.fillRect(30, 96, 68, 30);
    q.fillStyle = "#fff";
    q.font = "bold 24px Arial";
    q.textAlign = "center";
    q.fillText("ON", 64, 26);
    q.fillText("OFF", 64, 120);
  });
  const tagM = std({ map: tag, transparent: true, roughness: 0.5 });
  tg.forEach(([id, px, label], i) => {
    const grp = new THREE.Group();
    at(grp, px, 366 + i * 2);
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.046), tagM);
    tp.rotation.x = -Math.PI / 2;
    tp.position.y = 0.0018;
    grp.add(tp);
    grp.add(
      mesh(
        [
          cyl(0.0125, 0.0125, 0.004, 6, 0, 0.003, 0),
          cyl(0.0085, 0.0095, 0.01, 20, 0, 0.008, 0),
          xf(new THREE.TorusGeometry(0.0095, 0.0022, 8, 20), 0, 0.01, 0, Math.PI / 2),
        ],
        M.chrome,
      ),
    );
    const k = new THREE.Group();
    k.position.y = 0.01;
    k.add(
      mesh([cyl(0.0052, 0.003, 0.028, 16, 0, 0.014, 0), xf(new THREE.SphereGeometry(0.0053, 14, 10), 0, 0.028, 0)], M.chrome),
    );
    grp.add(k);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.02;
    grp.add(hit);
    const c = (ctl[id] = { id, type: "tog", label, on: false, knob: k, anim: 0 });
    reg(grp, c);
    if (id === "led") {
      const rd = new THREE.Mesh(new THREE.CircleGeometry(0.016, 20), M.redCheek);
      rd.rotation.x = -Math.PI / 2;
      rd.scale.set(0.7, 1.3, 1);
      rd.position.set(0.022, 0.0012, 0.004);
      PN.add(Object.assign(rd, {}));
      rd.position.add(grp.position);
    }
  });
  // potenziometri, rosso emergenza
  const pot = (px, py, r, id, label, big) => {
    const grp = new THREE.Group();
    at(grp, px, py);
    const k = new THREE.Group();
    if (big) {
      const sk = textTex(256, 256, (q) => {
        q.clearRect(0, 0, 256, 256);
        q.fillStyle = "#1b1c1e";
        q.beginPath();
        q.arc(128, 128, 127, 0, 7);
        q.fill();
        q.strokeStyle = "#d8d8d8";
        q.fillStyle = "#d8d8d8";
        q.font = "bold 24px Arial";
        q.textAlign = "center";
        q.textBaseline = "middle";
        for (let n = 0; n <= 12; n++) {
          const a = (((-135 + n * 22.5) * Math.PI) / 180) * -1 + (Math.PI / 2) * -1;
          const aa = -Math.PI / 2 - ((-135 + n * 22.5) * Math.PI) / 180;
          q.lineWidth = 4;
          q.beginPath();
          q.moveTo(128 + Math.cos(aa) * 122, 128 + Math.sin(aa) * 122);
          q.lineTo(128 + Math.cos(aa) * 108, 128 + Math.sin(aa) * 108);
          q.stroke();
          q.save();
          q.translate(128 + Math.cos(aa) * 92, 128 + Math.sin(aa) * 92);
          q.rotate(aa + Math.PI / 2);
          q.fillText(n, 0, 0);
          q.restore();
        }
      });
      const fc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), std({ map: sk, transparent: true, roughness: 0.4 }));
      fc.rotation.x = -Math.PI / 2;
      fc.position.y = 0.0125;
      k.add(fc);
      k.add(mesh([cyl(r * 0.99, r, 0.011, 48, 0, 0.0065, 0)], M.black));
      k.add(
        mesh([cyl(r * 0.62, r * 0.66, 0.02, 12, 0, 0.0225, 0)], M.black),
        mesh([cyl(r * 0.55, r * 0.55, 0.003, 32, 0, 0.034, 0)], big === 2 ? M.alu : M.blackGloss),
      );
      grp.add(mesh([box(0.002, 0.002, 0.01, 0, 0.001, -r - 0.006)], M.redPaint, false));
    } else
      k.add(
        mesh([cyl(r * 0.85, r, 0.022, 24, 0, 0.012, 0)], M.black),
        mesh([box(0.0022, 0.002, r * 0.8, 0, 0.0235, -r * 0.4)], M.sheetWhite, false),
      );
    grp.add(k);
    const c = (ctl[id] = { id, type: "pot", label, v: 0, max: 12, knob: k, big });
    reg(grp, c);
  };
  {
    const grp = new THREE.Group();
    at(grp, 212, 588);
    grp.add(mesh([cyl(0.0174, 0.0205, 0.022, 24, 0, 0.012, 0)], M.black));
    PN.add(grp);
  }
  pot(250, 800, 0.031, "potS", "VELOCITÀ CROCI", 1);
  pot(1225, 840, 0.033, "potP", "VELOCITÀ PIATTO", 2);
  {
    const grp = new THREE.Group();
    at(grp, 316, 592);
    grp.add(mesh([cyl(0.013, 0.015, 0.01, 24, 0, 0.005, 0), cyl(0.01, 0.01, 0.012, 24, 0, 0.013, 0)], M.black));
  }
  {
    const grp = new THREE.Group();
    at(grp, 1242, 628);
    grp.add(mesh([cyl(0.026, 0.027, 0.014, 32, 0, 0.007, 0)], M.chrome));
    const k = new THREE.Group();
    const rm = phys({ color: 0xa00c10, roughness: 0.35, clearcoat: 0.6, emissive: 0xff1010, emissiveIntensity: 0 });
    k.add(mesh([cyl(0.021, 0.0225, 0.016, 32, 0, 0.02, 0)], rm));
    grp.add(k);
    B.emMat = rm;
    reg(grp, (ctl.emerg = { id: "emerg", type: "latch", label: "EMERGENZA", on: false, knob: k }));
  }
  fl(120, 40, "CROCI", 250, 905, { fs: 44, y: 0.0015, bg: "#d9d8d4", in: "#d9d8d4" });
  fl(130, 40, "PIATTO", 1225, 948, { fs: 44, y: 0.0015, bg: "#d9d8d4", in: "#d9d8d4" });
  fl(110, 34, "EMERG.", 1242, 708, { fs: 46, y: 0.0015, bg: "#d9d8d4", in: "#d9d8d4" });
  // schermo
  {
    const [x, z] = PX(779, 768);
    const bz = mesh([rbox(582 * K, 0.012, 415 * K, 0.005)], M.blackGloss);
    bz.position.set(x, 0.006, z);
    PN.add(bz);
    B.screenTex = new THREE.CanvasTexture(screen.canvas);
    B.screenTex.colorSpace = THREE.SRGBColorSpace;
    B.screenTex.anisotropy = 16;
    B.screenMat = new THREE.MeshBasicMaterial({ map: B.screenTex });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(510 * K, (510 * K * 614) / 1024), B.screenMat);
    sm.rotation.x = -Math.PI / 2;
    sm.position.set(x, 0.0124, z);
    PN.add(sm);
    sm.userData.ctl = { id: "screen", type: "screen", label: "" };
    B.controls.push(sm);
    B.screenMesh = sm;
    const sc = [];
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) sc.push(cyl(0.003, 0.003, 0.002, 10, x + sx * 265 * K, 0.013, z + sz * 185 * K));
    PN.add(mesh(sc, M.inox, false));
  }
  const ddl = textTex(512, 90, (q) => {
    q.clearRect(0, 0, 512, 90);
    q.fillStyle = "#101010";
    q.font = '900 60px "Arial Black",Arial';
    q.textAlign = "center";
    q.fillText("CABER", 256, 66);
  });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(300 * K, 52 * K), std({ map: ddl, transparent: true, roughness: 0.5 }));
    m.rotation.x = -Math.PI / 2;
    const [x, z] = PX(779, 505);
    m.position.set(x, 0.0012, z);
    PN.add(m);
  }

  Object.assign(B.ctl, ctlF);
  g.add(
    mesh(alu, M.alu),
    mesh(blk, M.black),
    mesh(white, M.sheetWhite),
    mesh(carpet, M.floorCarpet),
    mesh(sh, M.shutter),
    mesh(inox, M.inox),
    mesh(galv, M.galv),
  );
  const gm = mesh(glass, M.glass, false);
  gm.renderOrder = 5;
  g.add(gm);
  // luci rosse a LED sul soffitto
  B.redMat = new THREE.MeshBasicMaterial({ color: 0x100000 });
  const ledb = [];
  for (const z of [-HZ + 0.12, HZ - 0.12])
    for (let k = 0; k < 26; k++) ledb.push(xf(new THREE.SphereGeometry(0.014, 8, 6), -1 + k * 0.08, H - 0.075, z));
  for (let k = 0; k < 32; k++) ledb.push(xf(new THREE.SphereGeometry(0.014, 8, 6), HX - 0.12, H - 0.075, -1.28 + k * 0.0826));
  g.add(new THREE.Mesh(merge(ledb), B.redMat));
  g.add(
    mesh(
      [
        box(2.1, 0.03, 0.04, 0, H - 0.06, -HZ + 0.12),
        box(2.1, 0.03, 0.04, 0, H - 0.06, HZ - 0.12),
        box(0.04, 0.03, 2.6, HX - 0.12, H - 0.06, 0),
      ],
      M.alu,
      false,
    ),
  );
  B.red1 = new THREE.PointLight(0xff1208, 0, 5, 1.6);
  B.red1.position.set(0.55, 2.2, -0.5);
  B.red2 = new THREE.PointLight(0xff1208, 0, 5, 1.6);
  B.red2.position.set(-0.3, 2.2, 0.7);
  g.add(B.red1, B.red2);
  B.scrL = new THREE.PointLight(0xdfe8ff, 0, 1.2, 2);
  B.scrL.position.set(0.62, 1.05, -0.55);
  g.add(B.scrL);

  // ---- aggiornamento visivo ----
  B.mmMode = 0;
  B.animate = (dt, S, audio) => {
    for (const c of Object.values(ctl)) {
      if (c.type === "tog") {
        c.anim += clamp((c.on ? 1 : 0) - c.anim, -dt * 9, dt * 9);
        c.knob.rotation.x = lerp(0.38, -0.38, c.anim);
      } else if (c.type === "sel") {
        c.anim += clamp((c.on ? 1 : 0) - c.anim, -dt * 8, dt * 8);
        c.knob.rotation.y = lerp(0.75, -0.75, c.anim);
      } else if (c.type === "pot") {
        c.knob.rotation.y = (-(-135 + (c.v / c.max) * 270) * Math.PI) / 180;
      } else if (c.type === "fader") c.knob.position.z = lerp(0.105, -0.005, c.v / c.max);
      else if (c.type === "mic") {
        c.anim += clamp((c.on ? 1 : 0) - c.anim, -dt * 8, dt * 8);
        c.knob.position.x = lerp(-0.055, 0.055, c.anim);
        c.mat.emissiveIntensity = c.on ? 2.2 : 0.1;
        B.micLed.color.setRGB(c.on ? 8 : 0.08, 0, 0);
      } else if (c.type === "push" || c.type === "latch") c.knob.position.y = c.on ? -0.006 : 0;
    }
    door.rotation.y += clamp(B.doorOpen * 1.5 - door.rotation.y, -dt * 2.6, dt * 2.6);
    B.doorCol.off = door.rotation.y > 0.7;
    dr.position.z += clamp(1.1 - B.drawerOpen * 0.26 - dr.position.z, -dt * 0.9, dt * 0.9);
    td.position.x += clamp(0.9 - B.tkOpen * 0.28 - td.position.x, -dt * 0.9, dt * 0.9);
    sash.position.y += clamp(B.sashT * 0.2 - sash.position.y, -dt * 0.5, dt * 0.5);
    B.tkT = Math.max(0, B.tkT - dt);
    B.saleTk.visible = B.tkT > 0;
    if (Math.abs(B.shutT - B.shut) > 1e-4) {
      B.shut += clamp(B.shutT - B.shut, -dt * 0.17, dt * 0.17);
      B.drawShut();
    }
    const tgt = [S.IS, S.IP];
    B.needles.forEach((n, i) => {
      const t = S.power ? clamp(tgt[i] / 150, -1.05, 1.05) : 0;
      n.v += (t - n.v) * Math.min(1, dt * 7);
      n.nd.rotation.z = -n.v * 0.88;
      n.f.material.emissiveIntensity = S.power ? 0.12 : 0;
    });
    B.drawJogs(dt, S, !!(audio && audio.playing));
  };
  // multimetro: tre tensioni L1-L2-L3, massimo 240 V, 50/60 Hz
  let mt = 0;
  B.drawMeter = (dt, S) => {
    mt -= dt;
    if (mt > 0) return;
    mt = 0.25;
    const q = B.mmCanvas.getContext("2d");
    q.fillStyle = "#17181a";
    q.fillRect(0, 0, 512, 512);
    q.strokeStyle = "#c9ccd0";
    q.lineWidth = 3;
    q.strokeRect(12, 10, 488, 492);
    const ld = Math.abs(S.IP) * 0.5 + Math.abs(S.IS) * 0.4 + S.pump * 18 + S.lightLoad;
    const hz = B.mmMode === 1;
    let vals = ["", "", ""],
      c2 = ["", "", ""];
    if (S.power) {
      const f = Math.min(60, 50.2 - ld * 0.006 + Math.random() * 0.2 - 0.1);
      vals = hz
        ? [f, f + 0.05, f - 0.05].map((v) => v.toFixed(1))
        : [238 - ld * 0.05, 237 - ld * 0.06, 239 - ld * 0.045].map((v) =>
            String(Math.min(240, Math.max(0, v + Math.random() * 1.4 - 0.7)) | 0),
          );
      c2 = [ld + 8, ld + 7, ld + 9].map((v) => {
        v += Math.random() * 0.6;
        return v < 100 ? v.toFixed(1) : String(v | 0);
      });
    }
    q.fillStyle = "#e4e6e8";
    q.font = "bold 34px Arial";
    q.textAlign = "left";
    q.fillText("EM-100D", 34, 54);
    q.font = "bold 28px Arial";
    q.textAlign = "center";
    q.fillText("— V —", 178, 88);
    q.fillText("— A —", 405, 88);
    ["L1", "L2", "L3"].forEach((l, i) => {
      q.textAlign = "left";
      q.font = "bold 26px Arial";
      q.fillStyle = "#e4e6e8";
      q.fillText(l, 30, 140 + i * 76);
      q.font = "22px Arial";
      q.fillText(["L1-L2", "L2-L3", "L3-L1"][i], 264, 118 + i * 76);
    });
    q.fillStyle = "#250505";
    for (let i = 0; i < 3; i++) {
      q.fillRect(80, 98 + i * 76, 176, 66);
      q.fillRect(340, 98 + i * 76, 146, 66);
    }
    q.textAlign = "right";
    for (let i = 0; i < 3; i++) {
      q.font = 'bold 66px "Consolas","Courier New",monospace';
      q.fillStyle = "#3a0a0a";
      q.fillText("8888", 252, 154 + i * 76, 168);
      q.fillStyle = "#ff3a2a";
      q.fillText(vals[i], 252, 154 + i * 76, 168);
      q.fillStyle = "#3a0a0a";
      q.fillText("888", 482, 154 + i * 76, 138);
      q.fillStyle = "#ff3a2a";
      q.fillText(c2[i], 482, 154 + i * 76, 138);
    }
    q.textAlign = "center";
    q.font = "26px Arial";
    q.fillStyle = "#e4e6e8";
    q.fillText("V", 108, 352);
    q.fillText("Hz", 182, 352);
    q.fillText("⏚", 246, 352);
    if (S.power) {
      q.fillStyle = "#ff3a2a";
      q.beginPath();
      q.arc(hz ? 214 : 130, 343, 7, 0, 7);
      q.fill();
    }
    q.strokeStyle = "#c9ccd0";
    q.beginPath();
    q.moveTo(12, 400);
    q.lineTo(270, 400);
    q.lineTo(300, 366);
    q.lineTo(500, 366);
    q.stroke();
    q.fillStyle = "#e4e6e8";
    q.font = "24px Arial";
    q.fillText("Direct Multimeter", 396, 394);
    q.font = "900 66px Arial";
    q.textAlign = "left";
    q.fillText("NW", 34, 464);
    q.font = "17px Arial";
    q.fillText("powersolutions", 36, 488);
    q.lineWidth = 3;
    q.strokeRect(330, 414, 70, 76);
    q.strokeRect(412, 414, 70, 76);
    q.textAlign = "center";
    q.font = "bold 40px Arial";
    q.fillText("↓", 365, 454);
    q.fillText("↑", 447, 454);
    q.font = "15px Arial";
    q.fillText("DOWN", 365, 480);
    q.fillText("UP", 447, 480);
    B.mmTex.needsUpdate = true;
    B.mmMat.emissiveIntensity = S.power ? 0.9 : 0;
  };
  return B;
}
