import * as THREE from "three";
import { V, box, cyl, rbox, rod, tube, surf, merge, xf, clamp, lerp, smooth } from "./util.js";

// faro LED con corona di alette nere (sfere e cupole)
export function finLed(r = 0.075, n = 34) {
  const b = [xf(new THREE.CylinderGeometry(r * 0.98, r * 1.0, r * 0.42, 28), 0, 0, 0, Math.PI / 2)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    const f = new THREE.BoxGeometry(r * 0.42, r * 0.062, r * 0.62);
    f.translate(r * 1.12, 0, r * 0.03);
    f.rotateZ(a);
    b.push(f);
  }
  b.push(xf(new THREE.TorusGeometry(r * 0.86, r * 0.1, 6, 28), 0, 0, r * 0.26));
  const lens = new THREE.CircleGeometry(r * 0.82, 28);
  lens.translate(0, 0, r * 0.3);
  return { body: merge(b), lens };
}
const mirror = (h) => [
  ...h
    .slice(1)
    .reverse()
    .map(([x, y, z]) => [-x, y, z]),
  ...h,
];

/* ---------------- GONDOLA ----------------
   musetto bianco sfaccettato + vasca posteriore alta, in mezzo l'apertura con pedana mandorlata */
// profilo posteriore a spigoli: fondo stretto, fianchi piani, spigoli tagliati (come in foto)
const LV = [0.1, 0.36, 0.66, 1.2],
  KX = [0.62, 0.9, 1, 0.84],
  BZ = [-0.36, -0.7, -0.87, -0.91];
