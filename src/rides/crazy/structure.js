import * as THREE from "three";
import { V, box, cyl, rbox, beam, rod, tube, merge, mesh, xf, lerp, rng, ledMesh, phys, std } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { TILT, YC, PLATE_Y, RP } from "./ride.js";
import { has, SITE } from "../../engine/site.js";

export const DECK_Y = 0.73,
  R_IN = 7.37,
  XL = -7.85,
  XR = 7.85,
  ZF = 11.15;
// le casse (Crazy Dance e Free Style) stanno nel motore: le usano piu' giostre e le luci comuni
import { BOOTH, BOOTH_FS } from "../../engine/booths.js";
export { BOOTH, BOOTH_FS };
// quadro bianco dei fili in cassa: sulla parete di sinistra (z = -1.4), girato verso l'interno (vedi booth.js)
export const CAB_Q = { x: 0.35, z: -1.31 };
export const XE = -10.55,
  ZB = BOOTH.z + 1.46; // pedana prolungata davanti allo sportello della cassa
const ct = Math.cos(TILT),
  sn = Math.sin(TILT);
// punto del piano inclinato -> mondo
export const tp = (x, y, z) => V(x, YC + y * ct - z * sn, y * sn + z * ct);
const ZT = (YC - DECK_Y) / sn,
  ZC = ZT * ct; // linea dove il piano inclinato incontra la pedana piana
const ZCASSA = 7.25; // fine della cassa: da qui 3 ringhiere e poi la pedana si stringe
// contorno esterno (x, z sul piano inclinato): larga fino a 3 ringhiere dopo la cassa, poi stretta attorno al piatto
// visto dall'alto: davanti stretta e dritta, dopo la cassa 3 ringhiere ad angolo (si apre di 1 m), poi finisce di colpo e resta l'anello stretto dietro
const ZS = ZCASSA / ct,
  JP = [
    [7.85, ZS],
    [8.8, 4.4],
    [9.1, 1.4],
    [8.85, -1.55],
  ]; // i 4 spigoli delle 3 ringhiere
export const OUT = [
  JP[3],
  JP[2],
  JP[1],
  [XR, ZS],
  [XR, ZT],
  [XL, ZT],
  [XL, ZS],
  ...[1, 2, 3].map((k) => [-JP[k][0], JP[k][1]]),
  [-8.05, -1.6],
  [-6.82, -4.565],
  [-4.565, -6.82],
  [-1.6, -8.05],
  [1.6, -8.05],
  [4.565, -6.82],
  [6.82, -4.565],
  [8.05, -1.6],
];
// 11 sezioni grandi (la prima, in mezzo, si aggancia alla guida coi catarifrangenti; poi 5 a destra e 5 a sinistra) (con i telai a terra) dove la pedana e' larga; dietro, dove si restringe, 7 piccole sezioni sui cavalletti a traliccio
const RAD = Math.PI / 180,
  AW0 = -9.94 * RAD,
  AW1 = 189.94 * RAD,
  AWS = (AW1 - AW0) / 11,
  AB = [189.94, 213.8, 236.2, 258.8, 281.2, 303.8, 326.2, 350.06].map((a) => a * RAD);
export const secTag = (x, zt) => {
  let a = Math.atan2(zt, x);
  if (a < AW0) a += Math.PI * 2;
  if (a <= AW1) return "deck" + Math.min(10, Math.floor((a - AW0) / AWS));
  for (let k = 0; k < 7; k++) if (a <= AB[k + 1]) return "ext" + k;
  return "deck0";
};
export const deckX = (z, r) => {
  let x = XR;
  for (let k = 0; k < 3; k++)
    if (z <= JP[k][1] && z > JP[k + 1][1]) x = lerp(JP[k][0], JP[k + 1][0], (JP[k][1] - z) / (JP[k][1] - JP[k + 1][1]));
  if (z <= JP[3][1]) x = JP[3][0];
  return r ? x : -x;
};
export function outR(a) {
  const dx = Math.cos(a),
    dz = Math.sin(a);
  let best = 0;
  for (let i = 0; i < OUT.length; i++) {
    const A = OUT[i],
      B = OUT[(i + 1) % OUT.length],
      ex = B[0] - A[0],
      ez = B[1] - A[1],
      d = dx * ez - dz * ex;
    if (Math.abs(d) < 1e-9) continue;
    const t = (A[0] * ez - A[1] * ex) / d,
      u = (A[0] * dz - A[1] * dx) / d;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
  }
  return best;
}
const onDeck = (x, zt) => {
  const r = Math.hypot(x, zt);
  return r < outR(Math.atan2(zt, x)) - 0.02;
};
export const planeY = (z) => YC - (z / ct) * sn;

export const WID = 0.72,
  EXT = 1.6,
  DG = 0,
  KPZ = -7.2 - DG,
  DR = 0.93; // DR: il rimorchio dietro arriva 2 cm prima del bordo del piatto // DG: piano ribassato allungato (il piatto sta tutto dentro), KPZ: perno della motrice // rimorchio piu' largo (le curve stanno accanto al piatto) e piu' lungo (arriva dove finisce il piatto) // il rimorchio e' piu' largo: il piatto chiuso non deve sporgere
