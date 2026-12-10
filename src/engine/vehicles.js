import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, mesh, xf, clamp, lerp, std, phys } from "./util.js";
import { M, textTex } from "./materials.js";

/* Trattore stradale, rimorchio bianco e guida (bicicletta + semirimorchio articolato). Il trattore guarda verso -z, origine = ralla (asse dietro). */
const script = (w, h, big, small, col = "#c01818") =>
  textTex(1024, 256, (q) => {
    q.clearRect(0, 0, 1024, 256);
    q.textAlign = "center";
    q.fillStyle = col;
    q.font = 'italic bold 130px "Segoe Script","Brush Script MT",cursive';
    q.fillText(big, 512, 140);
    if (small) {
      q.fillStyle = "#222";
      q.font = "bold 50px Arial";
      q.fillText(small, 512, 225);
    }
  });
export const WB = 3.7;
export function buildTractor(color) {
  const g = new THREE.Group(),
    body = [],
    blk = [],
    ch = [],
    gl = [],
    red = [],
    lamp = [],
    alu = [];
  for (const s of [-1, 1]) blk.push(box(0.1, 0.26, 5.6, s * 0.42, 0.86, -1.9));
  blk.push(box(0.9, 0.12, 0.12, 0, 0.86, 0.75), box(2.3, 0.34, 0.22, 0, 0.52, -5.35), box(2.3, 0.12, 0.9, 0, 0.8, -4.5));
  blk.push(cyl(0.46, 0.5, 0.1, 32, 0, 1.06, 0), box(0.5, 0.04, 0.9, 0, 1.07, 0.25));
  alu.push(rbox(0.55, 0.55, 1.0, 0.12, -0.92, 0.72, -1.7), rbox(0.55, 0.55, 1.0, 0.12, 0.92, 0.72, -1.7));
  const wheel = (x, z, d) => {
    blk.push(xf(new THREE.TorusGeometry(0.37, 0.145, 14, 34), x, 0.51, z, 0, Math.PI / 2, 0, 1, 1, d));
    ch.push(cyl(0.25, 0.25, 0.16, 24, x, 0.51, z, 0, 0, Math.PI / 2));
  };
  for (const s of [-1, 1]) {
    wheel(s * 0.8, 0, 1);
    wheel(s * 1.1, 0, 1);
    blk.push(box(0.62, 0.04, 1.2, s * 0.96, 1.08, 0));
  }
  const front = [];
  for (const s of [-1, 1]) {
    const fw = new THREE.Group();
    fw.position.set(s * 0.98, 0.51, -WB);
    g.add(fw);
    fw.add(
      mesh([xf(new THREE.TorusGeometry(0.37, 0.15, 14, 34), 0, 0, 0, 0, Math.PI / 2)], M.rubber),
      mesh([cyl(0.25, 0.25, 0.18, 24, 0, 0, 0, 0, 0, Math.PI / 2)], M.chrome),
    );
    front.push(fw);
  }
  // cabina
  const sh = new THREE.Shape();
  [
    [-5.38, 0.62],
    [-5.42, 1.55],
    [-5.22, 2.62],
    [-4.9, 3.18],
    [-3.4, 3.34],
    [-3.35, 1.02],
    [-4.0, 1.02],
    [-4.06, 0.74],
    [-4.3, 0.62],
  ].forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const cg = new THREE.ExtrudeGeometry(sh, {
    depth: 2.26,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.06,
    bevelSegments: 3,
  });
  cg.translate(0, 0, -1.13);
  cg.rotateY(-Math.PI / 2);
  body.push(cg);
  {
    const ws = new THREE.PlaneGeometry(2.12, 0.95);
    ws.rotateY(Math.PI);
    ws.rotateX(-0.19);
    ws.translate(0, 2.12, -5.4);
    gl.push(ws);
  }
  for (const s of [-1, 1]) {
    const w = new THREE.Shape();
    [
      [-5.12, 1.72],
      [-5.02, 2.52],
      [-4.05, 2.56],
      [-4.05, 1.72],
    ].forEach((p, i) => (i ? w.lineTo(p[0], p[1]) : w.moveTo(p[0], p[1])));
    const q = new THREE.ShapeGeometry(w);
    q.rotateY(-Math.PI / 2);
    if (s > 0) q.scale(1, 1, 1);
    q.translate(s * 1.2, 0, 0);
    gl.push(q);
    blk.push(
      box(0.1, 0.55, 0.3, s * 1.42, 2.15, -5.35),
      rod([s * 1.2, 2.5, -5.3], [s * 1.42, 2.4, -5.35], 0.018),
      box(0.03, 0.04, 0.2, s * 1.21, 1.55, -4.15),
      box(0.02, 1.75, 0.02, s * 1.2, 1.75, -4.0),
    );
  }
  for (let k = 0; k < 5; k++) blk.push(box(1.5, 0.06, 0.04, 0, 0.95 + k * 0.13, -5.46));
  for (const s of [-1, 1]) {
    lamp.push(rbox(0.36, 0.18, 0.06, 0.03, s * 0.88, 0.72, -5.46));
    red.push(box(0.3, 0.12, 0.04, s * 0.85, 0.86, 0.82));
  }
  blk.push(box(1.9, 0.08, 0.25, 0, 3.02, -5.22));
  const pm = phys({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }),
    gm = std({ color: 0x0a0d10, roughness: 0.06, metalness: 0.5, side: THREE.DoubleSide });
  g.add(
    mesh(body, pm),
    mesh(blk, M.black),
    mesh(ch, M.chrome),
    mesh(gl, gm, false),
    mesh(alu, M.alu),
    mesh(red, M.redPaint),
    mesh(lamp, M.sheetWhite),
  );
  const t = script(0, 0, "F.lli Marsico", "");
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), std({ map: t, transparent: true, roughness: 0.4 }));
  o.rotation.y = Math.PI;
  o.position.set(0, 1.62, -5.485);
  g.add(o);
  return { g, front, x: 0, z: 0, psi: 0, v: 0, st: 0, th: 0, KP: 0, LT: 0 };
}
// passo di guida: gas/freno e sterzo in -1..1; LT = distanza ralla-assi del rimorchio (0 = solo trattore)
export function drive(T, gas, steer, brake, dt, ok) {
  const max = gas < 0 ? 1.6 : T.LT ? 4.2 : 5;
  const tv = gas * max;
  const a = brake ? 4.5 : Math.abs(tv) > Math.abs(T.v) && tv * T.v >= 0 ? (T.LT ? 1.0 : 1.7) : 1.6;
  const want = brake ? 0 : tv;
  T.v += clamp(want - T.v, -a * dt, a * dt);
  T.st += clamp(steer * (T.LT ? 0.62 : 0.8) * (1 - Math.abs(T.v) * 0.06) - T.st, -dt * 0.75, dt * 0.75);
  const p = [T.x, T.z, T.psi, T.th];
  T.x -= Math.sin(T.psi) * T.v * dt;
  T.z -= Math.cos(T.psi) * T.v * dt;
  T.psi += (T.v / WB) * Math.tan(T.st) * dt;
  if (T.LT) {
    T.th += (T.v / T.LT) * Math.sin(T.psi - T.th) * dt;
    const j = T.psi - T.th;
    if (Math.abs(j) > 1.15) T.th = T.psi - Math.sign(j) * 1.15;
  } else T.th = T.psi;
  if (ok && !ok(T)) {
    [T.x, T.z, T.psi, T.th] = p;
    T.v = 0;
    return false;
  }
  return true;
}
export function pose(T) {
  T.g.position.set(T.x, T.y || 0, T.z);
  T.g.rotation.set(T.pit || 0, T.psi, T.rol || 0, "YXZ");
  T.front.forEach((f) => {
    f.rotation.y = T.st;
  });
}
export const trailerAt = (T) => ({ x: T.x - T.KP * Math.sin(T.th), z: T.z - T.KP * Math.cos(T.th), th: T.th });
// inseguimento di un percorso (pilota automatico)
export function follow(T, pts, dt, vmax = 1) {
  while (pts.length > 1) {
    const ax = pts[0][0] - T.x,
      az = pts[0][1] - T.z,
      dd = Math.hypot(ax, az);
    if (dd < 3.2 || (dd < 8 && -Math.sin(T.psi) * ax - Math.cos(T.psi) * az < 0)) pts.shift();
    else break;
  }
  const [px, pz] = pts[0],
    dx = px - T.x,
    dz = pz - T.z,
    d = Math.hypot(dx, dz),
    want = Math.atan2(-dx, -dz);
  let e = want - T.psi;
  e = ((((e + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  const last = pts.length === 1;
  if (last && d < 0.5) {
    drive(T, 0, 0, true, dt);
    return Math.abs(T.v) < 0.05;
  }
  if (last && Math.abs(e) > 1.5) {
    drive(T, 0, 0, true, dt);
    return Math.abs(T.v) < 0.05;
  }
  drive(T, (last ? clamp(d / 5, 0.12, 1) : 1) * vmax, clamp(e * 1.9, -1, 1), false, dt);
  return false;
}

// rimorchio bianco lungo: portelloni dietro (-z) e fianco destro apribile. Origine = centro a terra, lungo z
export const WL = 14.4,
  WW = 3.16,
  WF = 1.14;
export function buildWhite(label = "CRAZY DANCE") {
  const g = new THREE.Group(),
    wh = [],
    blk = [],
    ch = [],
    gal = [],
    red = [],
    z0 = -WL / 2,
    z1 = WL / 2,
    H = 3.15;
  wh.push(box(WW, 0.05, WL, 0, WF + H, 0), box(0.05, H, WL, -WW / 2, WF + H / 2, 0), box(WW, H, 0.05, 0, WF + H / 2, z1));
  gal.push(box(WW, 0.1, WL, 0, WF - 0.06, 0));
  for (const x of [-WW / 2, WW / 2]) for (const z of [z0 + 0.04, z1 - 0.04]) gal.push(box(0.09, H, 0.09, x, WF + H / 2, z));
  for (const x of [-WW / 2 - 0.01, WW / 2 + 0.01])
    gal.push(box(0.07, 0.12, WL, x, WF + 0.02, 0), box(0.07, 0.12, WL, x, WF + H - 0.04, 0));
  for (let z = z0 + 1.8; z < z1; z += 1.8) wh.push(box(0.02, H - 0.2, 0.05, -WW / 2 - 0.03, WF + H / 2, z));
  for (const s of [-1, 1]) {
    blk.push(box(0.12, 0.34, WL - 0.6, s * 0.45, WF - 0.28, 0));
    for (const z of [-5.0, -3.75, -2.5]) {
      blk.push(xf(new THREE.TorusGeometry(0.36, 0.15, 14, 32), s * 1.12, 0.51, z, 0, Math.PI / 2));
      ch.push(cyl(0.24, 0.22, 0.16, 24, s * 1.18, 0.51, z, 0, 0, Math.PI / 2));
    }
    red.push(box(0.34, 0.14, 0.05, s * 1.2, 0.86, z0 - 0.02));
    blk.push(box(0.1, 0.75, 0.1, s * 1.0, 0.62, 3.6), box(0.34, 0.06, 0.34, s * 1.0, 0.24, 3.6));
    gal.push(box(0.04, 0.3, 5.2, s * 1.48, 0.62, 0.9));
  }
  blk.push(box(2.6, 0.1, 0.1, 0, 0.62, z0 + 0.1));
  g.add(mesh(wh, M.sheetWhite), mesh(gal, M.galv), mesh(blk, M.black), mesh(ch, M.chrome), mesh(red, M.redPaint));
  const t = script(0, 0, "F.lli Marsico", label);
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), std({ map: t, transparent: true, roughness: 0.5 }));
    o.rotation.y = -Math.PI / 2;
    o.position.set(-WW / 2 - 0.05, WF + 1.75, 1);
    g.add(o);
  }
  // portelloni e telo del fianco destro
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    d.position.set((s * WW) / 2, 0, z0 - 0.02);
    g.add(d);
    d.add(
      mesh([box(WW / 2 - 0.02, H, 0.05, (-s * WW) / 4, WF + H / 2, 0)], M.sheetWhite),
      mesh(
        [
          rod([-s * (WW / 2 - 0.18), WF, -0.05], [-s * (WW / 2 - 0.18), WF + H, -0.05], 0.018),
          box(0.05, 0.05, 0.1, -s * (WW / 2 - 0.18), WF + 1.0, -0.07),
        ],
        M.chrome,
      ),
    );
    return { d, s };
  });
  const side = [];
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Group(),
      w = WL / 6;
    p.position.set(WW / 2 + 0.01, 0, z0 + w * (k + 0.5));
    g.add(p);
    p.add(mesh([box(0.03, H - 0.1, w - 0.01, 0, WF + H / 2, 0)], M.sheetWhite));
    p.userData = { z: p.position.z, w };
    side.push(p);
  }
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), std({ map: t, transparent: true, roughness: 0.5 }));
    o.rotation.y = Math.PI / 2;
    o.position.set(0.02, WF + 1.8, 0);
    side[3].add(o);
  }
  const open = (k) => {
    doors.forEach(({ d, s }) => {
      d.rotation.y = -s * k * 4.5;
    });
    side.forEach((p, i) => {
      const e = z1 - 0.25 - (5 - i) * 0.09;
      p.position.z = lerp(p.userData.z, e, k);
      p.scale.z = lerp(1, 0.035, k);
    });
  };
  open(0);
  return { g, open, z0, z1 };
}
