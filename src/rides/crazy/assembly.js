import * as THREE from "three";
import { store, salvaPresto } from "../../engine/profile.js";
import { V, box, cyl, rbox, beam, rod, tube, mesh, xf, clamp, lerp, smooth, rng, std } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { TILT, YC, PLATE_Y, RP, ARM_R0, ARM_L, CAR_H, CROSS_R } from "./ride.js";
import { BOOTH, DECK_Y, tp, EXT, WID, DG, KPZ } from "./structure.js";
import { SITE, has } from "../../engine/site.js";
import { buildPlate, setLeaf } from "./plateparts.js";
import { buildWhite, drive, follow, pose, trailerAt, WF, WL } from "../../engine/vehicles.js";
import { buildScania } from "../../engine/fleet.js";

/* ===== MONTAGGIO (dal camion al collaudo) e SMONTAGGIO (dalle aste al trattore agganciato) ===== */
const LR = RP + 0.7,
  WX0 = -9.21,
  WZ0 = 21.8,
  PARK = [26, 21],
  COLN = ["verde", "blu", "gialla", "rossa"],
  ORD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export function buildAssembly(scene, { S, ride, booth, crowd, audio, me, put, toast, CAM, env }) {
  const SV = () => (A.career ? "cdsAsm" : "cdsAsmLib"),
    A = { on: false, mode: "monta", phases: [], ph: 0, carry: null, busy: null, auto: false, truck: null, hold: 0, level: null };
  const st = ride.state;
  let P,
    PL,
    W,
    T,
    T2,
    rigP,
    marks,
    ghostG,
    rails,
    straps,
    ladder,
    piles,
    root,
    built = false;
  const rig = { x: 0, z: 0, th: 0, pit: 0, rol: 0 };
  const E3 = new THREE.Euler(),
    Q0 = new THREE.Quaternion(),
    q1 = new THREE.Quaternion(),
    v1 = V(0, 0, 0),
    v2 = V(0, 0, 0),
    UP = V(0, 1, 0);

  /* ---------- costruzione dei pezzi separati (una volta sola) ---------- */
  function build() {
    if (built) return;
    built = true;
    root = new THREE.Group();
    scene.add(root);
    rigP = new THREE.Group();
    root.add(rigP);
    P = {};
    const map = {};
    for (const r of S.rec)
      for (const g of r.list) {
        const t = g.userData.t || "rig",
          m = map[t] || (map[t] = new Map());
        if (!m.has(r)) m.set(r, []);
        m.get(r).push(g);
      }
    for (const t in map) {
      const o = new THREE.Group(),
        inn = new THREE.Group();
      o.add(inn);
      const gx = /^sub/.test(t) ? S.subs[+t[3]] : /^hi/.test(t) ? S.highs[+t[2]] : null;
      if (gx) inn.add(gx.clone(true));
      for (const [r, l] of map[t]) {
        const m = mesh(
          l.map((g) => g.clone()),
          r.mat,
          r.shadow,
        );
        m.position.copy(r.parent.position);
        m.quaternion.copy(r.parent.quaternion);
        inn.add(m);
      }
      inn.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(inn),
        c = b.getCenter(V(0, 0, 0)),
        sz = b.getSize(V(0, 0, 0));
      inn.position.copy(c).negate();
      o.position.copy(c);
      P[t] = { t, o, c, sz: Math.max(sz.x, sz.z), y0: b.min.y };
      (/^(rig|foot|arm|afoot|gleg|guide|coda|sost)/.test(t) && t !== "x" ? rigP : root).add(o);
    }
    PL = buildPlate(ride);
    W = buildWhite();
    W.g.position.set(WX0, 0, WZ0);
    scene.add(W.g);
    T = buildScania(0x0f3fa8, true, "F.lli Marsico", "GA 362 MR");
    scene.add(T.g);
    T.KP = KPZ;
    T.LT = 11.95 + DG;
    T2 = buildScania(0xa31414, false, "F.lli Marsico", "FZ 207 DV");
    scene.add(T2.g);
    W.g.visible = T.g.visible = T2.g.visible = false;
    // carico del rimorchio bianco
    const bag = (list) => {
        const g = new THREE.Group();
        for (const [l, m] of list) g.add(mesh(l, m));
        W.g.add(g);
        return g;
      },
      stack = (n, w, h, d, x, z) =>
        [...Array(n)].map((_, k) => box(w, h, d, x, WF + 0.03 + h / 2 + k * (h + 0.012), z + (k % 3) * 0.02));
    W.bag = {};
    W.bag.front = bag([[stack(5, 1.7, 0.09, 1.5, -0.62, -1.9), M.tread2]]);
    W.bag.step = bag([[stack(3, 1.1, 0.14, 1.5, 0.85, -1.9), M.alu]]);
    W.bag.sup = bag([
      [
        [...Array(9)].map((_, k) =>
          beam(
            [0.2 + (k % 3) * 0.12, WF + 0.55 + ((k / 3) | 0) * 0.12, -2.6],
            [0.2 + (k % 3) * 0.12, WF + 0.55 + ((k / 3) | 0) * 0.12, -1.2],
            0.08,
          ),
        ),
        M.galv,
      ],
    ]);
    W.bag.cugni = bag([
      [
        [...Array(22)].map((_, k) =>
          rbox(0.34, 0.12, 0.2, 0.01, 1.2 - (k % 2) * 0.4, WF + 0.56 + ((k / 6) | 0) * 0.13, -2.5 + (k % 3) * 0.28, 0, k),
        ),
        M.wood,
      ],
    ]);
    W.bag.poles = bag([
      [[...Array(10)].map((_, k) => cyl(0.06, 0.06, 5.0, 14, -1.2 + k * 0.16, WF + 2.75, -0.6, Math.PI / 2)), M.chrome],
      [[...Array(8)].map((_, k) => rbox(0.2, 0.07, 3.1, 0.01, -1.2 + k * 0.16, WF + 2.6, -0.6)), M.alu],
      [[...Array(8)].map((_, k) => rbox(0.4, 0.5, 0.1, 0.01, -1.2 + k * 0.34, WF + 2.2, 1.0)), M.black],
    ]);
    W.bag.sub = bag([
      [
        [
          rbox(0.9, 0.72, 0.75, 0.02, -1.0, WF + 1.0, -2.1),
          rbox(0.9, 0.72, 0.75, 0.02, -1.0, WF + 1.75, -2.1),
          rbox(1.2, 0.82, 0.62, 0.02, 0.4, WF + 1.6, -2.1),
        ],
        M.black,
      ],
    ]);
    W.bag.rail = bag([
      [
        [...Array(8)].map((_, k) =>
          beam([-1.45 + k * 0.03, WF + 0.5, -3.6 + k * 0.02], [-1.45 + k * 0.03, WF + 1.5, -0.9], 0.04),
        ),
        M.inox,
      ],
    ]);
    // binari per la cassa
    rails = new THREE.Group();
    root.add(rails);
    {
      const l = [],
        g2 = [];
      for (const x of [-0.85, 0.85]) {
        l.push(beam([WX0 + x, WF + 0.05, 15.0], [WX0 + x, DECK_Y - 0.17, 7.35], 0.12, 0.14));
        for (const z of [13.2, 11.8])
          g2.push(beam([WX0 + x, 0.05, z], [WX0 + x, lerp(DECK_Y - 0.17, WF + 0.05, (z - 7.35) / 7.65) - 0.08, z], 0.08));
      }
      for (let z = 7.6; z < 14.6; z += 1.4)
        l.push(
          beam(
            [WX0 - 0.85, lerp(DECK_Y - 0.2, WF, (z - 7.35) / 7.65), z],
            [WX0 + 0.85, lerp(DECK_Y - 0.2, WF, (z - 7.35) / 7.65), z],
            0.06,
          ),
        );
      rails.add(mesh(l, M.yellowPaint), mesh(g2, M.galv));
    }
    // corde e cinghie, pila dei pezzi sul rimorchio della giostra
    straps = new THREE.Group();
    rigP.add(straps);
    straps.add(
      mesh(
        [
          ...[-1, 1].flatMap((s) => [
            rod([s * 1.72, 4.3, 4.6], [s * 1.3, 1.1, 4.6], 0.02),
            rod([s * 1.72, 3.4, 3.2], [s * 1.3, 1.1, 3.2], 0.02),
            rod([s * 1.45, 4.2, -5.4], [s * 1.28, 1.45, -5.4], 0.02),
            rod([s * 0.8, 3.4, 7.15], [-s * 0.5, 1.0, 7.4], 0.022),
          ]),
          ...[-1, 1].flatMap((s) => [
            beam([s * 1.75, 1.05, 7.65], [s * 1.75, 1.55, 7.65], 0.1),
            beam([s * 1.75, 1.08, 7.0], [s * 1.75, 1.5, 7.62], 0.05),
          ]),
          beam([-1.8, 1.55, 7.65], [1.8, 1.55, 7.65], 0.09),
        ],
        M.galv,
      ),
    );
    piles = {};
    const pile = (id, n, w, h, d, x, y, z, m, gx, gz, par = rigP) => {
      const g = new THREE.Group();
      par.add(g);
      g.userData = { d: V(gx - x, 0.02 - y, gz - z) };
      for (let k = 0; k < n; k++) {
        const dx = (((k * 7) % 5) - 2) * 0.025,
          dz = (((k * 3) % 4) - 1.5) * 0.02,
          yy = y + k * (h + 0.012),
          ww = w - (k % 3) * 0.06,
          dd = d - (k % 2) * 0.08;
        const l =
          id === "base"
            ? [
                box(ww, h, 0.07, x + dx, yy, z + dz - dd / 2),
                box(ww, h, 0.07, x + dx, yy, z + dz + dd / 2),
                box(0.07, h, dd, x + dx - ww / 2, yy, z + dz),
                box(0.07, h, dd, x + dx + ww / 2, yy, z + dz),
                box(ww, h * 0.7, 0.05, x + dx, yy, z + dz),
                box(0.05, h * 0.7, dd, x + dx, yy, z + dz),
              ]
            : [box(ww, h, dd, x + dx, yy, z + dz)];
        const o = mesh(l, m);
        g.add(o);
      }
      piles[id] = { g, n };
    };
    A.pileAt = (id, k) => {
      const g = piles[id].g,
        q = smooth(0, 1, k);
      g.position.copy(g.userData.d).multiplyScalar(q);
      g.position.y += Math.sin(q * Math.PI) * 0.7;
    };
    pile("base", 11, 3.3, 0.03, 2.9, 0, 1.08, 4.6, M.galv, 10.9, -5.6);
    pile("rise", 11, 2.1, 0.03, 1.3, 0, WF + 0.04, 3.9, M.galv, 3.0, 3.9, W.g);
    pile(
      "deck",
      11,
      2.1,
      0.035,
      2.4,
      0,
      WF + 0.04,
      1.6,
      M.galv,
      3.0,
      1.4,
      W.g,
    ); /* pedane e rialzi stanno nel rimorchio bianco: sotto al piatto solo i telai delle sezioni e le transenne */
    PL.curves.forEach((c, i) => {
      c.store = { s: i & 1 ? 1 : -1, n: i >> 1 };
    });
    ladder = new THREE.Group();
    {
      const l = [];
      for (const x of [-0.22, 0.22]) l.push(beam([x, 0, 0], [x, 2.75, -0.85], 0.05, 0.08));
      for (let k = 1; k < 9; k++) l.push(rod([-0.22, k * 0.3, -k * 0.093], [0.22, k * 0.3, -k * 0.093], 0.016));
      ladder.add(mesh(l, M.alu));
    }
    ladder.rotation.y = Math.PI / 8 + Math.PI / 2;
    root.add(ladder);
    // segni a terra e indicatori
    const gm = (txt, col) =>
      new THREE.MeshBasicMaterial({
        map: txt,
        color: col,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    const frameT = (w, h, label) =>
      textTex(512, Math.round((512 * h) / w), (q, cw, chh) => {
        q.clearRect(0, 0, cw, chh);
        q.fillStyle = "rgba(60,220,110,.16)";
        q.fillRect(0, 0, cw, chh);
        q.strokeStyle = "#4dff8a";
        q.lineWidth = 20;
        q.strokeRect(10, 10, cw - 20, chh - 20);
        q.lineWidth = 6;
        for (let y = -cw; y < chh; y += 70) {
          q.globalAlpha = 0.25;
          q.beginPath();
          q.moveTo(0, y);
          q.lineTo(cw, y + cw);
          q.stroke();
        }
        q.globalAlpha = 1;
        q.fillStyle = "#4dff8a";
        q.font = "bold 120px Arial";
        q.textAlign = "center";
        q.save();
        q.translate(cw / 2, chh / 2);
        if (chh > cw * 2) q.rotate(-Math.PI / 2);
        q.fillText(label, 0, 40);
        q.restore();
      });
    const area = (w, h, x, z, label) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm(frameT(w, h, label), 0xffffff));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.03, z);
      m.renderOrder = 4;
      root.add(m);
      return m;
    };
    const arrowT = textTex(128, 128, (q) => {
      q.clearRect(0, 0, 128, 128);
      q.strokeStyle = "#ffe14a";
      q.lineWidth = 22;
      q.lineJoin = "round";
      q.beginPath();
      q.moveTo(18, 92);
      q.lineTo(64, 36);
      q.lineTo(110, 92);
      q.stroke();
    });
    const arrows = (pts) => {
      const g = new THREE.Group(),
        cv = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], 0.035, p[1]))),
        n = Math.round(cv.getLength() / 2.2);
      for (let k = 0; k <= n; k++) {
        const p = cv.getPointAt(k / n),
          t = cv.getTangentAt(k / n),
          m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), gm(arrowT, 0xffffff));
        m.rotation.set(-Math.PI / 2, 0, Math.atan2(-t.x, -t.z), "YXZ");
        m.rotation.order = "YXZ";
        m.rotation.y = Math.atan2(-t.x, -t.z);
        m.rotation.z = 0;
        m.position.copy(p);
        m.renderOrder = 4;
        g.add(m);
      }
      root.add(g);
      return g;
    };
    marks = {
      spot: area(3.6, 16.6, 0, -1.4, "CRAZY DANCE"),
      path: arrows([
        [2, 18],
        [1.5, 15],
        [0.4, 9],
        [0, 3],
        [0, -4],
        [0, -12.5],
      ]),
      park: area(4.4, 8, PARK[0], PARK[1] - 2, "P"),
      hitch: area(2.8, 6.4, 0, -11.0, "TRATTORE"),
      out: arrows([
        [-1.4, -13],
        [-2.6, -16],
        [-1.4, -19.4],
        [2, -21],
        [5.6, -19],
        [7.6, -14.5],
        [8.3, -8],
        [8.6, 2],
        [9, 12],
        [13, 18.6],
        [22, 21],
      ]),
    };
    const dm = new THREE.MeshBasicMaterial({
      color: 0xffd23c,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
    });
    marks.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), dm);
    marks.gem.renderOrder = 30;
    marks.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40), dm.clone());
    marks.ring.rotation.x = -Math.PI / 2;
    marks.ring.renderOrder = 29;
    root.add(marks.gem, marks.ring);
    ghostG = new THREE.Group();
    root.add(ghostG);
    A.ghostM = new THREE.MeshBasicMaterial({ color: 0x4dff8a, transparent: true, opacity: 0.2, depthWrite: false });
    defs();
    hosesCD(0);
  }
  const vis = (t, v) => {
    if (P[t]) P[t].o.visible = v;
  };
  function refresh() {
    // visibilita' di tutto quello che dipende dai pezzi gia' montati
    for (const t in P) if (!/^(rig|van)$/.test(t)) P[t].o.visible = SITE.done.has(t) || !!P[t].show;
    if (P.sostL) {
      P.sostL.o.visible = !SITE.done.has("scCurL");
      P.sostR.o.visible = !SITE.done.has("scCurR");
    }
    const m4 = new THREE.Matrix4(),
      Z = new THREE.Matrix4().makeScale(0, 0, 0);
    S.railInst.bars.forEach((b, i) => {
      if (has(b.userData.t)) {
        m4.makeRotationY(b.ang + (b.flip ? Math.PI : 0));
        m4.setPosition(b.p);
        S.railInst.m.setMatrixAt(i, m4);
      } else S.railInst.m.setMatrixAt(i, Z);
    });
    S.railInst.m.instanceMatrix.needsUpdate = true;
    S.led.poles.info.forEach((l, i) => {
      if (has("pole" + l.pole)) {
        m4.makeRotationY(l.ang);
        m4.setPosition(l.p);
        S.led.poles.mesh.setMatrixAt(i, m4);
      } else S.led.poles.mesh.setMatrixAt(i, Z);
    });
    S.led.poles.mesh.instanceMatrix.needsUpdate = true;
    S.led.steps.info.forEach((l, i) => {
      if (has("step" + l.r)) {
        m4.makeTranslation(l.p.x, l.p.y, l.p.z);
        S.led.steps.mesh.setMatrixAt(i, m4);
      } else S.led.steps.mesh.setMatrixAt(i, Z);
    });
    S.led.steps.mesh.instanceMatrix.needsUpdate = true;
    S.poles.forEach((p) => {
      if (p.washMesh) p.washMesh.visible = has("pole" + p.i);
    });
    S.subs.forEach((g) => {
      g.visible = !SITE.on;
    });
    S.highs.forEach((g) => {
      g.visible = !SITE.on;
    });
    for (const id in piles) {
      const left = A.on
        ? 11 - [...Array(11).keys()].filter((j) => SITE.done.has(id + j) || (A.carry && A.carry.t === id + j)).length
        : 0;
      piles[id].g.children.forEach((o, k) => {
        o.visible = k < left;
      });
    }
    const B = W.bag,
      d = SITE.done;
    B.front.children[0].visible = !d.has("front3");
    {
      const cur2 = A.carry || A.busy;
    }
    B.step.visible = !d.has("step2");
    B.sup.visible = !d.has("fsup");
    B.cugni.visible = !d.has("cugni");
    B.poles.visible = !d.has("pole9");
    B.sub.visible = !d.has("hi1");
    B.rail.visible = !d.has("railF");
    booth.base.visible = !!(
      !SITE.on ||
      d.has("cbase") ||
      (A.carry && A.carry.o === booth.base) ||
      (A.busy && A.busy.o === booth.base)
    );
  }
  /* ---------- pose ---------- */
  const HG = V(0, 0, 0),
    qF = new THREE.Quaternion(),
    ZA = V(0, 0, 1);
  function legFold(k) {
    const f = 1 - smooth(0, 0.7, k),
      d = (1 - smooth(0.7, 1, k)) * 0.0;
    for (const [t, sd] of [
      ["gleg", -1],
      ["glegB", 1],
    ]) {
      const q = P[t];
      if (!q) continue;
      HG.set(sd * (1.1 + WID), 1.06, q.c.z);
      qF.setFromAxisAngle(ZA, ((-sd * Math.PI) / 2) * f);
      q.o.quaternion.copy(qF);
      q.o.position.copy(q.c).sub(HG).applyQuaternion(qF).add(HG);
      q.o.position.y += d;
    }
  }
  function setCoda(e) {
    for (const t of ["coda", "guide"]) if (P[t]) P[t].o.position.z = P[t].c.z + EXT * e;
  }
  A.setCoda = setCoda;
  function rigPose() {
    const set = (o) => {
      o.position.set(rig.x, rig.y || 0, rig.z);
      o.rotation.set(rig.pit, rig.th, rig.rol, "YXZ");
    };
    set(rigP);
    set(ride.group);
    set(S.rigX);
  }
  const FZ = 1.75,
    XS = 0.385; // in viaggio il braccio chiuso parte a 1,75 m dal centro e la croce e' tirata dentro di XS: cosi' le 4 gondole in fila stanno tutte dentro
  function armPose(k, u) {
    const a = ((k * 2 + 1) * Math.PI) / 4,
      sx = Math.sign(Math.cos(a)),
      sz = Math.sign(-Math.sin(a)),
      r = ride.arms[k].root,
      rc = sz < 0 ? Math.PI / 2 : Math.PI * 1.5,
      q = smooth(0, 1, u);
    r.position.set(lerp(sx * 0.8, Math.cos(a) * ARM_R0, q), -0.06, lerp(sz * FZ, -Math.sin(a) * ARM_R0, q));
    r.rotation.y = lerp(rc, a, q);
    if (PL.links) {
      const l = PL.links[k];
      l.visible = u < 0.98;
      l.scale.z = Math.max(0.02, 1 - q);
    }
    {
      const cr = ride.arms[k].cross;
      if (cr.userData.y0 === undefined) cr.userData.y0 = cr.position.y;
      cr.position.x = ARM_L - XS * (1 - q);
      cr.position.y = cr.userData.y0 + (1 - q) * 0.01;
    }
    /* da chiusa la croce resta al livello del piatto (1 cm sopra) */ PL.sup[k].position.x = -XS * (1 - q);
  }
  function wingPose(i, u) {
    const g = PL.sect[i].g,
      q = smooth(0, 1, u);
    if (i === 0) {
      g.rotation.y = lerp(-Math.PI / 2, 0, q);
      g.position.set(lerp(1.68, 0, q), 0, lerp(0.1, 0, q));
    } else {
      g.rotation.y = lerp(Math.PI * 1.5, Math.PI, q);
      g.position.set(lerp(-1.68, 0, q), 0, lerp(0.1, 0, q));
    }
  }
  // curve: in viaggio stanno dentro al rimorchio, coricate attorno al basamento fra la fascia gialla e il centro (3 per lato); poi a terra; poi sul bordo
  function curveStore(i) {
    const c = PL.curves[i],
      q = c.store;
    if (!c.sp) {
      c.sp = V(q.s * 1.86, 1.08 + q.n * 0.055 - YC - PLATE_Y, 0.22);
      c.sq = new THREE.Quaternion()
        .setFromAxisAngle(V(0, 0, 1), (-q.s * Math.PI) / 2)
        .multiply(new THREE.Quaternion().setFromAxisAngle(UP, (q.s * Math.PI) / 2 - c.mid));
      c.gp =
        q.s < 0
          ? V(-10.75 - q.n * 0.06, 0.14 + q.n * 0.012 - YC - PLATE_Y, -4.6)
          : V(10.35 + q.n * 0.06, 0.14 + q.n * 0.012 - YC - PLATE_Y, 5.0);
    }
    return c;
  }
  function curveLoad(s1, k) {
    PL.curves.forEach((c0, i) => {
      const c = curveStore(i);
      if (c.store.s !== s1) return;
      const q = smooth(0, 1, k);
      c.o.position.copy(c.sp).lerp(c.gp, q);
      c.o.position.y += Math.sin(q * Math.PI) * 0.25;
      c.o.quaternion.copy(c.sq);
    });
  }
  function curvePose(i, k) {
    const c = curveStore(i),
      q = smooth(0, 1, k);
    c.o.position.copy(c.gp).lerp(c.c, q);
    c.o.position.y += Math.sin(q * Math.PI) * 0.5;
    c.o.quaternion.copy(c.sq).slerp(Q0, q);
  }
  // 4 gondole in fila per croce: le due in linea col braccio e le due smontate (una sul centro, una in punta)
  const TRAV = { 0: -Math.PI / 2, 2: Math.PI / 2, 1: Math.PI / 2, 3: -Math.PI / 2 }; // dal centro: verso il centro, verso il centro, verso fuori, verso il centro (come nella foto dall'alto)
  // una smontata sta in mezzo fra le due saldate; l'altra davanti, piu' bassa vicino al piatto, appoggiata sul suo attacco della croce girato verso il piatto
  function extraStore(k, j) {
    const X = ride.arms[k];
    return j === 1
      ? {
          p: V(-0.145, CAR_H + 0.05, 0),
          q: new THREE.Quaternion(),
          ap: V(-ARMST, -0.3, 0.22),
          aq: new THREE.Quaternion().setFromAxisAngle(UP, Math.PI),
          X,
        }
      : {
          p: V(-1.55 - CROSS_R, CAR_H - 0.34, 0),
          q: new THREE.Quaternion(),
          ap: V(-ARMST, -0.3, -0.22),
          aq: new THREE.Quaternion().setFromAxisAngle(UP, Math.PI),
          X,
        };
  }
  const ARMST = 1.9,
    LEAFC = 1; // in viaggio le antine davanti e dietro stanno gia' coricate (dal fianco si vedono solo le ante dei bracci, come nella foto) // gli attacchi smontati stanno coricati sul braccio
  // tubi dell'aria e cavi fra il trattore e il rimorchio: si vedono staccare (e riattaccare nello smontaggio)
  function hosesCD(k) {
    if (!T) return;
    if (!A.hoseG) {
      const g = (A.hoseG = new THREE.Group());
      T.g.add(g);
      g.position.set(0, 1.55, -3.32);
      const cs = [0xd8b020, 0xc02020, 0x2a2a2a];
      [-0.22, 0, 0.22].forEach((x, i) => {
        const c = new THREE.CatmullRomCurve3([V(x, 0, 0), V(x * 1.1, -0.55, 0.9), V(x * 0.9, -0.3, 1.8), V(x, -0.4, 2.35)]);
        g.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(c, 24, 0.028, 6),
            new THREE.MeshStandardMaterial({ color: cs[i], roughness: 0.6 }),
          ),
        );
      });
    }
    const q = smooth(0, 1, k);
    A.hoseG.visible = q < 0.999;
    A.hoseG.rotation.x = -q * 1.2;
    A.hoseG.scale.z = 1 - q * 0.5;
  }
  function extraPlace(k, j, u) {
    const X = ride.arms[k],
      b = (j * Math.PI) / 2,
      q = smooth(0, 1, u),
      r = extraStore(k, j);
    for (const [o, p0, pos, q0] of [
      [X.armN[j], r.ap, V(0, 0, 0), r.aq],
      [X.pivs[j], r.p, V(Math.cos(b) * CROSS_R, CAR_H, -Math.sin(b) * CROSS_R), r.q],
    ]) {
      o.position.copy(p0).lerp(pos, q);
      o.position.y += Math.sin(q * Math.PI) * 1.3;
      o.quaternion.copy(q0).slerp(q1.setFromAxisAngle(UP, b), q);
    }
    X.dome = u >= 1 && [1, 3].every((n) => n === j || SITE.done.has("ex" + k + n));
  }
  function boothPose(k) {
    const z = lerp(16.35, BOOTH.z, smooth(0, 1, k)),
      t = clamp((z - BOOTH.z) / 5.4),
      y = lerp(BOOTH.y, WF + 0.13, t),
      y2 = lerp(BOOTH.y, WF + 0.13, clamp((z + 0.4 - BOOTH.z) / 5.4));
    booth.group.position.set(BOOTH.x, y, z);
    booth.group.rotation.x = -Math.atan2(y2 - y, 0.4);
  }

  /* ---------- definizione delle operazioni ---------- */
  function defs() {
    const F = (A.mount = []),
      ALL = (A.all = {});
    let cur;
    const phase = (name, why) => {
      cur = { name, why, list: [] };
      F.push(cur);
    };
    const op = (id, text, p, dur, fx, o = {}) =>
      cur.list.push((ALL[id] = { kind: "op", id, text, p: p.isVector3 ? () => p : p, dur, fx, r: 2.8, ...o }));
    const piece = (t, text, sto, o = {}) => {
      const q = P[t];
      cur.list.push(
        (ALL[t] = {
          kind: "piece",
          id: t,
          t,
          text,
          o: q ? q.o : o.o,
          c: q ? q.c : o.c,
          sz: q ? q.sz : o.sz || 2,
          st: sto,
          p: () => v2.copy(q ? q.c : o.c),
          dur: 0.9,
          fx: () => {},
          r: Math.max(2.8, Math.min(4.2, (q ? q.sz : 2) / 2 + 1.6)),
          ...o,
          tag: t,
        }),
      );
    };
    const wSide = V(WX0 + 2.3, 1.2, 18.2),
      gB = V(10.5, 0.6, -5.6),
      gR = V(10.5, 0.6, -3.4),
      gD = V(10.5, 0.6, -1.2);
    phase("Posiziona la cassa", "La cassa scende sui binari dal rimorchio bianco");
    op("wopen", "Apri i portelloni e il fianco del rimorchio bianco", V(WX0, 1.5, 14.0), 2.4, (k) => W.open(k), { snd: 1 });
    piece("cbase", "struttura che sostiene la cassa", V(WX0, 1.2, 14.2), { o: booth.base, c: BOOTH.clone(), sz: 2.6, low: 1 });
    op("cugni", "Metti i cugni sotto la struttura e portala a livello", V(BOOTH.x + 1.3, 0.4, BOOTH.z + 1.2), 1.4, (k) => {
      booth.base.position.y = BOOTH.y - 0.05 * (1 - k);
    });
    op("bin", "Aggancia i binari fra rimorchio e struttura", V(WX0, 0.9, 12.4), 1.5, (k) => {
      rails.visible = k > 0 && !SITE.done.has("cassa2");
      rails.position.z = (1 - k) * 4;
    });
    op("cassa", "Tieni premuto F: fai scendere la cassa sui binari", V(BOOTH.x + 1.9, 1.2, 11.2), 9, (k) => boothPose(k), {
      hold: 1,
      tags: ["booth"],
      r: 3.4,
    });
    op("cassa2", "Togli i binari", V(WX0, 0.9, 12.0), 1.2, (k) => {
      rails.visible = k < 1;
      rails.position.z = k * 4;
    });
    phase("Posiziona il Crazy Dance", "Guida il trattore fino al riquadro verde");
    cur.list.push({
      kind: "drive",
      id: "guida",
      text: "Sali sul trattore e porta il Crazy Dance nel riquadro verde (segui le frecce)",
      p: () =>
        v2.set(T.x + Math.cos(T.psi) * -1.8 - Math.sin(T.psi) * 4.6, 1.4, T.z + Math.sin(T.psi) * 1.8 - Math.cos(T.psi) * 4.6),
      r: 3.2,
      path: [
        [1.5, 17],
        [0.4, 10],
        [0, 4],
        [0, KPZ],
      ],
      goal: () => {
        const t = trailerAt(T);
        return Math.abs(t.x) < 0.9 && Math.abs(t.z) < 1.15 && Math.abs(t.th) < 0.12;
      },
      snap: 1,
    });
    phase("Stacca il trattore e metti a livello", "Piedi, sgancio, stabilizzatori e bolla");
    op(
      "gleg",
      "Apri e abbassa i piedi del collo d’oca (in viaggio stanno piegati verso dentro)",
      V(-1.9, 0.9, -8.5),
      2.4,
      (k) => legFold(k),
      { tags: ["gleg", "glegB"], live: "gleg" },
    );
    op("ralla", "Stacca tubi e cavi e sgancia la ralla", V(1.8, 1.1, -7.4), 1.4, (k) => hosesCD(k), { snd: 1 });
    cur.list.push({
      kind: "drive",
      id: "via",
      text: "Porta via il trattore fino al parcheggio P",
      solo: 1,
      p: () =>
        v2.set(T.x + Math.cos(T.psi) * -1.8 - Math.sin(T.psi) * 4.6, 1.4, T.z + Math.sin(T.psi) * 1.8 - Math.cos(T.psi) * 4.6),
      r: 3.2,
      path: [
        [-1.0, -10.4 - DG],
        [-2.5, -13.6 - DG],
        [-1.8, -17.4 - DG],
        [1.8, -19.5 - DG],
        [5.4, -17.8 - DG],
        [7.4, -13.6 - DG],
        [8.2, -8 - DG / 2],
        [8.5, -1],
        [8.8, 6],
        [9.4, 13],
        [13, 18.6],
        [20, 20.8],
        [27, 21],
      ],
      goal: () => Math.hypot(T.x - PARK[0], T.z - PARK[1]) < 3.4,
    });
    ["davanti sinistro", "davanti destro", "ruote sinistro", "ruote destro"].forEach((n, i) => {
      const c = P["arm" + i].c,
        s = Math.sign(c.x);
      op(
        "arm" + i,
        `Stabilizzatore ${n}: sfila il braccio, metti i cugni e il cilindro`,
        V(s * 2.9, 0.7, c.z),
        2.0,
        (k) => {
          const u = smooth(0, 0.6, k),
            d = smooth(0.55, 1, k);
          P["arm" + i].o.position.x = c.x - s * (1 - u) * 1.12;
          P["afoot" + i].o.visible = P["foot" + i].o.visible = k > 0.5;
          P["afoot" + i].o.position.y = P["afoot" + i].c.y + (1 - d) * 0.25;
          P["foot" + i].o.position.y = P["foot" + i].c.y + (1 - d) * 0.18;
        },
        { tags: ["arm" + i, "afoot" + i, "foot" + i] },
      );
    });
    cur.list.push({
      kind: "level",
      id: "bolla",
      text: "Porta a livello con le frecce ↑ ↓ ← → (bolla al centro)",
      p: () => v2.set(-2.2, 1, 0),
      r: 4,
    });
    phase("Scarica il rimorchio", "Si scarica tutto tranne il gruppo elettrogeno");
    op("scBase", "Scarica i telai delle 11 sezioni dalla coda", V(1.9, 1.2, 4.9), 3, (k) => A.pileAt("base", k));
    op("scRise", "Scarica i rialzi e le traverse dal rimorchio bianco", V(WX0 + 2.2, 1.2, WZ0 + 3.9), 3, (k) =>
      A.pileAt("rise", k),
    );
    op("scDeck", "Scarica le pedane dal rimorchio bianco", V(WX0 + 2.2, 1.2, WZ0 + 1.6), 3, (k) => A.pileAt("deck", k));
    op("scCurR", "Scarica le 3 curve di destra", V(1.9, 1.2, 0.4), 3, (k) => curveLoad(1, k), { r: 3.4 });
    op("scCurL", "Scarica le 3 curve di sinistra e togli i loro sostegni", V(-1.9, 1.2, 0.4), 3, (k) => curveLoad(-1, k), {
      r: 3.4,
    });
    phase("Apri il piatto", "Antine, mini bracci, 4 bracci coi perni, curve");
    op("corde", "Togli corde e cinghie", V(2.1, 1.4, 4.8), 1.2, (k) => {
      const q = smooth(0, 1, k);
      straps.visible = q < 0.98;
      straps.scale.set(1, Math.max(0.02, 1 - q), 1);
    });
    op("wing0", "Apri l’antina di destra (in mezzo ai bracci)", V(3.2, 1.6, 2.4), 3, (k) => wingPose(0, k));
    op("wing4", "Apri l’antina di sinistra", V(-3.2, 1.6, 2.4), 3, (k) => wingPose(4, k));
    op(
      "mini0",
      "Blocca l’antina destra coi mini bracci",
      V(2.4, 1.5, 0),
      1,
      (k) => {
        PL.mini[0].visible = k > 0.03;
        PL.mini[0].scale.setScalar(Math.max(0.03, smooth(0, 1, k)));
      },
      { snd: 1 },
    );
    op(
      "mini1",
      "Blocca l’antina sinistra coi mini bracci",
      V(-2.4, 1.5, 0),
      1,
      (k) => {
        PL.mini[1].visible = k > 0.03;
        PL.mini[1].scale.setScalar(Math.max(0.03, smooth(0, 1, k)));
      },
      { snd: 1 },
    );
    [0, 3, 1, 2].forEach((k) => {
      const a = ((k * 2 + 1) * Math.PI) / 4;
      op(
        "open" + k,
        `Apri il braccio della croce ${COLN[k]}`,
        V(Math.cos(a) * 3.3, 1.7, -Math.sin(a) * 4.4),
        3.4,
        (u) => armPose(k, u),
        { r: 4 },
      );
    });
    [0, 3, 1, 2].forEach((k) => {
      const a = ((k * 2 + 1) * Math.PI) / 4;
      op(
        "pin" + k,
        `Attacca il braccio ${COLN[k]} al corpo centrale (perni)`,
        V(Math.cos(a) * 2.1, 1.6, -Math.sin(a) * 2.1),
        1,
        (u) => {
          PL.pins[k].visible = u > 0.3;
          PL.ties[k * 2 + 1].visible = PL.ties[k * 2].visible = u > 0.6;
        },
        { snd: 1, r: 3.2 },
      );
    });
    for (let i = 0; i < 6; i++) {
      const c = PL.curves[i];
      op(
        "curva" + i,
        `Monta la curva ${i + 1} di 6`,
        () => v2.set(c.c.x, 1.9, c.c.z),
        2.2,
        (k) => curvePose(i, k),
        { r: 4.2, snd: 1 },
      );
    }
    phase("Apri tutta la pedana del piatto", "Abbassa le ante dei bracci e delle antine");
    [0, 4, 2, 6, 1, 3, 5, 7].forEach((i) => {
      const a = (i * Math.PI) / 4,
        nm =
          i & 1
            ? `le ante del braccio ${COLN[(i - 1) / 2]}`
            : `l’antina ${["di destra", "di dietro", "di sinistra", "davanti"][i / 2]}`;
      op(
        "leaf" + i,
        (i === 2 || i === 6 ? "Monta e abbassa " : "Abbassa ") + nm,
        V(Math.cos(a) * 5, 1.8, -Math.sin(a) * 5),
        2.6,
        (k) => {
          PL.sect[i].lf.forEach((l, j) => {
            const u = l.userData;
            if (u.hid) l.visible = k > 0.01;
            setLeaf(l, lerp(u.k0 || 0, 1, j ? smooth(0.2, 1, k) : smooth(0, 0.8, k)));
          });
        },
        { r: 4.6, snd: 1 },
      );
    });
    phase("Monta le croci", "Sali con la scala: bracci mancanti con le gondole, sostegni, palla piccola");
    piece("scala", "scala per salire sul piatto", V(WX0 + 2.3, 1.2, 16.6), {
      o: ladder,
      c: V(Math.cos(Math.PI / 8) * LR, 0, -Math.sin(Math.PI / 8) * LR),
      sz: 2,
    });
    for (let k = 0; k < 4; k++)
      for (const j of [1, 3]) {
        op(
          `ex${k}${j}`,
          `Sul piatto: posiziona il braccio mancante ${j === 1 ? 1 : 2} della croce ${COLN[k]}`,
          () => ride.arms[k].cross.getWorldPosition(v2).setY(2.5),
          3.2,
          (u) => extraPlace(k, j, u),
          { top: 1, r: 3.4 },
        );
      }
    for (let k = 0; k < 4; k++)
      op(
        "sup" + k,
        `Sul piatto: togli i sostegni da viaggio della croce ${COLN[k]}`,
        () => ride.arms[k].cross.getWorldPosition(v2).setY(2.4),
        1.2,
        (u) => {
          PL.sup[k].visible = u < 1;
          PL.sup[k].position.y = u * 0.7;
        },
        { top: 1, r: 3.4 },
      );
    op(
      "palla",
      "Sul piatto: monta la palla piccola sopra quella grande",
      V(1.0, 3.2, 0.4),
      2,
      (k) => {
        ride.ball2.visible = k > 0;
        ride.ball2.position.y = (1 - smooth(0, 1, k)) * 1.2;
        ride.ballLeds(k >= 1);
      },
      { top: 1, r: 3 },
    );
    piece("scala2", "scala: rimettila nel rimorchio bianco", V(Math.cos(Math.PI / 8) * LR, 0.6, -Math.sin(Math.PI / 8) * LR), {
      o: ladder,
      c: V(WX0 + 2.3, 0.2, 16.6),
      sz: 2,
      off: ["scala", "scala2"],
    });
    phase(
      "11 sezioni attorno al piatto",
      "Cala giu’ la guida coi limiti di velocita’ e i catarifrangenti dalla coda: fa da guida. Poi le sezioni dalla 1 (lato sinistro) alla 11 (lato destro), la 6 e’ quella centrale. Poi inclina il piatto",
    );
    /* il rimorchio non si allunga ne' si accorcia: la coda resta fissa */
    op(
      "guide",
      "Scendi la guida coi catarifrangenti dalla coda del rimorchio",
      V(0, 0.8, 7.6),
      2.2,
      (k) => {
        P.guide.o.position.y = P.guide.c.y + (1 - smooth(0, 1, k)) * 0.78;
      },
      { tags: ["guide"], live: "guide", snd: 1 },
    );
    ORD.forEach((j, n) =>
      piece(
        "base" + j,
        `sezione ${n + 1} di 11${n < 5 ? " (lato sinistro)" : n === 5 ? " (centrale, sulla guida coi limiti di velocita’ calata giu’)" : " (lato destro)"}`,
        gB,
        { low: 1 },
      ),
    );
    op(
      "tilt",
      "Tieni premuto F: inclina il piatto verso il pubblico coi pistoni del basamento",
      V(-2.4, 1.2, 1.4),
      6,
      (k) => {
        ride.tilt.rotation.x = TILT * smooth(0, 1, k);
        if (k >= 1) swapPlate(true);
        else swapPlate(false);
      },
      { hold: 1, r: 3.6 },
    );
    op(
      "lev2",
      "Regola i martinetti: porta tutto a livello",
      V(0, 0.6, 9.2),
      2.2,
      (k) => {
        for (let j = 0; j < 11; j++) P["base" + j].o.position.y = P["base" + j].c.y - (1 - k) * 0.012;
      },
      { tags: ["wedge"] },
    );
    phase(
      "Rialzi, traverse e pedane",
      "Rialzi e pedane sulle 11 sezioni, poi dietro le piccole pedane sui cavalletti, le ringhiere",
    );
    ORD.forEach((j, n) => piece("rise" + j, `rialzi e traverse della sezione ${n + 1}`, gR));
    ORD.forEach((j, n) => piece("deck" + j, `pedana della sezione ${n + 1}`, gD));
    [6, 5, 4, 3, 2, 1, 0].forEach((j, n) =>
      piece("exts" + j, `cavalletti a traliccio dietro ${n + 1} di 7`, wSide, { low: 1, r: 4.2 }),
    );
    [6, 5, 4, 3, 2, 1, 0].forEach((j, n) => piece("ext" + j, `piccola pedana dietro ${n + 1} di 7`, wSide, { r: 4.2 }));
    piece("railB", "ringhiere dietro", wSide, { r: 9, p: () => v2.set(0, 2.6, -7.6) });
    piece("railL", "ringhiere lato cassa", wSide, { r: 6 });
    piece("railR", "ringhiere lato destro", wSide, { r: 6 });
    phase(
      "Pedana davanti: prima la struttura, poi le pedane, 3 scalini da mezzo metro e la contro pedana da 1 m",
      "Sostegni, contro pedana davanti, gradini",
    );
    piece("fsup", "sostegni della scalinata e della contro pedana", wSide, { r: 6 });
    for (let i = 0; i < 4; i++) piece("front" + i, `contro pedana, pezzo ${i + 1} di 4`, wSide, { low: 1 });
    piece("fcash", "pedana davanti allo sportello", wSide, { low: 1 });
    for (let i = 2; i >= 0; i--) piece("step" + i, `gradino ${3 - i} di 3`, wSide, { low: 1, r: 6 });
    piece("railF", "ringhiere davanti", wSide, { r: 6 });
    piece("scal", "scaletta della cassa", wSide, { r: 4 });
    phase("Messa a terra e collegamenti", "Puntazza ben profonda, poi gruppo → quadro bianco in cassa → quadro sotto al piatto");
    op(
      "terra",
      "Tieni premuto F: pianta la puntazza di terra con la mazza, ben profonda",
      V(S.earth.x, 0.5, S.earth.z),
      7,
      (k) => {
        P.terra.show = k > 0;
        P.terra.o.visible = k > 0;
        const n = Math.floor(k * 11),
          f = k * 11 - n;
        P.terra.o.position.y = P.terra.c.y + (1 - Math.min(1, (n + Math.max(0, f - 0.82) / 0.18) / 11)) * 1.42;
        if (n !== A.hits && k > 0) {
          A.hits = n;
          if (A.busy) audio.snap(0.9);
        }
      },
      { hold: 1, snd: 1 },
    );
    piece("terraw", "filo giallo-verde: dal telaio alla puntazza", V(-1.6, 1.0, -9.0), {
      wire: 1,
      p: () => v2.set(S.earth.x, 0.3, S.earth.z),
      r: 2.4,
    });
    const cab = S.cabinet;
    piece("cab0", "cavo 3 fasi del gruppo: attaccalo al quadro bianco sotto il bancone in cassa", V(-1.9, 1.5, -8.85), {
      wire: 1,
      plug: V(cab.x, cab.y + 0.15, cab.z),
      p: () => v2.set(cab.x, cab.y + 0.2, cab.z + 0.2),
      r: 2.2,
    });
    piece(
      "cab1",
      "cavo di potenza (spina industriale rossa): dal quadro bianco alla presa sotto al piatto",
      V(cab.x, cab.y + 0.2, cab.z + 0.2),
      { wire: 1, p: () => v2.set(-1.7, 1.1, -2.5), r: 2.4 },
    );
    piece("cab2", "spina dei comandi: dal quadro bianco al quadro sotto al piatto", V(cab.x, cab.y + 0.2, cab.z + 0.2), {
      wire: 1,
      p: () => v2.set(-1.7, 1.1, -2.8),
      r: 2.4,
    });
    phase("Aste, fari Fun-Led e lucine", "Le aste coi fari e le lucine attorno ai pali");
    [9, 0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((i, n) =>
      piece(
        "pole" + i,
        `asta ${n + 1} di 10${S.poles[i].fun ? " (faro Fun-Led e lucine)" : S.poles[i].col ? " (fari bianchi e lucine)" : " (fari bianchi dietro)"}`,
        wSide,
        { up: 1, r: 3 },
      ),
    );
    phase("Impianto audio", "Subwoofer davanti e alti sospesi agli angoli");
    piece("sub0", "subwoofer davanti a destra", wSide);
    piece("sub1", "subwoofer davanti a sinistra", wSide);
    piece("hi0", "cassa degli alti, angolo sinistro", wSide);
    piece("hi1", "cassa degli alti, angolo destro", wSide);
    phase("Collaudo", "Via il rimorchio bianco, poi gruppo e giro di prova");
    cur.list.push({
      kind: "leave",
      id: "bianco",
      text: "Manda via il rimorchio bianco",
      p: () => v2.set(W.g.position.x + 2.2, 1.4, W.g.position.z + 6),
      r: 4,
    });
    defsD();
  }
  /* ---------- smontaggio: le stesse operazioni al contrario ---------- */
  function defsD() {
    const D = (A.dism = []),
      ALL = A.all;
    let cur;
    const phase = (name, why) => {
      cur = { name, why, list: [] };
      D.push(cur);
    };
    const inv = (id, text) => {
        const a = ALL[id];
        if (!a) throw new Error("smontaggio: " + id);
        cur.list.push(
          a.kind === "piece"
            ? { ...a, id: "-" + id, inv: 1, text: text || a.text.split(":")[0], src: a }
            : { ...a, id: "-" + id, inv: 1, text: text || a.text, fx: (k) => a.fx(1 - k), src: a },
        );
      },
      fwd = (id, nid, text) => cur.list.push({ ...ALL[id], id: nid || id, text: text || ALL[id].text });
    phase("Fari, aste, audio e messa a terra", "Arriva il rimorchio bianco, si smonta tutto quello che sta in alto");
    cur.list.push({
      kind: "arrive",
      id: "arriva",
      text: "Fai arrivare il rimorchio bianco",
      p: () => v2.set(WX0 + 2.0, 1.2, 13.6),
      r: 4,
    });
    inv("wopen", "Apri i portelloni e il fianco del rimorchio bianco");
    cur.list[1].fx = (k) => W.open(k);
    [8, 7, 6, 5, 4, 3, 2, 1, 0, 9].forEach((i, n) => inv("pole" + i, `asta ${n + 1} di 10 coi fari`));
    ["hi1", "hi0", "sub1", "sub0"].forEach((t) => inv(t));
    inv("cab2", "spina dei comandi");
    inv("cab1", "cavo di potenza (spina rossa)");
    inv("cab0", "cavo 3 fasi del gruppo");
    inv("terraw", "filo giallo-verde della terra");
    inv("terra", "Tieni premuto F: sfila la puntazza di terra");
    phase("Pedana posteriore", "Ringhiere, piccole pedane e cavalletti dietro al piatto");
    inv("railB", "ringhiere dietro");
    const ex = [0, 1, 2, 3, 4, 5, 6];
    ex.forEach((j, n) => inv("ext" + j, `piccola pedana dietro ${n + 1} di 7`));
    ex.forEach((j, n) => inv("exts" + j, `cavalletti a traliccio dietro ${n + 1} di 7`));
    phase("Pedana attorno al piatto, scalinata e contro pedana", "Gradini, contro pedana, pedane e rialzi, 11 sezioni");
    inv("railF", "ringhiere davanti");
    [0, 1, 2].forEach((i) => inv("step" + i, `gradino ${i + 1} di 3`));
    inv("fcash", "pedana davanti allo sportello");
    [3, 2, 1, 0].forEach((i) => inv("front" + i, `contro pedana, pezzo ${4 - i} di 4`));
    inv("fsup", "sostegni della scalinata");
    inv("railR", "ringhiere lato destro");
    inv("railL", "ringhiere lato cassa");
    const wd = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    wd.forEach((j, n) => inv("deck" + j, `pedana attorno al piatto ${n + 1} di 11`));
    wd.forEach((j, n) => inv("rise" + j, `rialzi ${n + 1} di 11`));
    inv("tilt", "Tieni premuto F: rimetti in piano il piatto coi pistoni");
    inv("lev2", "Togli zeppe e cugni, abbassa i martinetti");
    ORD.slice()
      .reverse()
      .forEach((j, n) => inv("base" + j, `sezione ${n + 1} di 11 (telaio di base)`));
    inv("guide", "Rialza la guida coi catarifrangenti");
    phase("Smonta le croci", "Scala, palla piccola, sostegni da viaggio, bracci con le gondole");
    fwd("scala", "scalaD");
    cur.list[cur.list.length - 1].tag2 = "scala";
    inv("palla", "Sul piatto: smonta la palla piccola");
    for (let k = 0; k < 4; k++) inv("sup" + k, `Sul piatto: rimetti i sostegni da viaggio alla croce ${COLN[k]}`);
    for (let k = 0; k < 4; k++)
      for (const j of [3, 1])
        inv(`ex${k}${j}`, `Sul piatto: smonta il braccio ${j === 3 ? 1 : 2} della croce ${COLN[k]} con la gondola`);
    fwd("scala2", "scalaE", "scala: rimettila nel rimorchio bianco");
    phase("Smonta il piatto e chiudilo", "Ante, curve, bracci, antine, carico sul rimorchio, stabilizzatori");
    [7, 5, 3, 1, 6, 2, 4, 0].forEach((i) =>
      inv(
        "leaf" + i,
        i & 1
          ? `Alza le ante del braccio ${COLN[(i - 1) / 2]}`
          : i === 2 || i === 6
            ? `Alza e togli l’antina ${["di destra", "di dietro", "di sinistra", "davanti"][i / 2]} (va nel carico)`
            : `Alza l’antina ${["di destra", "di dietro", "di sinistra", "davanti"][i / 2]}`,
      ),
    );
    for (let i = 5; i >= 0; i--) inv("curva" + i, `Smonta la curva ${6 - i} di 6`);
    [2, 1, 3, 0].forEach((k) => inv("pin" + k, `Togli i perni del braccio ${COLN[k]}`));
    [2, 1, 3, 0].forEach((k) => inv("open" + k, `Chiudi il braccio della croce ${COLN[k]}`));
    inv("mini1", "Togli i mini bracci di sinistra");
    inv("mini0", "Togli i mini bracci di destra");
    inv("wing4", "Chiudi l’antina di sinistra");
    inv("wing0", "Chiudi l’antina di destra");
    inv("scCurL", "Rimetti i sostegni e carica le 3 curve di sinistra sul rimorchio");
    inv("scCurR", "Rimetti i sostegni e carica le 3 curve di destra sul rimorchio");
    inv("scDeck", "Carica le pedane sul collo d’oca");
    inv("scRise", "Carica i rialzi sul collo d’oca");
    inv("scBase", "Carica i telai delle 11 sezioni in coda");
    inv("corde", "Lega tutto con corde e cinghie");
    [3, 2, 1, 0].forEach((i) =>
      inv("arm" + i, `Rientra lo stabilizzatore ${["davanti sinistro", "davanti destro", "ruote sinistro", "ruote destro"][i]}`),
    );
    phase("Smonta la cassa", "La cassa torna nel rimorchio bianco coi binari");
    inv("scal", "scaletta della cassa");
    inv("cassa2", "Aggancia i binari fra rimorchio e struttura");
    inv("cassa", "Tieni premuto F: tira la cassa col verricello nel rimorchio bianco");
    inv("bin", "Togli i binari");
    inv("cugni", "Togli i cugni da sotto la struttura");
    inv("cbase", "struttura che sostiene la cassa");
    inv("wopen", "Chiudi i portelloni e il fianco del rimorchio bianco");
    cur.list[cur.list.length - 1].id = "-wclose";
    phase("Aggancia il trattore", "Il trattore torna sotto al collo d’oca");
    cur.list.push({
      kind: "drive",
      id: "aggancia",
      text: "Porta il trattore in retromarcia sotto al collo d’oca (riquadro verde)",
      solo: 1,
      hitch: 1,
      snap: 1,
      rev: 1,
      p: () =>
        v2.set(T.x + Math.cos(T.psi) * -1.8 - Math.sin(T.psi) * 4.6, 1.4, T.z + Math.sin(T.psi) * 1.8 - Math.cos(T.psi) * 4.6),
      r: 3.2,
      goal: () =>
        Math.abs(T.x) < 0.7 && Math.abs(T.z + 7.2) < 0.9 && Math.abs(((T.psi + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.16,
    });
    inv("ralla", "Aggancia la ralla e attacca tubi e cavi");
    cur.list[cur.list.length - 1].hook = 1;
    inv("gleg", "Alza i piedi del collo d’oca e piegali verso dentro");
    [A.mount, D].forEach((L) =>
      L.forEach((f, i) =>
        f.list.forEach((a) => {
          a.ph = i;
        }),
      ),
    );
  }
  // ante in viaggio come sul rimorchio vero: pareti alte verso la coda, piu' basse verso la motrice; in coda le due antine a V che tengono le gondole, quella davanti va nel carico
  function stowLeaves() {
    ride.group.updateMatrixWorld(true);
    const inv = ride.group.matrixWorld.clone().invert();
    PL.sect.forEach((s, i) => {
      const z = s.g.localToWorld(V(4, 0, 0)).applyMatrix4(inv).z,
        odd = i & 1,
        ant = i === 2 || i === 6;
      s.lf.forEach((l) => {
        const u = l.userData;
        u.hid = false;
        u.k0 = odd ? 0.03 : ant ? 0.03 : 0;
        u.tsx = odd ? 1.22 : 1;
        u.tsz = odd ? 1.4 : 1;
        /* dietro: bracci con le 2 ante alzate; davanti: bracci di sostegno senza pedana; in mezzo il braccio piccolo con le 2 ante a V */ setLeaf(
          l,
          u.k0,
        );
        l.visible = !u.hid;
      });
    });
  }
  function swapPlate(full) {
    ride.plateFull.forEach((m) => {
      m.visible = full;
    });
    PL.group.visible = !full;
    PL.sect.forEach((s) => {
      s.g.visible = !full;
    });
  }

  /* ---------- avvio / fine ---------- */
  function reset() {
    SITE.on = true;
    SITE.done.clear();
    SITE.done.add("van");
    SITE.done.add("_w");
    A.on = true;
    A.ph = 0;
    A.carry = A.busy = A.truck = null;
    A.auto = false;
    A.level = null;
    A.leave = 0;
    A.arr = 0;
    A.packed = false;
    ride.asm = true;
    root.visible = true;
    SITE.floor = plateFloor;
    A.hits = -1;
    for (const r of S.rec) r.m.visible = false;
    for (const t in P) {
      P[t].o.position.copy(P[t].c);
      P[t].o.quaternion.identity();
      P[t].show = false;
    }
    for (const t of ["gleg", "glegB", "guide", "coda", "sostL", "sostR", "arm0", "arm1", "arm2", "arm3"]) P[t].show = true;
    P.rig.o.visible = true;
    if (P.van) P.van.o.visible = true;
    ride.reset();
    Object.assign(st, { thP: 0, flexP: 0 });
    st.lift[0] = st.lift[1] = 0;
    ride.bar.fill(0);
    ride.barOpen.fill(0);
    ride.platter.rotation.y = 0;
    ride.tilt.rotation.x = 0;
    swapPlate(false);
    PL.mini.forEach((m) => {
      m.visible = false;
    });
    PL.pins.forEach((m) => {
      m.visible = false;
    });
    PL.ties.forEach((m) => {
      m.visible = false;
    });
    PL.sup.forEach((m) => {
      m.visible = true;
      m.position.y = 0;
    });
    stowLeaves();
    wingPose(0, 0);
    wingPose(4, 0);
    curveLoad(1, 0);
    curveLoad(-1, 0);
    for (const id in piles) A.pileAt(id, 0);
    ride.ball2.visible = false;
    ride.ballLeds(false);
    ride.arms.forEach((X, k) => {
      armPose(k, 0);
      X.dome = false;
      X.arm.rotation.z = 0;
      st.thS[k] = 0;
      X.cross.rotation.y = 0;
      X.cars.forEach((c, j) => {
        c.bar.rotation.x = 0;
        c.node.rotation.set(0, TRAV[j], 0);
      });
      extraPlace(k, 1, 0);
      extraPlace(k, 3, 0);
    });
    ride.rams.forEach((r) => {
      r.ramA.visible = r.ramB.visible = true;
    });
    W.open(0);
    W.g.visible = T2.g.visible = T.g.visible = true;
    W.g.position.set(WX0, 0, WZ0);
    W.g.rotation.y = 0;
    Object.assign(T2, { x: WX0, z: WZ0 + 4.9, psi: Math.PI, th: Math.PI, v: 0, st: 0, LT: 0 });
    pose(T2);
    booth.group.visible = true;
    boothPose(0);
    booth.base.position.copy(BOOTH);
    booth.doorOpen = 0;
    rails.visible = false;
    straps.visible = true;
    ladder.visible = false;
    ladder.position.set(WX0 + 2.3, 0.2, 16.6);
    if (!A.keepT) Object.assign(T, { x: 2, z: 24.6, psi: 0, th: 0, v: 0, st: 0 });
    Object.assign(T, { LT: 11.95 + DG, KP: KPZ, hitched: true, y: 0, pit: 0, rol: 0 });
    Object.assign(T2, { y: 0, pit: 0, rol: 0 });
    W.g.rotation.set(0, 0, 0);
    Object.assign(rig, { pit: 0, rol: 0, y: 0 });
    legFold(0);
    setCoda(0);
    P.guide.o.position.y = P.guide.c.y + 0.78;
    for (let i = 0; i < 4; i++) P["arm" + i].o.position.x = P["arm" + i].c.x - Math.sign(P["arm" + i].c.x) * 1.12;
    syncRig();
    if (!A.cols) {
      const was = S.col.length;
      S.col.push(
        { ax: WX0, az: 16, bx: WX0, bz: 28, y0: 0, y1: 4.2, r: 1.6 },
        { ax: 0, az: -8.4, bx: 0, bz: 5.8, y0: 0, y1: 1.0, r: 1.05 },
      );
      A.cols = S.col.slice(was);
    }
    A.cols[0].t = "_w";
    A.cols[1].t = "_r";
    SITE.done.delete("_r");
    S.genOff;
    crowd.asm = { x: -6.5, z: 13, act: 0 };
    A.stash = crowd.agents.filter((a) => !crowd.workers.includes(a));
    crowd.agents.splice(0, crowd.agents.length, ...crowd.workers);
    refresh();
  }
  function syncRig() {
    pose(T);
    if (T.hitched) {
      const t = trailerAt(T);
      rig.x = t.x;
      rig.z = t.z;
      rig.th = t.th;
    }
    rigPose();
  }
  A.start = (resume, mode) => {
    build();
    let saved = null;
    if (resume)
      try {
        saved = JSON.parse(store.getItem(SV()) || "null");
        if (Array.isArray(saved)) saved = { mode: "monta", ok: saved };
      } catch (e) {
        saved = null;
      }
    A.mode = saved ? saved.mode : mode || "monta";
    A.phases = A.mount;
    reset();
    put(-5.4, 0, 12.6, 0.9, -0.05);
    if (A.mode === "smonta") {
      crowd.hidden = false;
      for (const f of A.mount) for (const a of f.list) if (a.kind !== "leave") complete(a, true);
      A.phases = A.dism;
      A.ph = 0;
      W.g.visible = T2.g.visible = !!A.career;
      rails.visible = false;
      straps.visible = false;
      T.g.visible = true;
      me.x = -3;
      me.z = 13.6;
    }
    if (saved) {
      for (const f of A.phases) for (const a of f.list) if (saved.ok.includes(a.id)) complete(a, true);
      settle();
    } else {
      save();
      settle();
    }
    toast(
      A.mode === "smonta"
        ? "Smontaggio: segui il segno giallo. F = fai, N = lo fanno gli operai" + (A.career ? "" : ", B = salta la fase")
        : "Montaggio: segui il segno giallo. F = fai, N = lo fanno gli operai" + (A.career ? "" : ", B = salta la fase"),
      7,
    );
  };
  A.canResume = () => {
    try {
      const s = JSON.parse(store.getItem(SV()) || "[]");
      return (s.ok || s).length > 0;
    } catch (e) {
      return false;
    }
  };
  const save = () => {
    try {
      store.setItem(
        SV(),
        JSON.stringify({ mode: A.mode, ok: A.phases.flatMap((f) => f.list.filter((a) => a.ok).map((a) => a.id)) }),
      );
    } catch (e) {
      /* niente */
    }
  };
  // keep: rimette a posto la scena senza cancellare il montaggio salvato (all'avvio: «Riprendi il montaggio»)
  function stopAll(done, keep) {
    crowd.hidden = false;
    if (!A.career) W.g.visible = T.g.visible = T2.g.visible = false; // torna al gioco normale con la giostra intera
    SITE.on = false;
    SITE.floor = null;
    SITE.done.clear();
    A.on = false;
    A.truck = null;
    A.carry = A.busy = null;
    ride.asm = false;
    root.visible = false;
    for (const r of S.rec) r.m.visible = true;
    if (S.sostMesh) S.sostMesh.visible = false;
    PL &&
      PL.sect.forEach((s) =>
        s.lf.forEach((l) => {
          l.visible = true;
        }),
      );
    Object.assign(rig, { x: 0, z: 0, th: 0, pit: 0, rol: 0, y: 0 });
    rigPose();
    ride.tilt.rotation.x = TILT;
    swapPlate(true);
    ride.ball2.visible = true;
    ride.ball2.position.y = 0;
    ride.ballLeds(true);
    booth.group.position.copy(BOOTH);
    booth.group.rotation.x = 0;
    booth.base.position.copy(BOOTH);
    booth.base.quaternion.identity();
    booth.base.visible = true;
    ride.arms.forEach((X, k) => {
      armPose(k, 1);
      X.dome = true;
      for (let j = 0; j < 4; j++) {
        const b = (j * Math.PI) / 2;
        X.cross.add(X.armN[j], X.pivs[j]);
        X.armN[j].position.set(0, 0, 0);
        X.armN[j].rotation.set(0, b, 0);
        X.pivs[j].position.set(Math.cos(b) * CROSS_R, CAR_H, -Math.sin(b) * CROSS_R);
        X.pivs[j].rotation.set(0, b, 0);
        ride.cars[k * 4 + j].g = X.cars[j].node.rotation.y + b;
      }
      st.thS[k] = 0;
    });
    st.thP = 0;
    ride.barOpen.fill(0);
    ride.bar.fill(0);
    ride.cars.forEach((c) => {
      c.p1 = c.p2 = null;
      c.w = 0;
    });
    if (A.cols) {
      for (const c of A.cols) {
        const i = S.col.indexOf(c);
        if (i >= 0) S.col.splice(i, 1);
      }
      A.cols = null;
    }
    crowd.asm = null;
    if (A.stash) {
      crowd.agents.push(...A.stash);
      A.stash = null;
    }
    refresh();
    S.subs.forEach((g) => {
      g.visible = true;
    });
    S.highs.forEach((g) => {
      g.visible = true;
    });
    if (done && !keep) store.removeItem(SV());
    A.packed = false;
  }
  A.abort = () => {
    if (A.on) {
      save();
      stopAll(false);
    }
  };

  /* ---------- pavimento del piatto mentre si monta ---------- */
  function plateFloor(x, z) {
    const t = ride.tilt.rotation.x,
      c = Math.cos(t),
      zt = z / c,
      r = Math.hypot(x, zt);
    if (!SITE.done.has("pin2") || r > RP) return null;
    const y = YC + PLATE_Y * c - zt * Math.sin(t);
    if (r < 1.75) return y;
    const an = (Math.atan2(-zt, x) + Math.PI * 2) % (Math.PI * 2),
      i = Math.round(an / (Math.PI / 4)) % 8;
    if (SITE.done.has("leaf" + i)) return y;
    if (i & 1) {
      const a = (i * Math.PI) / 4,
        lz = x * Math.sin(a) + zt * Math.cos(a);
      if (Math.abs(lz) < 0.74) return y;
    }
    return null;
  }
  /* ---------- avanzamento ---------- */
  const current = () => {
    const f = A.phases[A.ph];
    return f ? f.list.find((a) => !a.ok) : null;
  };
  function complete(a, quick) {
    if (a.kind === "op") a.fx(1);
    else if (a.kind === "arrive") arriveAt(1);
    else if (a.kind === "piece" && a.inv) {
      a.o.visible = false;
      if (P[a.t]) P[a.t].show = false;
      a.o.position.copy(a.c);
      a.o.quaternion.identity();
    } else if (a.kind === "piece") {
      a.o.position.copy(a.c);
      if (a.o !== ladder) a.o.quaternion.identity();
      else a.o.rotation.set(0, Math.PI / 2 + Math.PI / 8, 0);
      a.o.visible = true;
      if (a.grp) a.grp.visible = true;
    } else if (a.kind === "drive") {
      if (a.snap) {
        Object.assign(T, { x: 0, z: KPZ, psi: 0, th: 0, v: 0, st: 0 });
      } else {
        Object.assign(T, { x: PARK[0], z: PARK[1], psi: -Math.PI / 2, th: -Math.PI / 2, v: 0, st: 0 });
      }
      syncRig();
      if (a.hitch) {
        Object.assign(rig, { x: 0, z: 0, th: 0, pit: 0, rol: 0 });
      } else if (a.snap) {
        SITE.done.add("_r");
        Object.assign(rig, { x: 0, z: 0, th: 0, pit: 0.03, rol: -0.022 });
        T.hitched = true;
      }
      rigPose();
    } else if (a.kind === "level") {
      rig.pit = rig.rol = 0;
      rigPose();
    }
    if (A.truck === a) exit();
    if (a.id === "ralla") {
      T.hitched = false;
      T.LT = 0;
    }
    if (a.hook) {
      T.hitched = true;
      T.LT = 11.95 + DG;
      Object.assign(T, { x: 0, z: KPZ, psi: 0, th: 0 });
    }
    a.ok = true;
    if (a.inv) {
      SITE.done.delete(a.src.id);
      (a.tags || []).forEach((t) => SITE.done.delete(t));
    } else if (a.off) a.off.forEach((t) => SITE.done.delete(t));
    else {
      SITE.done.add(a.tag2 || a.id);
      (a.tags || []).forEach((t) => SITE.done.add(t));
    }
    if (!quick && A.onDone && !A.netQuiet) A.onDone(a.id);
    if (!quick) {
      audio[a.snd ? "snap" : "clunk"](1);
      settle();
      refresh();
      save();
    }
  }
  function settle() {
    const p0 = A.ph;
    while (A.phases[A.ph] && A.phases[A.ph].list.every((a) => a.ok)) A.ph++;
    if (A.ph !== p0) salvaPresto();
    if (A.ph !== p0 && A.phases[A.ph]) toast(`Fase ${A.ph + 1} di ${A.phases.length}: ${A.phases[A.ph].name}`, 4.5);
    refresh();
    if (A.ph >= A.phases.length) {
      const m = A.mode;
      if (m === "smonta") {
        A.packed = true;
        store.removeItem(SV());
        if (A.finishedJ && A.finishedJ(m)) return;
        if (A.finished) A.finished(m);
      } else {
        stopAll(true);
        if (A.finishedJ) A.finishedJ(m);
        if (A.finished) A.finished(m);
      }
    }
  }
  const holdPos = (a, out) => {
    const d = 1.5 + Math.min(1.6, (a.sz || 1) * 0.32);
    return out.set(me.x - Math.sin(me.yaw) * d, me.y + (a.low ? 0.62 : 0.85), me.z - Math.cos(me.yaw) * d);
  };
  function pick(a) {
    A.carry = a;
    audio.click(0.6);
    if (!a.grp && !a.wire) {
      a.o.visible = true;
      P[a.t] && (P[a.t].show = true);
    }
    ghost(a);
    refresh();
    a.o.visible = !a.wire;
  }
  function ghost(a) {
    ghostG.clear();
    if (a.inv) return;
    const add = (src, pos, quat) => {
      const g = new THREE.Group();
      src.traverse((m) => {
        if (m.isMesh && !m.isInstancedMesh && !m.userData.isMerge) {
          const q = new THREE.Mesh(m.geometry, A.ghostM);
          m.updateWorldMatrix(true, false);
          g.updateMatrixWorld();
          q.matrixAutoUpdate = false;
          q.matrix.copy(src.matrixWorld).invert().multiply(m.matrixWorld);
          g.add(q);
        }
      });
      g.position.copy(pos);
      if (quat) g.quaternion.copy(quat);
      ghostG.add(g);
    };
    if (a.wire) return;
    a.o.updateWorldMatrix(true, true);
    add(a.o, a.c, a.o === ladder ? new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2 + Math.PI / 8) : null);
    if (a.grp) {
      a.grp.updateWorldMatrix(true, true);
      add(a.grp, a.grp.position, a.grp.quaternion);
    }
  }
  function begin(a) {
    // parte l'animazione dell'operazione
    if (a.kind === "piece") {
      const f = { p: a.o.position.clone(), q: a.o.quaternion.clone() };
      if (A.carry !== a) {
        if (!a.inv) f.p.copy(a.st);
        a.o.visible = !a.wire;
        if (P[a.t]) P[a.t].show = true;
      }
      a.f = f;
      A.carry = null;
      ghostG.clear();
      A.busy = a;
      a.k = 0;
    } else if (a.kind === "op") {
      A.busy = a;
      a.k = a.hold ? a.k || 0 : 0;
    } else if (a.kind === "drive") enter(a);
    else if (a.kind === "level") {
      if (A.auto) A.level = { a, auto: 1 };
      else {
        A.level = { a };
        toast("Frecce ↑ ↓ ← → per alzare e abbassare gli stabilizzatori", 4);
      }
    } else if (a.kind === "arrive") {
      A.arr = 0.001;
      A.arrA = a;
      toast("Arriva il rimorchio bianco in retromarcia", 2.5);
      W.open(0);
    } else if (a.kind === "leave") {
      A.leave = 1;
      A.leaveA = a;
      A.lpts = A.piazzale
        ? biancoVia(A.piazzale)
        : [
            [WX0, 33.2],
            [-6.5, 35.6],
            [0, 35.2],
            [14, 32],
            [40, 27],
          ];
      T2.LT = 10.2;
      T2.KP = 0;
      T2.th = T2.psi;
      toast("Il rimorchio bianco se ne va", 2.5);
      W.open(0);
    }
  }
  /* nel PIAZZALE del gioco (A.piazzale = { lotto, corsia }, lo assegna main.js; nel viaggio e per i compagni non c'e')
     il rimorchio bianco se ne va e arriva per la CORSIA DEI CAMION dall'ingresso fisso (piazzale.js): avanti verso
     la mia folla (vuota mentre monto e smonto), a sinistra, giu' per il raccordo e fuori per la fascia fino al muro. */
  function biancoVia(P) {
    const r = P.corsia.raccordo,
      f = P.corsia.fascia,
      xr = (r.x0 + r.x1) / 2,
      zf = (f.z0 + f.z1) / 2,
      // la fascia puo' stare sotto (verso -z, com'era) o sopra la mia folla se nella riunione ho spostato la giostra
      sg = zf < 28 ? 1 : -1,
      pts = [
        [WX0, 33.2],
        [WX0 - 3.3, 35.5],
        [xr + 2.5, 33.5],
        [xr, sg > 0 ? 28 : 39],
      ];
    if (sg * (pts[3][1] - (zf + 12 * sg)) > 0) pts.push([xr, zf + 12 * sg]);
    pts.push([xr - 1, zf + 5 * sg], [xr - 5, zf + 1 * sg], [xr - 12, zf], [P.lotto.x0 - 8, zf]);
    return pts;
  }
  // l'arrivo e' l'uscita al contrario (in retromarcia): il rimorchio sul percorso, il trattore 4,9 m piu' avanti
  let arrP = null;
  function arriveP(k) {
    const key = A.piazzale.lotto.x0 + "," + A.piazzale.corsia.fascia.z0;
    if (arrP && arrP.key !== key) arrP = null;
    if (!arrP) {
      const pts = [[WX0, WZ0], [WX0, WZ0 + 4.9], ...biancoVia(A.piazzale)],
        L = [0];
      for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      arrP = { pts, L, key };
    }
    const at = (s) => {
      const { pts, L } = arrP;
      s = Math.max(0, Math.min(L[L.length - 1], s));
      let i = 1;
      while (i < L.length - 1 && L[i] < s) i++;
      const t = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]),
        dx = pts[i][0] - pts[i - 1][0],
        dz = pts[i][1] - pts[i - 1][1];
      return { x: pts[i - 1][0] + dx * t, z: pts[i - 1][1] + dz * t, h: Math.atan2(-dx, -dz) };
    };
    const s = (1 - smooth(0, 1, k)) * (arrP.L[arrP.L.length - 1] - 4.9),
      w = at(s),
      c = at(s + 4.9);
    W.g.visible = T2.g.visible = true;
    W.g.position.set(w.x, 0, w.z);
    W.g.rotation.y = w.h + Math.PI;
    Object.assign(T2, { x: c.x, z: c.z, psi: c.h, th: w.h, v: 0, st: 0, LT: 0 });
    pose(T2);
  }
  function arriveAt(k) {
    if (A.piazzale) return arriveP(k);
    const z = lerp(WZ0 + 42, WZ0, smooth(0, 1, k));
    W.g.visible = T2.g.visible = true;
    W.g.position.set(WX0, 0, z);
    W.g.rotation.y = 0;
    Object.assign(T2, { x: WX0, z: z + 4.9, psi: Math.PI, th: Math.PI, v: 0, st: 0, LT: 0 });
    pose(T2);
  }
  function enter(a) {
    A.truck = a;
    A.tk = 0;
    A.snapT = 0;
    T.LT = a.solo ? 0 : 11.95 + DG;
    T.hitched = !a.solo;
    a.pts = null;
    if (!A.auto) {
      CAM.p0.copy(A.camera.position);
      CAM.q0.copy(A.camera.quaternion);
      CAM.blend = 0;
      CAM.mode = "guida";
      CAM.fov = 62;
      A.chase = 1;
      A.cy = 0;
      A.cp = -0.1;
      toast("W avanti, S indietro, A D sterzo, Spazio freno, C visuale, mouse per guardare", 6);
    }
  }
  function exit() {
    const a = A.truck;
    A.truck = null;
    T.v = 0;
    if (CAM.mode === "guida") {
      CAM.mode = "io";
      CAM.fov = 72;
      CAM.p0.copy(A.camera.position);
      CAM.q0.copy(A.camera.quaternion);
      CAM.blend = 0;
      const s = -2.4;
      put(
        T.x + Math.cos(T.psi) * s - Math.sin(T.psi) * 4.4,
        0,
        T.z - Math.sin(T.psi) * s - Math.cos(T.psi) * 4.4,
        T.psi + Math.PI,
        0,
      );
    }
    return a;
  }
  const okDrive = (t) => {
    const pts = [
      [t.x - Math.sin(t.psi) * 5.5, t.z - Math.cos(t.psi) * 5.5],
      [t.x, t.z],
    ];
    if (t.LT) {
      const q = trailerAt(t);
      pts.push([q.x + Math.sin(q.th) * 7, q.z + Math.cos(q.th) * 7], [q.x, q.z]);
    }
    for (const [x, z] of pts) {
      if (A.okWorld) {
        if (!A.okWorld(x, z)) return false;
      } else if (z < -25 - DG || z > 46 || x < -28 || x > 44) return false;
      if (z < 14.2 && (x < -11.6 || x > 11.4)) return false;
      if (x < -6.4 && x > -11.9 && z > 13.2 && z < 35) return false;
      if (x < -6.9 && z > 6.2 && z < 11) return false;
      if (!t.LT && !t.hitched && Math.abs(x) < 1.9 && z > -9.0 - DG && z < 7.4 && Math.hypot(t.x, t.z - KPZ) > 3.4) return false;
    }
    return true;
  };

  /* ---------- tasti ---------- */
  A.key = (c, down) => {
    if (!A.on) return false;
    A.fd = c === "KeyF" ? down : A.fd;
    if (!down) return false;
    if (A.truck && c === "KeyC") {
      A.chase ^= 1;
      return true;
    }
    if (A.level && c.startsWith("Arrow")) {
      const s = 0.0028;
      if (c === "ArrowUp") rig.pit -= s;
      else if (c === "ArrowDown") rig.pit += s;
      else if (c === "ArrowLeft") rig.rol += s;
      else rig.rol -= s;
      audio.click(0.5);
      return true;
    }
    if (c === "KeyN") {
      A.auto = !A.auto;
      toast(A.auto ? "Gli operai montano da soli (N per fermarli)" : "Operai fermi: continui tu", 3);
      if (A.auto && A.truck && CAM.mode === "guida") {
        const a = A.truck;
        exit();
        A.truck = a;
        a.pts = null;
      }
      if (A.auto && A.carry) begin(A.carry);
      return true;
    }
    if (c === "KeyB") {
      if (A.career) {
        toast("Nel viaggio il montaggio si fa tutto, passo per passo: niente salti di fase", 3);
        return true;
      }
      const wS = 30 - (performance.now() - (A.skipT || -1e9)) / 1000;
      if (wS > 0 && !window.__skipFree) {
        toast(`Aspetta ancora ${Math.ceil(wS)} s prima di saltare un’altra fase`, 2);
        return true;
      }
      A.skipT = performance.now();
      if (A.truck) exit();
      A.level = null;
      A.leave = 0;
      A.arr = 0;
      if (A.carry) {
        A.carry = null;
        ghostG.clear();
      }
      A.busy = null;
      const f = A.phases[A.ph];
      if (f && f.list.some((a) => a.kind === "leave")) {
        const a = f.list.find((q) => !q.ok);
        if (a) complete(a);
        return true;
      }
      if (f) {
        f.list.forEach((a) => {
          if (!a.ok) complete(a, true);
        });
        settle();
        save();
        put(-5.4, 0, 12.6, 0.9, -0.05);
      }
      return true;
    }
    if (c === "KeyF") {
      if (A.truck) {
        if (Math.abs(T.v) < 0.2 && CAM.mode === "guida") exit();
        return true;
      }
      if (nearLadder()) {
        const up = me.y < 1.2,
          a = -Math.PI / 8;
        if (up) put(Math.cos(a) * 6.3, YC + PLATE_Y, Math.sin(a) * 6.3, Math.PI / 2 - 0.4, -0.1);
        else put(Math.cos(a) * 8.5, 0, Math.sin(a) * 8.5, -Math.PI / 2, 0);
        audio.click(0.7);
        const t = target();
        if (!t || t.a.top !== 1 || up) return true;
        return true;
      }
      const t = target();
      if (t && t.near) {
        if (t.pick) pick(t.a);
        else begin(t.a);
        return true;
      }
      return !!t && !!A.carry;
    }
    return [
      "KeyC",
      "KeyV",
      "KeyG",
      "KeyM",
      "KeyZ",
      "KeyX",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "KeyI",
      "KeyE",
    ].includes(c);
  };
  const nearLadder = () => {
    if (!SITE.done.has("scala")) return false;
    const a = -Math.PI / 8,
      cu = current();
    if (cu && cu.off && me.y < 1.2) return false;
    if (A.carry || A.busy) return false;
    return me.y < 1.2
      ? Math.hypot(me.x - Math.cos(a) * 8.2, me.z - Math.sin(a) * 8.2) < 1.3
      : Math.hypot(me.x - Math.cos(a) * 6.8, me.z - Math.sin(a) * 6.8) < 0.8;
  };
  // bersaglio attuale: dove andare e se si e' abbastanza vicini
  function target() {
    const a = A.carry || current();
    if (!a || A.busy || A.truck || A.level || A.leave || A.arr) return null;
    const pickS = a.kind === "piece" && A.carry !== a,
      p = v1.copy((pickS ? !a.inv : a.inv && a.kind === "piece") ? a.st : a.p()),
      d = Math.hypot(p.x - me.x, p.z - me.z),
      dx = (p.x - me.x) / (d || 1),
      dz = (p.z - me.z) / (d || 1),
      face = dx * -Math.sin(me.yaw) + dz * -Math.cos(me.yaw),
      topOk = !a.top || me.y > 1.5;
    return {
      a,
      p,
      pick: pickS,
      d,
      near: d < (pickS ? (a.inv ? a.r : 3) : a.inv && a.kind === "piece" ? 3 : a.r) && (face > -0.1 || d < 1.4) && topOk,
      topOk,
    };
  }
  // gioco in due: elenco dei lavori fatti, camion e rimorchio
  A.progress = () => {
    if (!A.on) return 0;
    let n = 0,
      d = 0;
    for (const f of A.phases)
      for (const a of f.list) {
        n++;
        if (a.ok) d++;
      }
    return n ? d / n : 0;
  };
  A.netState = () =>
    A.on
      ? {
          mode: A.mode,
          ok: A.phases.flatMap((f) => f.list.filter((a) => a.ok).map((a) => a.id)),
          busy: A.busy && A.busy.id ? [A.busy.id, +(A.busy.k || 0).toFixed(3)] : null,
          carry:
            A.carry && A.carry.o
              ? [
                  A.carry.id,
                  ...A.carry.o.position.toArray().map((v) => +v.toFixed(3)),
                  ...A.carry.o.quaternion.toArray().map((v) => +v.toFixed(4)),
                ]
              : null,
          T: T ? [T.x, T.z, T.psi, T.th, T.hitched ? 1 : 0, T.LT || 0] : null,
          rig: [rig.x, rig.z, rig.th, rig.pit, rig.rol],
        }
      : null;
  A.netApply = (o) => {
    if (!A.on || !o || o.mode !== A.mode) return;
    const set = new Set(o.ok);
    let ch = 0;
    A.netQuiet = 1;
    for (const f of A.phases)
      for (const a of f.list)
        if (!a.ok && set.has(a.id)) {
          if (A.busy && A.busy.a === a) A.busy = null;
          complete(a, true);
          ch = 1;
        }
    A.netQuiet = 0;
    if (ch) {
      settle();
      if (typeof refresh === "function") refresh();
    } // l'operazione o il pezzo che l'altro sta mettendo: si vede muovere passo passo; il pezzo che ha in mano lo si vede in mano sua
    const byId = (id) => A.phases.flatMap((f) => f.list).find((q) => q.id === id);
    if (o.busy) {
      const a = byId(o.busy[0]);
      if (a && !a.ok && A.busy !== a) {
        a.k = o.busy[1];
        if (a.kind === "op") a.fx(a.k);
        else if (a.kind === "piece" && a.o) {
          const q = smooth(0, 1, a.k),
            p0 = a.netP || a.o.position.clone();
          a.netP = p0;
          a.o.visible = !a.wire;
          if (P[a.t]) P[a.t].show = true;
          a.o.position.copy(p0).lerp(a.inv ? a.st : a.c, q);
          a.o.position.y += Math.sin(q * Math.PI) * 0.35;
        }
      }
    }
    if (o.carry) {
      const a = byId(o.carry[0]);
      if (a && !a.ok && A.carry !== a && a.o && !a.wire) {
        a.o.visible = true;
        if (P[a.t]) P[a.t].show = true;
        a.o.position.fromArray(o.carry, 1);
        a.o.quaternion.fromArray(o.carry, 4);
        a.netP = a.o.position.clone();
      }
    }
    if (o.T && T && !A.truck) {
      Object.assign(T, { x: o.T[0], z: o.T[1], psi: o.T[2], th: o.T[3], hitched: !!o.T[4], LT: o.T[5] });
      Object.assign(rig, { x: o.rig[0], z: o.rig[1], th: o.rig[2], pit: o.rig[3], rol: o.rig[4] });
      try {
        syncRig();
        rigPose();
      } catch (e) {
        /* niente */
      }
    }
  };
  A.netDo = (id) => {
    if (!A.on) return;
    for (const f of A.phases)
      for (const a of f.list)
        if (a.id === id && !a.ok) {
          A.netQuiet = 1;
          complete(a);
          A.netQuiet = 0;
          return;
        }
  };
  A.tip = () => {
    if (!A.on || A.truck) return "";
    const t = target();
    if (nearLadder()) return me.y < 1.2 ? "F: sali con la scala" : "F: scendi dalla scala";
    if (!t) return "";
    if (!t.near) return t.topOk || t.d > 4 ? "" : "Sali sul piatto con la scala";
    return t.pick
      ? `F: ${t.a.inv ? "smonta" : "prendi"} ${t.a.text}`
      : t.a.kind === "piece"
        ? `F: ${t.a.inv ? "carica" : "metti"} ${t.a.text.split(":")[0]}`
        : t.a.hold
          ? t.a.text
          : t.a.kind === "drive"
            ? "F: sali sul trattore"
            : `F: ${t.a.text}`;
  };
  A.stat = () => {
    if (!A.on) return null;
    const f = A.phases[A.ph];
    if (!f) return "";
    const n = f.list.filter((a) => a.ok).length,
      c = A.carry || current();
    let h = `<b>${A.mode === "smonta" ? "Smontaggio" : "Montaggio"} ${A.ph + 1}/${A.phases.length} – ${f.name}</b><span>${f.why}</span><span><i>${n}/${f.list.length}</i></span>`;
    if (c)
      h += `<ul><li>▶ ${c.kind === "piece" ? (A.carry ? (c.inv ? "Porta via: " : "Porta e metti: ") : c.inv ? "Smonta: " : "Prendi: ") + c.text : c.text}</li></ul>`;
    if (A.truck && !A.truck.solo) {
      const t = trailerAt(T);
      h += `<ul><li>Di lato ${(t.x >= 0 ? "a destra " : "a sinistra ") + Math.abs(t.x).toFixed(1)} m · mancano ${Math.max(0, t.z).toFixed(1)} m · storto ${(t.th * 57.3).toFixed(0)}°</li></ul>`;
    }
    if (A.level) {
      const bx = clamp(rig.rol / 0.04, -1, 1) * 46,
        by = clamp(rig.pit / 0.04, -1, 1) * 46;
      h += `<ul><li style="display:flex;gap:12px;align-items:center;margin-top:8px"><span style="position:relative;width:120px;height:120px;border-radius:50%;background:#9fc22a;border:3px solid #222;display:inline-block"><em style="position:absolute;left:44px;top:44px;width:26px;height:26px;border:2px solid #222;border-radius:50%"></em><em style="position:absolute;left:${47 + bx}px;top:${47 - by}px;width:20px;height:20px;background:#eaffb0;border-radius:50%;box-shadow:inset 0 0 4px #567"></em></span><span>avanti/dietro ${(rig.pit * 57.3).toFixed(1)}° · lato ${(rig.rol * 57.3).toFixed(1)}°</span></li></ul>`;
    }
    return h + `<span>F fai · N operai ${A.auto ? "<i>al lavoro</i>" : "da soli"}${A.career ? "" : " · B salta la fase"}</span>`;
  };
  /* ---------- aggiornamento ---------- */
  A.update = (dt, time, keys) => {
    if (!A.on) return;
    A.keys = keys;
    const c = A.carry || current();
    // operai automatici
    if (A.auto && !A.busy && !A.truck && !A.level && !A.leave && !A.arr && c && (A.wait = (A.wait || 0) + dt) > 0.25) {
      A.wait = 0;
      begin(c);
    }
    const b = A.busy;
    if (b) {
      const sp = A.auto ? 1.55 + crowd.workers.length * 0.15 : 1;
      if (b.hold && !A.auto) {
        const t2 = v1.copy(b.p());
        if (A.fd && Math.hypot(t2.x - me.x, t2.z - me.z) < b.r + 1) b.k += dt / b.dur;
        else {
          A.busy = null;
        }
      } else b.k += (dt / b.dur) * sp;
      b.k = Math.min(1, b.k);
      if (b.kind === "piece") {
        const q = smooth(0, 1, b.k);
        b.o.position.copy(b.f.p).lerp(b.inv ? b.st : b.c, q);
        b.o.position.y += Math.sin(q * Math.PI) * 0.35;
        q1.copy(b.f.q);
        b.o.quaternion
          .copy(q1)
          .slerp(b.o === ladder ? new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2 + Math.PI / 8) : Q0, q);
      } else b.fx(b.k);
      if (b.hold && A.busy) A.humm = 1;
      if (b.k >= 1 && A.busy) {
        A.busy = null;
        complete(b);
      }
    }
    // pezzo in mano
    if (A.carry && !A.busy) {
      const a = A.carry;
      if (!a.wire) {
        holdPos(a, v1);
        a.o.position.lerp(v1, 1 - Math.exp(-dt * 10));
        E3.set(a.up ? Math.PI / 2 : 0, me.yaw, 0, "YXZ");
        a.o.quaternion.slerp(q1.setFromEuler(E3), 1 - Math.exp(-dt * 8));
      }
    }
    // trattore
    if (A.truck) {
      const a = A.truck;
      if (A.snapT > 0) {
        A.snapT += dt;
        const k = smooth(0, 1.4, A.snapT);
        T.x = lerp(A.sn[0], 0, k);
        T.z = lerp(A.sn[1], KPZ, k);
        T.psi = lerp(A.sn[2], 0, k);
        T.th = lerp(A.sn[3], 0, k);
        if (A.snapT > 1.5) {
          exit();
          complete(a);
          toast(a.hitch ? "Trattore sotto al collo d’oca: aggancia la ralla" : "In posizione! Adesso stacca il trattore", 4);
        }
      } else {
        let hit = false;
        if (CAM.mode !== "guida" && a.rev) {
          if (!a.cv)
            a.cv = new THREE.CatmullRomCurve3(
              [
                [27, 21],
                [20, 20.8],
                [13, 18.6],
                [9.4, 13],
                [8.8, 6],
                [8.5, -1],
                [8.2, -8],
                [7.4, -13.6],
                [5.4, -17.8 - DG],
                [1.8, -19.5 - DG],
                [-1.4, -17.6 - DG],
                [-0.6, -13.6 - DG],
                [0, -10.4 - DG],
                [0, KPZ],
              ].map((p) => V(p[0], 0, p[1])),
            );
          A.tk += dt;
          const k = Math.min(1, A.tk / 16),
            p = a.cv.getPointAt(k),
            t = a.cv.getTangentAt(Math.min(0.999, k));
          T.x = p.x;
          T.z = p.z;
          const fw = k < 0.72;
          T.psi = fw ? Math.atan2(-t.x, -t.z) : Math.atan2(t.x, t.z);
          if (k > 0.64 && k < 0.8) {
            const u = smooth(0.64, 0.8, k),
              y0 = Math.atan2(-t.x, -t.z);
            T.psi = k < 0.72 ? y0 : T.psi;
          }
          T.th = T.psi;
          T.v = 2;
          if (k >= 1) {
            T.psi = 0;
            exit();
            complete(a);
          }
        } else if (CAM.mode !== "guida") {
          if (!a.pts) a.pts = a.path.map((p) => p.slice());
          follow(T, a.pts, dt, a.solo ? 0.6 : 1);
          A.tk += dt;
          if ((a.goal() && Math.abs(T.v) < 1.2) || A.tk > 50) {
            if (a.snap) {
              A.snapT = 0.001;
              A.sn = [T.x, T.z, T.psi, T.th];
            } else {
              exit();
              complete(a);
            }
          }
        } else {
          const g = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
            s = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
          hit = !drive(T, g, s, keys.Space, dt, okDrive);
          if (hit) {
            audio.clunk(); // urto del camion
            toast("Attento, da qui non si passa", 1.5);
          }
          if (a.goal() && Math.abs(T.v) < 0.06 && !g) {
            if (a.snap) {
              A.snapT = 0.001;
              A.sn = [T.x, T.z, T.psi, T.th];
            } else {
              exit();
              complete(a);
              toast("Trattore parcheggiato", 2.5);
            }
          }
        }
      }
      syncRig();
    } else if (T.hitched || SITE.done.has("ralla")) {
      rigPose();
    }
    if (A.level) {
      if (A.level.auto) {
        rig.pit *= Math.exp(-dt * 1.5);
        rig.rol *= Math.exp(-dt * 1.5);
      }
      const ok = Math.abs(rig.pit) < 0.0016 && Math.abs(rig.rol) < 0.0016;
      A.level.t = ok ? (A.level.t || 0) + dt : 0;
      if (A.level.t > 0.6) {
        const a = A.level.a;
        A.level = null;
        complete(a);
        toast("Attrazione a livello", 3);
      }
    }
    if (A.arr) {
      A.arr += dt / (A.piazzale ? 9 + (arrP ? arrP.L[arrP.L.length - 1] : 120) / 9 : 9);
      arriveAt(Math.min(1, A.arr));
      if (A.arr >= 1) {
        A.arr = 0;
        complete(A.arrA);
      }
    }
    if (A.leave) {
      const dn = follow(T2, A.lpts, dt, 0.75);
      pose(T2);
      W.g.position.set(T2.x + 4.9 * Math.sin(T2.th), 0, T2.z + 4.9 * Math.cos(T2.th));
      W.g.rotation.y = T2.th + Math.PI;
      if (A.piazzale ? dn || T2.x < A.piazzale.lotto.x0 - 4 || (A.leave += dt) > 120 : dn || T2.x > 34 || (A.leave += dt) > 30) {
        if (!A.career) W.g.visible = T2.g.visible = false;
        A.leave = 0;
        complete(A.leaveA);
      }
    }
    if (!A.on) return;
    ladder.visible = SITE.done.has("scala") || !!(A.carry && A.carry.o === ladder) || !!(A.busy && A.busy.o === ladder);
    // segni
    marks.spot.visible = marks.path.visible = A.mode === "monta" && !SITE.done.has("guida") && A.ph === 1;
    marks.hitch.visible = A.mode === "smonta" && A.ph === A.phases.length - 1 && !T.hitched;
    marks.park.visible = marks.out.visible = A.mode === "monta" && !SITE.done.has("via") && SITE.done.has("ralla");
    const t = target();
    marks.gem.visible = marks.ring.visible = !!t;
    if (t) {
      marks.gem.position.set(t.p.x, Math.max(t.p.y, 1) + 0.75 + Math.sin(time * 3) * 0.08, t.p.z);
      marks.gem.rotation.y = time * 1.5;
      const s = clamp(Math.hypot(t.p.x - me.x, t.p.z - me.z) / 9, 1, 3.2);
      marks.gem.scale.setScalar(s);
      marks.ring.position.set(t.p.x, 0.04 + (t.a.top ? YC + PLATE_Y : 0), t.p.z);
      marks.ring.material.color.set(t.near ? 0x4dff8a : 0xffd23c);
      marks.gem.material.color.copy(marks.ring.material.color);
    }
    if (t && !A.truck) {
      crowd.asm.x = t.p.x + 1.3;
      crowd.asm.z = t.p.z + 1.1;
      crowd.asm.lx = t.p.x;
      crowd.asm.lz = t.p.z;
    } else if (b) {
      const q = b.p();
      crowd.asm.x = q.x + 1.2;
      crowd.asm.z = q.z + 1.0;
      crowd.asm.lx = q.x;
      crowd.asm.lz = q.z;
    }
    crowd.asm.act = b ? 1 : 0;
    A.eng = A.truck ? 0.4 + Math.abs(T.v) * 0.16 : A.leave ? 0.5 : 0;
  };
  // telecamera di guida
  A.cam = (p, q, E) => {
    if (A.chase) {
      const t = trailerAt(T),
        th = T.LT ? lerp(T.th, T.psi, 0.35) : T.psi,
        d = T.LT ? 21 : 13,
        h = T.LT ? 10.5 : 8.5,
        y = th + A.cy;
      p.set(T.x + Math.sin(y) * d, h + A.cp * -8, T.z + Math.cos(y) * d);
      v1.set(T.x - Math.sin(T.psi) * 3, 1.2, T.z - Math.cos(T.psi) * 3);
      const dx = v1.x - p.x,
        dy = v1.y - p.y,
        dz = v1.z - p.z;
      q.setFromEuler(E.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0));
    } else {
      p.set(T.x - Math.sin(T.psi) * 5.7 - Math.cos(T.psi) * 0.45, 2.35, T.z - Math.cos(T.psi) * 5.7 + Math.sin(T.psi) * 0.45);
      q.setFromEuler(E.set(A.cp, T.psi + A.cy, 0));
    }
  };
  A.look = (dx, dy) => {
    A.cy += dx;
    A.cp = clamp(A.cp + dy, -0.9, 0.8);
  };
  A.resetOk = () =>
    [...A.mount, ...A.dism].forEach((f) =>
      f.list.forEach((a) => {
        a.ok = false;
        a.k = 0;
      }),
    );
  const s0 = A.start;
  A.start = (r, m, o = {}) => {
    build();
    A.resetOk();
    A.keepT = !!o.keepT;
    s0(r, m);
    if (o.T && r && A.mode === "monta" && !SITE.done.has("guida")) {
      Object.assign(T, { x: o.T.x, z: o.T.z, psi: o.T.psi, th: o.T.th });
      syncRig();
    }
    A.keepT = false;
  };
  // agganci per il viaggio
  A.hideMarks = () => {
    build();
    if (!A.on) {
      stopAll(true, true);
      root.visible = false;
    }
  };
  A.fleet = () => {
    build();
    return {
      T,
      T2,
      W,
      rig,
      PARK,
      rigPose,
      sync: syncRig,
      legs: (v) => legFold(v ? 1 : 0),
      movePark: () => {
        marks.park.position.set(PARK[0], 0.03, PARK[1]);
      },
    };
  };
  A.pack = () => {
    A.packed = true;
    build();
    A.resetOk();
    A.phases = A.mount;
    const k = [T, T2].map((t) => ({ x: t.x, z: t.z, psi: t.psi, th: t.th, hitched: t.hitched })),
      r0 = { ...rig };
    reset();
    A.on = false;
    [T, T2].forEach((t, i) => Object.assign(t, k[i]));
    Object.assign(rig, r0);
    A.phases = A.mount;
    for (const m in marks) marks[m].visible = false;
    ghostG.clear();
    ladder.visible = false;
    rails.visible = false;
    straps.visible = true;
    booth.group.visible = false;
    booth.base.visible = false;
    W.open(0);
    T.KP = KPZ;
    T2.KP = -4.9;
    if (A.cols) for (const c of A.cols) c.off = true;
    crowd.asm = null;
    crowd.hidden = true;
  };
  A.unpack = () => {
    A.packed = false;
    build();
    crowd.hidden = false;
    stopAll(true);
    booth.group.visible = true;
  };
  A.dbg = () => ({ P, PL, W, T, T2, rig, rigP, root, current, complete, begin, target, settle, refresh, pick });
  return A;
}