export function buildStructure(scene) {
  // ogni pezzo porta l'etichetta (t) del gruppo di montaggio a cui appartiene
  let tag = "rig",
    WIDE = 0;
  const wid = (q) => {
    const P = q.attributes && q.attributes.position;
    if (!P) return;
    const soft = /^(cab|terra)/.test(tag);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        ax = Math.abs(x);
      if (ax <= 0.8) continue;
      const d = ax < 1.9 || !soft ? WID : ax < 3 ? (WID * (3 - ax)) / 1.1 : 0;
      if (d) P.setX(i, x + Math.sign(x) * d);
    }
    if (!soft && tag === "rig") {
      let z0 = 1e9;
      for (let i = 0; i < P.count; i++) z0 = Math.min(z0, P.getZ(i));
      if (z0 > 6.0) q.userData.t = "coda";
    }
    P.needsUpdate = true;
    q.boundingBox = q.boundingSphere = null;
  };
  const TL = () => {
    const a = [];
    a.push = (...l) => {
      for (const q of l) {
        (q.userData || (q.userData = {})).t = tag;
        if (WIDE) wid(q);
        Array.prototype.push.call(a, q);
      }
      return a.length;
    };
    return a;
  };
  const S = { poles: [], led: {}, col: [], controls: [], rec: [], subs: [], highs: [] };
  S.col.push = (...l) => {
    for (const c of l) {
      c.t = tag;
      Array.prototype.push.call(S.col, c);
    }
  };
  const g = new THREE.Group();
  scene.add(g);
  const tilt = new THREE.Group();
  tilt.position.y = YC;
  tilt.rotation.x = TILT;
  g.add(tilt);
  const rigX = (S.rigX = new THREE.Group());
  g.add(rigX);
  const mk = (list, mat, parent = g, shadow = true) => {
    const m = mesh(list, mat, shadow);
    parent.add(m);
    S.rec.push({ list, mat, parent, shadow, m });
    return m;
  };
  const galv = TL(),
    galvT = TL(),
    alu = TL(),
    inox = TL(),
    wood = TL(),
    treadT = TL(),
    treadW = TL(),
    conc = TL();
  S.un = TL();

  // ---- pedana inclinata: 12 sezioni fra il piatto e il contorno ----
  const angs = OUT.map(([x, z]) => (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2));
  // cavalletto a traliccio: montanti sui travetti, montanti inclinati, corrente a mezz'altezza, ventaglio di tondini sotto, tirante basso
  function lattice(p, q, open) {
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    if (L < 0.25) return;
    const B = 0.15,
      at = (t, y) => [lerp(p.x, q.x, t), y, lerp(p.z, q.z, t)],
      ft = (c) =>
        Math.abs(c.x) < 1.3 + WID + 0.2 && c.z > -9.6 - DG && c.z < -3.0
          ? { x: (c.x < 0 ? -1 : 1) * (1.3 + WID + 0.2), z: c.z }
          : c,
      fp = ft(p),
      fq = ft(q),
      atF = (t, y) => [lerp(fp.x, fq.x, t), y, lerp(fp.z, fq.z, t)],
      yt = (t) => lerp(p.y, q.y, t),
      an = Math.atan2(-(q.z - p.z), q.x - p.x),
      tall = Math.min(p.y, q.y) > 1.6,
      R = (t) => (tall ? 1.12 : yt(t) - 0.03),
      e = Math.min(0.45, (tall ? 0.62 : 0.3) / L);
    galv.push(beam(atF(0, B), at(0, yt(0)), 0.07), beam(atF(1, B), at(1, yt(1)), 0.07));
    if (tall)
      galv.push(
        beam(atF(0.012, B + 0.1), at(e, yt(e) - 0.02), 0.05),
        beam(atF(0.988, B + 0.1), at(1 - e, yt(1 - e) - 0.02), 0.05),
      );
    const r1 = Math.hypot(p.x, p.z) || 1;
    for (const [t, c] of [
      [0, p],
      [1, q],
    ]) {
      const r2 = Math.hypot(c.x, c.z) || 1;
      galv.push(rod(at(t, yt(t) - 0.06), [c.x - (c.x / r2) * 0.62, yt(t) - 0.55, c.z - (c.z / r2) * 0.62], 0.014));
    }
    if (open) {
      galv.push(beam(at(0, yt(0) - 0.5), at(1, yt(1) - 0.5), 0.05));
    } else {
      galv.push(beam(at(0, R(0)), at(1, R(1)), 0.05, 0.05), rod(atF(0, B + 0.06), atF(1, B + 0.06), 0.012));
      if (!tall) galv.push(beam(atF(0, B + 0.02), at(e, R(e)), 0.045), beam(atF(1, B + 0.02), at(1 - e, R(1 - e)), 0.045));
      if (L > 1) galv.push(beam(atF(0.5, B + 0.06), at(0.5, R(0.5)), 0.035));
      const n = L > 1 ? 6 : 3;
      for (let k = 1; k <= n; k++) {
        const t = 0.04 + (0.47 * k) / (n + 0.3);
        galv.push(
          rod(atF(0, B + 0.04), at(t, R(t) - 0.02), 0.0075, 5),
          rod(atF(1, B + 0.04), at(1 - t, R(1 - t) - 0.02), 0.0075, 5),
        );
      }
    }
    for (const t of [0, 1]) {
      const a = atF(t, 0);
      wood.push(
        rbox(0.58, 0.07, 0.19, 0.008, a[0], 0.035, a[2], 0, an + t * 0.12),
        rbox(0.54, 0.07, 0.18, 0.008, a[0] + 0.02, 0.108, a[2], 0, an - 0.06),
      );
    }
  }
  const secs = [];
  for (let j = 0; j < 11; j++) secs.push([AW0 + j * AWS, AW0 + (j + 1) * AWS, j, 0]);
  for (let k = 0; k < 7; k++) secs.push([AB[k], AB[k + 1], k, 1]);
  for (const [a0, a1, j, small] of secs) {
    const s = new THREE.Shape(),
      g0 = 0.0005,
      mids = [];
    OUT.forEach((p, i) => {
      for (const k of [-1, 0, 1]) {
        const a = angs[i] + k * Math.PI * 2;
        if (a > a0 + 0.004 && a < a1 - 0.004) mids.push(a);
      }
    });
    mids.sort((a, b) => a - b);
    const ray = (a, gap) => {
        const r = outR(a) - gap;
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
      e0 = a0 + (small ? 0.0012 : 0.0004),
      e1 = a1 - (small ? 0.0012 : 0.0004);
    s.moveTo(Math.cos(a0 + g0) * R_IN, Math.sin(a0 + g0) * R_IN);
    for (const a of [e0, ...mids, e1]) s.lineTo(...ray(a, 0));
    for (let k = 0; k <= 8; k++) {
      const a = lerp(a1 - g0, a0 + g0, k / 8);
      s.lineTo(Math.cos(a) * R_IN, Math.sin(a) * R_IN);
    }
    const q = new THREE.ShapeGeometry(s, 1),
      p = q.attributes.position,
      uv = q.attributes.uv,
      am = -(a0 + a1) / 2;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        y = p.getY(k);
      uv.setXY(k, (x * Math.cos(am) - y * Math.sin(am)) / 0.62, (x * Math.sin(am) + y * Math.cos(am)) / 0.62);
    }
    const uq = q.clone();
    uq.rotateX(Math.PI / 2);
    uq.translate(0, -0.035, 0);
    tag = (small ? "ext" : "deck") + j;
    S.un.push(uq);
    q.rotateX(Math.PI / 2);
    const ix = q.index.array;
    for (let k = 0; k < ix.length; k += 3) {
      const t = ix[k];
      ix[k] = ix[k + 1];
      ix[k + 1] = t;
    }
    q.computeVertexNormals();
    treadT.push(q);
    // telaio della pedana: longheroni, traverse e bordo
    if (!small) tag = "rise" + j;
    const A = ray(e0, 0.03),
      B = ray(e1, 0.03),
      I0 = [Math.cos(a0) * R_IN, Math.sin(a0) * R_IN],
      I1 = [Math.cos(a1) * R_IN, Math.sin(a1) * R_IN],
      P = (q2, y = -0.09) => [q2[0], y, q2[1]],
      edge = [A, ...mids.map((a) => ray(a, 0.03)), B];
    galvT.push(beam(P(I0), P(I1), 0.05, 0.14), beam(P(A), P(I0), 0.06, 0.14), beam(P(B), P(I1), 0.06, 0.14));
    for (let k = 0; k < edge.length - 1; k++) galvT.push(beam(P(edge[k]), P(edge[k + 1]), 0.06, 0.16));
    for (const t of [0.33, 0.66]) {
      const al = lerp(a0, a1, t);
      galvT.push(beam(P(ray(al, 0.05), -0.07), P([Math.cos(al) * R_IN, Math.sin(al) * R_IN], -0.07), 0.04, 0.08));
    }
    if (small) {
      tag = "exts" + j;
      const top = [e0, ...mids.filter((a) => a - a0 > 0.06 && a1 - a > 0.06), e1].map((a) => {
        const c = ray(a, 0.09);
        return tp(c[0], -0.16, c[1]);
      });
      for (let k = 0; k < top.length - 1; k++) {
        const mx = Math.abs(top[k].x + top[k + 1].x) / 2,
          mz = (top[k].z + top[k + 1].z) / 2;
        lattice(top[k], top[k + 1], mx < 0.4 && mz < 0);
      }
      continue;
    }
    const w = outR((a0 + a1) / 2) - R_IN;
    if (w > 1.2)
      for (const t of w > 2.4 ? [0.25, 0.5, 0.75] : [0.33, 0.66])
        galvT.push(
          beam(
            P([lerp(I0[0], A[0], t), lerp(I0[1], A[1], t)], -0.06),
            P([lerp(I1[0], B[0], t), lerp(I1[1], B[1], t)], -0.06),
            0.035,
            0.06,
          ),
        );
    // gambe con crociere, dal telaio a terra fino alla pedana
    const corner = (a) => {
        const c = ray(a, 0.12);
        return tp(c[0], -0.15, c[1]);
      },
      inner = (a) => tp(Math.cos(a) * (R_IN + 0.15), -0.15, Math.sin(a) * (R_IN + 0.15)),
      po = corner(e0),
      pi = inner(a0),
      po2 = corner(e1);
    const leg = (t) => {
      if (t.y > 0.42) galv.push(beam([t.x, 0.35, t.z], t, 0.075));
    };
    leg(po);
    leg(pi);
    for (const m of mids) leg(corner(m));
    if (j === 10) {
      leg(po2);
      leg(inner(a1));
    }
    for (const [u, v] of j === 10
      ? [
          [po, pi],
          [po2, inner(a1)],
        ]
      : [[po, pi]]) {
      galv.push(beam([u.x, 0.46, u.z], [v.x, 0.46, v.z], 0.05), rod([u.x, 0.46, u.z], v, 0.017), rod([v.x, 0.46, v.z], u, 0.017));
    }
    {
      const C = [po, ...mids.map(corner), po2];
      for (let k = 0; k < C.length - 1; k++)
        if (C[k].y > 1.0 && C[k + 1].y > 1.0)
          galv.push(rod([C[k].x, 0.46, C[k].z], C[k + 1], 0.017), rod([C[k + 1].x, 0.46, C[k + 1].z], C[k], 0.017));
    }
    // telaio a terra: grande, comprende tutta la sezione fino al bordo della pedana, su blocchi e martinetti a vite
    tag = "base" + j;
    {
      const ri = 6.85,
        y = 0.3,
        N = (a, r) => [Math.cos(a) * r, y, Math.sin(a) * r],
        Wd = (a, g) => {
          const c = ray(a, g),
            t = tp(c[0], -0.15, c[1]);
          return [t.x, y, t.z];
        },
        In = (a) => {
          const t = tp(Math.cos(a) * (R_IN + 0.15), -0.15, Math.sin(a) * (R_IN + 0.15));
          return [t.x, y, t.z];
        },
        n0 = In(a0 + 0.006),
        n1 = In(a1 - 0.006),
        /* il telaio a terra va da sotto le gambe interne a sotto quelle esterne: largo quanto la pedana */ O = [
          Wd(e0 + 0.004, 0.12),
          ...mids.map((m) => Wd(m, 0.12)),
          Wd(e1 - 0.004, 0.12),
        ],
        o0 = O[0],
        o1 = O[O.length - 1];
      galv.push(beam(n0, n1, 0.08, 0.1), beam(n0, o0, 0.07, 0.1), beam(n1, o1, 0.07, 0.1));
      /* niente X di tondini dentro al telaio */ for (let k = 0; k < O.length - 1; k++)
        galv.push(beam(O[k], O[k + 1], 0.08, 0.1));
      if (w > 1.2)
        galv.push(
          beam(
            [lerp(n0[0], o0[0], 0.5), y, lerp(n0[2], o0[2], 0.5)],
            [lerp(n1[0], o1[0], 0.5), y, lerp(n1[2], o1[2], 0.5)],
            0.06,
            0.08,
          ),
        );
      for (const t of [0.1, 0.9])
        galv.push(xf(box(0.12, 0.02, 0.06), lerp(n0[0], o0[0], t), y + 0.06, lerp(n0[2], o0[2], t), 0, -a0));
      const jack = (x, z, k) => {
        inox.push(
          cyl(0.026, 0.026, 0.34, 12, x, 0.34, z),
          cyl(0.052, 0.052, 0.06, 6, x, 0.46, z),
          cyl(0.07, 0.07, 0.02, 16, x, 0.2, z),
        );
        conc.push(rbox(0.46, 0.13, 0.28, 0.012, x, 0.065, z, 0, -a0 + k * 0.3));
        wood.push(rbox(0.34, 0.05, 0.23, 0.008, x, 0.155, z, 0, -a0 + 0.25));
      };
      jack(n0[0], n0[2], 1);
      jack(o0[0], o0[2], 0);
      for (let k = 1; k < O.length - 1; k++) jack(O[k][0], O[k][2], 0);
      if (j === 10) {
        jack(n1[0], n1[2], 1);
        jack(o1[0], o1[2], 0);
      }
    }
  }
  mk(treadT, M.tread2, tilt);
  mk(galvT, M.galv, tilt);
  mk(S.un, M.under, tilt, false);

  // ---- pedana anteriore piana + gradini ----
  const F = ZF,
    CX = (XE + XR) / 2,
    WX = XR - XE,
    WD = XR - XL;
  const tread = (w, d, y, x, z) => {
    const q = new THREE.PlaneGeometry(w, d);
    const uv = q.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 0.62, (uv.getY(k) * d) / 0.62);
    q.rotateX(-Math.PI / 2);
    q.translate(x, y, z);
    treadW.push(q);
  };
  for (let k = 0; k < 8; k++)
    ((tag = "front" + (k >> 1)), tread(WD / 8 - 0.008, F - ZC - 0.006, DECK_Y, XL + WD / 16 + (k * WD) / 8, (F + ZC) / 2));
  tag = "fcash";
  {
    const wl = XL - XE,
      zl = (F + ZB) / 2,
      dl = F - ZB;
    for (let k = 0; k < 2; k++) tread(wl / 2 - 0.008, dl - 0.006, DECK_Y, XE + wl * (0.25 + k * 0.5), zl);
    galv.push(box(0.06, 0.16, dl, XE, DECK_Y - 0.09, zl), box(wl, 0.16, 0.06, XE + wl / 2, DECK_Y - 0.09, ZB + 0.03));
    for (const x of [XE + 0.08, XE + wl * 0.5]) {
      galv.push(beam([x, DECK_Y - 0.07, F], [x, DECK_Y - 0.07, ZB], 0.06, 0.1));
      for (const z of [F - 0.2, ZB + 0.12]) {
        galv.push(beam([x, 0.1, z], [x, DECK_Y - 0.1, z], 0.06));
        wood.push(rbox(0.3, 0.1, 0.2, 0.01, x, 0.05, z));
      }
    }
  }
  tag = "fsup";
  galv.push(box(0.06, 0.16, F - ZC, XL, DECK_Y - 0.09, (F + ZC) / 2), box(0.06, 0.16, F - ZC, XR, DECK_Y - 0.09, (F + ZC) / 2));
  for (let k = 0; k <= 8; k++) {
    const x = XL + 0.04 + (k * (WD - 0.08)) / 8;
    galv.push(beam([x, DECK_Y - 0.07, F], [x, DECK_Y - 0.07, ZC], 0.06, 0.1));
    for (const z of [F - 0.2, ZC + 0.25]) {
      galv.push(beam([x, 0.1, z], [x, DECK_Y - 0.1, z], 0.06));
      wood.push(rbox(0.3, 0.1, 0.2, 0.01, x, 0.05, z));
    }
    galv.push(rod([x, 0.15, F - 0.2], [x, DECK_Y - 0.1, ZC + 0.25], 0.014));
  }
  // 3 scalini da mezzo metro, poi la contro pedana da 1 m
  const steps = [
    [F, DECK_Y, 0.55],
    [F + 0.5, 0.55, 0.37],
    [F + 1.0, 0.37, 0.19],
  ];
  tag = "step0";
  tread(WX + 0.1, 0.5, 0.55, CX, F + 0.25);
  tag = "step1";
  tread(WX + 0.4, 0.5, 0.37, CX, F + 0.75);
  tag = "step2";
  tread(WX + 0.7, 0.5, 0.19, CX, F + 1.25);
  for (let k = 0; k < 7; k++) tread((WX + 0.9) / 7 - 0.01, 1.0, 0.09, XE - 0.45 + ((k + 0.5) * (WX + 0.9)) / 7, F + 2.0);
  alu.push(box(WX + 0.9, 0.1, 0.05, CX, 0.14, F + 1.5));
  const ledPos = [];
  S.stepLeds = [];
  steps.forEach(([z, y1, y0], r) => {
    tag = "step" + r;
    const w = WX + 0.05 + r * 0.3;
    alu.push(box(w, y1 - y0 - 0.012, 0.05, CX, (y1 + y0) / 2, z - 0.02));
    for (const t of [0.2, 0.4, 0.6, 0.8]) inox.push(box(w, 0.008, 0.012, CX, lerp(y0, y1, t), z + 0.008));
    inox.push(box(w, 0.02, 0.03, CX, y1 - 0.008, z + 0.004));
    for (let x = -w / 2; x <= w / 2 + 0.1; x += 2.1) galv.push(box(0.07, y1 - y0 - 0.01, 0.07, CX + x, (y0 + y1) / 2, z));
    const n = 46;
    for (let i = 0; i < n; i++) ledPos.push({ p: V(CX + (i / (n - 1) - 0.5) * (w - 0.5), (y0 + y1) / 2, z + 0.022), r, i, n });
  });
  alu.push(box(WX + 0.9, 0.06, 0.05, CX, 0.06, F + 2.5));
  tag = "fsup";
  for (let x = XE; x <= XR; x += 2.1) {
    wood.push(rbox(0.6, 0.06, 0.24, 0.015, x, 0.03, F + 2.3, 0, 0.05 * x));
    wood.push(rbox(0.5, 0.12, 0.22, 0.015, x + 0.3, 0.06, F + 1.2));
  }
  const cab = new THREE.SphereGeometry(0.045, 14, 8, 0, 6.283, 0, 1.57);
  cab.rotateX(Math.PI / 2);
  cab.scale(1, 1, 0.6);
  const sl = ledMesh(cab, ledPos.length);
  const m4 = new THREE.Matrix4();
  ledPos.forEach((l, i) => {
    m4.makeTranslation(l.p.x, l.p.y, l.p.z);
    sl.setMatrixAt(i, m4);
  });
  g.add(sl);
  S.led.steps = { mesh: sl, info: ledPos };
  ledPos.forEach((l) => {
    tag = "step" + l.r;
    inox.push(xf(new THREE.TorusGeometry(0.052, 0.012, 5, 12), l.p.x, l.p.y, l.p.z));
  });

  // ---- balaustre ----
  const bars = TL();
  const railG = TL();
  function rail(a, b, post0 = true, post1 = true) {
    const d = b.clone().sub(a),
      len = Math.hypot(d.x, d.z);
    const up = (p, h) => V(p.x, p.y + h, p.z);
    railG.push(
      beam(up(a, 1.06), up(b, 1.06), 0.055, 0.035),
      beam(up(a, 0.94), up(b, 0.94), 0.04, 0.022),
      beam(up(a, 0.12), up(b, 0.12), 0.04, 0.025),
    );
    if (post0) railG.push(beam(a, up(a, 1.1), 0.07));
    if (post1) railG.push(beam(b, up(b, 1.1), 0.07));
    const n = Math.max(2, Math.round(len / 0.155));
    for (let i = 1; i < n; i++) {
      const p = a.clone().lerp(b, i / n);
      bars.push({ p, ang: Math.atan2(-d.z, d.x), flip: i & 1 });
    }
    S.col.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y0: Math.min(a.y, b.y) - 0.3, y1: Math.max(a.y, b.y) + 1.1, r: 0.06 });
  }
  const E = (x, z) => tp(x - Math.sign(x) * 0.05, 0, z),
    W = (x, z) => V(x, DECK_Y, z),
    zt = (z) => z / ct,
    XLi = XL + 0.06,
    XRi = XR - 0.06;
  // lato cassa: di fianco alla cassa, poi 3 ringhiere e si stringe in diagonale; a destra uguale
  for (const X of [XLi, XRi]) {
    const sx = Math.sign(X);
    tag = X < 0 ? "railL" : "railR";
    if (X < 0) rail(W(X, ZB - 0.02), W(X, ZC));
    else rail(W(X, F - 0.1), W(X, ZC));
    rail(W(X, ZC), tp(X, 0, ZS), false);
    const pt = JP.map(([x, z], k) => tp(sx * (x - 0.06), 0, z + (k === 3 ? 0.06 : 0)));
    for (let k = 0; k < 3; k++) rail(pt[k], pt[k + 1], false);
    rail(pt[3], E(sx * 8.05, -1.55), false);
  }
  tag = "railB";
  {
    const back = OUT.slice(10).concat([OUT[0]]);
    for (let k = 0; k < back.length - 1; k++) rail(E(...back[k]), E(...back[k + 1]), false);
  }
  tag = "railF";
  rail(W(XE + 0.06, F - 0.1), W(XE + 0.06, ZB));
  for (let k = 0; k < 3; k++) rail(W(lerp(-3.3, 3.3, k / 3), F - 0.1), W(lerp(-3.3, 3.3, (k + 1) / 3), F - 0.1), k === 0);
  for (const [x, o] of [
    [XE + 0.06, -0.2],
    [XR - 0.06, 0.2],
  ])
    rail(V(x, DECK_Y, F - 0.1), V(x + o, 0.19, F + 1.2), false);

  // ---- scaletta della cassa: solo gradini dalla porta a terra, nessuna pedana ----
  tag = "scal";
  const bx = BOOTH.x - 0.65,
    bz0 = BOOTH.z - 1.42,
    LY = BOOTH.y;
  S.stair = { bx, bz0 };
  for (let k = 0; k < 3; k++) {
    const y = LY - 0.2 * (k + 1),
      z = bz0 - 0.16 - k * 0.27;
    tread(0.84, 0.25, y, bx, z);
    galv.push(box(0.84, 0.035, 0.03, bx, y - 0.02, z - 0.12), box(0.84, 0.035, 0.03, bx, y - 0.02, z + 0.12));
  }
  for (const x of [-0.44, 0.44]) galv.push(beam([bx + x, LY - 0.04, bz0 - 0.02], [bx + x, 0.02, bz0 - 1.02], 0.04, 0.14));
  const hr = (pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V(...pts[i]),
        b = V(...pts[i + 1]);
      railG.push(
        beam(a.clone().setY(a.y + 0.95), b.clone().setY(b.y + 0.95), 0.05, 0.04),
        beam(a.clone().setY(a.y + 0.5), b.clone().setY(b.y + 0.5), 0.03),
      );
      const n = Math.max(1, Math.round(a.distanceTo(b) / 0.45));
      for (let k = 0; k <= n; k++) {
        const p = a.clone().lerp(b, k / n);
        railG.push(beam(p, p.clone().setY(p.y + 0.95), 0.03));
      }
      S.col.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y0: Math.min(a.y, b.y) - 0.4, y1: Math.max(a.y, b.y) + 1, r: 0.03 });
    }
  };
  for (const x of [-0.45, 0.45])
    hr([
      [bx + x, LY - 0.02, bz0 - 0.06],
      [bx + x, 0.04, bz0 - 1.0],
    ]);
  const bg = [];
  {
    const pts = [
      [0, 0.13],
      [0, 0.3],
      [0.045, 0.44],
      [0.045, 0.56],
      [-0.03, 0.74],
      [0, 0.86],
      [0, 0.94],
    ];
    for (let i = 0; i < pts.length - 1; i++)
      bg.push(beam([pts[i][0], pts[i][1], 0], [pts[i + 1][0], pts[i + 1][1], 0], 0.02, 0.014));
  }
  const bi = new THREE.InstancedMesh(merge(bg), M.inox, bars.length);
  bars.forEach((b, i) => {
    m4.makeRotationY(b.ang + (b.flip ? Math.PI : 0));
    m4.setPosition(b.p);
    bi.setMatrixAt(i, m4);
  });
  bi.castShadow = true;
  bi.receiveShadow = true;
  g.add(bi);
  S.railInst = { m: bi, bars };
  mk(railG, M.inox);

  // ---- pali: colonne LED a cabochon, due fari bianchi e in cima il faro Fun-Led ----
  const pole = TL(),
    pblk = TL(),
    floodW = TL(),
    floodC = [],
    strip = TL(),
    frame = TL();
  // [x, z, lucine, verso il pubblico, faro Fun-Led]: 6 Fun-Led = 2 pali in mezzo davanti, poi (saltato il primo) i 2 pali seguenti per lato
  const PP = [
    [-4.9, 8.0, 1, 1, 1],
    [-7.75, 7.13, 1, 1, 0],
    [-8.67, 4.36, 1, 1, 1],
    [-8.97, 1.4, 1, 1, 1],
    [-6.72, -4.49, 0, 0, 0],
    [6.72, -4.49, 0, 0, 0],
    [8.97, 1.4, 1, 1, 1],
    [8.67, 4.36, 1, 1, 1],
    [7.75, 7.13, 1, 1, 0],
    [4.9, 8.0, 1, 1, 1],
  ];
  PP.forEach(([px, pz, col, girata, fun], i) => {
    tag = "pole" + i;
    const b = V(px, planeY(pz), pz),
      psi = Math.atan2(pz, px),
      inw = V(-b.x, 0, -b.z).normalize(),
      side = V(-inw.z, 0, inw.x),
      H = col ? 4.5 : 4.0,
      ang = Math.atan2(inw.x, inw.z);
    S.col.push({ ax: px, az: pz, bx: px, bz: pz, y0: b.y - 0.2, y1: b.y + 3, r: 0.12 });
    const P = (f, s, y) => V(b.x + inw.x * f + side.x * s, b.y + y, b.z + inw.z * f + side.z * s);
    pole.push(
      cyl(0.06, 0.06, H + 0.6, 20, b.x, b.y + H / 2 - 0.3, b.z),
      cyl(0.085, 0.085, 0.06, 20, b.x, b.y + 1.0, b.z),
      cyl(0.08, 0.08, 0.05, 20, b.x, b.y + H - 0.06, b.z),
      cyl(0.11, 0.11, 0.02, 20, b.x, b.y + 0.012, b.z),
    );
    if (fun) pole.push(cyl(0.04, 0.04, 0.55, 14, b.x, b.y + H + 0.2, b.z));
    const sf = girata ? V(0, 0, 1) : inw,
      ss = girata ? V(-1, 0, 0) : side,
      sa = girata ? 0 : ang,
      PS = (f, q, y) => V(b.x + sf.x * f + ss.x * q, b.y + y, b.z + sf.z * f + ss.z * q);
    const leds = [];
    if (col) {
      strip.push(xf(rbox(0.2, 3.1, 0.07, 0.01), b.x + sf.x * 0.08, b.y + 2.75, b.z + sf.z * 0.08, 0, sa));
      strip.push(
        xf(box(0.015, 3.1, 0.1), b.x + sf.x * 0.09 + ss.x * 0.105, b.y + 2.75, b.z + sf.z * 0.09 + ss.z * 0.105, 0, sa),
        xf(box(0.015, 3.1, 0.1), b.x + sf.x * 0.09 - ss.x * 0.105, b.y + 2.75, b.z + sf.z * 0.09 - ss.z * 0.105, 0, sa),
      );
      for (let y = 0; y < 19; y++)
        for (const s of [-0.05, 0.05]) leds.push({ p: PS(0.122, s, 1.28 + y * 0.163), ang: sa, y, col: s > 0 ? 1 : 0 });
    }
    pblk.push(xf(box(0.95, 0.04, 0.04), b.x, b.y + H - 0.04, b.z, 0, ang));
    const face = (s, y, tl) => {
      const c = P(0.06, s, y);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tl, ang, 0, "YXZ"));
      const body = rbox(0.4, 0.28, 0.06, 0.012);
      body.applyQuaternion(q);
      body.translate(c.x, c.y, c.z);
      pblk.push(body);
      const pl = new THREE.PlaneGeometry(0.35, 0.23, 1, 1);
      pl.translate(0, 0, 0.033);
      pl.applyQuaternion(q);
      pl.translate(c.x, c.y, c.z);
      return { pl, c: c.clone().add(V(0, 0, 0.05).applyQuaternion(q)), d: V(0, 0, 1).applyQuaternion(q) };
    };
    const f1 = face(-0.3, H + 0.06, 0.62),
      f2 = face(0.3, H + 0.06, 0.62);
    floodW.push(f1.pl, f2.pl);
    // Fun-Led Floodlight 96: verticale, 8x12 led, dissipatori sopra e sotto, staffa a U
    const fc = P(0.07, 0, H + 0.78),
      fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.46, ang, 0, "YXZ")),
      add = (list, ge) => {
        ge.applyQuaternion(fq);
        ge.translate(fc.x, fc.y, fc.z);
        list.push(ge);
      };
    if (fun) {
      add(pblk, rbox(0.4, 0.5, 0.1, 0.01));
      for (const sy of [-1, 1]) {
        add(pblk, box(0.38, 0.13, 0.03, 0, sy * 0.315, -0.03));
        for (let k = 0; k < 22; k++) add(pblk, box(0.006, 0.13, 0.1, -0.185 + k * 0.01762, sy * 0.315, 0));
      }
      for (const sx of [-1, 1]) {
        add(pblk, box(0.012, 0.34, 0.045, sx * 0.225, -0.16, -0.01));
        add(pblk, cyl(0.035, 0.035, 0.03, 16, sx * 0.215, 0, -0.01, 0, 0, Math.PI / 2));
        add(inox, cyl(0.016, 0.016, 0.02, 6, sx * 0.237, 0, -0.01, 0, 0, Math.PI / 2));
        for (let k = 0; k < 6; k++) add(inox, cyl(0.006, 0.006, 0.004, 8, sx * 0.185, -0.22 + k * 0.088, 0.052, Math.PI / 2));
      }
      add(pblk, box(0.46, 0.012, 0.05, 0, -0.33, -0.01));
      add(frame, box(0.345, 0.455, 0.006, 0, 0, 0.049));
    }
    const pl = new THREE.PlaneGeometry(0.335, 0.445);
    if (fun) {
      add(floodC, pl);
      floodC[i] = pl;
    } else floodC[i] = null;
    const wash = { c: fc.clone().add(V(0, 0, 0.06).applyQuaternion(fq)), d: V(0, 0, 1).applyQuaternion(fq) };
    pl.translate(wash.d.x * 0.0535, wash.d.y * 0.0535, wash.d.z * 0.0535);
    S.poles.push({
      i,
      psi,
      col,
      fun,
      base: b,
      a: PS(0.42, 0, 1.2),
      b: PS(0.42, 0, 4.3),
      top: P(0.2, 0, H + 0.15),
      dir: f1.d.clone(),
      leds,
      whites: [f1, f2],
      wash,
      inw,
      ang,
      side,
    });
    pblk.push(tube([P(-0.05, 0.05, H), P(-0.12, 0.1, H - 0.4), P(-0.07, 0.03, H - 0.9), P(-0.065, 0, 1.2)], 0.012, 24, 5));
    if (fun)
      pblk.push(tube([P(0, 0.03, H + 0.5), P(-0.16, 0.12, H + 0.38), P(-0.14, 0.1, H + 0.1), P(-0.05, 0.05, H)], 0.01, 24, 5));
  });
  mk(pole, M.chrome);
  mk(pblk, M.black);
  mk(strip, M.alu);
  mk(frame, M.black, g, false);
  const panel = (list, cols, rows, w, h) => {
    const c = textTex(w, h, (q) => {
      q.fillStyle = "#6d6f72";
      q.fillRect(0, 0, w, h);
      const a = w / cols,
        b = h / rows;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const gr = q.createRadialGradient(x * a + a / 2, y * b + b / 2, 1, x * a + a / 2, y * b + b / 2, a * 0.46);
          gr.addColorStop(0, "#fff");
          gr.addColorStop(0.55, "#f2f2f2");
          gr.addColorStop(0.8, "#9a9ca0");
          gr.addColorStop(1, "#77797c");
          q.fillStyle = gr;
          q.fillRect(x * a, y * b, a, b);
        }
    });
    return c;
  };
  {
    const mt = new THREE.MeshBasicMaterial({ map: panel(null, 8, 6, 128, 96), color: 0x111111 });
    mk(floodW, mt, g, false);
    S.whiteMat = mt;
  }
  const ft = panel(null, 8, 12, 256, 340);
  S.washMats = S.poles.map((p) => {
    const mt = new THREE.MeshBasicMaterial({ map: ft, color: 0x050505 });
    if (p.fun) {
      const o = new THREE.Mesh(floodC[p.i], mt);
      g.add(o);
      p.washMesh = o;
    }
    return mt;
  });
  const ledG = new THREE.SphereGeometry(0.034, 12, 8, 0, 6.283, 0, 1.57);
  ledG.rotateX(Math.PI / 2);
  ledG.scale(1, 1, 0.55);
  const info = [];
  S.poles.forEach((p) => p.leds.forEach((l) => info.push({ ...l, pole: p.i })));
  const pl = ledMesh(ledG, info.length);
  info.forEach((l, i) => {
    m4.makeRotationY(l.ang);
    m4.setPosition(l.p);
    pl.setMatrixAt(i, m4);
  });
  g.add(pl);
  S.led.poles = { mesh: pl, info };

  // ---- semirimorchio ----
  tag = "rig";
  WIDE = 1;
  const red = TL(),
    yel = TL(),
    blk = TL(),
    jack = TL(),
    dk = TL(),
    pads = TL();
  for (const s of [-1, 1]) {
    red.push(
      box(0.28, 0.34, 7.2 + DG, s * 0.62, 0.78, -0.1 - DG / 2),
      box(0.22, 0.3, 3.2 + DR, s * 1.1, 0.86, 4.6 + DR / 2),
      box(0.24, 0.3, 5.45, s * 0.9, 1.28, -6.625 - DG),
      beam([s * 0.9, 0.85, -3.4 - DG], [s * 0.9, 1.3, -4.4 - DG], 0.24, 0.3),
    );
    yel.push(box(0.1, 0.34, 6.4 + DG, s * 1.3, 0.66, -0.1 - DG / 2));
    yel.push(
      box(0.06, 0.1, 5.45, s * 1.28, 1.3, -6.625 - DG),
      box(0.06, 0.1, 3.2 + DR, s * 1.28, 0.98, 4.6 + DR / 2),
      beam([s * 1.28, 0.9, 3.0], [s * 1.28, 0.8, 2.6], 0.06, 0.1),
      beam([s * 1.28, 1.3, -4.1 - DG], [s * 1.28, 0.8, -3.3 - DG], 0.07, 0.12),
    );
    {
      // stabilizzatori: solo quelli sotto al collo d'oca (cilindro rosso + braccio giallo), ognuno col suo cavalletto
      const cone = (x, y0, z, h, list) => {
        list.push(
          cyl(0.21, 0.22, 0.025, 28, x, y0 + 0.012, z),
          cyl(0.045, 0.05, h, 16, x, y0 + h / 2, z),
          cyl(0.062, 0.062, 0.07, 16, x, y0 + h * 0.86, z),
        );
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.6,
            q = new THREE.Shape();
          q.moveTo(0.04, 0);
          q.lineTo(0.19, 0);
          q.lineTo(0.185, 0.03);
          q.lineTo(0.05, h * 0.8);
          q.lineTo(0.04, h * 0.8);
          const w = new THREE.ExtrudeGeometry(q, { depth: 0.018, bevelEnabled: false });
          w.translate(0, 0, -0.009);
          w.rotateY(a);
          w.translate(x, y0 + 0.02, z);
          list.push(w);
        }
      };
      for (const [zc, za, xc, dir] of [
        [-3.55 - DG, -3.02 - DG, s * 1.2, 1],
        [3.24, 2.66, s * 1.2, -1],
      ]) {
        red.push(
          cyl(0.115, 0.115, 0.74, 28, xc, 0.93, zc),
          cyl(0.125, 0.125, 0.05, 28, xc, 0.585, zc),
          cyl(0.118, 0.11, 0.04, 28, xc, 1.31, zc),
          box(Math.abs(xc) - 1.0 + 0.06, 0.4, 0.3, s * (1.0 + (Math.abs(xc) - 1.0) / 2), 0.86, zc),
        );
        for (let k = 0; k < 3; k++) red.push(cyl(0.022, 0.022, 0.05, 6, s * 1.2, 0.72 + k * 0.13, zc + 0.13, Math.PI / 2));
        const sid = (s < 0 ? 0 : 1) + (dir > 0 ? 0 : 2);
        tag = "foot" + sid;
        inox.push(cyl(0.055, 0.055, 0.3, 24, xc, 0.46, zc), cyl(0.03, 0.03, 0.06, 16, xc, 0.5, zc));
        cone(xc, 0.185, zc, 0.24, jack);
        for (let k = 0; k < 3; k++)
          pads.push(box(0.78 - (k & 1) * 0.012, 0.056, 0.74 - (k & 1) * 0.012, xc, 0.03 + k * 0.06, zc));
        tag = "rig";
        if (dir > 0)
          red.push(
            tube(
              [
                [xc, 1.18, zc + 0.11],
                [xc - s * 0.02, 1.19, zc + 0.3],
                [s * 0.95, 1.16, zc + 0.5],
                [s * 0.8, 1.12, zc + 0.7],
              ],
              0.014,
              20,
              6,
            ),
            tube(
              [
                [xc, 0.68, zc + 0.11],
                [xc - s * 0.02, 0.82, zc + 0.24],
                [xc - s * 0.05, 1.06, zc + 0.3],
                [s * 0.95, 1.09, zc + 0.5],
                [s * 0.8, 1.06, zc + 0.7],
              ],
              0.014,
              24,
              6,
            ),
          );
        const arm = new THREE.Shape();
        [
          [0, 0.5],
          [0, 0.86],
          [0.12, 0.86],
          [1.0, 0.74],
          [1.06, 0.7],
          [1.06, 0.56],
          [0.98, 0.53],
          [0.12, 0.5],
        ].forEach((p, i) => (i ? arm.lineTo(...p) : arm.moveTo(...p)));
        arm.closePath();
        const ag = new THREE.ExtrudeGeometry(arm, {
          depth: 0.22,
          bevelEnabled: true,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 2,
        });
        ag.translate(0, 0, -0.11);
        if (s < 0) ag.rotateY(Math.PI);
        ag.translate(s * 1.36, 0, za);
        tag = "arm" + sid;
        yel.push(ag);
        tag = "rig";
        red.push(box(0.06, 0.44, 0.34, s * 1.35, 0.68, za));
        for (const y of [0.54, 0.68, 0.82])
          for (const z of [za - 0.13, za + 0.13]) red.push(cyl(0.022, 0.022, 0.05, 6, s * 1.385, y, z, 0, 0, Math.PI / 2));
        tag = "afoot" + sid;
        jack.push(cyl(0.05, 0.05, 0.12, 16, s * 2.2, 0.49, za));
        cone(s * 2.2, 0.14, za, 0.34, jack);
        wood.push(
          box(0.6, 0.05, 0.56, s * 2.2, 0.028, za),
          box(0.56, 0.05, 0.5, s * 2.19, 0.08, za),
          box(0.5, 0.03, 0.46, s * 2.2, 0.122, za),
        );
        tag = "rig";
      }
    }
    for (const z of [4.1, 5.4]) {
      blk.push(xf(new THREE.TorusGeometry(0.36, 0.15, 14, 32), s * 1.02, 0.5, z, 0, Math.PI / 2));
      jack.push(cyl(0.06, 0.06, 0.05, 12, s * 1.15, 0.5, z, 0, 0, Math.PI / 2));
      inox.push(cyl(0.24, 0.2, 0.16, 24, s * 1.08, 0.5, z, 0, 0, Math.PI / 2));
      for (let k = 0; k < 10; k++)
        inox.push(
          cyl(
            0.018,
            0.018,
            0.03,
            6,
            s * 1.17,
            0.5 + Math.cos(k * 0.628) * 0.17,
            z + Math.sin(k * 0.628) * 0.17,
            0,
            0,
            Math.PI / 2,
          ),
        );
    }
  }
  for (let z = -3.2 - DG; z <= 3; z += 0.9) if (Math.abs(z + 1.55) > 0.6) red.push(box(1.3, 0.22, 0.14, 0, 0.74, z));
  red.push(
    box(1.3, 0.22, 0.1, 0, 0.74, -2.2),
    box(1.3, 0.22, 0.1, 0, 0.74, -0.9),
  ); /* apertura nel pianale: da smontato il motore scende e si incassa qui */
  tag = "coda";
  dk.push(box(2.42, 0.035, EXT + 0.1, 0, 1.005, 6.2 + DR - EXT / 2));
  for (const s of [-1, 1]) {
    red.push(
      box(0.18, 0.24, EXT + 0.1, s * 1.08, 0.86, 6.2 + DR - EXT / 2),
      box(0.12, 0.2, EXT, s * 0.55, 0.74, 6.2 + DR - EXT / 2),
    );
    yel.push(box(0.05, 0.09, EXT, s * 1.255, 0.975, 6.2 + DR - EXT / 2));
  }
  red.push(box(1.3, 0.18, 0.12, 0, 0.74, 6.0 + DR - EXT));
  tag = "rig";
  const rust = TL();
  for (const s of [-1, 1]) {
    red.push(box(0.54, 0.32, 5.3, s * 0.97, 0.66, -0.2));
    blk.push(
      box(0.012, 0.012, 5.3, s * 1.235, 0.825, -0.2),
      box(0.5, 0.012, 0.012, s * 0.97, 0.825, -1.5),
      box(0.5, 0.012, 0.012, s * 0.97, 0.825, 1.1),
    );
    for (const z of [-2.4, -0.2, 2.0]) inox.push(box(0.08, 0.03, 0.14, s * 1.15, 0.83, z));
    tag = s < 0 ? "sostL" : "sostR";
    for (const z of [-2.0, 2.4]) {
      rust.push(
        cyl(0.022, 0.022, 1.15, 10, s * 1.255, 1.38, z),
        box(0.08, 0.05, 0.06, s * 1.255, 0.86, z),
        xf(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), s * 1.225, 1.95, z, 0, Math.PI / 2),
      );
    }
    tag = "rig";
  }
  for (let z = -9.15 - DG; z < -4 - DG; z += 1.1) red.push(box(1.8, 0.2, 0.12, 0, 1.26, z));
  red.push(box(2.6, 0.16, 0.2, 0, 1.3, -9.3 - DG), box(2.4, 0.22, 0.2, 0, 0.8, 6.25 + DR));
  dk.push(
    box(2.5, 0.04, 3.2 + DR, 0, 1.03, 4.6 + DR / 2),
    box(2.5, 0.04, 5.35, 0, 1.45, -6.645 - DG),
    box(2.5, 0.03, DG + 1.2, 0, 1.0, -3.9 - DG / 2 + 0.6),
  );
  red.push(beam([-0.6, 0.95, -1.3], [-0.6, 1.0, 1.3], 0.2, 0.3), beam([0.6, 0.95, -1.3], [0.6, 1.0, 1.3], 0.2, 0.3));
  // basamento inclinato della ralla
  red.push(xf(new THREE.CylinderGeometry(0.9, 1.05, 0.34, 48), 0, 0.8, -0.12, TILT));
  {
    const rg = [
      xf(new THREE.CylinderGeometry(1.0, 1.0, 0.14, 56), 0, 1.03, -0.12, TILT),
      xf(new THREE.CylinderGeometry(0.84, 0.84, 0.1, 56), 0, 1.13, -0.12, TILT),
    ];
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      rg.push(xf(cyl(0.028, 0.028, 0.06, 6, Math.cos(a) * 0.92, 0.09, Math.sin(a) * 0.92), 0, 1.03, -0.12, TILT));
    }
    inox.push(...rg);
  } /* ralla grigia con la corona di bulloni sul basamento */
  // piedi appoggio gooseneck
  for (const s of [-1, 1]) {
    tag = s < 0 ? "gleg" : "glegB";
    red.push(box(0.16, 0.75, 0.16, s * 1.1, 0.7, -8.65 - DG), box(0.6, 0.1, 0.4, s * 1.1, 0.25, -8.65 - DG));
    wood.push(box(0.7, 0.18, 0.5, s * 1.1, 0.09, -8.65 - DG));
  }
  tag = "rig";
  // ---- quadri sotto al piatto, prima del rialzo del collo d'oca: quello lato cassa ha le prese, l'altro e' tutto sotto al telo; bombolone dell'aria e fili
  const tarp = TL(),
    white2 = TL(),
    redP = TL(),
    grey = TL(),
    wy = TL(),
    wg = TL(),
    rub = TL(),
    cl1 = (v) => Math.min(1, Math.max(0, v));
  const cloth = (w, h, d, x, y, z, sd) => {
    const r0 = rng(sd),
      q = new THREE.BoxGeometry(w, h, d, 14, 12, 18),
      p = q.attributes.position,
      f = [r0() * 6, r0() * 6, r0() * 6];
    for (let k = 0; k < p.count; k++) {
      const X = p.getX(k),
        Y = p.getY(k),
        Z = p.getZ(k),
        low = cl1(0.5 - Y / h),
        n = Math.sin(X * 11 + f[0] + Z * 7) * 0.5 + Math.sin(Z * 13 + f[1] + Y * 5) * 0.5,
        t2 = Math.sin((X + Z) * 19 + f[2]) * 0.3,
        rr = 0.025 * low + 0.012,
        top = Y > h * 0.45;
      p.setXYZ(
        k,
        X * (1 + low * 0.1) + Math.sign(X) * (n + t2) * rr,
        Y + (top ? Math.sin(X * 6 + f[2]) * 0.02 - Math.abs(Z / d) * 0.05 - Math.abs(X / w) * 0.04 : 0),
        Z * (1 + low * 0.06) + Math.sign(Z) * (n - t2) * rr,
      );
    }
    q.computeVertexNormals();
    q.translate(x, y, z);
    return q;
  };
  red.push(box(2.44, 0.03, 1.5, 0, 0.955, -2.75));
  tarp.push(cloth(0.34, 0.4, 0.44, -1.04, 1.17, -3.06, 3), cloth(0.36, 0.42, 0.66, 1.04, 1.18, -2.86, 8));
  white2.push(rbox(0.28, 0.38, 0.4, 0.012, -1.05, 1.165, -2.6), box(0.02, 0.32, 0.32, -1.195, 1.165, -2.6));
  rub.push(cyl(0.055, 0.055, 0.05, 24, -1.2, 1.27, -2.74, 0, 0, Math.PI / 2));
  for (const [y, z] of [
    [1.29, -2.5],
    [1.14, -2.5],
  ]) {
    white2.push(rbox(0.05, 0.12, 0.12, 0.01, -1.22, y, z));
    redP.push(
      cyl(0.052, 0.056, 0.1, 28, -1.27, y, z, 0, 0, Math.PI / 2),
      cyl(0.066, 0.066, 0.022, 28, -1.315, y, z, 0, 0, Math.PI / 2),
    );
  }
  white2.push(rbox(0.05, 0.16, 0.18, 0.01, -1.22, 1.12, -2.74));
  rub.push(rbox(0.07, 0.11, 0.13, 0.01, -1.265, 1.12, -2.74));
  inox.push(box(0.02, 0.03, 0.15, -1.3, 1.19, -2.74));
  for (const [x, z] of [
    [-1.25, -2.86],
    [-1.25, -3.28],
    [1.27, -2.5],
    [1.27, -3.2],
  ])
    inox.push(xf(new THREE.TorusGeometry(0.022, 0.005, 6, 18), x, 1.02, z, 0, Math.PI / 2));
  for (const z of [-3.0, -2.72]) tarp.push(box(0.012, 0.28, 0.03, 1.245, 1.1, z));
  grey.push(
    cyl(0.17, 0.17, 0.92, 36, 0.42, 1.18, -2.62, Math.PI / 2),
    xf(new THREE.SphereGeometry(0.17, 28, 12), 0.42, 1.18, -2.16, 0, 0, 0, 1, 1, 0.45),
    xf(new THREE.SphereGeometry(0.17, 28, 12), 0.42, 1.18, -3.08, 0, 0, 0, 1, 1, 0.45),
  );
  for (const z of [-2.34, -2.9])
    red.push(
      xf(new THREE.TorusGeometry(0.176, 0.016, 8, 36), 0.42, 1.18, z),
      box(0.3, 0.05, 0.05, 0.42, 0.99, z),
      box(0.05, 0.07, 0.05, 0.6, 1.12, z),
    );
  inox.push(cyl(0.016, 0.016, 0.06, 10, 0.42, 1.37, -2.45));
  {
    const r1 = rng(17);
    for (let k = 0; k < 9; k++) {
      const cx = -0.84 + r1() * 0.08,
        cz = -2.14 + r1() * 0.06,
        R1 = 0.1 + r1() * 0.06,
        R2 = 0.13 + r1() * 0.06,
        pts = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283;
        pts.push([cx + Math.cos(a) * R1, 0.955 + k * 0.012 + r1() * 0.03, cz + Math.sin(a) * R2]);
      }
      (k & 1 ? wg : wy).push(tube(pts, 0.0075, 60, 6, true));
    }
    rub.push(
      tube(
        [
          [-1.02, 1.0, -2.4],
          [-0.95, 0.98, -2.1],
          [-0.82, 0.97, -1.95],
          [-0.62, 1.0, -1.75],
          [-0.45, 0.95, -1.35],
        ],
        0.026,
        40,
        8,
      ),
      tube(
        [
          [-1.1, 1.0, -2.4],
          [-1.02, 0.98, -2.0],
          [-0.9, 1.0, -1.85],
          [-0.88, 1.15, -1.7],
          [-0.75, 1.3, -1.58],
        ],
        0.018,
        40,
        8,
      ),
      tube(
        [
          [0.42, 1.36, -2.45],
          [0.5, 1.45, -2.3],
          [0.3, 1.4, -1.9],
          [0.2, 1.2, -1.5],
        ],
        0.014,
        30,
        8,
      ),
    );
  }
  // barra luci in coda
  grey.push(box(2.36, 0.17, 0.05, 0, 0.56, 6.42 + DR));
  red.push(box(0.08, 0.3, 0.06, -0.5, 0.68, 6.4 + DR), box(0.08, 0.3, 0.06, 0.5, 0.68, 6.4 + DR));
  redP.push(box(0.36, 0.12, 0.04, -0.96, 0.56, 6.46 + DR), box(0.36, 0.12, 0.04, 0.96, 0.56, 6.46 + DR));
  // guida per le 12 sezioni: e' il telaio coi catarifrangenti che si scende dalla coda
  const refl = TL(),
    sgn = TL();
  tag = "guide";
  for (const x of [-1.16, 1.16])
    galv.push(box(0.09, 0.5, 0.09, x, 0.42, 6.62 + DR), beam([x, 0.3, 6.62 + DR], [x, 0.3, 6.9 + DR], 0.06));
  galv.push(
    box(2.36, 0.06, 0.05, 0, 0.24, 6.62 + DR),
    box(2.36, 0.06, 0.05, 0, 0.62, 6.62 + DR),
    beam([-1.1, 0.62, 6.62 + DR], [-0.3, 0.26, 6.62 + DR], 0.03),
    beam([1.1, 0.62, 6.62 + DR], [0.3, 0.26, 6.62 + DR], 0.03),
    box(2.5, 0.07, 0.06, 0, 0.3, 6.88 + DR),
  );
  refl.push(box(0.8, 0.24, 0.012, -0.7, 0.4, 6.655 + DR), box(0.8, 0.24, 0.012, 0.7, 0.4, 6.655 + DR));
  sgn.push(box(1.0, 0.22, 0.012, 0, 0.74, 6.64 + DR));
  tag = "rig";
  // ---- messa a terra: puntazza piantata profonda dietro, filo giallo-verde dal telaio
  tag = "terra";
  {
    const ex = -2.5,
      ez = -9.3 - DG;
    inox.push(cyl(0.014, 0.014, 1.75, 12, ex, -0.72, ez), cyl(0.024, 0.022, 0.04, 12, ex, 0.165, ez));
    grey.push(box(0.06, 0.035, 0.05, ex, 0.1, ez), cyl(0.012, 0.012, 0.05, 6, ex + 0.02, 0.105, ez + 0.03, Math.PI / 2));
    tag = "terraw";
    const w = [
      [-1.0, 1.18, -8.9 - DG],
      [-1.15, 0.75, -9.05 - DG],
      [-1.35, 0.12, -9.2 - DG],
      [-1.8, 0.03, -9.5 - DG],
      [-2.3, 0.04, -9.45 - DG],
      [ex, 0.1, ez + 0.02],
    ];
    wg.push(tube(w, 0.011, 60, 7));
    wy.push(
      tube(
        w.map((p) => [p[0] + 0.004, p[1] + 0.004, p[2] + 0.004]),
        0.0095,
        60,
        7,
      ),
    );
  }
  S.earth = V(-2.5, 0, -9.3 - DG);
  // ---- fili: gruppo -> quadro bianco in cassa (3 fasi), quadro bianco -> prese sotto al piatto (potenza e comandi)
  const CQ = V(BOOTH.x + CAB_Q.x, BOOTH.y, BOOTH.z + CAB_Q.z),
    qx = CQ.x,
    qz = CQ.z;
  S.cabinet = CQ;
  tag = "cab0";
  rub.push(
    tube(
      [
        [-1.4, 1.62, -8.85 - DG],
        [-1.62, 1.1, -8.75 - DG],
        [-1.75, 0.12, -8.35 - DG],
        [-3.6, 0.05, -6.6 - DG],
        [-6.2, 0.05, -3.4],
        [-7.5, 0.05, 0.6],
        [-7.9, 0.05, 4.2],
        [-8.5, 0.05, 7.0],
        [qx - 0.35, 0.08, qz],
        [qx - 0.11, 0.5, qz],
        [qx - 0.11, CQ.y + 0.08, qz],
      ],
      0.021,
      150,
      8,
    ),
  );
  redP.push(cyl(0.045, 0.05, 0.13, 24, -1.4, 1.62, -8.85, 0, 0, Math.PI / 2));
  tag = "cab1";
  rub.push(
    tube(
      [
        [qx + 0.01, CQ.y + 0.08, qz],
        [qx + 0.01, 0.5, qz],
        [qx - 0.3, 0.06, qz - 0.05],
        [-7.6, 0.05, 5.6],
        [-5.6, 0.05, 2.6],
        [-3.4, 0.05, -0.6],
        [-2.0, 0.06, -2.2],
        [-1.62, 0.5, -2.45],
        [-1.5, 1.05, -2.5],
        [-1.38, 1.14, -2.5],
      ],
      0.023,
      130,
      8,
    ),
  );
  redP.push(cyl(0.05, 0.042, 0.15, 24, -1.4, 1.14, -2.5, 0, 0, Math.PI / 2));
  tag = "cab2";
  rub.push(
    tube(
      [
        [qx + 0.12, CQ.y + 0.08, qz],
        [qx + 0.12, 0.5, qz - 0.03],
        [qx - 0.4, 0.06, qz - 0.14],
        [-7.4, 0.05, 5.3],
        [-5.4, 0.05, 2.3],
        [-3.2, 0.05, -0.9],
        [-1.95, 0.06, -2.6],
        [-1.6, 0.6, -2.75],
        [-1.45, 1.05, -2.74],
        [-1.33, 1.12, -2.74],
      ],
      0.017,
      130,
      8,
    ),
    rbox(0.12, 0.1, 0.12, 0.015, -1.36, 1.12, -2.74),
  );
  tag = "rig";
  S.lateMats = () => {
    const mG = std({ color: 0x8f969b, roughness: 0.72, side: THREE.DoubleSide }),
      mW = std({ color: 0xe4e5e2, roughness: 0.45 }),
      mR = std({ color: 0xc01020, roughness: 0.4 }),
      mB = std({ color: 0x9aa0a4, roughness: 0.42, metalness: 0.55 }),
      mg = std({ color: 0x2e8a3a, roughness: 0.5 }),
      my = std({ color: 0xd6c02a, roughness: 0.5 });
    mk(tarp, mG);
    mk(white2, mW);
    mk(redP, mR);
    mk(grey, mB);
    mk(wy, my, g, false);
    mk(wg, mg, g, false);
    mk(rub, M.rubber);
    const rt = textTex(256, 80, (q) => {
      q.fillStyle = "#d8201a";
      q.fillRect(0, 0, 256, 80);
      q.fillStyle = "#f2b420";
      q.fillRect(22, 18, 212, 44);
    });
    mk(refl, std({ map: rt, roughness: 0.35 }));
    const st2 = textTex(256, 64, (q) => {
      q.fillStyle = "#e8e8e6";
      q.fillRect(0, 0, 256, 64);
      [
        [64, "70"],
        [192, "80"],
      ].forEach(([x, t]) => {
        q.lineWidth = 6;
        q.strokeStyle = "#c81818";
        q.beginPath();
        q.arc(x, 32, 25, 0, 7);
        q.stroke();
        q.fillStyle = "#111";
        q.font = "bold 28px Arial";
        q.textAlign = "center";
        q.fillText(t, x, 42);
      });
    });
    mk(sgn, std({ map: st2, roughness: 0.5 }));
  };

  WIDE = 0; // motore del piatto su culla incernierata con pistoncino: dalla parte del collo d'oca, prima dei fili e dei quadri
  {
    // sostegno del rosone: braccio quadro rosso sulla staffa col perno, motoriduttore appeso sotto, pistoncino che lo alza (da montato e' in pendenza)
    const MA = (S.motArm = new THREE.Group());
    MA.position.set(1.55, 0.92, -1.55);
    /* motore verso il centro del rimorchio; parte abbassato (primo foro), da montato sale */ rigX.add(MA);
    const ar = [],
      am = [],
      ai = [];
    const ZM = 0;
    ar.push(rbox(2.15, 0.26, 0.26, 0.025, -1.075, 0, ZM), box(0.3, 0.3, 0.3, -0.05, 0, ZM), box(0.04, 0.3, 0.34, -2.15, 0, ZM));
    for (const z of [-0.15, 0.15]) ar.push(box(0.24, 0.08, 0.02, -1.55, -0.17, ZM + z));
    // motore elettrico grigio con le alette, ventola in coda e scatola dei morsetti; riduttore in ghisa grigia con la flangia; staffe che lo appendono al braccio
    const gr = [],
      fin = [],
      blkM = [];
    gr.push(cyl(0.19, 0.19, 0.78, 32, -1.38, -0.37, ZM, 0, 0, Math.PI / 2));
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      fin.push(box(0.74, 0.045, 0.012).translate(0, 0.205, 0).rotateX(a).translate(-1.38, -0.37, ZM));
    }
    gr.push(
      cyl(0.21, 0.21, 0.14, 32, -1.84, -0.37, ZM, 0, 0, Math.PI / 2),
      box(0.2, 0.15, 0.22, -1.3, -0.14, ZM),
      box(0.06, 0.05, 0.08, -1.3, -0.05, ZM + 0.06),
    );
    blkM.push(cyl(0.17, 0.17, 0.015, 28, -1.915, -0.37, ZM, 0, 0, Math.PI / 2));
    for (let k = -3; k <= 3; k++) blkM.push(box(0.012, 0.3, 0.02, -1.92, -0.37, ZM + k * 0.045));
    gr.push(
      cyl(0.23, 0.23, 0.06, 32, -0.96, -0.37, ZM, 0, 0, Math.PI / 2),
      box(0.36, 0.38, 0.36, -0.74, -0.36, ZM),
      box(0.3, 0.06, 0.4, -0.74, -0.56, ZM),
      cyl(0.12, 0.12, 0.14, 24, -0.52, -0.33, ZM, 0, 0, Math.PI / 2),
    );
    for (const z of [-0.16, 0.16])
      for (const y of [-0.2, -0.52]) gr.push(cyl(0.02, 0.02, 0.4, 8, -0.74, y, ZM + z, 0, 0, Math.PI / 2));
    for (const x of [-1.62, -1.12, -0.74]) gr.push(box(0.04, 0.2, 0.3, x, -0.15, ZM));
    am.push(...gr, ...fin);
    // rialzo: cassone inox a scaglie sopra al braccio
    ai.push(cyl(0.024, 0.024, 0.05, 8, -0.96, -0.17, ZM + 0.2), cyl(0.024, 0.024, 0.05, 8, -0.96, -0.17, ZM - 0.2));
    ai.push(cyl(0.05, 0.05, 0.14, 20, 0, 0, ZM, Math.PI / 2), cyl(0.03, 0.03, 0.34, 12, -1.85, -0.28, ZM));
    for (const x of [-1.95, -0.62])
      ai.push(cyl(0.02, 0.02, 0.06, 8, x, 0.14, ZM - 0.08), cyl(0.02, 0.02, 0.06, 8, x, 0.14, ZM + 0.08));
    MA.add(
      mesh(ar, M.redPaint),
      mesh(am, std({ color: 0x8b9095, roughness: 0.48, metalness: 0.55 })),
      mesh(blkM, M.blackMetal),
      mesh(ai, M.inox),
      mesh([box(1.75, 0.42, 0.62, -1.05, 0.36, ZM)], M.fioret),
    );
    red.push(
      box(0.08, 0.62, 0.4, 1.67, 0.98, -1.55),
      box(0.08, 0.62, 0.4, 1.43, 0.98, -1.55),
      box(0.34, 0.06, 0.46, 1.55, 0.69, -1.55),
    );
    inox.push(cyl(0.07, 0.07, 0.34, 20, 1.55, 1.2, -1.55, Math.PI / 2));
    for (const z of [-1.72, -1.38]) inox.push(cyl(0.035, 0.035, 0.04, 6, 1.55, 1.2, z, Math.PI / 2));
    for (const y of [0.92, 1.2])
      inox.push(
        cyl(0.04, 0.04, 0.5, 12, 1.55, y, -1.55, Math.PI / 2),
      ); /* i due fori: primo (giu', da smontato) e secondo (su, da montato) */
    blk.push(
      cyl(0.07, 0.07, 0.34, 20, -0.3, 0.5, -1.55),
      cyl(0.085, 0.085, 0.05, 20, -0.3, 0.34, -1.55),
      box(0.22, 0.05, 0.22, -0.3, 0.31, -1.55),
    );
    S.motRod = new THREE.Mesh(cyl(0.032, 0.032, 1, 14, 0, 0.5, 0), M.inox);
    S.motRod.position.set(-0.3, 0.67, -1.55);
    rigX.add(S.motRod); // pistoncino: corpo nero, stelo cromato sotto al braccio
  }
  rigX.add(mesh([box(0.95, 0.32, 0.03, 0.51, 1.5, -1.16)], M.fioret));
  S.sostMesh = mk(rust, std({ color: 0x7a4b2c, roughness: 0.85, metalness: 0.35 }));
  S.sostMesh.visible = false;
  mk(red, M.redPaint);
  mk(yel, M.yellowPaint);
  mk(blk, M.blackMetal);
  mk(jack, M.yellowPaint);
  mk(pads, M.redPaint);
  mk(dk, M.treadDark);
  S.lateMats();
  mk(conc, M.plaster);
  const ttex = textTex(2048, 110, (q) => {
    q.fillStyle = "#e8a90e";
    q.fillRect(0, 0, 2048, 110);
    q.fillStyle = "#b3201a";
    q.font = 'bold 84px "Arial Black",Arial';
    q.textBaseline = "middle";
    q.font = 'bold 78px "Arial Black",Arial';
    q.fillText("★★★★★   CRAZY   DANCE", 250, 58);
    q.font = 'italic bold 44px "Segoe Script","Brush Script MT",cursive';
    q.fillText("F.lli Marsico", 1480, 62);
  });
  for (const s of [-1, 1]) {
    const pl2 = new THREE.PlaneGeometry(6.3, 0.33);
    pl2.rotateY((s * Math.PI) / 2);
    pl2.translate(s * (1.352 + WID), 0.66, -0.1);
    rigX.add(mesh(pl2, std({ map: ttex, roughness: 0.45 }), false));
  }
  WIDE = 0; // gruppo elettrogeno (cofano grigio, rete in basso) con quadretto di avviamento
  const gen = [rbox(2.6, 1.18, 1.2, 0.02, 0, 2.07, -8.85)],
    gk = [
      box(2.64, 0.05, 1.24, 0, 2.68, -8.85),
      box(1.35, 0.1, 0.24, -0.1, 2.74, -8.85),
      cyl(0.06, 0.06, 0.35, 16, 0.75, 2.8, -8.85),
    ],
    gm = [];
  for (const z of [-8.24, -9.46]) {
    for (const x of [-0.86, 0, 0.86]) gk.push(box(0.03, 1.12, 0.02, x - 0.43, 2.07, z), box(0.03, 1.12, 0.02, x + 0.43, 2.07, z));
    gk.push(box(2.58, 0.03, 0.02, 0, 1.52, z), box(2.58, 0.03, 0.02, 0, 2.62, z));
  }
  for (let k = 0; k < 9; k++) gm.push(box(0.012, 0.012, 1.12, 1.305, 1.55 + k * 0.05, -8.85));
  for (let k = 0; k < 22; k++) gm.push(box(0.012, 0.45, 0.012, 1.305, 1.75, -9.38 + k * 0.05));
  {
    const GG = new THREE.Group();
    GG.scale.x = (2.6 + 2 * WID) / 2.6;
    GG.add(mesh(gen, M.sheetWhite), mesh(gk, M.blackMetal), mesh(gm, M.galv));
    rigX.add(GG);
  }
  S.genPos = V(0, 2, -8.85);
  S.col.push(
    { ax: -1.1 - WID, az: -9.35, bx: 1.1 + WID, bz: -9.35, y0: 0, y1: 3, r: 0.2 },
    { ax: -1.1 - WID, az: -7.85, bx: -1.1 - WID, bz: -9.25, y0: 0, y1: 1.4, r: 0.15 },
    { ax: 1.1 + WID, az: -7.85, bx: 1.1 + WID, bz: -9.25, y0: 0, y1: 1.4, r: 0.15 },
  );
  const GP = new THREE.Group();
  GP.position.set(-1.33 - WID, 1.72, -8.85);
  GP.rotation.y = -Math.PI / 2;
  rigX.add(GP);
  GP.add(mesh([rbox(0.62, 0.54, 0.07, 0.012)], M.blackMetal), mesh([box(0.56, 0.48, 0.01, 0, 0, 0.036)], M.sheetWhite));
  const gt = textTex(1024, 880, (q) => {
    q.fillStyle = "#d6d7d3";
    q.fillRect(0, 0, 1024, 880);
    q.fillStyle = "#15171a";
    q.font = "bold 60px Arial";
    q.textAlign = "center";
    q.fillText("GRUPPO ELETTROGENO", 512, 80);
    q.font = "bold 44px Arial";
    q.fillText("AVVIA", 260, 800);
    q.fillText("ARRESTA", 620, 800);
    q.fillText("CHIAVE", 870, 800);
    q.fillStyle = "#f2c400";
    q.beginPath();
    q.moveTo(880, 130);
    q.lineTo(970, 290);
    q.lineTo(790, 290);
    q.fill();
    q.fillStyle = "#111";
    q.font = "bold 110px Arial";
    q.fillText("⚡", 880, 275);
  });
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.472), std({ map: gt, roughness: 0.6 }));
    o.position.z = 0.0425;
    GP.add(o);
  }
  S.genCanvas = document.createElement("canvas");
  S.genCanvas.width = 512;
  S.genCanvas.height = 200;
  S.genTex = new THREE.CanvasTexture(S.genCanvas);
  S.genTex.colorSpace = THREE.SRGBColorSpace;
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.117), new THREE.MeshBasicMaterial({ map: S.genTex }));
    o.position.set(-0.075, 0.085, 0.046);
    GP.add(o);
  }
  const gb = (x, c, id, label) => {
    const mt = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.4 });
    const o = new THREE.Mesh(cyl(0.034, 0.036, 0.03, 28, 0, 0, 0, Math.PI / 2), mt);
    o.position.set(x, -0.09, 0.055);
    GP.add(o);
    GP.add(mesh([xf(new THREE.TorusGeometry(0.04, 0.007, 8, 28), x, -0.09, 0.046)], M.chrome));
    o.userData.ctl = { id, type: "btn", label, mat: mt };
    S.controls.push(o);
    return mt;
  };
  S.genOn = gb(-0.135, 0x18a030, "genStart", "Gruppo elettrogeno: AVVIA");
  S.genOff = gb(0.058, 0xb01010, "genStop", "Gruppo elettrogeno: ARRESTA");
  GP.add(
    mesh([cyl(0.03, 0.03, 0.02, 24, 0.195, -0.09, 0.05, Math.PI / 2), box(0.012, 0.05, 0.03, 0.195, -0.09, 0.07)], M.chrome),
  );
  S.genPanel = GP;

  // ---- casse audio davanti a destra (subwoofer impilati) e sul retro ----
  const spk = [],
    cone = [];
  const stack = (x, z, ry) => {
    tag = "sub" + S.subs.length;
    const t = new THREE.Group();
    S.subs.push(t);
    const a = [],
      c = [],
      gr = [];
    for (const dx of [-0.46, 0.46])
      for (const [y, h] of [
        [0.1, 0.72],
        [0.82, 0.72],
        [1.55, 0.5],
      ]) {
        a.push(rbox(0.9, h, 0.75, 0.02, dx, y + h / 2, 0));
        if (h > 0.6) {
          c.push(
            cyl(0.29, 0.12, 0.12, 32, dx, y + h / 2, 0.33, Math.PI / 2),
            xf(new THREE.TorusGeometry(0.3, 0.03, 8, 32), dx, y + h / 2, 0.38),
          );
          c.push(xf(new THREE.SphereGeometry(0.1, 16, 8), dx, y + h / 2, 0.33, 0, 0, 0, 1, 1, 0.4));
        } else gr.push(box(0.84, h - 0.06, 0.01, dx, y + h / 2, 0.385));
      }
    wood.push(rbox(1.9, 0.1, 0.8, 0.01, x, 0.05, z, 0, ry));
    t.add(mesh(a, M.black), mesh(c, M.rubber), mesh(gr, M.shutter));
    t.position.set(x, 0, z);
    t.rotation.y = ry;
    g.add(t);
    S.speakers = S.speakers || [];
    S.speakers.push(V(x, 1, z));
  };
  stack(7.35, 14.05, -0.1);
  stack(-11.35, 14.95, 0.35);
  tag = "sub0";
  S.col.push({ ax: 6.55, az: 14.05, bx: 8.15, bz: 14.05, y0: 0, y1: 2, r: 0.45 });
  tag = "sub1";
  S.col.push({ ax: -12.05, az: 15.2, bx: -10.65, bz: 14.7, y0: 0, y1: 2, r: 0.45 });

  // ---- casse degli alti: sospese fuori dall'angolo dove la pedana larga finisce, girate verso piatto e pubblico, niente sostegni a terra ----
  for (const sx of [-1, 1]) {
    tag = "hi" + (sx > 0 ? 1 : 0);
    const n = V(-sx * 0.45, 0, 0.89).normalize(),
      c = tp(sx * 8.6, 0, -2.04).addScaledVector(n, 0.46),
      sd = V(n.z, 0, -n.x),
      fl = c.y,
      t = new THREE.Group();
    t.position.set(c.x - n.x * 0.46, fl + 0.98, c.z - n.z * 0.46);
    t.rotation.y = Math.atan2(n.x, n.z);
    S.highs.push(t);
    const tl2 = new THREE.Group();
    tl2.rotation.x = 0.09;
    t.add(tl2);
    g.add(t);
    const W2 = 1.2,
      H2 = 0.82,
      D2 = 0.62,
      a = [rbox(W2, H2, D2, 0.02)],
      horn = [],
      cn = [],
      hw = [],
      rg = [];
    for (const x of [-0.29, 0.29]) {
      const h = new THREE.CylinderGeometry(0.27, 0.05, 0.2, 4, 1, true, Math.PI / 4);
      h.rotateX(Math.PI / 2);
      h.scale(1.25, 0.62, 1);
      h.translate(x, 0.19, D2 / 2 - 0.09);
      horn.push(h, cyl(0.045, 0.045, 0.02, 16, x, 0.19, D2 / 2 - 0.17, Math.PI / 2));
      for (const [w, hh, px, py] of [
        [0.5, 0.014, 0, 0.125],
        [0.5, 0.014, 0, -0.125],
        [0.014, 0.26, 0.245, 0],
        [0.014, 0.26, -0.245, 0],
      ])
        rg.push(box(w, hh, 0.02, x + px, 0.19 + py, D2 / 2 + 0.006));
      cn.push(
        cyl(0.165, 0.07, 0.05, 36, x, -0.19, D2 / 2 - 0.015, Math.PI / 2),
        xf(new THREE.SphereGeometry(0.055, 18, 8), x, -0.19, D2 / 2 - 0.01, 0, 0, 0, 1, 1, 0.5),
      );
      rg.push(xf(new THREE.TorusGeometry(0.185, 0.012, 8, 44), x, -0.19, D2 / 2 + 0.008));
    }
    for (const x of [-W2 / 2, W2 / 2])
      for (const y of [-H2 / 2, H2 / 2])
        for (const z of [-D2 / 2, D2 / 2]) hw.push(rbox(0.055, 0.055, 0.055, 0.01, x * 0.985, y * 0.98, z * 0.98));
    hw.push(box(W2 + 0.03, 0.05, 0.05, 0, -H2 / 2 - 0.03, 0.12), box(W2 + 0.03, 0.05, 0.05, 0, -H2 / 2 - 0.03, -0.16));
    for (const x of [-W2 / 2 - 0.012, W2 / 2 + 0.012])
      hw.push(box(0.012, 0.34, 0.07, x, -0.22, 0), cyl(0.04, 0.04, 0.03, 16, x, 0, 0, 0, 0, Math.PI / 2));
    tl2.add(mesh(a, M.black), mesh(horn, M.blackGloss), mesh(cn, M.rubber), mesh(hw, M.blackMetal), mesh(rg, M.inox));
    const Q = (f, q, y) => [c.x + n.x * f + sd.x * q, y, c.z + n.z * f + sd.z * q],
      yb = fl + 0.52; // due mensole che escono dal telaio della pedana
    for (const q of [-0.28, 0.28])
      galv.push(
        beam(Q(0.02, q, fl - 0.1), Q(-0.24, q, fl - 0.1), 0.06, 0.1),
        beam(Q(-0.22, q, fl - 0.12), Q(-0.22, q, yb), 0.06, 0.06),
        beam(Q(-0.22, q, yb), Q(-0.74, q, yb), 0.06, 0.05),
        rod(Q(-0.22, q, fl + 0.02), Q(-0.64, q, yb - 0.02), 0.02),
      );
    galv.push(beam(Q(-0.4, -0.4, yb), Q(-0.4, 0.4, yb), 0.05, 0.05));
    S.speakers.push(V(t.position.x, t.position.y, t.position.z));
  }
  // ---- (il furgone della ditta non c'e' piu': la pochette si porta nella BMW, parcheggiata dietro alla giostra) ----
  tag = "van";
  if (false) {
    const vg = new THREE.Group();
    vg.position.set(16.2, 0, 14.0);
    g.add(vg);
    const body = [
        rbox(5.2, 0.62, 1.95, 0.06, 0, 0.72, 0),
        rbox(3.35, 1.25, 1.92, 0.07, 0.92, 1.58, 0),
        rbox(0.9, 0.4, 1.86, 0.06, -2.1, 1.1, 0),
      ],
      cab = new THREE.Shape();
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
    vg.add(mesh(body, M.sheetWhite));
    const bk = [
        box(5.1, 0.16, 1.9, 0, 0.38, 0),
        rbox(0.12, 0.26, 1.9, 0.03, -2.62, 0.56, 0),
        rbox(0.12, 0.22, 1.9, 0.03, 2.62, 0.56, 0),
      ],
      gl = [];
    for (const x of [-1.65, 1.65])
      for (const z of [-0.86, 0.86]) {
        bk.push(cyl(0.36, 0.36, 0.24, 28, x, 0.36, z, Math.PI / 2));
        inox.push(cyl(0.21, 0.21, 0.25, 24, 16.2 + x, 0.36, 14.0 + z, Math.PI / 2));
      }
    for (const z of [-0.945, 0.945]) {
      const w = new THREE.Shape();
      [
        [-1.62, 1.28],
        [-1.3, 1.92],
        [-0.62, 2.0],
        [-0.62, 1.28],
      ].forEach((p, i) => (i ? w.lineTo(...p) : w.moveTo(...p)));
      const q = new THREE.ShapeGeometry(w);
      if (z < 0) q.rotateY(0);
      q.translate(0, 0, z * 1.004);
      gl.push(q);
      bk.push(
        box(0.16, 0.03, 0.03, -0.75, 1.12, z * 1.01),
        box(0.012, 1.55, 0.012, -0.48, 1.2, z),
        box(0.012, 1.2, 0.012, 0.55, 1.2, z * 1.02),
        box(0.16, 0.03, 0.03, 0.42, 1.1, z * 1.015),
      );
    }
    const ws = new THREE.PlaneGeometry(1.6, 0.98);
    ws.rotateY(-Math.PI / 2);
    ws.rotateZ(-0.463);
    ws.translate(-1.715, 1.56, 0);
    gl.push(ws);
    const wm = std({ color: 0x0a0d10, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide });
    vg.add(mesh(bk, M.black), mesh(gl, wm));
    const lg = textTex(1024, 256, (q) => {
      q.clearRect(0, 0, 1024, 256);
      q.textAlign = "center";
      q.fillStyle = "#c01818";
      q.font = 'italic bold 120px "Segoe Script","Brush Script MT",cursive';
      q.fillText("F.lli Marsico", 512, 120);
      q.fillStyle = "#222";
      q.font = "bold 50px Arial";
      q.fillText("ATTRAZIONI  -  CRAZY DANCE", 512, 210);
    });
    for (const z of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), std({ map: lg, transparent: true, roughness: 0.5 }));
      if (z < 0) o.rotation.y = Math.PI;
      o.position.set(1.15, 1.62, z * 0.972);
      vg.add(o);
    }
    const hit = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.1, 2.05), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 1.1, 0);
    vg.add(hit);
    hit.userData.ctl = { id: "van", type: "btn", label: "Furgone: lascia i soldi della pochette" };
    S.controls.push(hit);
    S.col.push({ ax: 14.6, az: 14.0, bx: 17.8, bz: 14.0, y0: 0, y1: 2.3, r: 1.0 });
  }
  // ---- zeppe di legno sotto la pedana ----
  tag = "wedge";
  const r = rng(5);
  for (let k = 0; k < 14; k++)
    wood.push(rbox(0.18, 0.12, 0.5 + r() * 0.4, 0.015, (r() - 0.5) * 11, 0.06, (r() - 0.5) * 9, 0, r() * 6.28));
  treadW.push(xf(new THREE.PlaneGeometry(1.2, 2), 3.2, 0.07, 0.6, -Math.PI / 2, 0, 0.3));
  galv.push(box(1.2, 0.05, 2, 3.2, 0.04, 0.6, 0, -0.3));

  mk(treadW, M.tread2);
  mk(galv, M.galv);
  mk(alu, M.alu);
  mk(inox, M.inox);
  mk(wood, M.wood);
  g.traverse((o) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  rigX.matrixAutoUpdate = true;
  tag = "booth";
  S.group = g;
  return S;
}

