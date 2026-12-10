import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, mesh, xf, lerp } from "../../engine/util.js";
import { M } from "../../engine/materials.js";
import { RP, ARM_R0 } from "./ride.js";

/* Piatto smontato in pezzi: 4 bracci (striscia + 2 ante), 4 antine in mezzo ai bracci (2 ante l'una), 6 curve del bordo, mini bracci di collegamento */
const T8 = Math.tan(Math.PI / 8),
  R = RP - 0.012;
const top = (s) => {
  const g = new THREE.ShapeGeometry(s, 1),
    uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 0.62, uv.getY(k) / 0.62);
  g.rotateX(-Math.PI / 2);
  return g;
};
function leaf(h0, s) {
  // anta: triangolo fra la cerniera (z = h0) e il bordo del settore
  const x0 = Math.max(h0 / T8, 0.64),
    xr = Math.sqrt(R * R - h0 * h0),
    sh = new THREE.Shape(),
    P = (x, z) => [x, -s * (z - h0)];
  const zA = Math.max(0, x0 * T8 - 0.002);
  sh.moveTo(...P(x0, h0));
  sh.lineTo(...P(xr, h0));
  const a0 = Math.atan2(h0, xr),
    a1 = Math.PI / 8 - 0.0012;
  for (let k = 1; k <= 12; k++) {
    const a = lerp(a0, a1, k / 12);
    sh.lineTo(...P(Math.cos(a) * R, Math.sin(a) * R));
  }
  if (zA > h0) sh.lineTo(...P(x0, zA));
  sh.closePath();
  const t = top(sh),
    u = t.clone();
  u.translate(0, -0.045, 0);
  {
    const ix = u.index.array;
    for (let k = 0; k < ix.length; k += 3) {
      const q = ix[k];
      ix[k] = ix[k + 1];
      ix[k + 1] = q;
    }
    u.computeVertexNormals();
  }
  const rb = [],
    zt = (x) => Math.min(x * T8, Math.sqrt(Math.max(0, R * R - x * x))),
    Z = (z) => s * (z - h0);
  for (let x = x0 + 0.7; x < R - 0.2; x += 0.78) {
    const z = zt(x) - 0.02;
    if (z > h0 + 0.12) rb.push(beam([x, -0.09, Z(h0 + 0.02)], [x, -0.09, Z(z)], 0.07, 0.09));
  }
  for (let z = h0 + 0.42; z < R * Math.sin(Math.PI / 8) - 0.1; z += 0.46)
    rb.push(beam([z / T8 + 0.05, -0.085, Z(z)], [Math.sqrt(R * R - z * z) - 0.05, -0.085, Z(z)], 0.06, 0.07));
  rb.push(
    beam([x0 + 0.05, -0.075, Z(h0 + 0.03)], [xr - 0.02, -0.075, Z(h0 + 0.03)], 0.05, 0.07),
    beam([x0 + 0.06, -0.07, Z(Math.max(h0, zA) + 0.0)], [Math.cos(a1) * R - 0.05, -0.07, Z(Math.sin(a1) * R - 0.04)], 0.04, 0.06),
  );
  for (let k = 0; k < 6; k++) {
    const A = lerp(a0, a1, k / 6),
      B = lerp(a0, a1, (k + 1) / 6),
      r = R - 0.05;
    rb.push(beam([Math.cos(A) * r, -0.09, Z(Math.sin(A) * r)], [Math.cos(B) * r, -0.09, Z(Math.sin(B) * r)], 0.09, 0.1));
  }
  const g = new THREE.Group();
  g.add(mesh([t], M.tread), mesh([u], M.alu), mesh(rb, M.galv));
  g.position.set(0, 0, s * h0);
  g.userData = { s };
  return g;
}
export const setLeaf = (g, k) => {
  const u = g.userData;
  g.rotation.x = -u.s * (1 - k) * 1.555;
  g.position.y = (1 - k) * 0.03;
  const f = 1 - Math.min(1, Math.max(0, k / 0.5)),
    sx = 1 + ((u.tsx || 1) - 1) * f,
    sz = 1 + ((u.tsz || 1) - 1) * f;
  g.scale.set(sx, 1, sz);
  g.position.x = R * (1 - sx);
}; // da chiuse le ante dei bracci sono grandi come quelle dietro // k=0 in piedi, k=1 abbassata
export function buildPlate(ride) {
  const PL = { sect: [], curves: [], ties: [], sup: [], group: new THREE.Group() };
  ride.platter.add(PL.group);
  for (let i = 0; i < 8; i++) {
    const odd = i & 1,
      g = new THREE.Group(),
      h0 = odd ? 0.74 : 0.012;
    g.add(
      mesh(
        ride.sectRed[i].map((q) => q.clone()),
        M.redPaint,
      ),
    );
    if (odd) {
      const s = new THREE.Shape(),
        xr = Math.sqrt(R * R - h0 * h0);
      s.moveTo(0.57, -0.236);
      s.lineTo(h0 / T8, -h0);
      s.lineTo(xr, -h0);
      const a = Math.asin(h0 / R);
      for (let k = 1; k < 5; k++) {
        const q = lerp(-a, a, k / 5);
        s.lineTo(Math.cos(q) * R, Math.sin(q) * R);
      }
      s.lineTo(xr, h0);
      s.lineTo(h0 / T8, h0);
      s.lineTo(0.57, 0.236);
      s.closePath();
      s.holes.push(
        new THREE.Path(
          [
            [0.95, -0.25],
            [0.95, 0.25],
            [1.15, 0.37],
            [4.1, 0.37],
            [4.1, 0.5],
            [4.95, 0.5],
            [4.95, -0.5],
            [4.1, -0.5],
            [4.1, -0.37],
            [1.15, -0.37],
          ].map((p) => new THREE.Vector2(...p)),
        ),
      );
      const t = top(s);
      const rb = [];
      for (const z of [-0.7, -0.45, 0.45, 0.7]) rb.push(beam([1.7, -0.09, z], [xr - 0.05, -0.09, z], 0.04, 0.1));
      for (const x of [5.3, 6.2, xr - 0.03]) rb.push(beam([x, -0.09, -0.72], [x, -0.09, 0.72], 0.04, 0.1));
      const u = new THREE.BoxGeometry(1.9, 0.01, 1.4);
      u.translate(6.1, -0.05, 0);
      g.add(mesh([t], M.tread), mesh(rb, M.galv), mesh([u], M.under, false));
      const root = ride.arms[(i - 1) / 2].root;
      g.position.set(-ARM_R0, 0.06, 0);
      root.add(g);
      // sostegni da viaggio: cavalletto che tiene ferma la croce e le gondole
      const sp = new THREE.Group(),
        gl = [],
        rd = [];
      for (const x of [2.72, 6.28])
        for (const z of [-0.6, 0.6])
          gl.push(
            beam([x, 0.02, z], [x, 1.15, z * 0.9], 0.05),
            rod([x - 0.25, 0.04, z], [x, 0.8, z * 0.92], 0.016),
            rod([x + 0.25, 0.04, z], [x, 0.8, z * 0.92], 0.016),
          );
      for (const x of [2.72, 6.28]) gl.push(beam([x, 1.0, -0.56], [x, 1.0, 0.56], 0.05));
      rd.push(beam([4.1, 0.3, -0.62], [4.9, 0.3, 0.62], 0.05), beam([4.1, 0.3, 0.62], [4.9, 0.3, -0.62], 0.05));
      rd.push();
      sp.add(mesh(gl, M.galv), mesh(rd, M.yellowPaint));
      g.add(sp);
      /* niente supporto rosso: la gondola verso la palla appoggia sulla pedana */ PL.sup.push(sp);
    } else {
      g.rotation.y = (i * Math.PI) / 4;
      PL.group.add(g);
      // fra una croce e l'altra: 3 braccetti a traliccio lunghi quanto il piatto; quello in mezzo (piu' spesso) porta le pedane da aprire, i due di fianco fanno da sostegno
      const lt = [];
      const latt = (oz, w, hb, rs = 0.95) => {
        const P = (r, y) => [r, y, oz],
          r0 = rs,
          r1 = Math.sqrt(Math.max(1, (R - 0.25) ** 2 - oz * oz));
        lt.push(beam(P(r0, -0.08), P(r1, -0.08), w, w * 1.1), beam(P(r0 + 0.3, -0.08 - hb), P(r1 - 0.2, -0.08 - hb), w * 0.9, w));
        for (let r = r0 + 0.3, k = 0; r < r1 - 0.5; r += 0.75, k++) {
          lt.push(
            beam(P(r, -0.08 - hb), P(r + 0.75, -0.08), w * 0.6, w * 0.6),
            beam(P(r, -0.08 - hb), P(r, -0.08), w * 0.55, w * 0.55),
          );
        }
      };
      if (i === 2 || i === 6) {
        const Rr = R - 0.25,
          Q = (r, o, y) => [r, y, o];
        const supp = (Q, oz) => {
          const Rq = Math.sqrt(Math.max(1, Rr * Rr - oz * oz)),
            f = Math.sign(oz) * 0.27,
            hx = 0.8 * Math.cos(f),
            hz = 0.8 * Math.sin(f),
            fe = (Math.sign(oz) * (Math.PI / 4 - Math.asin(0.44 / Rr))) / 2,
            ex = (Rr - 0.1) * Math.cos(fe),
            ez = (Rr - 0.1) * Math.sin(fe),
            at = (t, y) => Q(lerp(hx, ex, t), lerp(hz, ez, t), y),
            /* al bordo: a meta' fra la capriata spessa e la capriata del braccio */ yT = -0.14,
            yB = (t) => lerp(-0.86, -0.18, t),
            L = Math.hypot(ex - hx, ez - hz),
            n = Math.max(6, Math.round(L / 0.6)),
            w = 0.06;
          lt.push(beam(at(0, yT), at(1, yT), w, w), beam(at(0, yB(0)), at(1, yB(1)), w, w));
          for (let k = 0; k <= n; k++) {
            const t = k / n;
            lt.push(beam(at(t, yT), at(t, yB(t)), w * 0.6, w * 0.6));
            if (k < n) {
              const t2 = (k + 1) / n;
              lt.push(beam(at(t, k & 1 ? yT : yB(t)), at(t2, k & 1 ? yB(t2) : yT), w * 0.55, w * 0.55));
            }
          }
          lt.push(beam(at(0, yT + 0.02), at(0, yB(0) - 0.02), 0.1, 0.14));
          {
            const c2 = Math.cos(f),
              s2 = Math.sin(f);
            for (const y of [yT - 0.04, yB(0) + 0.04])
              lt.push(
                beam(
                  Q(0.79 * c2 - 0.14 * s2, 0.79 * s2 + 0.14 * c2, y),
                  Q(0.79 * c2 + 0.14 * s2, 0.79 * s2 - 0.14 * c2, y),
                  0.05,
                  0.1,
                ),
              );
            lt.push(beam(Q(0.785 * c2, 0.785 * s2, yT), Q(0.785 * c2, 0.785 * s2, yB(0)), 0.3, 0.03));
          }
        };
        /* piastra d'attacco sulla parete libera del corpo centrale, fra la capriata centrale e le cerniere del braccio */ /* braccetto di sostegno: alto quanto il corpo centrale all'attacco, si restringe verso il bordo come le capriate grandi */ supp(
          Q,
          0.95,
        );
        supp(Q, -0.95);
      }
      /* paralleli, come nel disegno: in mezzo quello con le pedane, ai lati i sostegni */ if (lt.length)
        g.add(mesh(lt, M.redPaint));
    }
    const lf = [leaf(h0, 1), leaf(h0, -1)];
    g.add(...lf);
    PL.sect.push({ g, lf, odd });
    const tie = new THREE.Group();
    tie.add(
      mesh(
        ride.tieRed[i].map((q) => q.clone()),
        M.redPaint,
      ),
    );
    PL.group.add(tie);
    PL.ties.push(tie);
  }
  // mini bracci che bloccano le antine al corpo centrale
  PL.mini = [0, 4].map((i) => {
    const g = new THREE.Group(),
      a = (i * Math.PI) / 4,
      l = [];
    for (const s of [-1, 1])
      l.push(
        beam([0.95, -0.5, s * 0.62], [2.5, -0.5, s * 0.03], 0.06),
        cyl(0.04, 0.04, 0.12, 12, 0.95, -0.5, s * 0.62),
        cyl(0.035, 0.035, 0.16, 12, 2.45, -0.5, s * 0.06),
      );
    l.forEach((q) => q.rotateY(a));
    g.add(mesh(l, M.redPaint));
    PL.group.add(g);
    return g;
  });
  // perni dei bracci
  PL.pins = [0, 1, 2, 3].map((k) => {
    const g = new THREE.Group(),
      l = [];
    for (const z of [-0.3, 0.3])
      for (const y of [-0.2, -0.8]) l.push(cyl(0.028, 0.028, 0.34, 12, 0.97, y, z), cyl(0.05, 0.05, 0.03, 6, 0.97, y + 0.18, z));
    l.forEach((q) => q.rotateY(((k * 2 + 1) * Math.PI) / 4));
    g.add(mesh(l, M.inox));
    PL.group.add(g);
    return g;
  });
  // snodi del corpo centrale: capriate corte con le cerniere che tengono i bracci chiusi in viaggio
  PL.links = [0, 1, 2, 3].map((k) => {
    const a = ((k * 2 + 1) * Math.PI) / 4,
      sx = Math.sign(Math.cos(a)),
      sz = Math.sign(-Math.sin(a)),
      g = new THREE.Group(),
      l = [],
      z1 = 1.2;
    for (const x of [-0.4, 0.4]) {
      l.push(
        beam([x, -0.2, 0], [x, -0.2, z1], 0.085),
        beam([x, -0.86, 0], [x, -0.86, z1], 0.085),
        beam([x, -0.86, 0.03], [x, -0.2, z1 * 0.5], 0.05),
        beam([x, -0.2, z1 * 0.5], [x, -0.86, z1 - 0.03], 0.05),
        beam([x, -0.86, z1], [x, -0.2, z1], 0.085),
      );
      for (const y of [-0.2, -0.86]) l.push(cyl(0.06, 0.06, 0.16, 14, x, y, z1 + 0.04));
    }
    l.push(
      beam([-0.4, -0.2, z1 * 0.5], [0.4, -0.2, z1 * 0.5], 0.06),
      beam([-0.4, -0.86, z1 * 0.5], [0.4, -0.86, z1 * 0.5], 0.06),
    );
    g.add(mesh(l, M.redPaint));
    g.position.set(sx * 0.62, 0, sz * 0.62);
    g.rotation.y = sz > 0 ? 0 : Math.PI;
    PL.group.add(g);
    return g;
  });
  PL.disc = mesh(
    [
      (() => {
        const c = new THREE.CircleGeometry(0.64, 32);
        c.rotateX(-Math.PI / 2);
        return c;
      })(),
    ],
    M.tread,
  );
  PL.group.add(PL.disc);
  for (let i = 0; i < 6; i++) {
    const o = new THREE.Group(),
      q = new THREE.Group(),
      W = Math.PI / 3,
      t0 = i * W,
      mid = t0 + W / 2,
      c = V(Math.sin(mid) * RP, -0.125, Math.cos(mid) * RP);
    const rim = new THREE.CylinderGeometry(RP, RP, 0.24, 22, 1, true, t0 + 0.002, W - 0.004);
    rim.translate(0, -0.125, 0);
    const rim2 = new THREE.CylinderGeometry(RP - 0.03, RP - 0.03, 0.24, 22, 1, true, t0 + 0.002, W - 0.004);
    rim2.translate(0, -0.125, 0);
    {
      const ix = rim2.index.array;
      for (let k = 0; k < ix.length; k += 3) {
        const u = ix[k];
        ix[k] = ix[k + 1];
        ix[k + 1] = u;
      }
      rim2.computeVertexNormals();
    }
    const tr = [];
    for (const y of [-0.005, -0.24]) {
      const tg = new THREE.TorusGeometry(RP, 0.012, 6, 28, W - 0.004);
      tg.rotateX(Math.PI / 2);
      tg.rotateY(t0 + W - Math.PI / 2 - 0.002);
      tg.translate(0, y, 0);
      tr.push(tg);
    }
    for (let k = 0; k < 3; k++)
      tr.push(
        box(0.03, 0.24, 0.02)
          .translate(0, -0.125, RP + 0.004)
          .rotateY(t0 + ((k + 0.5) * W) / 3),
      );
    const rf = [
      box(0.16, 0.12, 0.012)
        .translate(0, -0.12, RP + 0.005)
        .rotateY(t0 + 0.35),
    ];
    q.add(mesh([rim, rim2], M.alu), mesh(tr, M.inox), mesh(rf, M.redPaint, false));
    q.position.copy(c).negate();
    o.position.copy(c);
    o.add(q);
    PL.group.add(o);
    PL.curves.push({ o, c, mid });
  }
  return PL;
}
