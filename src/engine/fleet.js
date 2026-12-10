import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, tube, mesh, merge, xf, lerp, clamp, std, phys, canvas, tex } from "./util.js";
import { M, textTex } from "./materials.js";

/* Mezzi: Scania blu a 3 assi (giostra), Scania rosso a 2 assi (rimorchio bianco), macchina. Guardano verso -z; origine del trattore = ralla. */
let tyreG, rimG, hubG;
function wheelParts() {
  if (tyreG) return;
  tyreG = xf(new THREE.TorusGeometry(0.375, 0.15, 16, 40), 0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1);
  tyreG.scale(1.05, 1, 1);
  const l = [cyl(0.285, 0.285, 0.2, 36, 0, 0, 0, 0, 0, Math.PI / 2), cyl(0.15, 0.17, 0.26, 24, 0, 0, 0, 0, 0, Math.PI / 2)];
  rimG = merge(l);
  const h = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * 6.283;
    for (const s of [-1, 1])
      h.push(cyl(0.018, 0.018, 0.03, 6, s * 0.11, Math.cos(a) * 0.215, Math.sin(a) * 0.215, 0, 0, Math.PI / 2));
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283 + 0.2;
    for (const s of [-1, 1])
      h.push(cyl(0.04, 0.04, 0.012, 12, s * 0.102, Math.cos(a) * 0.255, Math.sin(a) * 0.255, 0, 0, Math.PI / 2));
  }
  hubG = merge(h);
}
const mk = (l, m, sh = true) => mesh(l, m, sh);
function wheel(r = 0.515) {
  wheelParts();
  const g = new THREE.Group(),
    s = new THREE.Group();
  g.add(s);
  const k = r / 0.525;
  for (const [ge, m] of [
    [tyreG, M.rubber],
    [rimG, M.alu],
    [hubG, M.black],
  ]) {
    const o = new THREE.Mesh(ge, m);
    o.castShadow = true;
    o.receiveShadow = true;
    s.add(o);
  }
  s.scale.setScalar(k);
  g.userData.spin = s;
  return g;
}
const glassM = () =>
  std({ color: 0x0b1014, roughness: 0.05, metalness: 0.55, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
let GM;
const glass = () => GM || (GM = glassM());
const lampM = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.25 });