// altezza del pavimento calpestabile
export function floorHeight(x, z, cur) {
  const zt = z / ct,
    r = Math.hypot(x, zt);
  const base = SITE.ground ? SITE.ground(x, z) : 0;
  let best = base;
  const cand = [base];
  if (SITE.floor) {
    const f = SITE.floor(x, z);
    if (f !== null) cand.push(f);
  } else if (r < RP) cand.push(YC + PLATE_Y * ct - zt * sn);
  if (r >= RP && z <= ZC && onDeck(x, zt) && has(secTag(x, zt))) cand.push(planeY(z));
  if (z > ZC - 0.02 && z < ZF && x > XL && x < XR && has("front" + Math.min(3, Math.floor(((x - XL) / (XR - XL)) * 4))))
    cand.push(DECK_Y);
  if (has("fcash") && z > ZB - 0.04 && z < ZF && x > XE && x <= XL) cand.push(DECK_Y);
  if (has("step0") && z >= ZF && z < ZF + 0.5 && x > XE - 0.1 && x < XR + 0.1) cand.push(0.55);
  if (has("step1") && z >= ZF + 0.5 && z < ZF + 1.0 && x > XE - 0.25 && x < XR + 0.25) cand.push(0.37);
  if (has("step2") && z >= ZF + 1.0 && z < ZF + 1.5 && x > XE - 0.4 && x < XR + 0.4) cand.push(0.19);
  if (has("step2") && z >= ZF + 1.5 && z < ZF + 2.5 && x > XE - 0.45 && x < XR + 0.45) cand.push(0.09);
  // cassa e scaletta
  const bx = BOOTH.x - 0.65,
    bz = BOOTH.z - 1.42,
    L = BOOTH.y;
  if (has("booth") && Math.abs(x - BOOTH.x) < 1.22 && Math.abs(z - BOOTH.z) < 1.46) cand.push(L);
  if (has("scal") && Math.abs(x - bx) < 0.44 && z <= bz - 0.03 && z > bz - 0.83)
    cand.push(L - 0.2 * (1 + Math.min(2, Math.max(0, Math.floor((bz - 0.03 - z) / 0.27)))));
  for (const c of cand) if (c <= cur + 0.42 && c > best) best = c;
  return best;
}