const pw = (A, y) => {
  for (let i = 0; i < 3; i++) if (y <= LV[i + 1] || i === 2) return lerp(A[i], A[i + 1], (y - LV[i]) / (LV[i + 1] - LV[i]));
};
// colonne (metà destra): x, scarto dal fondo oppure z sul fianco, altezza del bordo
const COL = [
  { x: 0, o: 0, t: 1.2 },
  { x: 0.45, o: 0.015, t: 1.2 },
  { x: 0.635, o: 0.2, t: 1.2 },
  { x: 0.665, z: -0.62, t: 1.2 },
  { x: 0.665, z: -0.56, t: 0.865 },
  { x: 0.665, z: -0.15, t: 0.85 },
  { x: 0.665, z: 0.03, t: 0.67 },
  { x: 0.665, z: 0.055, t: 0.17 },
];
function shellPt(c, y) {
  const b = pw(BZ, y);
  const z =
    c.z === undefined
      ? b + c.o * lerp(0.7, 1, clamp(y / 0.66))
      : lerp(b + 0.2 * lerp(0.7, 1, clamp(y / 0.66)), 0.055, (c.z + 0.71) / 0.765);
  return [c.x * pw(KX, y), y, z];
}
// griglia a facce piane (normali di faccia), orientata rispetto a un centro
function facet(rows, ctr, inside) {
  const p = [],
    uv = [],
    A = V(0, 0, 0),
    B = V(0, 0, 0),
    N = V(0, 0, 0),
    n = rows[0].length;
  const tri = (a, b, c) => {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    N.crossVectors(A, B);
    if (N.lengthSq() < 1e-10) return;
    const d =
      N.x * ((a[0] + b[0] + c[0]) / 3 - ctr[0]) +
      N.y * ((a[1] + b[1] + c[1]) / 3 - ctr[1]) +
      N.z * ((a[2] + b[2] + c[2]) / 3 - ctr[2]);
    const L = d < 0 !== !!inside ? [a, c, b] : [a, b, c];
    for (const q of L) {
      p.push(q[0], q[1], q[2]);
      uv.push(q[3] || 0, q.length > 4 ? q[4] : clamp((q[1] - 0.1) / 1.15, 0.005, 0.995));
    }
  };
  for (let r = 0; r < rows.length - 1; r++)
    for (let i = 0; i < n - 1; i++) {
      const a = rows[r][i],
        b = rows[r][i + 1],
        c = rows[r + 1][i],
        d = rows[r + 1][i + 1];
      tri(a, b, d);
      tri(a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function carGeometry() {
  /* --- musetto: scafo inferiore verniciato --- */
  const F = [
      [0, 1.05],
      [0.4, 1.02],
      [0.6, 0.72],
      [0.655, 0.36],
    ],
    wuv = (row, v) => row.map((p, i) => [...p, i / (row.length - 1), v]);
  const rowF = (y, k, kz = k) => mirror(F.map(([x, z]) => [x * k, y, 0.36 + (z - 0.36) * kz]));
  const hullF = facet(
    [
      [0.1, 0.6, 0.5, 0],
      [0.22, 0.86, 0.82, 0.4],
      [0.45, 1.0, 1.0, 0.8],
      [0.515, 1.008, 1.008, 1],
    ].map(([y, k, kz, v]) => wuv(rowF(y, k, kz), v)),
    [0, 0.6, 0.55],
  );
  /* --- musetto: cofano bianco a spigoli --- */
  const ridge = [
    [0, 0.7, 0.925],
    [0.36, 0.7, 0.9],
    [0.53, 0.715, 0.66],
    [0.585, 0.735, 0.36],
  ];
  const rear = [
    [0, 0.925, 0.4],
    [0.34, 0.915, 0.39],
    [0.47, 0.885, 0.375],
    [0.53, 0.83, 0.36],
  ];
  const belt = F.map(([x, z]) => [x * 1.012, 0.515, 0.36 + (z - 0.36) * 1.012]),
    lip = F.map(([x, z]) => [x * 1.006, 0.548, 0.36 + (z - 0.36) * 1.004]);
  const mixR = (a, b, t) => a.map((p, i) => p.map((v, k) => lerp(v, b[i][k], t)));
  const inn = rear.map(([x, y, z]) => [x * 0.95, y - 0.03, z - 0.035]),
    inn2 = rear.map(([x, y, z]) => [x * 0.95, 0.3, 0.345]);
  const cowlRows = [
    belt,
    mixR(belt, lip, 0.6),
    lip,
    mixR(lip, ridge, 0.12),
    mixR(lip, ridge, 0.5),
    mixR(lip, ridge, 0.92),
    ridge,
    mixR(ridge, rear, 0.06),
    mixR(ridge, rear, 0.35),
    mixR(ridge, rear, 0.7),
    mixR(ridge, rear, 0.95),
    rear.map(([x, y, z]) => [x, y + 0.006, z - 0.012]),
  ].map(mirror);
  const cowl = facet(
    [0, 2, 6, 11].map((k) => wuv(cowlRows[k], k / 11)),
    [0, 0.55, 0.55],
  );
  const cowlIn = surf([rear.map(([x, y, z]) => [x, y + 0.006, z - 0.012]), inn, mixR(inn, inn2, 0.4), inn2].map(mirror), 30, 8);

  /* --- vasca posteriore --- */
  const full = [
      ...COL.slice(1)
        .reverse()
        .map((c) => ({ ...c, x: -c.x })),
      ...COL,
    ],
    nC = full.length,
    U = [];
  {
    let l = 0;
    full.forEach((c, i) => {
      if (i) {
        const a = shellPt(full[i - 1], 0.66),
          b = shellPt(c, 0.66);
        l += Math.hypot(a[0] - b[0], a[2] - b[2]);
      }
      U.push(l);
    });
    U.forEach((v, i) => {
      U[i] = v / l;
    });
  }
  const CT = [0, 0.6, -0.3],
    rows = LV.map((y, k) => full.map((c, i) => [...shellPt(c, k === 3 ? c.t : Math.min(y, c.t)), U[i]])),
    topRow = rows[3];
  const back = facet(rows, CT);
  const ins = (dk) =>
    full.map((c, i) => {
      const [x, y, z] = topRow[i];
      const b = c.z === undefined;
      return [
        x - Math.sign(x) * (b && Math.abs(c.x) < 0.5 ? 0 : dk * (b ? 0.8 : 1)),
        y,
        z + (b ? dk * (Math.abs(c.x) < 0.5 ? 1 : 0.7) : 0),
        0.5,
      ];
    });
  const i1 = ins(0.045),
    i2 = i1.map(([x, y, z]) => [x * 0.985, Math.min(y, 0.4), z + (z < -0.5 ? 0.03 : 0)]);
  const lipG = facet([topRow.map((q) => [q[0], q[1], q[2], 0.5]), i1], [0, -5, -0.3]),
    backIn = facet([i1, i2], [0, 0.8, -0.3], true);
  {
    const uv = lipG.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.993);
  }
  const white = [lipG];
  // pannello bianco in rilievo sul bracciolo
  for (const s of [-1, 1]) {
    const P = [
        [-0.5, 0.825],
        [-0.16, 0.815],
        [-0.005, 0.672],
        [-0.4, 0.672],
        [-0.5, 0.72],
      ],
      X = (y, o) => s * (0.665 * pw(KX, y) + o),
      q = P.map(([z, y]) => [X(y, 0.012), y, z, 0.5]),
      q0 = P.map(([z, y]) => [X(y, -0.004), y, z, 0.5]);
    const cx = [0, 0.75, -0.25];
    white.push(
      facet(
        [
          [q[0], q[0], q[0], q[0]],
          [q[1], q[2], q[3], q[4]],
        ],
        cx,
      ),
      facet(
        [
          [...q, q[0]],
          [...q0, q0[0]],
        ],
        [s * 0.6, 0.745, -0.25],
      ),
    );
  }
  // poggiatesta: due blocchi bianchi con cuscino nero
  const pads = [];
  for (const s of [-1, 1]) {
    const hd = (w, d, y0, y1, cz, lean) => {
      const rr = [],
        P2 = [
          [0, 0.93, 0.9],
          [0.35, 1, 1],
          [0.65, 0.98, 0.98],
          [0.86, 0.88, 0.86],
          [0.96, 0.7, 0.62],
          [1, 0.4, 0.3],
        ];
      for (const [v, kw, kd] of P2) {
        const row = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2,
            c = Math.cos(a),
            n = Math.sin(a),
            q = 2 / 7;
          row.push([
            s * 0.205 + Math.sign(c) * Math.pow(Math.abs(c), q) * w * kw,
            lerp(y0, y1, v),
            cz - v * lean + Math.sign(n) * Math.pow(Math.abs(n), q) * d * kd,
          ]);
        }
        rr.push(row);
      }
      return surf(rr, 28, 14, { closedU: true, flip: true });
    };
    white.push(hd(0.175, 0.085, 1.14, 1.42, -0.815, 0.03));
    pads.push(hd(0.135, 0.022, 1.17, 1.39, -0.738, 0.025));
  }
  white.push(box(0.16, 0.12, 0.1, 0, 1.2, -0.855), box(0.78, 0.05, 0.11, 0, 1.195, -0.855));
  white.forEach((g, i) => {
    if (i) {
      const u = g.attributes.uv;
      for (let k = 0; k < u.count; k++) u.setXY(k, 0.5, 0.995);
    }
  });
  /* --- interno nero --- */
  const seat = [cowlIn, backIn, ...pads];
  for (const s of [-1, 1]) {
    seat.push(rbox(0.52, 0.13, 0.56, 0.05, s * 0.27, 0.475, -0.33, -0.07));
    for (const q of [-0.12, 0.12]) seat.push(rbox(0.215, 0.66, 0.1, 0.045, s * 0.262 + q, 0.8, -0.655, -0.21));
    seat.push(rbox(0.08, 0.26, 0.44, 0.03, s * 0.56, 0.7, -0.3));
  }
  seat.push(rbox(0.06, 0.62, 0.09, 0.03, 0, 0.8, -0.66, -0.21));
  const dark = [
    box(1.02, 0.05, 0.36, 0, 0.135, 0.2),
    box(0.86, 0.05, 1.0, 0, 0.125, 0),
    facet(
      [
        [
          [-0.45, 0.15, 0.03],
          [0.45, 0.15, 0.03],
        ],
        [
          [-0.6, 0.47, -0.02],
          [0.6, 0.47, -0.02],
        ],
      ],
      [0, 0.3, -1],
    ),
    facet(
      [
        [
          [-0.5, 0.15, 0.372],
          [0.5, 0.15, 0.372],
        ],
        [
          [-0.6, 0.6, 0.372],
          [0.6, 0.6, 0.372],
        ],
      ],
      [0, 0.3, 1],
    ),
  ];
  const floor = [
    box(1.06, 0.07, 0.35, 0, 0.135, 0.205),
    facet(
      [
        [
          [-0.44, 0.165, 0.034],
          [0.44, 0.165, 0.034],
        ],
        [
          [-0.585, 0.44, -0.008],
          [0.585, 0.44, -0.008],
        ],
      ],
      [0, 0.3, -1],
    ),
  ];
  // basamento girevole
  const base = [
    cyl(0.5, 0.42, 0.09, 40, 0, 0.075, 0),
    cyl(0.46, 0.5, 0.03, 40, 0, 0.128, 0),
    cyl(0.26, 0.18, 0.16, 24, 0, -0.04, 0),
    cyl(0.15, 0.15, 0.22, 16, 0, -0.08, 0),
  ];
  for (const s of [-1, 1]) base.push(xf(rbox(0.1, 0.07, 0.5, 0.02), s * 0.3, 0.07, 0));
  /* --- profili neri dei braccioli --- */
  const trim = [];
  for (const s of [-1, 1]) {
    const at = (k) => {
        const p = topRow[s > 0 ? nC - 1 - (7 - k) : 7 - k];
        return [p[0] - s * 0.018, p[1] + 0.01, p[2]];
      },
      pts = [at(4), at(5), at(6), [at(6)[0] + s * 0.012, 0.6, 0.062], [at(7)[0] + s * 0.012, at(7)[1], at(7)[2] + 0.012]];
    for (let k = 0; k < pts.length - 1; k++) trim.push(rod(pts[k], pts[k + 1], 0.021, 10));
    for (const q of pts) trim.push(xf(new THREE.SphereGeometry(0.021, 10, 8), ...q));
    trim.push(
      tube(
        [
          [s * 0.515, 0.84, 0.345],
          [s * 0.575, 0.74, 0.345],
          [s * 0.64, 0.54, 0.345],
          [s * 0.645, 0.38, 0.345],
          [s * 0.6, 0.2, 0.345],
        ],
        0.016,
        24,
        6,
      ),
    );
  }
  /* --- cromature --- */
  const ch = [
    tube(
      [
        [-0.3, 0.91, 0.44],
        [-0.315, 1.02, 0.41],
        [-0.27, 1.085, 0.39],
        [0.27, 1.085, 0.39],
        [0.315, 1.02, 0.41],
        [0.3, 0.91, 0.44],
      ],
      0.019,
      60,
      10,
      false,
      0.25,
    ),
  ];
  for (const s of [-1, 1])
    ch.push(
      cyl(0.042, 0.042, 0.07, 16, s * 0.605, 1.13, -0.74, 0, 0, Math.PI / 2),
      cyl(0.06, 0.06, 0.02, 16, s * 0.572, 1.13, -0.74, 0, 0, Math.PI / 2),
      cyl(0.028, 0.028, 0.016, 12, s * 0.3, 0.905, 0.44),
    );
  /* --- fari --- */
  const ring = (x, y, z, rx, ry, r) => xf(new THREE.TorusGeometry(r, r * 0.17, 8, 24), x, y, z, rx, ry, 0);
  const lens = [],
    rim2 = [],
    rcM = [hullF, cowl, back].map((q) => new THREE.Mesh(q, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))),
    rc = new THREE.Raycaster();
  const lamp = (x0, y0, from, r = 0.058) => {
    rc.set(V(x0, y0, 0).add(from), from.clone().multiplyScalar(-1).normalize());
    const hit = rc.intersectObjects(rcM)[0];
    if (!hit) return;
    const d = hit.face.normal.clone();
    if (d.dot(from) < 0) d.negate();
    const { x, y, z } = hit.point.clone().addScaledVector(d, 0.004),
      rx = -Math.asin(clamp(d.y, -1, 1)),
      ry = Math.atan2(d.x, d.z);
    ch.push(ring(x, y, z, rx, ry, r));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ"));
    const g = new THREE.SphereGeometry(r * 0.93, 18, 8, 0, 6.283, 0, Math.PI / 2);
    g.rotateX(Math.PI / 2);
    g.scale(1, 1, 0.42);
    g.applyQuaternion(q);
    g.translate(x - d.x * 0.004, y - d.y * 0.004, z - d.z * 0.004);
    lens.push(g);
    const rr = new THREE.RingGeometry(r * 1.1, r * 1.42, 28);
    rr.applyQuaternion(q);
    rr.translate(x - d.x * 0.002, y - d.y * 0.002, z - d.z * 0.002);
    rim2.push(rr);
  };
  for (const x of [-0.36, -0.215, 0.215, 0.36]) lamp(x, 0.625, V(0, 0.25, 2), 0.044); // musetto
  for (const x of [-0.24, 0.24]) lamp(x, 0.2, V(x * 0.5, -0.25, 2.2), 0.026); // bassi davanti
  for (const [x, y] of [
    [-0.19, 0.985],
    [0.19, 0.985],
    [-0.3, 0.7],
    [0, 0.7],
    [0.3, 0.7],
  ])
    lamp(x, y, V(x * 0.9, 0.05, -3), 0.06); // schienale
  for (const x of [-0.3, 0.3]) lamp(x, 0.22, V(x * 0.8, -0.35, -2.6), 0.03);
  /* --- maniglione di sicurezza (perno dietro la spalla) --- */
  const bar = [];
  for (const s of [-1, 1]) {
    bar.push(
      tube(
        [
          [s * 0.62, 0, 0],
          [s * 0.665, 0.035, 0.08],
          [s * 0.69, 0.055, 0.24],
          [s * 0.69, 0.035, 0.42],
          [s * 0.69, -0.04, 0.57],
          [s * 0.69, -0.16, 0.665],
          [s * 0.69, -0.3, 0.715],
          [s * 0.685, -0.42, 0.735],
          [s * 0.66, -0.45, 0.74],
        ],
        0.024,
        48,
        10,
      ),
      cyl(0.036, 0.036, 0.06, 14, s * 0.62, 0, 0, 0, 0, Math.PI / 2),
    );
    for (const [y, z] of [
      [0.052, 0.3],
      [-0.1, 0.62],
    ])
      bar.push(xf(new THREE.TorusGeometry(0.027, 0.006, 6, 16), s * 0.69, y, z, 0.2));
    bar.push(xf(new THREE.SphereGeometry(0.028, 12, 8), s * 0.66, -0.45, 0.74));
  }
  bar.push(
    rod([-0.68, -0.335, 0.722], [0.68, -0.335, 0.722], 0.021, 12),
    rod([-0.66, -0.45, 0.74], [0.66, -0.45, 0.74], 0.025, 12),
  );
  for (const x of [-0.27, 0.27])
    bar.push(
      rod([x - 0.05, -0.335, 0.722], [x - 0.05, -0.45, 0.74], 0.012, 8),
      rod([x + 0.05, -0.335, 0.722], [x + 0.05, -0.45, 0.74], 0.012, 8),
    );
  return {
    hull: hullF,
    cowl,
    back: merge([back, ...white]),
    seat: merge(seat),
    dark: merge([...dark, ...base, ...trim]),
    floor: merge(floor),
    chrome: merge(ch),
    lens: merge(lens),
    bar: merge(bar),
    rim2: merge(rim2),
  };
}
export const BAR_PIVOT = [0, 1.13, -0.74],
  BAR_OPEN = 1.5;

