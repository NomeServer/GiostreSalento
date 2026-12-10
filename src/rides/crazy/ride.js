import * as THREE from "three";
import {
  V,
  box,
  cyl,
  sph,
  rbox,
  beam,
  rod,
  tube,
  surf,
  merge,
  mesh,
  xf,
  clamp,
  lerp,
  smooth,
  rng,
  ledMesh,
  paintG,
} from "../../engine/util.js";
import { M, T, CAR_COL } from "../../engine/materials.js";
import { carGeometry, crossGeometry, finLed, BAR_PIVOT, BAR_OPEN } from "../../engine/car.js";

export const TILT = (7 * Math.PI) / 180,
  YC = 1.78,
  PLATE_Y = 0.34,
  RP = 7.2;
export const ARM_R0 = 1.0,
  ARM_L = 3.5,
  HUB_H = 0.16,
  CROSS_R = 1.78,
  CAR_H = 0.3,
  LIFT_MAX = (21 * Math.PI) / 180;
// potenziometro (1-12) -> giri/min del piatto: sale svelto da subito
export const plateRpm = (v) => v * (1.709 - 0.048 * v);
export const crossRpm = (v) => v * (3.6 - 0.06 * v); // croci rispetto al piatto
export const ORDER = ["verde", "blu", "giallo", "rosso"];

/* ================= PIATTO ================= */
function plateGeometry() {
  const tops = [],
    slots = [];
  const W = Math.PI / 4;
  for (let i = 0; i < 8; i++) {
    const a0 = -W / 2 + 0.0012,
      a1 = W / 2 - 0.0012,
      s = new THREE.Shape();
    const R0 = 0.62;
    s.moveTo(R0 * Math.cos(a0), R0 * Math.sin(a0));
    for (let k = 0; k <= 16; k++) {
      const a = lerp(a0, a1, k / 16);
      s.lineTo((RP - 0.012) * Math.cos(a), (RP - 0.012) * Math.sin(a));
    }
    for (let k = 4; k >= 0; k--) {
      const a = lerp(a0, a1, k / 4);
      s.lineTo(R0 * Math.cos(a), R0 * Math.sin(a));
    }
    if (i & 1) {
      const h = new THREE.Path([
        new THREE.Vector2(0.95, -0.25),
        new THREE.Vector2(0.95, 0.25),
        new THREE.Vector2(1.15, 0.37),
        new THREE.Vector2(4.1, 0.37),
        new THREE.Vector2(4.1, 0.5),
        new THREE.Vector2(4.95, 0.5),
        new THREE.Vector2(4.95, -0.5),
        new THREE.Vector2(4.1, -0.5),
        new THREE.Vector2(4.1, -0.37),
        new THREE.Vector2(1.15, -0.37),
      ]);
      s.holes.push(h);
    }
    const g = new THREE.ShapeGeometry(s, 1);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 0.62, uv.getY(k) / 0.62);
    g.rotateX(-Math.PI / 2);
    g.rotateY(i * W);
    tops.push(g);
  }
  const c = new THREE.CircleGeometry(0.63, 32);
  c.rotateX(-Math.PI / 2);
  tops.push(c);
  return merge(tops);
}
export function truss(x0, x1, yT, yB0, yB1, z, n, w, list) {
  // capriata reticolare nel piano x-y alla quota z
  list.push(beam([x0, yT, z], [x1, yT, z], w, w), beam([x0, yB0, z], [x1, yB1, z], w, w));
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n),
      b = lerp(yB0, yB1, i / n);
    list.push(beam([x, yT, z], [x, b, z], w * 0.6, w * 0.6));
    if (i < n) {
      const x2 = lerp(x0, x1, (i + 1) / n);
      list.push(beam([x, i & 1 ? yT : b, z], [x2, i & 1 ? lerp(yB0, yB1, (i + 1) / n) : yT, z], w * 0.55, w * 0.55));
    }
  }
}