export function buildScania(color, ax3, name, plate) {
  const g = new THREE.Group(),
    T = {
      g,
      front: [],
      wheels: [],
      x: 0,
      z: 0,
      y: 0,
      psi: 0,
      v: 0,
      st: 0,
      th: 0,
      KP: 0,
      LT: 0,
      pit: 0,
      rol: 0,
      hitched: false,
      WB: 3.75,
    };
  const pm = phys({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }),
    dk = std({ color: 0x14161a, roughness: 0.55 }),
    chr = M.chrome;
  const blk = [],
    bx = [],
    pl = [],
    bodyX = [],
    ch = [],
    alu = [],
    gl = [];
  // telaio, serbatoi, ralla, parafanghi
  for (const s of [-1, 1]) blk.push(box(0.09, 0.28, 6.2, s * 0.4, 0.88, -1.75));
  for (const z of [1.15, -1.4, -3.2]) blk.push(box(0.8, 0.2, 0.12, 0, 0.88, z));
  blk.push(cyl(0.5, 0.54, 0.09, 40, 0, 1.1, 0), box(1.0, 0.06, 0.95, 0, 1.06, 0.05), box(0.3, 0.1, 0.55, 0, 1.12, 0.42));
  blk.push(box(2.3, 0.12, 0.1, 0, 0.7, ax3 ? 1.42 : 0.95), box(0.7, 0.05, 1.5, 0, 1.05, -1.8));
  alu.push(rbox(0.62, 0.62, 1.35, 0.1, -0.93, 0.74, -1.75), rbox(0.62, 0.62, 1.0, 0.1, 0.93, 0.74, -1.55));
  for (const z of [-2.2, -1.75, -1.3]) blk.push(xf(rbox(0.635, 0.635, 0.035, 0.1), -0.93, 0.74, z));
  ch.push(cyl(0.06, 0.06, 0.06, 14, -0.93, 1.07, -1.5));
  blk.push(rbox(0.55, 0.45, 0.6, 0.04, 0.93, 0.7, -2.65), rbox(0.5, 0.35, 0.4, 0.03, -0.93, 0.7, -2.75));
  const rear = ax3 ? [0.7, -0.7] : [0];
  for (const z of rear)
    for (const s of [-1, 1]) {
      for (const x of [0.8, 1.09]) {
        const w = wheel(0.515);
        w.position.set(s * x, 0.515, z);
        g.add(w);
        T.wheels.push(w);
      }
      const a = new THREE.CylinderGeometry(0.64, 0.64, 0.66, 22, 1, true, -0.95, 1.9);
      a.rotateZ(Math.PI / 2);
      a.rotateX(-Math.PI / 2 + Math.PI);
      const q = [];
      for (let k = 0; k < 7; k++) {
        const t = lerp(-1.1, 1.1, k / 6),
          t2 = lerp(-1.1, 1.1, (k + 1) / 6);
        if (k < 6)
          q.push(
            beam(
              [s * 0.95, 0.53 + Math.cos(t) * 0.66, z + Math.sin(t) * 0.66],
              [s * 0.95, 0.53 + Math.cos(t2) * 0.66, z + Math.sin(t2) * 0.66],
              0.64,
              0.03,
            ),
          );
      }
      blk.push(...q);
    }
  for (const s of [-1, 1]) {
    const fw = new THREE.Group();
    fw.position.set(s * 1.0, 0.515, -T.WB);
    g.add(fw);
    const w = wheel(0.515);
    fw.add(w);
    T.front.push(fw);
    T.wheels.push(w);
  }
  // cabina: profilo laterale estruso
  const Z0 = -T.WB - 1.42,
    zb = -T.WB + 0.78,
    prof = [
      [Z0 + 0.06, 0.42],
      [Z0 - 0.02, 0.95],
      [Z0 + 0.0, 1.72],
      [Z0 + 0.3, 2.86],
      [Z0 + 0.42, 3.1],
      [Z0 + 1.05, 3.62],
      [zb - 0.05, 3.66],
      [zb, 3.5],
      [zb, 1.02],
      [-T.WB + 0.66, 0.98],
      [-T.WB + 0.58, 0.72],
      [-T.WB + 0.4, 1.04],
      [-T.WB + 0.12, 1.16],
      [-T.WB - 0.18, 1.14],
      [-T.WB - 0.46, 0.98],
      [-T.WB - 0.6, 0.7],
      [-T.WB - 0.64, 0.42],
    ];
  const sh = new THREE.Shape();
  prof.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  sh.closePath();
  const cg = new THREE.ExtrudeGeometry(sh, {
    depth: 2.28,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.09,
    bevelSegments: 4,
  });
  cg.translate(0, 0, -1.14);
  cg.rotateY(-Math.PI / 2);
  bodyX.push(cg);
  // frontale: banda scura con scritta, griglia a listelli, fari, paraurti
  const fz = Z0 - 0.075;
  bx.push(box(2.3, 0.3, 0.05, 0, 1.6, fz + 0.03));
  bx.push(xf(rbox(1.62, 0.86, 0.06, 0.04), 0, 1.05, fz + 0.005));
  for (let k = 0; k < 6; k++) {
    ch.push(box(1.5, 0.022, 0.05, 0, 0.74 + k * 0.125, fz - 0.03));
    pl.push(box(1.5, 0.06, 0.035, 0, 0.8 + k * 0.125, fz - 0.015));
  }
  ch.push(box(1.66, 0.025, 0.04, 0, 1.49, fz - 0.02));
  for (const s of [-1, 1]) ch.push(box(0.02, 0.8, 0.04, s * 0.83, 1.07, fz - 0.02));
  pl.push(xf(rbox(2.46, 0.34, 0.22, 0.06), 0, 0.5, fz + 0.1));
  bx.push(box(1.3, 0.16, 0.06, 0, 0.48, fz - 0.02));
  for (const s of [-1, 1]) {
    bx.push(xf(rbox(0.46, 0.26, 0.1, 0.04), s * 0.98, 0.86, fz + 0.05));
    bx.push(xf(rbox(0.28, 0.12, 0.05, 0.02), s * 0.98, 0.5, fz - 0.01));
  }
  const hl = [],
    drl = [];
  for (const s of [-1, 1]) {
    for (const x of [0.88, 1.06])
      hl.push(xf(new THREE.SphereGeometry(0.075, 16, 10), s * x, 0.86, fz + 0.01, 0, 0, 0, 1, 1, 0.4));
    drl.push(
      box(0.4, 0.018, 0.03, s * 0.98, 0.975, fz - 0.01),
      box(0.02, 0.1, 0.03, s * 1.17, 0.92, fz - 0.01),
      box(0.16, 0.05, 0.02, s * 0.98, 0.5, fz - 0.04),
    );
  }
  T.hlM = lampM(0xfff4dc, 0.1);
  T.drlM = lampM(0xffffff, 0.6);
  // parabrezza, visiera, tergicristalli, tetto
  {
    const a = [Z0 - 0.015, 1.8],
      b = [Z0 + 0.285, 2.82],
      w0 = 1.12,
      w1 = 1.06,
      q = new THREE.BufferGeometry();
    q.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-w0, a[1], a[0] - 0.068, w0, a[1], a[0] - 0.068, w1, b[1], b[0] - 0.066, -w1, b[1], b[0] - 0.066],
        3,
      ),
    );
    q.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    q.setIndex([0, 2, 1, 0, 3, 2]);
    q.computeVertexNormals();
    gl.push(q);
    for (const s of [-1, 1]) bx.push(beam([s * w0 * 1.02, a[1], a[0] - 0.06], [s * w1 * 1.02, b[1], b[0] - 0.06], 0.06, 0.05));
    for (const x of [-0.6, 0.25]) bx.push(rod([x, 1.8, a[0] - 0.1], [x + 0.62, 2.02, a[0] - 0.03], 0.01, 5));
    bx.push(xf(rbox(2.2, 0.05, 0.4, 0.02), 0, 2.93, Z0 + 0.1, 0.35));
  }
  pl.push(xf(rbox(2.1, 0.4, 0.8, 0.1), 0, 3.62, Z0 + 1.35, -0.22));
  for (const s of [-1, 1]) {
    ch.push(cyl(0.03, 0.06, 0.5, 14, s * 0.35, 3.7, Z0 + 0.95, Math.PI / 2));
    drl.push(box(0.14, 0.04, 0.03, s * 0.55, 3.14, Z0 + 0.4), box(0.14, 0.04, 0.03, s * 0.95, 3.12, Z0 + 0.42));
  }
  for (const s of [-1, 1]) {
    const x = s * 1.245,
      w = new THREE.Shape();
    [
      [Z0 + 0.28, 1.86],
      [Z0 + 0.5, 2.72],
      [Z0 + 1.28, 2.76],
      [Z0 + 1.28, 1.8],
      [Z0 + 0.78, 1.72],
    ].forEach((p, i) => (i ? w.lineTo(p[0], p[1]) : w.moveTo(p[0], p[1])));
    const q = new THREE.ShapeGeometry(w);
    q.rotateY(-Math.PI / 2);
    q.translate(x, 0, 0);
    gl.push(q);
    bx.push(
      box(0.012, 2.05, 0.015, x, 1.75, Z0 + 1.36),
      box(0.012, 1.2, 0.015, x, 1.25, Z0 + 0.22),
      xf(rbox(0.03, 0.05, 0.22, 0.01), x + s * 0.01, 1.58, Z0 + 1.18),
      box(0.014, 0.015, 1.9, x, 1.28, Z0 + 1.15),
    );
    for (let k = 0; k < 3; k++) alu.push(box(0.22, 0.035, 0.5, s * 1.16, 0.5 + k * 0.34, Z0 + 0.95));
    pl.push(xf(rbox(0.06, 2.3, 0.55, 0.02), s * 1.2, 2.3, zb + 0.22, 0, s * -0.12));
    bx.push(
      xf(rbox(0.2, 0.62, 0.12, 0.04), s * 1.46, 2.38, Z0 + 0.18),
      xf(rbox(0.2, 0.24, 0.12, 0.04), s * 1.46, 1.96, Z0 + 0.18),
      rod([s * 1.2, 2.72, Z0 + 0.34], [s * 1.46, 2.66, Z0 + 0.22], 0.022),
      rod([s * 1.2, 1.9, Z0 + 0.3], [s * 1.46, 1.9, Z0 + 0.22], 0.022),
      box(0.03, 0.12, 0.34, x, 1.1, -T.WB + 0.75),
    );
    pl.push(box(0.05, 0.42, 1.5, s * 1.22, 0.72, -1.75));
  }
  pl.push();
  const tl = [];
  for (const s of [-1, 1]) tl.push(box(0.34, 0.13, 0.05, s * 0.98, 0.78, ax3 ? 1.48 : 1.0));
  T.tlM = lampM(0xc01010, 0.25);
  blk.push(box(2.36, 0.16, 0.1, 0, 0.86, ax3 ? 1.4 : 0.92));
  blk.push(
    tube(
      [
        [-0.3, 1.5, zb],
        [-0.35, 1.2, zb + 0.5],
        [-0.25, 1.35, zb + 0.9],
      ],
      0.02,
      20,
      6,
    ),
    tube(
      [
        [0.2, 1.6, zb],
        [0.25, 1.25, zb + 0.5],
        [0.2, 1.4, zb + 0.9],
      ],
      0.016,
      20,
      6,
    ),
  );
  ch.push(cyl(0.075, 0.075, 1.9, 18, 1.02, 2.0, zb + 0.18));
  const ext = new THREE.Group();
  g.add(ext);
  T.ext = ext;
  ext.add(mk(bodyX, pm), mk(gl, glass(), false));
  g.add(mk(blk, dk), mk(alu, M.alu), mk(tl, T.tlM, false));
  ext.add(mk(pl, pm), mk(ch, chr), mk(bx, dk));
  const lmp = mk(hl, T.hlM, false),
    dr = mk(drl, T.drlM, false);
  ext.add(lmp, dr);
  const tx = (w, h, f) => {
    const t = textTex(1024, Math.round((1024 * h) / w), f);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, transparent: true, roughness: 0.25, metalness: 0.6 }));
  };
  {
    const o = tx(1.5, 0.2, (q, w, h) => {
      q.clearRect(0, 0, w, h);
      q.fillStyle = "#e9edf0";
      q.font = `bold ${h * 0.82}px "Arial Black",Arial`;
      q.textAlign = "center";
      q.textBaseline = "middle";
      try {
        q.letterSpacing = "34px";
      } catch (e) {
        /* ok */
      }
      q.fillText("SCANIA", w / 2 + 16, h / 2);
    });
    o.rotation.y = Math.PI;
    o.position.set(0, 1.605, fz - 0.004);
    ext.add(o);
  }
  for (const s of [-1, 1]) {
    const o = tx(1.15, 0.3, (q, w, h) => {
      q.clearRect(0, 0, w, h);
      q.fillStyle = "#f4f4f4";
      q.font = `italic bold ${h * 0.5}px "Segoe Script","Brush Script MT",cursive`;
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.fillText(name, w / 2, h / 2);
    });
    o.rotation.y = (s * Math.PI) / 2;
    o.position.set(s * 1.252, 1.5, Z0 + 0.86);
    ext.add(o);
  }
  {
    const o = tx(0.52, 0.115, (q, w, h) => {
      q.fillStyle = "#f2f2f0";
      q.fillRect(0, 0, w, h);
      q.fillStyle = "#16388c";
      q.fillRect(0, 0, w * 0.09, h);
      q.fillRect(w * 0.91, 0, w * 0.09, h);
      q.fillStyle = "#111";
      q.font = `bold ${h * 0.7}px Arial`;
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.fillText(plate, w / 2, h * 0.54);
    });
    o.rotation.y = Math.PI;
    o.position.set(0, 0.5, fz - 0.055);
    ext.add(o);
  }
  T.eye = V(-0.56, 2.56, Z0 + 1.28);
  T.Z0 = Z0;
  T.spinR = 0.515;
  T.halfL = [Z0 - 0.15, ax3 ? 1.5 : 1.0];
  T.len = -Z0;
  return T;
}
// interno cabina in prima persona (uno solo, si sposta sul mezzo che si guida)
export function buildCab(nav) {
  const C = { g: new THREE.Group() },
    g = C.g,
    dk = std({ color: 0x1b1c1f, roughness: 0.8 }),
    md = std({ color: 0x2a2b2e, roughness: 0.7 }),
    lt = std({ color: 0x8b8782, roughness: 0.9 }),
    wd = std({ color: 0x3a2c1e, roughness: 0.4 });
  const a = [],
    b = [],
    c = [],
    w = [];
  const Z = -1.28;
  a.push(
    xf(rbox(2.36, 0.16, 0.7, 0.06), 0, -0.62, Z + 0.42, -0.06),
    xf(rbox(2.36, 0.6, 0.22, 0.06), 0, -0.92, Z + 0.62),
    xf(rbox(0.95, 0.2, 0.22, 0.06), 0, -0.5, Z + 0.36, 0.25),
    xf(rbox(0.85, 0.52, 0.18, 0.05), 0.56, -0.66, Z + 0.62, -0.12, -0.3),
    box(2.4, 0.05, 2.2, 0, -1.32, 0.25),
  );
  a.push(xf(rbox(0.8, 0.16, 0.34, 0.05), 0, -0.4, Z + 0.3, 0.18));
  for (const s of [-1, 1]) {
    b.push(
      beam([s * 1.17, -0.62, Z + 0.02], [s * 1.1, 0.42, Z + 0.36], 0.1, 0.14),
      beam([s * 1.14, 0.42, Z + 0.36], [s * 1.14, 0.5, 1.1], 0.1, 0.16),
      xf(rbox(0.1, 0.82, 1.5, 0.04), s * 1.2, -0.98, Z + 1.05),
      xf(rbox(0.16, 0.1, 1.2, 0.04), s * 1.14, -0.6, Z + 1.0),
      box(0.08, 1.6, 0.5, s * 1.2, -0.2, Z + 2.0),
    );
    w.push(box(0.02, 0.03, 0.9, s * 1.14, -0.72, Z + 1.0));
  }
  c.push(
    box(2.4, 0.06, 1.6, 0, 0.52, 0.0),
    xf(rbox(2.2, 0.22, 0.34, 0.06), 0, 0.46, Z + 0.56, 0.2),
    box(2.4, 2.2, 0.06, 0, -0.4, 1.0),
  );
  for (const x of [-0.36, 0.36]) c.push(xf(rbox(0.55, 0.04, 0.22, 0.02), x * 1.4, 0.36, Z + 0.46, 0.9));
  a.push(xf(rbox(0.52, 0.14, 0.52, 0.06), 1.1, -0.96, -0.1), xf(rbox(0.52, 0.75, 0.16, 0.06), 1.1, -0.55, 0.22, -0.12));
  g.add(mk(a, dk, false), mk(b, md, false), mk(c, lt, false), mk(w, wd, false));
  // volante
  const sw = (C.wheel = new THREE.Group()),
    so = new THREE.Group();
  so.position.set(0, -0.5, Z + 0.72);
  so.rotation.x = -0.72;
  so.add(sw);
  sw.add(
    mk(
      [
        xf(new THREE.TorusGeometry(0.225, 0.017, 12, 48), 0, 0, 0),
        rbox(0.17, 0.12, 0.05, 0.03, 0, 0, 0),
        box(0.2, 0.032, 0.02, -0.14, 0.0, 0),
        box(0.2, 0.032, 0.02, 0.14, 0.0, 0),
        box(0.035, 0.18, 0.02, 0, -0.12, 0),
      ],
      std({ color: 0x0e0f10, roughness: 0.6 }),
      false,
    ),
  );
  g.add(so, mk([rod([0, -0.5, Z + 0.72], [0, -0.8, Z + 0.4], 0.04)], dk, false));
  // strumenti e navigatore
  C.cv = canvas(512, 256);
  C.tx = tex(C.cv, { srgb: true });
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), new THREE.MeshBasicMaterial({ map: C.tx }));
  gp.position.set(0, -0.36, Z + 0.475);
  gp.rotation.x = -0.18;
  g.add(gp);
  C.gauge = gp;
  C.navT = tex(nav, { srgb: true });
  const np = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), new THREE.MeshBasicMaterial({ map: C.navT }));
  np.position.set(0.5, -0.4, Z + 0.545);
  np.rotation.set(-0.12, -0.36, 0, "YXZ");
  g.add(np);
  g.add(mk([xf(rbox(0.39, 0.27, 0.02, 0.01), 0.505, -0.4, Z + 0.53, -0.12, -0.36)], dk, false)); // specchietti veri
  C.mir = [-1, 1].map((s) => {
    const rt = new THREE.WebGLRenderTarget(150, 420, { type: THREE.HalfFloatType }),
      x = s < 0 ? -0.93 : 2.02,
      m = new THREE.Group();
    m.position.set(x, -0.14, -1.06);
    m.rotation.y = s < 0 ? 0.5 : -0.95;
    const pl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.56),
      new THREE.MeshBasicMaterial({ map: rt.texture, side: THREE.DoubleSide }),
    );
    pl.scale.x = -1;
    pl.position.z = 0.012;
    m.add(
      mk(
        [
          rbox(0.24, 0.62, 0.02, 0.01, 0, 0, -0.012),
          rbox(0.25, 0.03, 0.06, 0.01, 0, 0.31, 0),
          rbox(0.25, 0.03, 0.06, 0.01, 0, -0.31, 0),
          rbox(0.02, 0.62, 0.06, 0.01, 0.12, 0, 0),
          rbox(0.02, 0.62, 0.06, 0.01, -0.12, 0, 0),
        ],
        dk,
        false,
      ),
      pl,
    );
    g.add(
      m,
      mk(
        [
          rod([x - s * 0.06, 0.16, -1.04], [s * 1.12 + (s < 0 ? 0.55 : 0.56), 0.18, -0.92], 0.016),
          rod([x - s * 0.06, -0.44, -1.04], [s * 1.12 + (s < 0 ? 0.55 : 0.56), -0.5, -0.92], 0.016),
        ],
        dk,
        false,
      ),
    );
    const cam = new THREE.PerspectiveCamera(34, 150 / 420, 0.4, 900);
    cam.rotation.order = "YXZ";
    return { rt, cam, m, s };
  });
  C.draw = (s) => {
    const q = C.cv.getContext("2d");
    q.fillStyle = "#07090b";
    q.fillRect(0, 0, 512, 256);
    const dial = (x, v, mx, st, lab, red) => {
      q.lineWidth = 5;
      q.strokeStyle = "#4a4f55";
      q.beginPath();
      q.arc(x, 132, 98, 0.75 * Math.PI, 2.25 * Math.PI);
      q.stroke();
      for (let k = 0; k <= mx / st; k++) {
        const a = 0.75 * Math.PI + (1.5 * Math.PI * k * st) / mx,
          hot = red && k * st >= red;
        q.strokeStyle = hot ? "#ff3b2a" : "#e8e8e8";
        q.lineWidth = 3;
        q.beginPath();
        q.moveTo(x + Math.cos(a) * 96, 132 + Math.sin(a) * 96);
        q.lineTo(x + Math.cos(a) * 82, 132 + Math.sin(a) * 82);
        q.stroke();
        if (k % (mx / st > 8 ? 2 : 1) === 0) {
          q.fillStyle = "#e8e8e8";
          q.font = "bold 17px Arial";
          q.textAlign = "center";
          q.fillText(k * st, x + Math.cos(a) * 64, 138 + Math.sin(a) * 64);
        }
      }
      const a = 0.75 * Math.PI + 1.5 * Math.PI * clamp(v / mx);
      q.strokeStyle = "#ff5a3a";
      q.lineWidth = 6;
      q.beginPath();
      q.moveTo(x - Math.cos(a) * 14, 132 - Math.sin(a) * 14);
      q.lineTo(x + Math.cos(a) * 88, 132 + Math.sin(a) * 88);
      q.stroke();
      q.fillStyle = "#222";
      q.beginPath();
      q.arc(x, 132, 13, 0, 7);
      q.fill();
      q.fillStyle = "#9aa0a6";
      q.font = "15px Arial";
      q.fillText(lab, x, 190);
    };
    dial(118, s.rpm / 100, 30, 2, "giri x100", 22);
    dial(394, s.kmh, s.max || 120, 10, "km/h");
    q.fillStyle = "#fff";
    q.textAlign = "center";
    q.font = "bold 46px Arial";
    q.fillText(s.kmh.toFixed(0), 256, 92);
    q.font = "bold 30px Arial";
    q.fillStyle = "#7fd0ff";
    q.fillText(s.gear, 256, 132);
    q.fillStyle = "#333";
    q.fillRect(206, 152, 100, 14);
    q.fillStyle = s.fuel < 0.12 ? "#ff4030" : "#6fe07a";
    q.fillRect(206, 152, 100 * s.fuel, 14);
    q.fillStyle = "#b8bcc0";
    q.font = "14px Arial";
    q.fillText(s.fl, 256, 184);
    if (s.lim) {
      q.strokeStyle = s.kmh > s.lim + 3 ? "#ff2a1a" : "#c03028";
      q.lineWidth = 5;
      q.beginPath();
      q.arc(256, 220, 22, 0, 7);
      q.fillStyle = "#fff";
      q.fill();
      q.stroke();
      q.fillStyle = "#111";
      q.font = "bold 20px Arial";
      q.fillText(s.lim, 256, 227);
    }
    if (s.brake) {
      q.fillStyle = "#ff3020";
      q.font = "bold 18px Arial";
      q.fillText("(P)", 190, 228);
    }
    C.tx.needsUpdate = true;
  };
  return C;
}
// automobile (utilitaria) e geometrie per il traffico
export function carGeo(kind = 0) {
  const body = [],
    gl = [],
    bk = [],
    P =
      kind === 1
        ? [
            [-2.5, 0.32],
            [-2.52, 0.95],
            [-1.75, 1.15],
            [-1.15, 1.98],
            [2.4, 2.02],
            [2.5, 1.85],
            [2.52, 0.32],
          ]
        : kind === 2
          ? [
              [-2.2, 0.3],
              [-2.25, 0.72],
              [-1.2, 0.92],
              [-0.55, 1.42],
              [0.75, 1.44],
              [1.5, 1.02],
              [2.2, 0.98],
              [2.26, 0.34],
            ]
          : [
              [-1.95, 0.3],
              [-2.0, 0.74],
              [-1.05, 0.95],
              [-0.42, 1.46],
              [1.35, 1.48],
              [1.85, 1.0],
              [1.95, 0.4],
            ],
    wd = kind === 1 ? 1.86 : 1.66;
  const s = new THREE.Shape();
  P.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: wd - 0.16,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.08,
    bevelSegments: 2,
  });
  g.translate(0, 0, -(wd - 0.16) / 2);
  g.rotateY(-Math.PI / 2);
  body.push(g);
  const f = P.length;
  const i0 = kind === 1 ? 2 : 2,
    A = P[i0],
    Bq = P[i0 + 1],
    ws = new THREE.BufferGeometry(),
    w0 = wd * 0.44,
    y = 0.02;
  ws.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        -w0,
        A[1] + 0.05,
        A[0] - 0.02,
        w0,
        A[1] + 0.05,
        A[0] - 0.02,
        w0 * 0.9,
        Bq[1] - 0.04,
        Bq[0] - 0.08,
        -w0 * 0.9,
        Bq[1] - 0.04,
        Bq[0] - 0.08,
      ],
      3,
    ),
  );
  ws.setAttribute("uv", new THREE.Float32BufferAttribute(8, 2));
  ws.setIndex([0, 2, 1, 0, 3, 2]);
  ws.computeVertexNormals();
  gl.push(ws);
  const L =
    kind === 1
      ? [
          [-1.6, 1.2],
          [-1.12, 1.88],
          [-0.2, 1.9],
          [-0.2, 1.2],
        ]
      : [
          [A[0] + 0.18, A[1] + 0.06],
          [Bq[0] + 0.02, Bq[1] - 0.08],
          [P[i0 + 2][0] - 0.08, P[i0 + 2][1] - 0.08],
          [P[i0 + 3][0] - 0.16, P[i0 + 3][1] + 0.05],
        ];
  for (const x of [-1, 1]) {
    const q = new THREE.Shape();
    L.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p)));
    const h = new THREE.ShapeGeometry(q);
    h.rotateY(-Math.PI / 2);
    h.translate(x * (wd / 2 + 0.005), 0, 0);
    gl.push(h);
    for (const z of kind === 1 ? [-1.55, 1.6] : [-1.25, 1.2])
      bk.push(cyl(0.31, 0.31, 0.2, 18, x * (wd / 2 - 0.08), 0.31, z, 0, 0, Math.PI / 2));
    bk.push(rbox(0.18, 0.1, 0.1, 0.02, x * (wd / 2 + 0.1), kind === 1 ? 1.2 : 0.98, A[0] + 0.3));
  }
  if (kind !== 1) {
    const C = P[i0 + 2],
      D = P[i0 + 3],
      r = ws.clone();
    r.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          w0,
          D[1] + 0.04,
          D[0] + 0.02,
          -w0,
          D[1] + 0.04,
          D[0] + 0.02,
          -w0 * 0.9,
          C[1] - 0.05,
          C[0] + 0.07,
          w0 * 0.9,
          C[1] - 0.05,
          C[0] + 0.07,
        ],
        3,
      ),
    );
    r.computeVertexNormals();
    gl.push(r);
  }
  bk.push(box(wd * 0.9, 0.12, 0.06, 0, 0.42, P[0][0] - 0.05), box(wd * 0.9, 0.12, 0.06, 0, 0.45, P[f - 1][0] + 0.05));
  return { body: merge(body), gl: merge(gl), bk: merge(bk), len: P[f - 1][0] - P[0][0] };
}
// berlina tedesca stile BMW Serie 3 (G20): muso col doppio rene, fari con gli anelli, finestrino col "Hofmeister", fanali a L, cerchi a razze. Guarda verso -z.
function loftSE(st, n = 4, N = 40) {
  // st: [z, yb, yt, hw]; sezione superellisse, chiusa alle estremita'
  const v = [],
    ix = [],
    ring = (q) => {
      const [z, yb, yt, hw] = q,
        yc = (yb + yt) / 2,
        hh = (yt - yb) / 2;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        v.push(hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), yc + hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), z);
      }
    };
  st.forEach(ring);
  for (let j = 0; j < st.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N);
      ix.push(a, b, a + N, b, b + N, a + N);
    }
  for (const [j, f] of [
    [0, 1],
    [st.length - 1, -1],
  ]) {
    const c = v.length / 3;
    v.push(0, (st[j][1] + st[j][2]) / 2, st[j][0]);
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N);
      if (f > 0) ix.push(c, b, a);
      else ix.push(c, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  return g.toNonIndexed();
}
export function buildCar(color = 0x1d3557) {
  const g = new THREE.Group(),
    RA = 1.35,
    T = {
      g,
      front: [],
      wheels: [],
      spinR: 0.335,
      x: 0,
      z: 0,
      y: 0,
      psi: 0,
      v: 0,
      st: 0,
      th: 0,
      KP: 0,
      LT: 0,
      pit: 0,
      rol: 0,
      WB: 2.85,
      car: true,
      rearAxle: RA,
    };
  const inner = new THREE.Group();
  inner.position.z = -RA;
  g.add(inner);
  const ext = new THREE.Group();
  inner.add(ext);
  T.ext = ext;
  const paint = phys({ color, roughness: 0.28, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.05 }),
    blk = std({ color: 0x0d0e10, roughness: 0.55 }),
    trim = std({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.3 }),
    chr = M.chrome,
    alu = std({ color: 0xb9bdc2, roughness: 0.25, metalness: 0.9 }),
    rub = std({ color: 0x111111, roughness: 0.92 });
  const put = (l, m, sh = true) => {
    const o = mk(l, m, sh);
    ext.add(o);
    return o;
  };
  // carrozzeria bassa: cofano lungo, fiancata, coda corta
  put(
    [
      loftSE(
        [
          [-2.4, 0.34, 0.62, 0.62],
          [-2.34, 0.27, 0.72, 0.82],
          [-2.12, 0.25, 0.79, 0.89],
          [-1.5, 0.25, 0.86, 0.915],
          [-0.9, 0.26, 0.9, 0.92],
          [0, 0.27, 0.93, 0.92],
          [1.0, 0.28, 0.96, 0.915],
          [1.75, 0.3, 0.99, 0.9],
          [2.12, 0.35, 0.98, 0.86],
          [2.27, 0.44, 0.93, 0.74],
        ],
        5,
      ),
    ],
    paint,
  );
  // abitacolo: vetri, tetto in tinta, montanti
  put(
    [
      loftSE(
        [
          [-0.98, 0.88, 0.93, 0.76],
          [-0.62, 0.88, 1.2, 0.73],
          [-0.28, 0.88, 1.37, 0.69],
          [0.45, 0.88, 1.41, 0.68],
          [0.95, 0.88, 1.34, 0.68],
          [1.35, 0.9, 1.12, 0.7],
          [1.62, 0.93, 0.99, 0.72],
        ],
        2.6,
        36,
      ),
    ],
    glass(),
  );
  put(
    [
      loftSE(
        [
          [-0.3, 1.34, 1.385, 0.64],
          [0.45, 1.38, 1.425, 0.63],
          [0.95, 1.31, 1.355, 0.63],
        ],
        2.2,
        32,
      ),
    ],
    paint,
  );
  for (const s of [-1, 1]) {
    put([box(0.04, 0.46, 0.1, s * 0.675, 1.14, 0.3)], paint); // montante centrale
    put([beam([s * 0.695, 1.02, 0.96], [s * 0.69, 1.16, 1.08], 0.05, 0.04)], trim); // piega "Hofmeister" del finestrino dietro
    put(
      [
        box(0.012, 0.015, 3.0, s * 0.925, 0.58, 0.1),
        box(0.012, 0.4, 0.012, s * 0.925, 0.7, -0.62),
        box(0.012, 0.4, 0.012, s * 0.925, 0.72, 0.55),
      ],
      blk,
      false,
    ); // linee delle porte
    put([rbox(0.03, 0.03, 0.14, 0.01, s * 0.935, 0.8, -0.35), rbox(0.03, 0.03, 0.14, 0.01, s * 0.935, 0.82, 0.72)], chr, false); // maniglie
    put([rbox(0.16, 0.1, 0.22, 0.03, s * 0.98, 1.0, -0.74), box(0.05, 0.03, 0.14, s * 0.92, 0.96, -0.7)], paint); // specchietti
    put([box(0.012, 0.05, 2.2, s * 0.922, 0.32, 0.05)], trim, false); // minigonna
    // fari anteriori affilati con i due anelli
    put([rbox(0.34, 0.11, 0.1, 0.03, s * 0.56, 0.68, -2.33)], glass(), false);
    ext.add(
      mk(
        [0, 1].map((k) => xf(new THREE.TorusGeometry(0.045, 0.012, 8, 20), s * (0.47 + k * 0.14), 0.685, -2.385)),
        T.hlM || (T.hlM = lampM(0xeaf4ff, 0.45)),
        false,
      ),
    );
    // fanali a L
    ext.add(
      mk(
        [rbox(0.3, 0.07, 0.05, 0.02, s * 0.66, 0.86, 2.24), rbox(0.07, 0.13, 0.05, 0.02, s * 0.78, 0.8, 2.23)],
        T.tlM || (T.tlM = lampM(0xb00a14, 0.3)),
        false,
      ),
    );
    put([cyl(0.04, 0.04, 0.06, 14, s * 0.45, 0.38, 2.25, Math.PI / 2)], chr, false); // terminali di scarico
  }
  // doppio rene, prese d'aria, targhe
  for (const s of [-1, 1]) {
    put([rbox(0.24, 0.19, 0.05, 0.05, s * 0.155, 0.62, -2.39)], blk, false);
    put([xf(new THREE.TorusGeometry(0.115, 0.012, 6, 24), s * 0.155, 0.62, -2.405, 0, 0, 0, 1.05, 0.82, 1)], chr, false);
    for (let k = 0; k < 7; k++) put([box(0.012, 0.16, 0.02, s * (0.07 + k * 0.028), 0.62, -2.4)], chr, false);
  }
  put(
    [
      rbox(1.2, 0.13, 0.06, 0.03, 0, 0.4, -2.36),
      rbox(0.22, 0.09, 0.05, 0.02, -0.62, 0.42, -2.33),
      rbox(0.22, 0.09, 0.05, 0.02, 0.62, 0.42, -2.33),
    ],
    blk,
    false,
  );
  put([rbox(1.3, 0.1, 0.05, 0.02, 0, 0.4, 2.27)], trim, false);
  const plate = (z, ry) => {
    const t = textTex(256, 64, (c) => {
      c.fillStyle = "#f4f4f2";
      c.fillRect(0, 0, 256, 64);
      c.fillStyle = "#1d3f9a";
      c.fillRect(0, 0, 26, 64);
      c.fillStyle = "#111";
      c.font = "bold 44px Arial";
      c.textAlign = "center";
      c.fillText("GE 362 LS", 140, 48);
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), std({ map: t, roughness: 0.5 }));
    o.position.set(0, z < 0 ? 0.45 : 0.55, z);
    o.rotation.y = ry;
    ext.add(o);
  };
  plate(-2.41, Math.PI);
  plate(2.29, 0);
  // ruote: gomma, cerchio a 5 doppie razze, pinza freno, passaruota scuro
  for (const [z, fr] of [
    [-1.5, 1],
    [RA, 0],
  ])
    for (const s of [-1, 1]) {
      const w = new THREE.Group(),
        wr = w;
      w.position.set(s * 0.8, 0.335, z);
      ext.add(w);
      const sp = [];
      const sg = new THREE.Group();
      w.add(sg);
      w.userData.spin = sg;
      sg.add(mk([cyl(0.335, 0.335, 0.235, 30, 0, 0, 0, 0, 0, Math.PI / 2)], rub));
      sg.add(mk([cyl(0.24, 0.24, 0.24, 24, 0, 0, 0, 0, 0, Math.PI / 2)], trim, false));
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + (k % 2) * 0.12;
        const q = box(0.035, 0.2, 0.02);
        q.translate(0, 0.12, 0);
        q.rotateX(a);
        q.translate(s * 0.118, 0, 0);
        sp.push(q);
      }
      sp.push(
        cyl(0.06, 0.06, 0.03, 16, s * 0.12, 0, 0, 0, 0, Math.PI / 2),
        xf(new THREE.TorusGeometry(0.235, 0.012, 6, 30), s * 0.12, 0, 0, 0, Math.PI / 2, 0),
      );
      sg.add(mk(sp, alu, false));
      w.add(mk([box(0.05, 0.09, 0.12, s * 0.08, 0.12, -0.1)], std({ color: 0x1f4fa8, roughness: 0.4 }), false));
      put(
        [
          xf(
            new THREE.CylinderGeometry(0.37, 0.37, 0.26, 26, 1, true, Math.PI * 0.5, Math.PI),
            s * 0.8,
            0.335,
            z,
            0,
            0,
            Math.PI / 2,
          ),
        ],
        blk,
        false,
      );
      if (fr) T.front.push(w);
      T.wheels.push(w);
    }
  T.eye = V(-0.36, 1.16, -1.3);
  T.halfL = [-3.8, 0.95];
  T.len = 3.5;
  return T;
}
