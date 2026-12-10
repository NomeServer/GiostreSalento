import * as THREE from "three";
import { V, box, cyl, rbox, beam, mesh, xf, std, smooth } from "./util.js";
import { M, textTex } from "./materials.js";

/* ===== FURGONE E CARRELLO DELLA CASSA =====
   Il furgone piccolo segue la giostra in viaggio coi pezzi della pedana a terra e le scale. Guarda verso -z, origine = asse dietro. */
export function buildVan(scene) {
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
      KP: -4.9,
      LT: 0,
      pit: 0,
      rol: 0,
      WB: 3.3,
      car: true,
      van: true,
      spinR: 0.36,
    };
  Object.defineProperty(T, "hitched", {
    get: () => false,
    set: () => {
      /* senza rimorchio */
    },
    enumerable: true,
  });
  const ext = new THREE.Group();
  g.add(ext);
  T.ext = ext;
  const q = new THREE.Group();
  q.position.z = -1.65;
  q.rotation.y = -Math.PI / 2;
  ext.add(q); // costruito col muso a -x
  const body = [
      box(5.0, 0.1, 1.84, 0, 0.46, 0),
      rbox(1.9, 0.62, 1.95, 0.06, -1.72, 0.74, 0),
      rbox(0.9, 0.4, 1.86, 0.06, -2.1, 1.1, 0),
      box(3.05, 0.04, 1.9, 1.02, 2.2, 0),
      box(0.06, 1.75, 1.86, -0.5, 1.34, 0),
    ],
    cab = new THREE.Shape();
  for (const z of [-0.95, 0.95]) body.push(rbox(3.35, 1.72, 0.05, 0.02, 0.92, 1.34, z));
  [
    [-1.95, 1.0],
    [-1.42, 2.06],
    [-0.5, 2.2],
    [-0.5, 1.0],
  ].forEach((p, i) => (i ? cab.lineTo(...p) : cab.moveTo(...p)));
  const cg = new THREE.ExtrudeGeometry(cab, {
    depth: 1.84,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  cg.translate(0, 0, -0.92);
  body.push(cg);
  q.add(mesh(body, M.sheetWhite));
  const bk = [
      box(5.1, 0.16, 1.9, 0, 0.38, 0),
      rbox(0.12, 0.26, 1.9, 0.03, -2.62, 0.56, 0),
      rbox(0.14, 0.16, 1.9, 0.03, 2.62, 0.46, 0),
      box(3.1, 0.02, 1.82, 1.02, 0.53, 0),
    ],
    gl = [];
  for (const z of [-0.945, 0.945]) {
    const w = new THREE.Shape();
    [
      [-1.62, 1.28],
      [-1.3, 1.92],
      [-0.62, 2.0],
      [-0.62, 1.28],
    ].forEach((p, i) => (i ? w.lineTo(...p) : w.moveTo(...p)));
    const o = new THREE.ShapeGeometry(w);
    o.translate(0, 0, z * 1.004);
    gl.push(o);
    bk.push(
      box(0.16, 0.03, 0.03, -0.75, 1.12, z * 1.04),
      box(0.012, 1.55, 0.012, -0.48, 1.2, z * 1.032),
      rbox(0.1, 0.26, 0.18, 0.03, -1.52, 1.4, z * 1.14),
    );
  }
  const ws = new THREE.PlaneGeometry(1.6, 0.98);
  ws.rotateY(-Math.PI / 2);
  ws.rotateZ(-0.463);
  ws.translate(-1.715, 1.56, 0);
  gl.push(ws);
  q.add(mesh(bk, M.black), mesh(gl, std({ color: 0x0a0d10, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide })));
  const whl = (x, z, steer) => {
    const w = new THREE.Group(),
      s = new THREE.Group();
    w.position.set(z, 0.36, x - 1.65);
    w.add(s);
    s.add(
      mesh([xf(new THREE.TorusGeometry(0.26, 0.105, 12, 28), 0, 0, 0, 0, Math.PI / 2)], M.rubber),
      mesh(
        [
          cyl(0.2, 0.2, 0.16, 24, 0, 0, 0, 0, 0, Math.PI / 2),
          ...[0, 1, 2, 3, 4].map((k) =>
            cyl(0.02, 0.02, 0.19, 8, 0, Math.cos(k * 1.257) * 0.1, Math.sin(k * 1.257) * 0.1, 0, 0, Math.PI / 2),
          ),
        ],
        M.inox,
      ),
    );
    w.userData.spin = s;
    g.add(w);
    T.wheels.push(w);
    if (steer) T.front.push(w);
  };
  for (const z of [-0.86, 0.86]) {
    whl(-1.65, z, 1);
    whl(1.65, z, 0);
  }
  T.hlM = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xfff4dc, emissiveIntensity: 0.2, roughness: 0.25 });
  T.tlM = new THREE.MeshStandardMaterial({ color: 0xc01010, emissive: 0xc01010, emissiveIntensity: 0.25, roughness: 0.3 });
  q.add(
    mesh(
      [-1, 1].map((s) => rbox(0.06, 0.18, 0.32, 0.03, -2.55, 0.98, s * 0.74)),
      T.hlM,
      false,
    ),
    mesh(
      [-1, 1].map((s) => rbox(0.05, 0.4, 0.12, 0.02, 2.59, 1.0, s * 0.9)),
      T.tlM,
      false,
    ),
  );
  const lg = textTex(1024, 256, (c) => {
    c.clearRect(0, 0, 1024, 256);
    c.textAlign = "center";
    c.fillStyle = "#c01818";
    c.font = 'italic bold 120px "Segoe Script","Brush Script MT",cursive';
    c.fillText("Marsico", 512, 120);
    c.fillStyle = "#222";
    c.font = "bold 50px Arial";
    c.fillText("ATTRAZIONI  -  FREE STYLE", 512, 210);
  });
  for (const z of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), std({ map: lg, transparent: true, roughness: 0.5 }));
    if (z < 0) o.rotation.y = Math.PI;
    o.position.set(1.15, 1.62, z * 0.985);
    q.add(o);
  }
  // porte dietro e carico (pezzi della pedana)
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    d.position.set(2.6, 0, s * 0.93);
    q.add(d);
    d.add(
      mesh([box(0.05, 1.7, 0.91, 0, 1.36, -s * 0.455)], M.sheetWhite),
      mesh([box(0.02, 0.5, 0.55, 0.03, 1.72, -s * 0.46)], M.black),
    );
    return { d, s };
  });
  T.open = (k) =>
    doors.forEach(({ d, s }) => {
      d.rotation.y = s * smooth(0, 1, k) * 2.0;
    });
  const load = [];
  for (let k = 0; k < 4; k++) load.push(box(2.2, 0.06, 1.1, 1.25, 0.62 + k * 0.1, 0));
  for (let k = 0; k < 3; k++)
    load.push(box(2.6, 0.05, 0.05, 1.05, 1.06 + k * 0.08, -0.65), box(2.6, 0.05, 0.05, 1.05, 1.06 + k * 0.08, 0.62));
  for (let k = 0; k < 9; k++) load.push(box(0.03, 0.55, 0.03, 0.2 + k * 0.25, 1.3, 0.68));
  T.load = mesh(load, M.galv);
  q.add(T.load);
  T.load.visible = false;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.1, 2.05), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 1.1, 0);
  q.add(hit);
  T.hit = hit;
  T.Z0 = -4.3;
  T.eye = V(-0.42, 1.5, -2.62);
  T.halfL = [-4.3, 1.0];
  T.len = 4.4;
  scene.add(g);
  T.poseL = () => {
    g.position.set(T.x, T.y || 0, T.z);
    g.rotation.set(T.pit || 0, T.psi, T.rol || 0, "YXZ");
  };
  return T;
}
// timone del carrello della cassa
export const LBT = 2.8; // dall'occhione al centro della cassa
export function buildDrawbar(base) {
  const g = new THREE.Group();
  base.add(g);
  g.add(
    mesh(
      [
        beam([-1.2, -0.16, -0.55], [-2.35, -0.3, 0], 0.09, 0.12),
        beam([-1.2, -0.16, 0.55], [-2.35, -0.3, 0], 0.09, 0.12),
        box(0.55, 0.1, 0.12, -2.5, -0.3, 0),
        cyl(0.05, 0.05, 0.34, 14, -1.75, -0.36, 0),
      ],
      M.galv,
    ),
    mesh(
      [
        xf(new THREE.TorusGeometry(0.06, 0.025, 10, 20), -2.8, -0.3, 0, Math.PI / 2),
        cyl(0.03, 0.03, 0.3, 10, -2.2, -0.16, 0.12),
        xf(new THREE.TorusGeometry(0.13, 0.05, 10, 22), -1.78, -0.56, 0),
      ],
      M.black,
    ),
  );
  return g;
}