export function buildRide(scene) {
  const ride = { group: new THREE.Group() };
  scene.add(ride.group);
  const tilt = new THREE.Group();
  tilt.position.y = YC;
  tilt.rotation.x = TILT;
  ride.group.add(tilt);
  ride.tilt = tilt;
  const platter = new THREE.Group();
  platter.position.y = PLATE_Y;
  tilt.add(platter);
  ride.platter = platter;

  // --- piatto ---
  const full = (ride.plateFull = []),
    keep = (m) => {
      full.push(m);
      platter.add(m);
      return m;
    };
  {
    // fra una croce e l'altra: 3 braccetti a traliccio lunghi quanto il piatto (quello in mezzo piu' spesso porta le pedane da aprire, i due di fianco fanno da sostegno)
    const lt = [],
      Rr = RP - 0.25;
    const latt = (an, oz, w, hb, rs = 0.95) => {
      const c = Math.cos(an),
        sn = Math.sin(an),
        P = (r, y) => [r * c + oz * sn, y, -r * sn + oz * c],
        r0 = rs,
        Rq = Math.sqrt(Math.max(1, Rr * Rr - oz * oz));
      lt.push(beam(P(r0, -0.08), P(Rq, -0.08), w, w * 1.1), beam(P(r0 + 0.3, -0.08 - hb), P(Rq - 0.2, -0.08 - hb), w * 0.9, w));
      for (let r = r0 + 0.3; r < Rq - 0.5; r += 0.75)
        lt.push(
          beam(P(r, -0.08 - hb), P(r + 0.75, -0.08), w * 0.6, w * 0.6),
          beam(P(r, -0.08 - hb), P(r, -0.08), w * 0.55, w * 0.55),
        );
    };
    for (let i = 0; i < 8; i += 2) {
      const a0 = (i * Math.PI) / 4;
      const c = Math.cos(a0),
        sn = Math.sin(a0),
        Q = (r, o, y) => [r * c + o * sn, y, -r * sn + o * c];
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
    /* braccetti di sostegno collegati al corpo centrale con la staffa scatolata */ keep(mesh(lt, M.redPaint));
  }
  keep(mesh(plateGeometry(), M.tread));
  const rimG = new THREE.CylinderGeometry(RP, RP, 0.24, 128, 1, true);
  rimG.translate(0, -0.125, 0);
  keep(mesh(rimG, M.alu));
  const trim = [];
  for (const y of [-0.005, -0.24]) trim.push(xf(new THREE.TorusGeometry(RP, 0.012, 6, 160), 0, y, 0, Math.PI / 2));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283;
    trim.push(
      box(0.03, 0.24, 0.02, 0, 0, 0)
        .translate(0, -0.125, RP + 0.004)
        .rotateY(a),
    );
  }
  keep(mesh(trim, M.inox));
  const refl = [];
  for (let i = 0; i < 8; i++)
    refl.push(
      box(0.16, 0.12, 0.012)
        .translate(0, -0.12, RP + 0.005)
        .rotateY((i * Math.PI) / 4 + 0.06),
    );
  keep(mesh(refl, M.redPaint, false));
  // sottopiatto: pannelli + nervature zincate
  const under = new THREE.RingGeometry(0.6, RP - 0.02, 96, 1);
  under.rotateX(Math.PI / 2);
  under.translate(0, -0.07, 0);
  // scavo degli alloggi bracci: uso settori
  const ug = [];
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4 - Math.PI / 8;
    if (i & 1) {
      for (const [t0, t1] of [
        [a0, a0 + 0.24],
        [a0 + Math.PI / 4 - 0.24, a0 + Math.PI / 4],
      ])
        ug.push(new THREE.RingGeometry(1.1, 5.0, 8, 1, t0, t1 - t0));
      ug.push(new THREE.RingGeometry(5.0, RP - 0.02, 12, 1, a0, Math.PI / 4));
    } else ug.push(new THREE.RingGeometry(0.6, RP - 0.02, 12, 1, a0, Math.PI / 4));
  }
  const um = merge(ug);
  um.rotateX(Math.PI / 2);
  um.translate(0, -0.07, 0);
  keep(mesh(um, M.under, false));
  const ribs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    for (const o of [-0.02, 0.02]) ribs.push(beam([0.8, -0.1, 0], [RP - 0.05, -0.1, 0], 0.05, 0.06).rotateY(a + o));
    for (const r of [2.2, 3.5, 4.9, 6.1, 6.95]) {
      const h = Math.PI / 8 - 0.02,
        hs = r < 5.1 ? Math.PI / 8 - Math.asin(0.56 / r) : h,
        hm = i & 1 ? hs : h,
        hp = i & 1 ? h : hs;
      const A = [Math.cos(a) * r, -0.1, Math.sin(a) * r];
      ribs.push(beam([Math.cos(a - hm) * r, -0.1, Math.sin(a - hm) * r], A, 0.045, 0.05));
      if (!(r < 5.0)) ribs.push(beam(A, [Math.cos(a + hp) * r, -0.1, Math.sin(a + hp) * r], 0.045, 0.05));
      else ribs.push(beam(A, [Math.cos(a + hp) * r, -0.1, Math.sin(a + hp) * r], 0.045, 0.05));
    }
  }
  for (let i = 0; i < 8; i++)
    for (const o of [-1.4, -0.75, 0.75, 1.4]) {
      const r0 = Math.max(Math.abs(o) / Math.tan(Math.PI / 8) + 0.15, 1.4);
      ribs.push(beam([r0, -0.095, o], [Math.sqrt(RP * RP - o * o) - 0.08, -0.095, o], 0.04, 0.045).rotateY((i * Math.PI) / 4));
    }
  keep(mesh(ribs, M.galv, false));
  // capriate rosse
  const red = [],
    hubR = [];
  ride.sectRed = [];
  ride.tieRed = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      L = [];
    if (i & 1) {
      truss(0.75, 5.7, -0.14, -0.86, -0.3, 0.44, 10, 0.085, L);
      truss(0.75, 5.7, -0.14, -0.86, -0.3, -0.44, 10, 0.085, L);
      for (const x of [1.6, 2.6, 5.1, 5.7]) {
        L.push(beam([x, lerp(-0.86, -0.3, (x - 0.75) / 4.95), -0.44], [x, lerp(-0.86, -0.3, (x - 0.75) / 4.95), 0.44], 0.07));
      }
      L.push(beam([5.1, -0.14, -0.44], [5.7, -0.14, 0.44], 0.06), beam([5.1, -0.14, 0.44], [5.7, -0.14, -0.44], 0.06));
      truss(5.7, RP - 0.1, -0.14, -0.3, -0.18, 0.44, 3, 0.07, L);
      truss(5.7, RP - 0.1, -0.14, -0.3, -0.18, -0.44, 3, 0.07, L);
      L.push(beam([RP - 0.15, -0.2, -0.44], [RP - 0.15, -0.2, 0.44], 0.06));
    } else truss(0.75, RP - 0.1, -0.14, -0.86, -0.18, 0, 11, 0.085, L);
    ride.sectRed.push(L.map((g) => g.clone()));
    const tie = [];
    L.forEach((g) => red.push(g.rotateY(a)));
    // collegamenti perimetrali
    const h = Math.PI / 4;
    for (const r of [3.2, 5.4]) {
      const y = lerp(-0.86, -0.18, (r - 0.75) / 6.4);
      tie.push(
        beam([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a + h) * r, y, Math.sin(a + h) * r], 0.05),
        beam(
          [Math.cos(a) * r, -0.14, Math.sin(a) * r],
          [Math.cos(a + h / 2) * r * 0.96, y, Math.sin(a + h / 2) * r * 0.96],
          0.045,
        ),
      );
    }
    ride.tieRed.push(tie);
    red.push(...tie);
  }
  hubR.push(cyl(0.78, 0.8, 0.78, 32, 0, -0.52, 0));
  for (let i = 0; i < 16; i++)
    hubR.push(
      box(0.5, 0.06, 0.1)
        .translate(0.95, -0.9, 0)
        .rotateY((i / 16) * 6.283),
    );
  hubR.push(cyl(1.15, 1.15, 0.06, 48, 0, -0.92, 0));
  // corpo centrale: montanti con cerniere a perno verticale dove si attaccano i bracci
  for (let i = 0; i < 4; i++) {
    const a = ((i * 2 + 1) * Math.PI) / 4;
    for (const z of [-0.3, 0.3]) {
      hubR.push(box(0.08, 0.72, 0.1).translate(0.86, -0.5, z).rotateY(a));
      for (const y of [-0.2, -0.8]) hubR.push(cyl(0.045, 0.045, 0.12, 14).translate(0.92, y, z).rotateY(a));
    }
    for (const y of [-0.18, -0.84]) hubR.push(box(0.08, 0.07, 0.62).translate(0.86, y, 0).rotateY(a));
  }
  platter.add(mesh(hubR, M.redPaint));
  keep(mesh(red, M.redPaint));
  const bolts = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.283;
    bolts.push(cyl(0.022, 0.022, 0.1, 6, Math.cos(a) * 1.08, -0.93, Math.sin(a) * 1.08));
  }
  platter.add(mesh(bolts, M.galv, false));
  // ralla fissa
  const slew = [cyl(1.02, 1.02, 0.2, 64, 0, -1.06, 0)];
  tilt.add(Object.assign(mesh(slew, M.sheetWhite), {}));
  tilt.children[tilt.children.length - 1].position.y = PLATE_Y;
  // centro: cassetta plexiglass, palo e sfere
  const boxB = [box(0.95, 0.03, 0.95, 0, 0.02, 0)];
  platter.add(mesh(boxB, M.black));
  const plex = mesh(
    [box(0.92, 0.4, 0.92, 0, 0.23, 0)],
    new THREE.MeshPhysicalMaterial({ color: 0xdfe6e8, roughness: 0.15, transparent: true, opacity: 0.28, depthWrite: false }),
    false,
  );
  platter.add(plex);
  const fr = [];
  for (const x of [-0.46, 0.46]) for (const z of [-0.46, 0.46]) fr.push(box(0.025, 0.42, 0.025, x, 0.22, z));
  for (const y of [0.03, 0.43])
    for (const s of [-0.46, 0.46]) fr.push(box(0.94, 0.025, 0.025, 0, y, s), box(0.025, 0.025, 0.94, s, y, 0));
  fr.push(cyl(0.055, 0.055, 0.55, 16, 0, 0.55, 0), cyl(0.1, 0.1, 0.04, 20, 0, 1.93, 0));
  platter.add(mesh(fr, M.inox));
  const ball2 = (ride.ball2 = new THREE.Group());
  platter.add(ball2);
  ball2.add(mesh([cyl(0.05, 0.05, 0.25, 16, 0, 2.05, 0)], M.inox));
  const elec = [
    box(0.3, 0.25, 0.4, -0.15, 0.15, 0.1),
    cyl(0.08, 0.08, 0.3, 12, 0.2, 0.18, -0.1),
    box(0.2, 0.15, 0.2, 0.2, 0.12, 0.25),
  ];
  platter.add(mesh(elec, M.blackMetal));
  const bracket = [];
  for (let i = 0; i < 4; i++) {
    const a = ((i * 2 + 1) * Math.PI) / 4;
    for (const s of [-0.36, 0.36]) {
      bracket.push(rbox(0.22, 0.16, 0.16, 0.02).translate(0.92, 0.07, s).rotateY(a));
      bracket.push(box(0.4, 0.06, 0.07).translate(1.2, 0.03, s).rotateY(a));
      bracket.push(
        cyl(0.045, 0.045, 0.2, 12, 0, 0, 0, Math.PI / 2)
          .translate(0.98, 0.07, s * 0.9)
          .rotateY(a),
      );
    }
    bracket.push(box(0.12, 0.05, 0.9).translate(0.86, 0.03, 0).rotateY(a));
  }
  platter.add(mesh(bracket, M.blackMetal));
  const S1 = { r: 0.62, y: 1.32 },
    S2 = { r: 0.38, y: 2.42 };
  const sg1 = new THREE.SphereGeometry(S1.r, 64, 40);
  sg1.translate(0, S1.y, 0);
  const sg2 = new THREE.SphereGeometry(S2.r, 48, 32);
  sg2.translate(0, S2.y, 0);
  platter.add(mesh(sg1, M.sphere));
  ball2.add(mesh(sg2, M.sphere2));
  for (const S of [S1, S2]) {
    const belts = [],
      scr = [];
    const g = new THREE.CylinderGeometry(S.r + 0.006, S.r + 0.006, S.r * 0.085, 72, 1, true);
    g.translate(0, S.y, 0);
    belts.push(g);
    for (let i = 0; i < 14; i++)
      for (const o of [-0.02, 0.02]) {
        const a = (i / 14) * 6.283;
        scr.push(
          cyl(0.006, 0.006, 0.006, 8, 0, 0, 0, Math.PI / 2)
            .translate(0, S.y + o * S.r * 1.2, S.r + 0.008)
            .rotateY(a),
        );
      }
    (S === S1 ? platter : ball2).add(mesh(belts, M.chrome, false), mesh(scr, M.inox, false));
  }
  const sl = [];
  const ringLeds = (S, el, n, off) => {
    for (let i = 0; i < n; i++) {
      const az = (i / n) * 6.283 + off,
        d = V(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      sl.push({
        p: d
          .clone()
          .multiplyScalar(S.r + 0.012)
          .add(V(0, S.y, 0)),
        d,
        k: S === S1 ? 1 : 0.86,
      });
    }
  };
  ringLeds(S1, 1.12, 5, 0);
  ringLeds(S1, 0.68, 8, 0.2);
  ringLeds(S1, 0.22, 9, 0);
  ringLeds(S1, -0.3, 9, 0.3);
  ringLeds(S1, -0.74, 7, 0);
  ringLeds(S1, -1.12, 4, 0.2);
  ringLeds(S2, 1.25, 3, 0);
  ringLeds(S2, 0.55, 5, 0.3);
  ringLeds(S2, -0.22, 6, 0);
  ringLeds(S2, -0.85, 5, 0.4);
  const FL = finLed(0.066, 36),
    mm = new THREE.Matrix4(),
    fins = new THREE.InstancedMesh(FL.body, M.finBlack, sl.length);
  fins.castShadow = false;
  fins.receiveShadow = true;
  fins.frustumCulled = false;
  ride.sphereLeds = ledMesh(FL.lens, sl.length);
  ride.sphereLeds.material.map = T.ledDisc;
  sl.forEach((s, i) => {
    mm.compose(s.p, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), s.d), V(s.k, s.k, s.k));
    ride.sphereLeds.setMatrixAt(i, mm);
    fins.setMatrixAt(i, mm);
  });
  platter.add(ride.sphereLeds, fins);
  ride.sphereLedInfo = sl;
  ride.ballLeds = (two) => {
    ride.sphereLeds.count = fins.count = two ? sl.length : sl.filter((q) => q.k === 1).length;
  };

  // --- bracci ---
  ride.arms = [];
  ride.rams = [];
  const armTop = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.02, -0.22);
    s.lineTo(0.25, -0.33);
    s.lineTo(3.12, -0.33);
    s.lineTo(3.12, 0.33);
    s.lineTo(0.25, 0.33);
    s.lineTo(-0.02, 0.22);
    const g = new THREE.ShapeGeometry(s);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 0.62, uv.getY(k) / 0.62);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.058, 0);
    return g;
  })();
  const armBody = [
    box(3.45, 0.36, 0.05, 1.7, -0.13, 0.315),
    box(3.45, 0.36, 0.05, 1.7, -0.13, -0.315),
    box(3.2, 0.02, 0.66, 1.55, 0.045, 0),
    box(0.06, 0.34, 0.62, 3.12, -0.14, 0),
    box(0.2, 0.3, 0.5, 0.05, -0.1, 0),
    cyl(0.34, 0.34, 0.28, 32, ARM_L, -0.02, 0),
  ];
  for (const s of [-1, 1]) armBody.push(box(0.5, 0.36, 0.05, 3.6, -0.13, s * 0.315));
  const armCap = [
    box(0.06, 0.3, 0.7, 3.86, -0.08, 0),
    box(0.5, 0.06, 0.7, 3.62, -0.22, 0),
    box(3.45, 0.015, 0.03, 1.7, 0.058, 0.325),
    box(3.45, 0.015, 0.03, 1.7, 0.058, -0.325),
  ];
  const armMot = [
    cyl(0.2, 0.2, 0.22, 24, ARM_L, -0.24, 0),
    cyl(0.17, 0.2, 0.3, 24, 3.12, -0.3, 0, 0, 0, Math.PI / 2),
    cyl(0.14, 0.14, 0.34, 20, 2.8, -0.32, 0, 0, 0, Math.PI / 2),
    box(0.5, 0.26, 0.26, 2.45, -0.32, 0),
    cyl(0.12, 0.12, 0.06, 20, 2.18, -0.32, 0, 0, 0, Math.PI / 2),
  ];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.28;
    armMot.push(cyl(0.016, 0.016, 0.04, 6, ARM_L + Math.cos(a) * 0.17, -0.36, Math.sin(a) * 0.17));
  }
  const hose = [
    tube(
      [
        [2.6, -0.2, 0.18],
        [3.0, -0.2, 0.24],
        [3.3, -0.28, 0.2],
        [3.5, -0.42, 0.06],
        [3.5, -0.36, 0],
      ],
      0.022,
      32,
      8,
    ),
    tube(
      [
        [2.3, -0.2, -0.16],
        [1.4, -0.26, -0.2],
        [1.0, -0.2, -0.12],
        [0.4, -0.15, -0.1],
      ],
      0.018,
      24,
      8,
    ),
  ];
  for (let k = 0; k < 4; k++) {
    const a = ((k * 2 + 1) * Math.PI) / 4;
    const root = new THREE.Group();
    root.position.set(Math.cos(a) * ARM_R0, -0.06, -Math.sin(a) * ARM_R0);
    root.rotation.y = a;
    platter.add(root);
    const arm = new THREE.Group();
    root.add(arm);
    arm.add(
      mesh(armTop, M.treadDark),
      mesh(
        armBody.map((g) => g.clone()),
        M.blackMetal,
      ),
      mesh(
        armCap.map((g) => g.clone()),
        M.inox,
      ),
      mesh(
        armMot.map((g) => g.clone()),
        M.blackGloss,
      ),
      mesh(
        hose.map((g) => g.clone()),
        M.sheetWhite,
        false,
      ),
    );
    // bordo rosso interno asola
    root.add(
      mesh(
        [
          box(3.1, 0.05, 0.03, 1.8, 0.02, 0.36),
          box(3.1, 0.05, 0.03, 1.8, 0.02, -0.36),
          box(0.03, 0.05, 1.0, 3.96, 0.02, 0),
          box(0.9, 0.25, 0.03, 3.55, -0.12, 0.49),
          box(0.9, 0.25, 0.03, 3.55, -0.12, -0.49),
        ],
        M.redPaint,
      ),
    );
    const cross = new THREE.Group();
    cross.position.set(ARM_L, HUB_H, 0);
    arm.add(cross);
    const cars = [],
      armN = [],
      pivs = [];
    for (let j = 0; j < 4; j++) {
      const b = (j * Math.PI) / 2;
      const an = new THREE.Group();
      an.rotation.y = b;
      cross.add(an);
      armN.push(an);
      const piv = new THREE.Group();
      piv.position.set(Math.cos(b) * CROSS_R, CAR_H, -Math.sin(b) * CROSS_R);
      piv.rotation.y = b;
      cross.add(piv);
      pivs.push(piv);
      const car = new THREE.Group();
      car.rotation.order = "YXZ";
      piv.add(car);
      const bar = new THREE.Group();
      bar.position.set(...BAR_PIVOT);
      car.add(bar);
      cars.push({ node: car, bar });
    }
    // pistone idraulico
    const ramA = mesh([cyl(0.065, 0.065, 0.62, 16, 0, 0.31, 0)], M.redPaint),
      ramB = mesh([cyl(0.035, 0.035, 0.62, 16, 0, -0.31, 0)], M.chrome);
    root.add(ramA, ramB);
    ride.rams.push({ ramA, ramB, root, arm });
    ride.arms.push({ root, arm, cross, cars, armN, pivs, dome: true, k, color: new THREE.Color(CAR_COL[ORDER[k]]) });
  }

  // --- istanze ---
  const inst = (g, m, n, shadow = true) => {
    const im = new THREE.InstancedMesh(g, m, n);
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(im);
    return im;
  };
  const cg = carGeometry(),
    xg = crossGeometry(CROSS_R);
  const carSets = [
    inst(cg.hull, M.pHull, 16),
    inst(cg.cowl, M.pCowl, 16),
    inst(cg.back, M.pBack, 16),
    inst(cg.seat, M.leather, 16),
    inst(cg.dark, M.blackMetal, 16),
    inst(cg.floor, M.treadBlack, 16, false),
    inst(cg.chrome, M.chrome, 16),
    inst(cg.rim2, M.white, 16, false),
  ];
  ride.carLens = ledMesh(cg.lens, 16);
  ride.carLens.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(ride.carLens);
  carSets.push(ride.carLens);
  const barSet = inst(cg.bar, M.chrome, 16);
  // 2 croci su 4 hanno l'attacco vecchio con cerniere e bulloni
  const xset = (X) => ({
      core: inst(X.core, M.crossPaint, 2),
      coreHub: inst(X.coreHub, M.blackMetal, 2),
      arm: inst(X.arm, M.crossPaint, 8),
      armHub: inst(X.armHub, M.blackMetal, 8),
    }),
    XA = xset(xg.A),
    XB = xset(xg.B);
  const crossSets = [inst(xg.dome, M.pDome, 4), inst(xg.fin, M.finBlack, 4, false)];
  ride.domeLens = ledMesh(xg.lens, 4);
  ride.domeLens.material.map = T.ledDisc;
  scene.add(ride.domeLens);
  crossSets.push(ride.domeLens);
  ride.arms.forEach((A, k) => {
    const c = A.color;
    for (let j = 0; j < 4; j++) for (const s of carSets.slice(0, 3)) s.setColorAt(k * 4 + j, c);
    crossSets[0].setColorAt(k, c);
    const X = k < 2 ? XB : XA;
    X.core.setColorAt(k % 2, c);
    for (let j = 0; j < 4; j++) X.arm.setColorAt((k % 2) * 4 + j, c);
  });
  ride.seats = [];
  for (let i = 0; i < 32; i++) ride.seats.push({ car: i >> 1, q: i & 1, agent: null });
  const rr = rng(11);

  /* ---------- stato e fisica ---------- */
  const st = (ride.state = {
    wp: 0,
    ws: 0,
    ap: 0,
    as: 0,
    flexP: 0,
    flexPv: 0,
    thP: 0.25,
    thS: [0.3, 1.1, 0.7, 1.9],
    lift: [0, 0],
    liftV: [0, 0],
    refP: 0,
    refS: 0,
    dir: 1,
    brakeP: false,
    brakeS: false,
    motors: false,
    liftCmd: [false, false],
    power: true,
    hold: false,
    IP: 0,
    IS: 0,
    pump: 0,
  });
  /* Ogni gondola ha la sua massa, il suo baricentro (cambia con chi ci sale e da che lato) e la sua ralla (più o meno dura, con punti duri e attrito di stacco):
     non si muovono uguali e si fermano dove la ralla vince sulla pendenza, quindi la posizione finale dipende da velocità, frenata e peso. */
  const ME = 185,
    G0 = 9.81,
    RN = (a, b) => a + rr() * (b - a);
  const cars = [];
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 4; j++)
      cars.push({
        k,
        j,
        g: Math.random() * 6.28,
        w: 0,
        p1: null,
        p2: null,
        acc: V(0, 9.8, 0),
        m: ME,
        I: 78,
        cb: 0.15,
        cs: 0,
        ks: 0,
        n: 0,
        e0: RN(0.13, 0.19),
        off: RN(-0.05, 0.05),
        mu: RN(0.008, 0.022),
        st: RN(1.2, 1.75),
        visc: RN(3, 9),
        h1: RN(0, 6.28),
        h2: RN(0, 6.28),
        d1: RN(0.12, 0.35),
        d2: RN(0.05, 0.2),
        sl: 0,
        slv: 0,
        lx: 0,
        lxv: 0,
        lz: 0,
        lzv: 0,
        air: RN(1.2, 2.2),
      });
  // croci: ogni motore ha il suo scorrimento, la sua inerzia e il suo freno
  const cr = [];
  for (let k = 0; k < 4; k++)
    cr.push({
      w: 0,
      a: 0,
      x: 0,
      v: 0,
      sag: 0,
      sagv: 0,
      slip: RN(0.972, 1.022),
      coast: RN(0.8, 1.25),
      brk: RN(0.82, 1.2),
      kg: 0,
      un: 0,
    });
  ride.cars = cars;
  ride.crosses = cr;
  ride.bar = new Float32Array(16);
  ride.barOpen = new Float32Array(16); // da spenta le sicure sono chiuse
  ride.reset = () => {
    st.wp = st.ws = st.ap = st.as = st.flexP = st.flexPv = 0;
    cr.forEach((q) => {
      q.w = q.a = q.x = q.v = q.sag = q.sagv = 0;
    });
    cars.forEach((c) => {
      c.w = 0;
      c.sl = c.slv = c.lx = c.lxv = c.lz = c.lzv = 0;
      c.p1 = c.p2 = null;
      c.g = Math.random() * 6.28;
    });
  };
  const RPM = Math.PI / 30,
    er = V(0, 0, 0),
    et = V(0, 0, 0),
    xx = V(0, 0, 0),
    nn = V(0, 0, 0),
    pos = V(0, 0, 0),
    gv = V(0, 0, 0),
    acc = V(0, 0, 0),
    rh = V(0, 0, 0),
    sv = V(0, 0, 0),
    tmp = V(0, 0, 0);
  // gravità nel riferimento inclinato: R(-tilt) applicato a (0,-g,0)
  gv.set(0, -G0, 0).applyAxisAngle(V(1, 0, 0), -TILT);
  const DT = 1 / 240;
  let accT = 0,
    paxKg = 0;
  const kgOf = (a) => a.kg || (a.kg = a.v === 5 ? 30 + Math.random() * 14 : (a.v & 1 ? 48 : 60) + Math.random() * 34);
  // massa, baricentro e inerzia di ogni gondola da chi c'è seduto
  function loads() {
    paxKg = 0;
    for (const q of cr) q.kg = 0;
    for (let i = 0; i < 16; i++) {
      const c = cars[i];
      let m = ME,
        zb = ME * c.e0,
        xs = ME * c.off,
        I = ME * 0.4,
        n = 0,
        ks = 0;
      for (let q = 0; q < 2; q++) {
        const a = ride.seats[i * 2 + q].agent;
        if (!a || a.state !== "seduto") continue;
        const kg = kgOf(a),
          x = q ? 0.27 : -0.27;
        n++;
        m += kg;
        zb += kg * 0.37;
        xs += kg * x;
        I += kg * (0.37 * 0.37 + x * x + 0.09);
        ks += kg;
      }
      I += 4;
      c.cb = zb / m;
      c.cs = xs / m;
      c.I = I;
      c.ks = ks;
      // chi sale o scende fa dondolare la gondola
      if (n !== c.n) {
        const d = n > c.n ? 1 : -1;
        c.w += (Math.random() - 0.5) * 0.5;
        c.lzv += (xs > 0 ? -1 : 1) * d * 0.1;
        c.lxv -= 0.07 * d;
        c.n = n;
      }
      c.m = m;
      paxKg += ks;
      cr[i >> 2].kg += m;
    }
  }
  // rampa dell'inverter: accelerazione che cresce e cala gradualmente; in folle e col freno l'arresto è più secco
  function drive(o, w, a, tgt, up, down, k, jerk, dt) {
    const d = tgt - o[w],
      slow = Math.abs(tgt) < Math.abs(o[w]) || o[w] * tgt < 0,
      lim = slow ? down : up,
      want = clamp(d * k, -lim, lim);
    o[a] += clamp(want - o[a], -jerk * dt, jerk * dt);
    const n = o[w] + o[a] * dt;
    if ((tgt - n) * d <= 0 || Math.abs(d) < 0.0006) {
      o[w] = tgt;
      o[a] = 0;
    } else o[w] = n;
  }
  function step(dt) {
    const run = st.power && st.motors && !st.hold,
      mass = 1 + paxKg / 9000;
    const tp = run ? st.refP * RPM : 0,
      ts = run ? -st.refS * RPM * st.dir : 0,
      onP = run && st.refP > 0,
      onS = run && st.refS > 0;
    const w0 = st.wp,
      v0 = st.flexPv;
    if (st.brakeP) drive(st, "wp", "ap", 0, 0.6, 0.6 / mass, 14, 2.4, dt);
    else if (onP) drive(st, "wp", "ap", tp, 0.2 / mass, 0.18, 1.6, 0.22, dt);
    else drive(st, "wp", "ap", 0, 0.1, (0.085 + 0.03 * Math.abs(st.wp)) / mass, 5, 0.5, dt);
    const ap0 = (st.wp - w0) / dt;
    let ms = 0;
    // gioco e molleggio della trasmissione: quando strappa o frena il piatto ha un piccolo rimbalzo
    st.flexPv += (-82 * st.flexP - 3.4 * st.flexPv - ap0) * dt;
    st.flexP += st.flexPv * dt;
    const ap = ap0 + (st.flexPv - v0) / dt;
    for (let k = 0; k < 4; k++) {
      const q = cr[k],
        load = q.kg / 1300,
        qv = q.v,
        qw = q.w;
      if (st.brakeS) drive(q, "w", "a", 0, 1.3, (1.25 * q.brk) / load, 10, 3.2, dt);
      else if (onS) drive(q, "w", "a", ts * (q.slip - 0.012 * (load - 0.6)), 0.52 / load, 0.36, 2.2, 1.0, dt);
      else drive(q, "w", "a", 0, 0.2, ((0.15 + 0.06 * Math.abs(q.w)) * q.coast) / load, 6, 1.2, dt);
      const a0 = (q.w - qw) / dt;
      q.v += (-190 * q.x - 5 * q.v - a0) * dt;
      q.x += q.v * dt;
      q.at = a0 + (q.v - qv) / dt;
      ms += q.w / 4;
    }
    st.as = (ms - st.ws) / dt;
    st.ws = ms;
    const blk = st.brakeP && onP ? 60 : 0;
    st.IP +=
      ((run ? Math.sign(st.wp || 1) * (Math.abs(st.wp) * 22 + (st.refP > 0 ? 8 : 0)) + ap0 * 420 * mass + blk : ap0 * 60) -
        st.IP) *
      dt *
      6;
    st.IS +=
      ((run ? Math.sign(st.ws || 1) * (Math.abs(st.ws) * 14 + (st.refS > 0 ? 6 : 0)) + st.as * 120 : st.as * 40) - st.IS) *
      dt *
      6;
    st.thP += st.wp * dt;
    // sollevamento: due coppie, leggermente sfasate
    st.pump = 0;
    for (let i = 0; i < 2; i++) {
      // i=0: verde+giallo  i=1: blu+rosso (croci opposte)
      const up = st.liftCmd[i] && st.power,
        tgt = up ? LIFT_MAX : 0;
      const d = tgt - st.lift[i],
        vmax = up ? 0.058 : 0.066;
      const vt = Math.abs(d) < 1e-4 ? 0 : Math.sign(d) * Math.min(vmax, Math.sqrt(Math.abs(d) * 0.12) + 0.003);
      st.liftV[i] += clamp(vt - st.liftV[i], -0.16 * dt, 0.16 * dt);
      st.lift[i] = clamp(st.lift[i] + st.liftV[i] * dt, 0, LIFT_MAX);
      if (Math.abs(st.liftV[i]) > 0.004) st.pump = Math.max(st.pump, up ? 1 : 0.45);
    }
    for (let c = 0; c < 16; c++) ride.bar[c] += clamp(ride.barOpen[c] - ride.bar[c], -dt * 3.2, dt * 2.2);
    for (let k = 0; k < 4; k++) {
      const q = cr[k];
      st.thS[k] += q.w * dt;
      const Lf = st.lift[k & 1],
        cl = Math.cos(Lf),
        sl = Math.sin(Lf),
        A = ((k * 2 + 1) * Math.PI) / 4 + st.thP + st.flexP,
        cA = Math.cos(A),
        sA = Math.sin(A),
        wx = q.w + q.v,
        ax = q.at;
      let un = 0;
      er.set(cA, 0, -sA);
      et.set(-sA, 0, -cA);
      xx.copy(er).multiplyScalar(cl);
      xx.y += sl;
      nn.copy(er).multiplyScalar(-sl);
      nn.y += cl;
      for (let j = 0; j < 4; j++) {
        const c = cars[k * 4 + j],
          B = st.thS[k] + q.x + (j * Math.PI) / 2,
          cB = Math.cos(B);
        pos
          .copy(er)
          .multiplyScalar(ARM_R0)
          .addScaledVector(xx, ARM_L)
          .addScaledVector(nn, HUB_H + CAR_H)
          .addScaledVector(xx, CROSS_R * cB)
          .addScaledVector(et, CROSS_R * Math.sin(B));
        un += c.m * cB;
        if (!c.p1) {
          c.p1 = pos.clone();
          c.p2 = pos.clone();
        }
        acc
          .copy(pos)
          .addScaledVector(c.p1, -2)
          .add(c.p2)
          .divideScalar(dt * dt);
        c.p2.copy(c.p1);
        c.p1.copy(pos);
        if (acc.lengthSq() > 2500) acc.setLength(50);
        tmp.copy(gv).sub(acc);
        c.acc.lerp(tmp, 0.2);
        // assi della gondola: rh = verso lo schienale, sv = di lato (+x)
        const sg = Math.sin(c.g),
          cg = Math.cos(c.g);
        rh.copy(xx).multiplyScalar(-sg).addScaledVector(et, cg);
        sv.copy(xx).multiplyScalar(cg).addScaledVector(et, sg);
        const fr = tmp.dot(rh),
          fs = tmp.dot(sv),
          fn = tmp.dot(nn),
          wa = c.w + st.wp * cl;
        // i passeggeri scivolano di lato sul sedile e tornano
        if (c.ks > 0) {
          c.slv += (clamp(fs, -14, 14) * 0.55 - 34 * c.sl - 5.5 * c.slv) * dt;
          c.sl = clamp(c.sl + c.slv * dt, -0.11, 0.11);
        } else c.sl = c.slv = 0;
        const cs = c.cs + (c.sl * c.ks) / c.m,
          cb = c.cb;
        // momento della forza apparente sul baricentro, più effetto centrifugo interno nullo sull'asse
        let T = c.m * rh.copy(rh).multiplyScalar(cb).addScaledVector(sv, cs).cross(tmp).dot(nn);
        T -= c.air * wa * Math.abs(wa);
        const rel = c.w - wx,
          thr = c.g - B,
          N = c.m * Math.sqrt(fn * fn + 0.35 * (fr * fr + fs * fs));
        const Tk = c.mu * N * 0.62 * (1 + c.d1 * Math.sin(2 * thr + c.h1) + c.d2 * Math.sin(5 * thr + c.h2)),
          alF = T / c.I - ap * cl;
        if (Math.abs(rel) < 0.012 && Math.abs(c.I * (ax - alF)) < Tk * c.st)
          c.w = wx + ax * dt; // ferma sulla ralla (attrito di stacco)
        else {
          const sb = 1 + (c.st - 1) * Math.exp(-rel * rel * 90),
            f = ((Tk * sb) / c.I) * dt;
          let w = c.w + (alF - (c.visc * rel) / c.I) * dt,
            r1 = w - (wx + ax * dt);
          r1 = Math.abs(r1) <= f ? 0 : r1 - Math.sign(r1) * f;
          c.w = wx + ax * dt + clamp(r1, -9, 9);
        }
        c.g += c.w * dt;
        // dondolio della scocca sul perno
        c.lzv += (-(c.lz + fs * 0.0022) * 210 - 3.6 * c.lzv) * dt;
        c.lz += c.lzv * dt;
        c.lxv += (-(c.lx + fr * 0.0018) * 240 - 4 * c.lxv) * dt;
        c.lx += c.lxv * dt;
      }
      q.sagv += (-(q.sag + (un * CROSS_R * G0) / 3.2e5) * 330 - 5 * q.sagv - st.liftV[k & 1] * 0) * dt;
      q.sag += q.sagv * dt;
    }
  }
  const m4 = new THREE.Matrix4(),
    off = new THREE.Matrix4(),
    Z = new THREE.Matrix4().makeScale(0, 0, 0);
  ride.sync = (time, instOnly) => {
    if (!ride.asm && !instOnly) {
      platter.rotation.y = st.thP + st.flexP;
      ride.arms.forEach((A, k) => {
        A.arm.rotation.z = st.lift[k & 1] + cr[k].sag;
        A.cross.rotation.y = st.thS[k] + cr[k].x;
        A.cars.forEach((c, j) => {
          const pc = cars[k * 4 + j];
          c.node.rotation.set(pc.lx, pc.g - st.thS[k] - cr[k].x - (j * Math.PI) / 2, pc.lz);
          c.bar.rotation.x = -ride.bar[k * 4 + j] * BAR_OPEN;
        });
      });
    }
    if (!instOnly)
      ride.rams.forEach(({ ramA, ramB, arm }, k) => {
        const Lf = st.lift[k & 1],
          a = [0.75, -0.62],
          bx = 2.0 * Math.cos(Lf) + 0.3 * Math.sin(Lf),
          by = 2.0 * Math.sin(Lf) - 0.3 * Math.cos(Lf);
        const ang = Math.atan2(by - a[1], bx - a[0]) - Math.PI / 2;
        ramA.position.set(a[0], a[1], 0);
        ramA.rotation.z = ang;
        ramB.position.set(bx, by, 0);
        ramB.rotation.z = ang;
      });
    ride.group.updateMatrixWorld(true);
    if (ride.asm || instOnly) ride.arms.forEach((A) => [...A.armN, ...A.pivs].forEach((n) => n.updateWorldMatrix(true, true)));
    ride.arms.forEach((A, k) => {
      crossSets.forEach((s) => s.setMatrixAt(k, A.dome ? A.cross.matrixWorld : Z));
      const X = k < 2 ? XB : XA;
      X.core.setMatrixAt(k % 2, A.cross.matrixWorld);
      X.coreHub.setMatrixAt(k % 2, A.cross.matrixWorld);
      A.armN.forEach((n, j) => {
        X.arm.setMatrixAt((k % 2) * 4 + j, n.matrixWorld);
        X.armHub.setMatrixAt((k % 2) * 4 + j, n.matrixWorld);
      });
      A.cars.forEach((c, j) => {
        const i = k * 4 + j;
        carSets.forEach((s) => s.setMatrixAt(i, c.node.matrixWorld));
        barSet.setMatrixAt(i, c.bar.matrixWorld);
      });
    });
    for (const s of [...carSets, barSet, ...crossSets, ...Object.values(XA), ...Object.values(XB)])
      s.instanceMatrix.needsUpdate = true;
  };
  // giostra dell'altro giocatore (copia via rete): i pezzi arrivano gia' messi, qui si ricalcolano solo gondole/croci/bracci disegnati in serie (sono in coordinate del mondo)
  ride.instSets = () => [...carSets, barSet, ...crossSets, ...Object.values(XA), ...Object.values(XB)];
  // giostra messa dentro un gruppo spostato (giostra del fratello in piazza): le matrici sono gia' nel mondo, il pezzo non deve spostarle di nuovo
  ride.instLocal = () => {
    for (const s of ride.instSets()) {
      const p = s.parent;
      if (!p) continue;
      p.updateWorldMatrix(true, false);
      s.matrixAutoUpdate = false;
      s.matrix.copy(p.matrixWorld).invert();
      s.matrixWorldNeedsUpdate = true;
    }
  };
  ride.syncRemote = (time) => {
    for (const s of ride.instSets())
      if (s.parent === scene) {
        s.position.set(0, 0, 0);
        s.quaternion.identity();
        s.scale.set(1, 1, 1);
      }
    ride.sync(time, true);
  };
  ride.update = (dt, time) => {
    if (ride.asm) {
      ride.still = true;
      ride.sync(time);
      return;
    }
    loads();
    accT += Math.min(dt, 0.1);
    while (accT >= DT) {
      step(DT);
      accT -= DT;
    }
    // salita/discesa passeggeri
    const still =
      Math.abs(st.wp) < 0.02 &&
      Math.abs(st.ws) < 0.03 &&
      cr.every((q) => Math.abs(q.w) < 0.03) &&
      st.lift[0] < 0.02 &&
      st.lift[1] < 0.02;
    ride.still = still;
    ride.sync(time);
  };
  // gioco in due: l'host manda lo stato, l'ospite lo copia
  {
    const r3 = (v) => Math.round(v * 1000) / 1000,
      cp = (o) => {
        const q = {};
        for (const k in o) {
          const v = o[k];
          q[k] =
            typeof v === "number"
              ? r3(v)
              : Array.isArray(v) || ArrayBuffer.isView(v)
                ? Array.from(v, (x) => (typeof x === "number" ? r3(x) : x))
                : v;
        }
        return q;
      },
      put2 = (o, q) => {
        for (const k in q) {
          const v = q[k];
          if (Array.isArray(v) && (Array.isArray(o[k]) || ArrayBuffer.isView(o[k])))
            v.forEach((x, i) => {
              o[k][i] = x;
            });
          else o[k] = v;
        }
      };
    ride.netGet = () => ({
      st: cp(st),
      cr: cr.map((q) => [r3(q.w), r3(q.a), r3(q.x), r3(q.v)]),
      bar: Array.from(ride.barOpen, r3),
    });
    ride.netSet = (o) => {
      put2(st, o.st);
      o.cr.forEach((a, i) => {
        Object.assign(cr[i], { w: a[0], a: a[1], x: a[2], v: a[3] });
      });
      o.bar.forEach((v, i) => {
        ride.barOpen[i] = v;
      });
    };
  }
  ride.carNode = (i) => ride.arms[i >> 2].cars[i & 3].node;
  // posto a sedere nel mondo (bacino del passeggero)
  ride.seatLocal = (q) => V(q ? 0.27 : -0.27, 0.575, -0.36);
  ride.paxCount = () => ride.seats.reduce((a, s) => a + (s.agent && s.agent.state === "seduto" ? 1 : 0), 0);
  loads();
  for (let i = 0; i < 240; i++) step(DT);
  return ride;
}