/* ---------------- CROCE ---------------- */
export function crossGeometry(CROSS_R) {
  const mk = (bolted) => {
    const bm = [],
      hub = [];
    {
      const r = (g) => g,
        s = new THREE.Shape();
      s.moveTo(0.36, -0.235);
      s.lineTo(0.62, -0.235);
      s.lineTo(CROSS_R - 0.16, -0.16);
      s.lineTo(CROSS_R + 0.16, -0.16);
      s.lineTo(CROSS_R + 0.2, -0.1);
      s.lineTo(CROSS_R + 0.2, 0.1);
      s.lineTo(CROSS_R + 0.16, 0.16);
      s.lineTo(CROSS_R - 0.16, 0.16);
      s.lineTo(0.62, 0.235);
      s.lineTo(0.36, 0.235);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.21,
        bevelEnabled: true,
        bevelSize: 0.014,
        bevelThickness: 0.014,
        bevelSegments: 2,
      });
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const t = clamp((p.getX(k) - 0.5) / 1.4);
        if (p.getY(k) < 0.1) p.setY(k, p.getY(k) + t * 0.05);
        else p.setY(k, p.getY(k) - t * 0.03);
      }
      g.computeVertexNormals();
      bm.push(r(g));
      bm.push(r(box(0.34, 0.015, 0.4, 0.5, 0.232, 0)));
      hub.push(r(cyl(0.17, 0.19, 0.1, 24, CROSS_R, 0.23, 0)));
      if (bolted) {
        // gondole che si smontano: flangia quadra con 4 bulloni (come il Free Style), sul braccio e sul corpo della croce
        for (const x of [0.585, 0.625]) hub.push(r(box(0.03, 0.34, 0.4, x, 0.0, 0)));
        for (const y of [-0.12, 0.12])
          for (const z of [-0.15, 0.15])
            hub.push(
              r(cyl(0.022, 0.022, 0.16, 10, 0.605, y, z, 0, 0, Math.PI / 2)),
              r(cyl(0.04, 0.04, 0.03, 6, 0.53, y, z, 0, 0, Math.PI / 2)),
              r(cyl(0.04, 0.04, 0.03, 6, 0.68, y, z, 0, 0, Math.PI / 2)),
            );
      } else hub.push(r(box(0.025, 0.3, 0.36, 0.6, 0.0, 0))); // gondole fisse: braccio saldato, solo il cordone di saldatura
    }
    const armB = bm.splice(0),
      armH = hub.splice(0);
    bm.push(cyl(0.53, 0.53, 0.22, 8, 0, 0.115, 0, 0, Math.PI / 8));
    hub.push(cyl(0.44, 0.44, 0.12, 40, 0, -0.03, 0));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      hub.push(cyl(0.018, 0.018, 0.04, 8, Math.cos(a) * 0.41, -0.1, Math.sin(a) * 0.41));
    }
    return { core: merge(bm), coreHub: merge(hub), arm: merge(armB), armHub: merge(armH) };
  };
  const R = 0.475,
    Y0 = 0.235,
    SK = 0.2;
  const dg = new THREE.SphereGeometry(R, 56, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dg.scale(1, 0.92, 1);
  dg.translate(0, Y0 + SK, 0);
  const skirt = new THREE.CylinderGeometry(R, R * 0.97, SK, 56, 1, true);
  skirt.translate(0, Y0 + SK / 2, 0);
  {
    const u = skirt.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 0.3);
    const u2 = dg.attributes.uv;
    for (let i = 0; i < u2.count; i++) u2.setY(i, 0.3 + u2.getY(i) * 0.7);
  }
  const belt = xf(new THREE.TorusGeometry(R + 0.004, 0.013, 8, 64), 0, Y0 + SK, 0, Math.PI / 2);
  {
    const u = belt.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 0.12);
  }
  const dome = merge([dg, skirt, belt]);
  const fin = [],
    lens = [],
    add = (el, az) => {
      const n = V(Math.cos(el) * Math.cos(az), Math.sin(el) * 0.92, Math.cos(el) * Math.sin(az)),
        p = n.clone().multiplyScalar(R);
      p.y += Y0 + SK;
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(n.x, n.y / 0.85, n.z).normalize());
      const L = finLed(0.078, 30);
      for (const k of [L.body, L.lens]) {
        k.applyQuaternion(q);
        k.translate(p.x, p.y, p.z);
      }
      fin.push(L.body);
      lens.push(L.lens);
    };
  for (let i = 0; i < 6; i++) add(0.36, (i / 6) * 6.283);
  for (let i = 0; i < 4; i++) add(0.98, (i / 4) * 6.283 + 0.4);
  return { A: mk(false), B: mk(true), dome, fin: merge(fin), lens: merge(lens) };
}
