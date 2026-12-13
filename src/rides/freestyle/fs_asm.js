import * as THREE from "three";
import { store, salvaPresto } from "../../engine/profile.js";
import {
  V,
  box,
  cyl,
  rbox,
  beam,
  mesh,
  clamp,
  lerp,
  smooth,
  std,
} from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { BOOTH_FS as BOOTH } from "../../engine/booths.js";
import { SITE } from "../../engine/site.js";
import { PY, ANGL, ANGR, GR, GY, AL, KPX, AXL, TX } from "./freestyle.js";
import { drive, follow, pose, trailerAt } from "../../engine/vehicles.js";
import { LBT } from "../../engine/fs_van.js";
import { buildScania } from "../../engine/fleet.js";

/* ===== MONTAGGIO E SMONTAGGIO DEL FREE STYLE =====
   Rimorchio lungo x col collo d'oca verso -x; la cassa e' un carrello attaccato dietro, i pezzi della pedana a terra viaggiano nel furgone. */
const H = Math.PI / 2,
  VW = {
    x: 20,
    z: 24,
    psi: Math.PI,
    th: Math.PI,
    v: 0,
    st: 0,
    y: 0,
    pit: 0,
    rol: 0,
  },
  HKX = TX + 0.36,
  LT0 = AXL - KPX,
  PARK = [-20, 15],
  SAVE0 = "fsAsm2",
  DN = ["davanti", "a destra", "dietro", "a sinistra"];
export function buildFsAssembly(
  scene,
  { F, S, ride, booth, crowd, audio, me, put, toast, CAM, env },
) {
  const SV = () => (A.career ? SAVE0 : SAVE0 + "Lib");
  const A = {
    on: false,
    mode: "monta",
    phases: [],
    ph: 0,
    carry: null,
    busy: null,
    auto: false,
    truck: null,
    level: null,
  };
  const R = F.root,
    st = F.st;
  const VN = F.van,
    W = {
      g: new THREE.Group(),
      open: () => {
        /* niente rimorchio bianco */
      },
    };
  let T,
    T2,
    root,
    marks,
    built = false;
  const rig = { x: 0, z: 0, th: H, pit: 0, rol: 0, y: 0 },
    UP = V(0, 1, 0),
    v1 = V(0, 0, 0),
    v2 = V(0, 0, 0),
    qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion().setFromAxisAngle(UP, -H),
    E3 = new THREE.Euler(0, 0, 0, "YXZ");
  A.lift = 1; // 1 = rimorchio rialzato da terra
  function rigPose() {
    R.position.set(rig.x, (rig.y || 0) - 0.12 * (1 - A.lift), rig.z);
    R.quaternion.setFromEuler(E3.set(rig.pit, rig.th, rig.rol)).multiply(qb);
    R.updateMatrixWorld(true);
    if (A.tow) trolley();
  }
  // carrello della cassa agganciato dietro al rimorchio: segue il gancio
  const tr = { x: 0, z: 0, rel: 0, th: H };
  function trolley() {
    const hx = rig.x + Math.sin(rig.th) * HKX,
      hz = rig.z + Math.cos(rig.th) * HKX,
      dx = hx - tr.x,
      dz = hz - tr.z,
      d = Math.hypot(dx, dz);
    let th = tr.th;
    if (d > 3) th = rig.th + tr.rel;
    else {
      const ax = tr.x + Math.sin(th) * LBT - hx,
        az = tr.z + Math.cos(th) * LBT - hz;
      th = Math.atan2(ax, az);
    }
    let rel = th - rig.th;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    rel = clamp(rel, -0.95, 0.95) * (A.straight || 1);
    tr.rel = rel;
    tr.th = rig.th + rel;
    tr.x = hx;
    tr.z = hz;
    const bx = hx + Math.sin(tr.th) * LBT,
      bz = hz + Math.cos(tr.th) * LBT,
      g0 = SITE.ground || (() => 0),
      y = g0(bx, bz),
      yh = g0(hx, hz);
    for (const o of [booth.group, booth.base]) {
      o.position.set(bx, BOOTH.y + y, bz);
      o.rotation.set(0, tr.th - H, Math.atan2(y - yh, LBT), "YXZ");
      o.visible = true;
      // dentro un altro gruppo (la giostra del fratello al deposito): le coordinate sono del mondo, si portano in quelle del gruppo
      const par = o.parent;
      if (par && !par.isScene) {
        par.updateWorldMatrix(true, false);
        o.updateMatrix();
        TM.copy(par.matrixWorld).invert().multiply(o.matrix);
        TM.decompose(o.position, o.quaternion, o.scale);
      }
    }
  }
  const TM = new THREE.Matrix4();
  /* ---------- pose dei pezzi ---------- */
  const P = (A.P = {
    L: 0,
    lx: 0,
    R: 0,
    hinge: 1,
    phi: 0,
    cw: 0,
    wing: [0, 0],
    deck: 0,
  }); // 0 = chiuso
  const gondSt = [0, 0, 0, 0];
  function legs() {
    F.legPose(-1, lerp(F.FOLD.L, ANGL, smooth(0, 1, P.L)) - 0.05 * P.lx);
    const q =
      P.R <= 1
        ? lerp(F.FOLD.R, 0, smooth(0, 1, P.R))
        : lerp(0, ANGR, smooth(1, 2, P.R));
    F.legPose(1, q);
    F.armFold(1 - smooth(0, 1, P.hinge));
    if (P.hinge >= 1 && P.L >= 1) {
      F.arm.rotation.set(-P.phi, 0, 0);
      st.phi = P.phi;
      st.w = 0;
    } else F.arm.rotation.set(0, 0, 0);
    F.ramPose();
  }
  function cwPose(k) {
    A.cwK = k;
    const c = F.cw;
    if (k >= 1) {
      if (c.parent !== F.arm) F.arm.add(c);
      c.position.set(0, 0, 0);
      c.rotation.set(0, 0, 0);
      F.setRope(null);
      return;
    }
    if (c.parent !== R) R.add(c);
    const a = smooth(0, 0.4, k) * H,
      q = smooth(0.4, 1, k);
    c.position.set(
      lerp(F.cwStore.x0, 0, smooth(0, 0.4, k)),
      lerp(F.cwStore.y + 5.2 * Math.sin(a), PY, q),
      0,
    );
    c.rotation.set(0, 0, H + a);
    if (k > 0.02)
      F.setRope(
        V(0, 0.62, 0).applyQuaternion(c.quaternion).add(c.position),
        "cw",
      );
    else F.setRope(null);
  }
  const gTarget = (k) => V(Math.sin(k * H) * GR, PY + GY, Math.cos(k * H) * GR),
    gStore = (k) => F.gSlot(k);
  function gond(k, u) {
    const gd = F.gond[k],
      g = gd.pos;
    gondSt[k] = u;
    if (F.gPack) F.gPack(k, 1 - smooth(0, 0.2, u));
    g.visible = true;
    if (u >= 1) {
      if (g.parent !== F.gir) F.gir.add(g);
      const a = k * H;
      g.position.set(Math.sin(a) * GR, GY - AL, Math.cos(a) * GR);
      g.rotation.set(0, a, 0);
      F.setRope(null);
      return;
    }
    const P0 = u <= 0 && F.rig2 ? F.rig2 : R;
    if (g.parent !== P0) P0.add(g);
    const s = gStore(k),
      t = gTarget(k),
      q = smooth(0.12, 1, u),
      ar = Math.sin(clamp(u) * Math.PI);
    g.position.copy(s.p).lerp(t, q);
    g.position.y += ar * 1.6;
    g.rotation.set(0, lerp(s.a, k * H, q), 0);
    if (u > 0.02) F.setRope(V(g.position.x, g.position.y + 0.75, g.position.z));
  }
  const fly = (g, k, dx, dy, dz) => {
    g.visible = k > 0;
    const q = 1 - smooth(0, 1, k);
    g.position.set(dx * q, dy * q + Math.sin(q * Math.PI) * 0.5, dz * q);
  };
  // cassa: dal gancio dietro al rimorchio al suo posto, spinta a mano sul carrello
  function boothPose(k) {
    if (A.tow) return;
    const q = smooth(0, 1, k),
      f = booth.SPOTS[booth.rot],
      x0 = HKX + LBT,
      u = 1 - q,
      x = u * u * x0 + 2 * u * q * 13.4 + q * q * f[0],
      z = 2 * u * q * 5.2 + q * q * f[1];
    for (const o of [booth.group, booth.base]) {
      o.position.set(x, BOOTH.y, z);
      o.rotation.set(0, f[2] * smooth(0.25, 1, k), 0, "YXZ");
      o.visible = true;
    }
  }
  const vanPose = (k) => {
    const a = VW,
      b = VN.home,
      q = smooth(0, 1, k),
      dx = Math.sin(q * Math.PI) * 1.2;
    Object.assign(VN, {
      x: lerp(a.x, b.x, q) + dx,
      z: lerp(a.z, b.z, q),
      psi: Math.PI + Math.sin(q * Math.PI) * 0.28,
      th: Math.PI,
      y: 0,
      pit: 0,
      rol: 0,
    });
    VN.poseL();
  };
  function build() {
    if (built) return;
    built = true;
    root = new THREE.Group();
    scene.add(root);
    T = buildScania(0x14161a, true, "F.lli Marsico", "FS 254 VK");
    T2 = VN;
    scene.add(T.g);
    T.KP = KPX;
    T.LT = LT0;
    T.g.visible = false;
    F.cwStore.x0 = 1.2;
    const gm = (t) =>
        new THREE.MeshBasicMaterial({
          map: t,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      frameT = (w, h, label) =>
        textTex(512, Math.round((512 * h) / w), (q, cw, ch) => {
          q.clearRect(0, 0, cw, ch);
          q.fillStyle = "rgba(60,220,110,.16)";
          q.fillRect(0, 0, cw, ch);
          q.strokeStyle = "#4dff8a";
          q.lineWidth = 16;
          q.strokeRect(8, 8, cw - 16, ch - 16);
          q.fillStyle = "#4dff8a";
          q.font = `bold ${Math.min(110, ch * 0.5)}px Arial`;
          q.textAlign = "center";
          q.textBaseline = "middle";
          q.save();
          q.translate(cw / 2, ch / 2);
          if (ch > cw * 1.6) q.rotate(-H);
          q.fillText(label, 0, 0, Math.max(cw, ch) - 60);
          q.restore();
        }),
      area = (w, h, x, z, l) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          gm(frameT(w, h, l)),
        );
        m.rotation.x = -H;
        m.position.set(x, 0.03, z);
        m.renderOrder = 4;
        root.add(m);
        return m;
      };
    const aT = textTex(128, 128, (q) => {
        q.clearRect(0, 0, 128, 128);
        q.strokeStyle = "#ffe14a";
        q.lineWidth = 22;
        q.lineJoin = "round";
        q.beginPath();
        q.moveTo(18, 92);
        q.lineTo(64, 36);
        q.lineTo(110, 92);
        q.stroke();
      }),
      arrows = (pts) => {
        const g = new THREE.Group(),
          cv = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], 0.035, p[1]))),
          n = Math.round(cv.getLength() / 2.2);
        for (let k = 0; k <= n; k++) {
          const p = cv.getPointAt(k / n),
            t = cv.getTangentAt(k / n),
            m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), gm(aT));
          m.rotation.order = "YXZ";
          m.rotation.set(-H, Math.atan2(-t.x, -t.z), 0);
          m.position.copy(p);
          m.renderOrder = 4;
          g.add(m);
        }
        root.add(g);
        return g;
      };
    marks = {
      b0: area(3.4, 3.1, 8.5, 7.4, "CASSA"),
      b1: area(3.1, 3.4, 6.45, 9.45, "CASSA"),
      spot: area(17.6, 3.4, 0, 0, "FREE STYLE"),
      path: arrows([
        [17, 13.4],
        [11, 9.4],
        [6, 5.2],
        [2, 1.9],
        [-3, 0.3],
        [-11, 0],
      ]),
      park: area(4.4, 8, PARK[0], PARK[1] - 2, "P"),
      hitch: area(6.4, 2.8, -11.8, 0, "TRATTORE"),
      out: arrows([
        [-12, 0],
        [-15, 0.6],
        [-17.6, 3],
        [-18.8, 8],
        [-19, 13],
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
    marks.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 40),
      dm.clone(),
    );
    marks.ring.rotation.x = -H;
    marks.ring.renderOrder = 29;
    root.add(marks.gem, marks.ring);
    defs();
    hoses(0);
    cqCable(0);
  }
  /* ---------- operazioni ---------- */
  const phiOsc = (k) =>
      k < 0.8
        ? Math.sin((k / 0.8) * Math.PI * 2 * 3.25) * 2.4 * (k / 0.8)
        : lerp(2.4, Math.PI, smooth(0.8, 1, k)),
    phiDown = (k) => {
      const a = Math.PI * (1 - smooth(0, 0.3, k));
      return k < 0.3
        ? a
        : Math.sin(((k - 0.3) / 0.7) * Math.PI * 5) *
            -0.9 *
            (1 - (k - 0.3) / 0.7) ** 1.5;
    };
  const cabSide = () =>
    v2.set(
      T.x + Math.cos(T.psi) * -1.8 - Math.sin(T.psi) * 4.6,
      1.4,
      T.z + Math.sin(T.psi) * 1.8 - Math.cos(T.psi) * 4.6,
    );
  const bp = (x, z) => {
    const q = BOOTH.w(x, z);
    return v2.set(q[0], 0.9, q[1]);
  };
  const topP = (sd) => {
    const p = F.ptAt(sd < 0 ? F.legL : F.legR);
    return v2.set(p.x - sd * 1.0, p.y + 1.0, 0.2);
  };
  function defs() {
    const L = (A.mount = []);
    A.all = {};
    let cur;
    const phase = (name, why, n2) =>
        L.push((cur = { name, why, n2, list: [] })),
      op = (id, text, p, dur, fx, o = {}) =>
        cur.list.push(
          (A.all[id] = {
            kind: "op",
            id,
            text,
            p: () => v2.set(...p),
            dur,
            fx,
            r: 3.4,
            ...o,
          }),
        );
    phase(
      "Posiziona il rimorchio",
      "Guida il trattore fino al riquadro verde",
      "Aggancia il trattore",
    );
    cur.list.push({
      kind: "drive",
      id: "guida",
      text: "Sali sul trattore e porta il Free Style nel riquadro verde (segui le frecce)",
      p: cabSide,
      r: 3.2,
      snap: 1,
      path: [
        [16, 12.6],
        [10, 8.6],
        [5, 4.4],
        [1, 1.3],
        [-3, 0.2],
        [KPX, 0],
      ],
      goal: () => {
        const t = trailerAt(T);
        return (
          Math.abs(t.x) < 1.2 &&
          Math.abs(t.z) < 0.95 &&
          Math.abs(t.th - H) < 0.13
        );
      },
    });
    phase(
      "Stabilizza il rimorchio",
      "Con le 4 ante laterali chiuse: stacca il carrello della cassa, martinetti, via il trattore, si rialza da terra",
      "Abbassa il rimorchio",
    );
    op(
      "gancio",
      "Stacca il carrello della cassa dal gancio dietro al rimorchio",
      [HKX + 0.6, 0.6, 1.7],
      1.6,
      (k) => {
        if (booth.bar)
          booth.bar.position.y = Math.sin(clamp(k) * Math.PI) * 0.14;
        const t = k < 1;
        if (!t && A.tow) {
          A.tow = false;
          booth.bar.visible = false;
          boothPose(0);
        } else if (t && !A.tow && A.busy && A.busy.inv) {
          A.tow = true;
          booth.bar.visible = true;
          tr.rel = 0;
          tr.x = 1e6;
          trolley();
        }
      },
      { t2: "Aggancia il carrello della cassa dietro al rimorchio", snd: 1 },
    );
    op(
      "jack",
      "Abbassa i martinetti centrali (due al collo d’oca, uno in coda)",
      [-5.1, 0.6, 2.2],
      2.2,
      (k) => {
        F.jacks.visible = k > 0;
        F.jacks.position.y = -0.12 + 0.12 * k + (1 - k) * 0.2;
      },
      { t2: "Alza i martinetti centrali", snd: 1 },
    );
    op(
      "ralla",
      "Stacca tubi e cavi e sgancia la ralla",
      [KPX, 1, 2.0],
      1.4,
      (k) => hoses(k),
      {
        t2: "Aggancia la ralla e attacca tubi e cavi",
        snd: 1,
      },
    );
    cur.list.push({
      kind: "drive",
      id: "via",
      text: "Porta via il trattore fino al parcheggio P",
      solo: 1,
      p: cabSide,
      r: 3.2,
      path: [
        [-11, 0],
        [-14, 0.4],
        [-17, 2.6],
        [-18.6, 6.5],
        [-19, 11],
        [-19, 15.6],
      ],
      goal: () => Math.hypot(T.x - PARK[0], T.z - PARK[1]) < 3.6,
    });
    op(
      "alza",
      "Tieni premuto F: rialza il rimorchio da terra coi martinetti",
      [-3, 0.8, -2.2],
      5,
      (k) => {
        A.lift = k;
        rigPose();
      },
      { hold: 1, t2: "Tieni premuto F: abbassa il rimorchio sulle ruote" },
    );
    cur.list.push({
      kind: "level",
      id: "bolla",
      text: "Porta a livello con le frecce ↑ ↓ ← → (bolla al centro)",
      p: () => v2.set(0, 1, -2.4),
      r: 4,
    });
    phase(
      "Apri le 4 ante laterali",
      "Si aprono a croce e si mettono i cugni sotto ai piedi",
    );
    F.out.forEach((o, i) => {
      const n = `${o.sg > 0 ? "ruote" : "trattore"}, ${o.s > 0 ? "davanti" : "dietro"}`;
      op(
        "anta" + i,
        `Apri l’anta laterale lato ${n}`,
        [o.sg * 5 + (o.sg > 0 ? 0 : -1), 1.2, o.s * 2.6],
        3,
        (k) => {
          A.out[i] = k * 0.95;
          F.outPose(A.out);
        },
        { r: 4.5, t2: `Chiudi l’anta laterale lato ${n}` },
      );
    });
    F.out.forEach((o, i) =>
      op(
        "cug" + i,
        `Metti i cugni sotto all’anta ${i + 1} di 4 e scendi il piede`,
        [o.o.position.x, 0.4, o.s * 6.0],
        1.4,
        (k) => {
          A.out[i] = 0.95 + 0.05 * k;
          F.outPose(A.out);
          F.out[i].foot.position.y = 0;
        },
        {
          snd: 1,
          tags: ["ante" + i],
          t2: `Togli i cugni dall’anta ${i + 1} di 4`,
        },
      ),
    );
    phase("Apri la pedana del rimorchio", "Senza mettere le ringhiere");
    op(
      "wF",
      "Tieni premuto F: apri l’ala davanti della pedana coi pistoni",
      [0, 1, 6.2],
      5,
      (k) => {
        P.wing[0] = k;
        deck();
      },
      {
        hold: 1,
        r: 5.5,
        tags: ["bianco"],
        t2: "Tieni premuto F: richiudi l’ala davanti della pedana",
      },
    );
    op(
      "wB",
      "Tieni premuto F: apri l’ala dietro",
      [0, 1, -6.2],
      5,
      (k) => {
        P.wing[1] = k;
        deck();
      },
      { hold: 1, r: 5.5, t2: "Tieni premuto F: richiudi l’ala dietro" },
    );
    phase(
      "Alza l’anta lato ruote",
      "L’anta dalla parte opposta al trattore, tutta su fino a formare una linea retta",
    );
    op(
      "legR",
      "Tieni premuto F: alza l’anta lato ruote fino a formare una linea retta",
      [6.2, 1.2, 2.9],
      9,
      (k) => {
        P.R = k;
        legs();
      },
      { hold: 1, r: 4.5, t2: "Tieni premuto F: corica l’anta lato ruote" },
    );
    phase(
      "Alza l’altra anta con l’asta",
      "L’anta lato trattore porta su l’asta e il motore, attaccati a metà al perno",
    );
    op(
      "legL",
      "Tieni premuto F: alza l’anta lato trattore con l’asta e il motore",
      [-5.9, 1.4, 2.9],
      11,
      (k) => {
        P.L = k;
        legs();
      },
      {
        hold: 1,
        r: 4.5,
        t2: "Tieni premuto F: corica l’anta lato trattore con l’asta",
      },
    );
    phase(
      "Attacca l’asta alla sua anta",
      "L’asta gira sul perno rosso finché la flangia bianca si appoggia perfetta a quella dell’anta",
    );
    op(
      "asta",
      "Tieni premuto F: lascia che l’asta si attacchi perfettamente all’anta",
      [-2.5, 1.2, 2.9],
      7,
      (k) => {
        P.hinge = k;
        legs();
      },
      {
        hold: 1,
        r: 5,
        t2: "Tieni premuto F: avvicina l’asta alla sua anta, piegata sul perno",
      },
    );
    phase(
      "Scendi l’altra anta e imbullona",
      "L’anta lato ruote si appoggia all’asta: 20 bulloni per anta, si sale con l’imbracatura",
    );
    op(
      "legR2",
      "Tieni premuto F: scendi l’anta lato ruote contro l’asta",
      [6.2, 1.2, 2.9],
      8,
      (k) => {
        P.R = 1 + k;
        legs();
      },
      {
        hold: 1,
        r: 4.5,
        t2: "Tieni premuto F: porta dritta in piedi l’anta lato ruote (senza motore)",
      },
    );
    op(
      "ped",
      "Apri le pedanine in cima alle due ante",
      [3, 1.2, 4.6],
      2,
      (k) => F.ptPose(k),
      {
        r: 5,
        t2: "Chiudi le pedanine in cima alle ante",
      },
    );
    const bul = (id, l, n) =>
      op(
        id,
        `In cima all’anta lato ${n}: metti i 20 bulloni fra asta e anta`,
        [0, 0, 0],
        8,
        (k) => {
          F.bolts(l(), k);
          const q = Math.floor(k * 20);
          if (q !== A.nb && A.busy) {
            A.nb = q;
            audio.snap(0.5);
          }
        },
        {
          r: 2.6,
          top: 1,
          leg: l,
          p: () => topP(l().side),
          snd: 1,
          t2: `In cima all’anta lato ${n}: togli i 20 bulloni`,
        },
      );
    bul("bulR", () => F.legR, "ruote");
    op(
      "spina",
      "In cima all’anta lato ruote (quella col motore): attacca lo spinotto del motore",
      [0, 0, 0],
      2.2,
      (k) => {
        F.plug.visible = k > 0.05;
        F.plug.position.x = (1 - smooth(0, 1, k)) * 0.35;
      },
      {
        r: 2.6,
        top: 1,
        leg: () => F.legR,
        p: () => topP(1),
        snd: 1,
        t2: "In cima all’anta lato ruote: stacca lo spinotto del motore",
      },
    );
    bul("bulL", () => F.legL, "trattore");
    phase(
      "Apri i braccetti",
      "I 4 braccetti bianchi in fondo all’asta, dove si attaccano le gondole: in viaggio stanno chiusi a cavallo del pistone bianco",
    );
    for (let k = 0; k < 4; k++)
      op(
        "spk" + k,
        `Apri e blocca coi perni il braccetto ${k + 1} di 4`,
        [k & 1 ? 2.2 : -2.2, 1.6, k < 2 ? 2.4 : -2.4],
        1.8,
        (u) => {
          A.spk[k] = u;
          spk();
        },
        {
          r: 5,
          snd: 1,
          t2: `Chiudi il braccetto ${k + 1} di 4 sotto all’asta`,
        },
      );
    phase(
      "Monta il contrappeso",
      "Si fa dondolare l’asta fino a fare mezzo giro, si blocca a testa in giù e si tira su il contrappeso con la carrucola in cima",
    );
    op(
      "osc",
      "Tieni premuto F: fai dondolare l’asta fino a portarla a testa in giù e bloccala",
      [7.8, 1.2, 2.9],
      22,
      (k) => {
        P.phi = phiOsc(k);
        legs();
      },
      {
        hold: 1,
        r: 5.5,
        t2: "Tieni premuto F: fai dondolare l’asta fino a testa in giù e bloccala",
      },
    );
    op(
      "carr",
      "Metti la fune nella carrucola in cima all’asta",
      [1.8, 1.2, 4.8],
      1.6,
      (k) => {
        F.sheave.visible = k > 0.05;
        F.sheave.scale.setScalar(Math.max(0.05, smooth(0, 1, k)));
      },
      { r: 5, snd: 1, t2: "Togli la fune dalla carrucola" },
    );
    op(
      "hat",
      "Apri la botola della pedana sopra al contrappeso",
      [0, 1.2, 4.8],
      1.6,
      (k) => F.hatch(k),
      {
        r: 5,
        t2: "Richiudi la botola della pedana",
      },
    );
    op(
      "cw",
      "Tieni premuto F: prendi il contrappeso da sotto la pedana mobile e alzalo con la carrucola a motore elettrico",
      [1.6, 1.2, 4.8],
      13,
      (k) => cwPose(k),
      {
        hold: 1,
        r: 5.5,
        t2: "Tieni premuto F: cala il contrappeso nel rimorchio con la carrucola",
      },
    );
    op(
      "cwb",
      "In cima all’anta: aggancia il contrappeso coi 4 bulloni grandi",
      [0, 0, 0],
      4,
      (k) => {
        const n = Math.floor(k * 4);
        if (n !== A.nb && A.busy) {
          A.nb = n;
          audio.snap(0.9);
        }
        if (F.cwBolts) F.cwBolts(k);
      },
      {
        r: 2.6,
        top: 1,
        leg: () => (me.x < 0 && me.y > 8 ? F.legL : F.legR),
        p: () => topP(me.x < 0 && me.y > 8 ? -1 : 1),
        snd: 1,
        t2: "In cima all’anta: togli i 4 bulloni grandi del contrappeso",
      },
    );
    op(
      "hat2",
      "Richiudi la botola",
      [0, 1.2, 4.8],
      1.4,
      (k) => F.hatch(1 - k),
      {
        r: 5,
        t2: "Apri la botola della pedana sopra al contrappeso",
      },
    );
    phase(
      "Attacca le 4 gondole",
      "4 gondole da 4 posti, con la carrucola e l’argano elettrico dell’anta lato ruote",
    );
    op(
      "giu",
      "Tieni premuto F: fai scendere l’asta dondolando finché si ferma",
      [7.8, 1.2, 2.9],
      14,
      (k) => {
        P.phi = phiDown(k);
        legs();
      },
      { hold: 1, r: 5.5 },
    );
    [0, 2, 1, 3].forEach((k, n) =>
      op(
        "gon" + k,
        `Tieni premuto F: alza con l’argano e aggancia la gondola ${n + 1} di 4 (${DN[k]})`,
        [k === 1 ? 3 : k === 3 ? -3 : k ? -1.4 : 1.4, 1.2, 5.2],
        6,
        (u) => gond(k, u),
        {
          hold: 1,
          r: 6.5,
          snd: 1,
          t2: `Tieni premuto F: stacca la gondola ${DN[k]} e mettila al suo posto sul rimorchio`,
        },
      ),
    );
    phase(
      "Fai la serpentina",
      "Ringhiere, pedana alzata, pedana a terra e scale: i pezzi viaggiano nel cassone del secondo rimorchio",
    );
    op(
      "furg",
      "Scarica dal cassone del secondo rimorchio le pedane della passerella e i pezzi delle scale",
      [6.2, 1.2, -8.0],
      4,
      (k) => {
        if (F.setLoad) F.setLoad(1 - smooth(0, 1, k));
      },
      {
        r: 6,
        t2: "Ricarica le pedane e i pezzi delle scale nel cassone del secondo rimorchio",
      },
    );
    op(
      "ring",
      "Monta le ringhiere della pedana",
      [0, 1, 6.4],
      2.6,
      (k) => {
        F.rails = smooth(0, 1, k);
        deck();
      },
      {
        r: 6.5,
        snd: 1,
        tags: ["pedana"],
        t2: "Smonta le ringhiere della pedana",
      },
    );
    op(
      "dk",
      "Tieni premuto F: alza la pedana coi 4 pistoni",
      [7.9, 1, 3.2],
      5,
      (k) => {
        P.deck = k;
        deck();
      },
      { hold: 1, r: 6, t2: "Tieni premuto F: abbassa la pedana" },
    );
    op(
      "ent",
      "Monta la scala d’entrata (destra)",
      [5.6, 1, 7.4],
      2.6,
      (k) => fly(F.entry, k, 9.4, 0, 2),
      {
        tags: ["entrata"],
        r: 5,
        snd: 1,
        t2: "Smonta la scala d’entrata e mettila sotto alle ante",
      },
    );
    op(
      "usc",
      "Monta la scala d’uscita (sinistra)",
      [-5.6, 1, 7.6],
      2.6,
      (k) => fly(F.exit, k, 20, 0, 3),
      {
        tags: ["uscita"],
        r: 5,
        snd: 1,
        t2: "Smonta la scala d’uscita e mettila sotto alle ante",
      },
    );
    op(
      "pas",
      "Monta la pedana a terra con le ringhiere e il cancelletto",
      [2, 0.6, 8.4],
      3.4,
      (k) => fly(F.pass, k, 14, 0, 3),
      {
        tags: ["passerella"],
        r: 7,
        snd: 1,
        t2: "Smonta la pedana a terra e metti i pezzi sotto alle ante",
      },
    );
    op(
      "teli",
      "Aggancia i teli azzurri attorno",
      [0, 1, -6.2],
      1.6,
      (k) => {
        F.teli.visible = k > 0.02;
        F.teli.scale.y = Math.max(0.02, smooth(0, 1, k));
      },
      { r: 6, t2: "Togli i teli azzurri" },
    );
    op(
      "fari",
      "Orienta i fari Fun-Led sui pali degli stabilizzatori davanti",
      [6.9, 1, 7.2],
      3,
      (k) => {
        F.poleG.visible = true;
        F.poleG.position.y = 0;
        (F.poleHeads || []).forEach((h) => {
          h.rotation.y = (1 - smooth(0, 1, k)) * 1.4;
        });
      },
      { r: 4.5, t2: "Raddrizza i fari Fun-Led per il viaggio" },
    );
    op(
      "spkr",
      "Posiziona le casse davanti",
      [-8.2, 0.8, 7],
      2.2,
      (k) => fly(F.spkG, k, 24, 0, 4),
      {
        tags: ["casse"],
        r: 4.5,
        t2: "Carica le casse sul rimorchio",
      },
    );
    phase(
      "Avvicina la cassa",
      "Scegli come metterla: dritta o girata verso la passerella",
    );
    cur.list.push({
      kind: "choice",
      id: "cpos",
      text: "Scegli il posto della cassa: ← → per girarla, F per confermare",
      p: () => v2.set(HKX + LBT, 1.2, 2.6),
      r: 6,
    });
    op(
      "cassa",
      "Tieni premuto F: spingi la cassa sul suo carrello fino al posto",
      [11.6, 1, 4.6],
      9,
      (k) => boothPose(k),
      {
        hold: 1,
        tags: ["cassa"],
        r: 7,
        t2: "Tieni premuto F: spingi la cassa dietro al rimorchio",
      },
    );
    op(
      "cft",
      "Metti i piedi e i cugni sotto alla cassa, monta le scalette",
      [0, 0, 0],
      2,
      (k) => {
        booth.feet.visible = k > 0.4;
        booth.steps.visible = k > 0.6;
      },
      {
        p: () => bp(-2.2, 2.4),
        r: 4.5,
        snd: 1,
        t2: "Togli scalette, piedi e cugni della cassa",
      },
    );
    op(
      "cext",
      "Estendi il vano col rack (PLC e inverter) dietro alla cassa",
      [0, 0, 0],
      2.2,
      (k) => {
        booth.extT = booth.extK = k;
        booth.extPose();
      },
      { p: () => bp(2.4, -1.2), r: 5, snd: 1, t2: "Rientra il vano col rack" },
    );
    op(
      "terra",
      "Tieni premuto F: messa a terra vicino al secondo rimorchio, pianta la puntazza con la mazza, ben profonda",
      [-4.4, 0.5, F.rig2Z + 1.75],
      6,
      (k) => F.earthPose(k),
      {
        hold: 1,
        snd: 1,
        t2: "Tieni premuto F: stacca il filo e sfila la puntazza di terra",
      },
    );
    op(
      "cqu",
      "Attacca il cavo dei comandi dalla cassa al quadro della giostra",
      [0, 0, 0],
      2.4,
      (k) => cqCable(k),
      {
        p: () => bp(1.9, -2.0),
        r: 5,
        snd: 1,
        t2: "Stacca il cavo dei comandi",
      },
    );
    /* ---- smontaggio: ordine suo ---- */
    const D = (A.dism = []),
      iv = (id, o = {}) => {
        const a = A.all[id];
        return {
          ...a,
          id: "-" + id,
          inv: 1,
          text: a.t2 || a.text,
          fx: (k) => a.fx(1 - k),
          src: a,
          ...o,
        };
      },
      dph = (name, why, l) =>
        D.push({
          name,
          why,
          list: l.map((q) => (typeof q === "string" ? iv(q) : q)),
        }),
      V0 = (id, o) => ({
        ...A.all[id],
        id: "d" + id,
        src: { id: "d" + id },
        ...o,
      });
    dph(
      "Smonta la pedana a terra",
      "Si lasciano le scale; via anche la messa a terra",
      ["terra", "pas", "teli", "dk", "ring", "spkr", "fari"],
    );
    dph(
      "Smonta le 4 gondole",
      "Con l’argano: si mettono sul secondo rimorchio, due sotto e due sopra",
      ["gon3", "gon1", "gon2", "gon0"],
    );
    dph(
      "Smonta il contrappeso",
      "Si fa dondolare l’asta, si blocca a testa in giù e si cala con la carrucola",
      [
        iv("giu", {
          text: A.all.osc.t2,
          fx: (k) => {
            P.phi = phiOsc(k);
            legs();
          },
          dur: 22,
        }),
        iv("hat2"),
        iv("cwb"),
        iv("cw"),
        iv("hat"),
        iv("carr"),
        iv("osc", {
          text: "Tieni premuto F: fai scendere l’asta dondolando finché si ferma",
          fx: (k) => {
            P.phi = phiDown(k);
            legs();
          },
          dur: 14,
        }),
      ],
    );
    dph(
      "Chiudi i braccetti",
      "I 4 braccetti bianchi si chiudono sotto all’asta, a cavallo del pistone bianco",
      ["spk3", "spk2", "spk1", "spk0"],
    );
    dph(
      "Stacca l’asta",
      "Via lo spinotto del motore e i bulloni, si alza un po’ l’anta lato trattore, l’altra va dritta, poi l’asta si piega sul perno",
      [
        "spina",
        "bulR",
        {
          kind: "op",
          id: "legLup",
          text: "Tieni premuto F: alza un po’ l’anta che ha il motore",
          p: () => v2.set(-5.9, 1.4, 2.9),
          dur: 3,
          fx: (k) => {
            P.lx = k;
            legs();
          },
          hold: 1,
          r: 4.5,
          src: { id: "legLup" },
        },
        iv("bulL"),
        iv("ped"),
        iv("legR2"),
        iv("asta", {
          fx: (k) => {
            P.hinge = 1 - k;
            P.lx = 1 - k;
            legs();
          },
        }),
      ],
    );
    dph("Corica le ante", "Prima quella con l’asta e il motore, poi l’altra", [
      "legL",
      "legR",
    ]);
    dph(
      "Chiudi la pedana alzabile",
      "Poi si smontano le scale e si carica tutto sotto alle ante",
      ["wB", "wF", "usc", "ent", "furg"],
    );
    dph("Aggancia la cassa", "Torna dietro al rimorchio, sul suo carrello", [
      "cqu",
      "cext",
      "cft",
      "cassa",
    ]);
    dph(
      "Chiudi le 4 ante laterali",
      "Via i cugni, poi si chiudono lungo il rimorchio",
      ["cug3", "cug2", "cug1", "cug0", "anta3", "anta2", "anta1", "anta0"],
    );
    dph(
      "Abbassa il rimorchio e riparti",
      "Giù sulle ruote, trattore sotto, martinetti su e carrello agganciato",
      [
        iv("alza"),
        {
          kind: "drive",
          id: "aggancia",
          text: "Porta il trattore in retromarcia sotto al collo d’oca (riquadro verde)",
          solo: 1,
          hitch: 1,
          snap: 1,
          rev: 1,
          p: cabSide,
          r: 3.2,
          goal: () =>
            Math.abs(T.x - KPX) < 0.95 &&
            Math.abs(T.z) < 0.7 &&
            Math.abs(((T.psi - H + Math.PI * 3) % (Math.PI * 2)) - Math.PI) <
              0.16,
        },
        iv("ralla"),
        iv("jack"),
        iv("gancio"),
      ],
    );
    [L, D].forEach((Q) =>
      Q.forEach((f, i) =>
        f.list.forEach((a) => {
          a.ph = i;
        }),
      ),
    );
  }
  A.spk = [0, 0, 0, 0];
  A.out = [0, 0, 0, 0];
  const spk = () => A.spk.forEach((u, k) => F.spkOne(k, u));
  const deck = () => F.deckPose(P.deck, P.wing);
  /* ---------- avvio / fine ---------- */
  function hoses(k) {
    if (!A.hoseG) {
      const g = (A.hoseG = new THREE.Group());
      root.add(g);
      g.position.set(KPX - 3.3, 1.55, 0);
      const cs = [0xd8b020, 0xc02020, 0x2a2a2a];
      [-0.22, 0, 0.22].forEach((z, i) => {
        const c = new THREE.CatmullRomCurve3([
          V(0, 0, z),
          V(1.0, -0.55, z * 1.1),
          V(2.1, -0.35, z * 0.9),
          V(2.75, -0.42, z),
        ]);
        g.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(c, 24, 0.028, 6),
            new THREE.MeshStandardMaterial({ color: cs[i], roughness: 0.6 }),
          ),
        );
      });
    }
    const q = smooth(0, 1, k);
    A.hoseG.visible = !!(T && T.g.visible) && q < 0.999 && A.tow !== undefined;
    A.hoseG.rotation.z = q * 1.25;
    A.hoseG.scale.x = 1 - q * 0.55;
  }
  function cqCable(k) {
    const NS = 18;
    if (!A.cqS) {
      const gm = new THREE.CylinderGeometry(0.022, 0.022, 1, 6),
        mt = new THREE.MeshStandardMaterial({
          color: 0x15161a,
          roughness: 0.8,
        });
      A.cqS = [];
      for (let i = 0; i < NS; i++) {
        const m = new THREE.Mesh(gm, mt);
        m.visible = false;
        root.add(m);
        A.cqS.push(m);
      }
    }
    const a = v2.copy(bp(1.9, -2.0)),
      e = V(F.cabPos.x - 0.02, 1.45, 1.05),
      c = new THREE.CatmullRomCurve3([
        a.clone().setY(1.0),
        a.clone().setY(0.04),
        a.clone().lerp(e, 0.5).setY(0.03),
        V(e.x + 0.6, 0.04, e.z + 0.2),
        V(e.x, 0.5, e.z),
        e,
      ]),
      UPv = V(0, 1, 0);
    A.cqS.forEach((m, i) => {
      const p0 = c.getPointAt(i / NS),
        p1 = c.getPointAt((i + 1) / NS),
        d = p1.clone().sub(p0),
        L = d.length();
      m.position.copy(p0).add(p1).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UPv, d.normalize());
      m.scale.set(1, L + 0.02, 1);
      m.visible = (i + 1) / NS <= clamp(k) + 1e-6;
    });
  }
  function reset() {
    SITE.on = true;
    SITE.done.clear();
    SITE.done.add("rig");
    SITE.done.add("van");
    A.on = true;
    A.ph = 0;
    A.carry = A.busy = A.truck = null;
    A.auto = false;
    A.level = null;
    A.leave = A.arr = 0;
    A.packed = false;
    F.ready = false;
    F.hold = true;
    F.giA = F.giN = 0;
    F.gir.rotation.y = 0;
    root.visible = true;
    SITE.floor = null;
    A.gonK = 0;
    A.nb = -1;
    A.lift = 0;
    Object.assign(P, {
      L: 0,
      lx: 0,
      R: 0,
      hinge: 0,
      phi: 0,
      wing: [0, 0],
      deck: 0,
    });
    Object.assign(st, {
      phi: 0,
      w: 0,
      mot: 0,
      auto: 0,
      step: "",
      power: false,
      lever: 0,
      free: false,
      deckT: 0,
    });
    F.gond.forEach((q) => {
      q.g = q.w = q.open = q.bar = q.tight = 0;
      q.rot.rotation.x = 0;
    });
    F.rails = 0;
    F.sheave.visible = false;
    A.spk.fill(0);
    A.out.fill(0);
    F.outPose(A.out);
    spk();
    deck();
    F.hatch(0);
    legs();
    cwPose(0);
    for (let k = 0; k < 4; k++) {
      gondSt[k] = 0;
      gond(k, 0);
    }
    F.setRope(null);
    for (const g of [F.entry, F.exit, F.pass, F.teli, F.spkG, F.jacks])
      g.visible = false;
    F.poleG.visible = true;
    F.poleG.position.y = 0;
    F.genG.visible = F.genCable.visible = !(F.covers && F.covers[0].visible);
    F.jacks.position.y = 0;
    F.ptPose(0);
    if (F.earthPose) F.earthPose(0);
    F.bolts(F.legR, 0);
    F.bolts(F.legL, 0);
    F.plug.visible = false;
    T.g.visible = true;
    VN.g.visible = false;
    F.pile.visible = true;
    F.pile.position.set(0, 0, 0);
    if (F.setLoad) F.setLoad(1);
    if (F.cwBolts) F.cwBolts(0);
    (F.poleHeads || []).forEach((h) => {
      h.rotation.y = 1.4;
    });
    F.teli.scale.y = 1;
    F.sheave.scale.setScalar(1);
    F.plug.position.x = 0;
    hoses(0);
    cqCable(0);
    booth.feet.visible = booth.steps.visible = false;
    booth.doorOpen = 0;
    booth.extT = booth.extK = 0;
    booth.extPose();
    booth.bar.visible = true;
    A.tow = true;
    tr.rel = 0;
    tr.x = 1e6;
    A.choice = null;
    if (!A.keepT)
      Object.assign(T, { x: 22, z: 15.5, psi: H, th: H, v: 0, st: 0 });
    Object.assign(T, { LT: LT0, KP: KPX, hitched: true, y: 0, pit: 0, rol: 0 });
    Object.assign(rig, { pit: 0, rol: 0, y: 0 });
    syncRig();
    crowd.asm = { x: 4, z: 14, act: 0 };
    if (!A.stash)
      A.stash = crowd.agents.filter((a) => !crowd.workers.includes(a));
    crowd.agents.splice(0, crowd.agents.length, ...crowd.workers);
    crowd.workers.forEach((w) => {
      w.path = [];
      w.job = null;
      w.y = 0;
      w.x = -3;
      w.z = 14;
    });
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
  function start(resume, mode) {
    build();
    let saved = null;
    if (resume)
      try {
        saved = JSON.parse(store.getItem(SV()) || "null");
      } catch (e) {
        saved = null;
      }
    A.mode = saved ? saved.mode : mode || "monta";
    A.phases = A.mount;
    reset();
    put(2, 0, 15.5, 0.1, -0.02);
    crowd.hidden = false;
    if (A.mode === "smonta") {
      for (const f of A.mount) for (const a of f.list) complete(a, true);
      A.phases = A.dism;
      A.ph = 0;
      T.g.visible = true;
    }
    if (saved)
      for (const f of A.phases)
        for (const a of f.list) if (saved.ok.includes(a.id)) complete(a, true);
    if (!saved) save();
    settle();
    toast(
      `${A.mode === "smonta" ? "Smontaggio" : "Montaggio"}: segui il segno giallo. F = fai, N = lo fanno gli operai${A.career ? "" : ", B = salta la fase"}`,
      7,
    );
  }
  A.canResume = () => {
    try {
      return (
        (JSON.parse(store.getItem(SV()) || "{}").ok || []).length > 0
      );
    } catch (e) {
      return false;
    }
  };
  const save = () => {
    try {
      store.setItem(
        SV(),
        JSON.stringify({
          mode: A.mode,
          ok: A.phases.flatMap((f) =>
            f.list.filter((a) => a.ok).map((a) => a.id),
          ),
        }),
      );
    } catch (e) {
      /* niente */
    }
  };
  // keep: rimette a posto la scena senza cancellare il montaggio salvato (all'avvio: «Riprendi il montaggio»)
  function stopAll(done, keep) {
    crowd.hidden = false;
    if (!A.career) {
      T.g.visible = false;
    }
    VN.g.visible = false;
    A.tow = false;
    A.choice = null;
    booth.bar.visible = false;
    for (const w of crowd.workers) w.cl = null;
    harn.visible = false;
    F.cord(0, null);
    me.cl = null;
    F.cord(1, null);
    SITE.on = false;
    SITE.floor = null;
    SITE.done.clear();
    A.on = false;
    A.truck = A.carry = A.busy = null;
    A.lift = 1;
    root.visible = false;
    Object.assign(rig, { x: 0, z: 0, th: H, pit: 0, rol: 0, y: 0 });
    rigPose();
    for (let k = 0; k < 4; k++) gond(k, 1);
    cwPose(1);
    for (const g of [F.entry, F.exit, F.pass, F.spkG]) g.position.set(0, 0, 0);
    F.genG.visible = F.genCable.visible = true;
    P.lx = 0;
    F.poleG.position.y = 0;
    F.jacks.position.y = 0;
    F.mounted();
    R.visible = true;
    F.root.visible = true;
    booth.group.visible = booth.base.visible = true;
    booth.place(booth.rot);
    crowd.place();
    booth.feet.visible = booth.steps.visible = true;
    booth.extT = booth.extK = 1;
    booth.extPose();
    crowd.asm = null;
    if (A.stash) {
      crowd.agents.push(...A.stash);
      A.stash = null;
    }
    crowd.clear();
    if (done && !keep) store.removeItem(SV());
    A.packed = false;
  }
  A.abort = () => {
    if (A.on) {
      save();
      stopAll(false);
    }
  };
  /* ---------- avanzamento ---------- */
  const current = () => {
    const f = A.phases[A.ph];
    return f ? f.list.find((a) => !a.ok) : null;
  };
  function complete(a, quick) {
    if (a.kind === "op") a.fx(1);
    else if (a.kind === "choice") {
      A.choice = null;
      setRot(booth.rot);
    } else if (a.kind === "drive") {
      if (a.snap)
        Object.assign(T, { x: KPX, z: 0, psi: H, th: H, v: 0, st: 0 });
      else
        Object.assign(T, {
          x: PARK[0],
          z: PARK[1],
          psi: Math.PI,
          th: Math.PI,
          v: 0,
          st: 0,
        });
      if (a.hitch) {
        T.hitched = false;
        pose(T);
      } else {
        syncRig();
        if (a.snap) {
          Object.assign(rig, { x: 0, z: 0, th: H, pit: 0.024, rol: -0.02 });
          rigPose();
        }
      }
    } else if (a.kind === "level") {
      rig.pit = rig.rol = 0;
      rigPose();
    }
    if (A.truck === a) exit();
    if (a.id === "gancio") {
      A.tow = false;
      booth.bar.visible = false;
      boothPose(0);
    }
    if (a.id === "-gancio") {
      A.tow = true;
      booth.bar.visible = true;
      tr.rel = 0;
      tr.x = 1e6;
      trolley();
    }
    if (a.id === "guida") {
      tr.rel = 0;
      tr.x = 1e6;
      rigPose();
    }
    if (a.id === "ralla") {
      T.hitched = false;
      T.LT = 0;
    }
    if (a.id === "-ralla") {
      T.hitched = true;
      T.LT = LT0;
      Object.assign(T, { x: KPX, z: 0, psi: H, th: H });
    }
    a.ok = true;
    if (a.inv && a.src) {
      SITE.done.delete(a.src.id);
      (a.src.tags || []).forEach((t) => SITE.done.delete(t));
    } else {
      SITE.done.add(a.id);
      (a.tags || []).forEach((t) => SITE.done.add(t));
    }
    if (
      a.id.startsWith("cug") &&
      F.out.every((_, i) => SITE.done.has("ante" + i))
    )
      SITE.done.add("ante");
    if (a.id.startsWith("-cug")) SITE.done.delete("ante");
    if (!quick && A.onDone && !A.netQuiet) A.onDone(a.id);
    if (!quick) {
      audio[a.snd ? "snap" : "clunk"](1);
      settle();
      save();
    }
  }
  function settle() {
    const p0 = A.ph;
    while (A.phases[A.ph] && A.phases[A.ph].list.every((a) => a.ok)) A.ph++;
    if (A.ph !== p0) salvaPresto();
    if (A.ph !== p0 && A.phases[A.ph])
      toast(
        `Fase ${A.ph + 1} di ${A.phases.length}: ${A.phases[A.ph].name}`,
        4.5,
      );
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
  function begin(a) {
    if (a.kind === "op") {
      A.busy = a;
      a.k = a.hold ? a.k || 0 : 0;
    } else if (a.kind === "drive") enter(a);
    else if (a.kind === "level") {
      A.level = A.auto ? { a, auto: 1 } : { a };
      if (!A.auto)
        toast("Frecce ↑ ↓ ← → per alzare e abbassare i martinetti", 4);
    } else if (a.kind === "choice") {
      if (A.auto) complete(a);
      else {
        A.choice = a;
        toast("← → gira la cassa, F conferma", 4);
      }
    }
  }
  function setRot(r) {
    booth.rot = r;
    try {
      store.setItem("fsCassa", r ? "1" : "0");
    } catch (e) {
      /* niente */
    }
    const p = booth.SPOTS[r];
    BOOTH.x = p[0];
    BOOTH.z = p[1];
    BOOTH.ry = p[2];
  }
  function enter(a) {
    A.truck = a;
    A.tk = 0;
    A.snapT = 0;
    T.LT = a.solo ? 0 : LT0;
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
      toast(
        "W avanti, S indietro, A D sterzo, Spazio freno, C visuale, mouse per guardare",
        6,
      );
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
      pts.push(
        [q.x + Math.sin(q.th) * 6.5, q.z + Math.cos(q.th) * 6.5],
        [q.x, q.z],
      );
    }
    for (const [x, z] of pts) {
      if (A.okWorld) {
        if (!A.okWorld(x, z)) return false; // piazzale del gioco (main.js): bordi e piazzole dei compagni
      } else if (!A.career && (z < -24 || z > 46 || x < -34 || x > 46)) return false;
      if (
        !t.LT &&
        !t.hitched &&
        Math.abs(z) < 1.9 &&
        x > -10 &&
        x < 9.4 &&
        Math.hypot(t.x - KPX, t.z) > 3.6
      )
        return false;
    }
    return true;
  };
  /* ---------- tasti ---------- */
  A.key = (c, down) => {
    if (!A.on) return false;
    A.fd = c === "KeyF" ? down : A.fd;
    if (!down) return false;
    if (me.cl) {
      if (c === "KeyF") me.cl.dir *= -1;
      return c !== "KeyW" && c !== "KeyS";
    }
    if (A.choice) {
      if (c === "ArrowLeft" || c === "ArrowRight") {
        setRot(booth.rot ^ 1);
        audio.click(0.6);
        return true;
      }
      if (c === "KeyF") {
        complete(A.choice);
        return true;
      }
    }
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
      rigPose();
      return true;
    }
    if (c === "KeyN") {
      A.auto = !A.auto;
      toast(
        A.auto
          ? "Gli operai montano da soli (N per fermarli)"
          : "Operai fermi: continui tu",
        3,
      );
      if (A.auto && A.truck && CAM.mode === "guida") {
        const a = A.truck;
        exit();
        A.truck = a;
        a.pts = null;
      }
      return true;
    }
    if (c === "KeyB") {
      if (A.career) {
        toast("Nel viaggio il montaggio si fa tutto, passo per passo: niente salti di fase", 3);
        return true;
      }
      const wS = 30 - (performance.now() - (A.skipT || -1e9)) / 1000;
      if (wS > 0 && !window.__skipFree) {
        toast(
          `Aspetta ancora ${Math.ceil(wS)} s prima di saltare un’altra fase`,
          2,
        );
        return true;
      }
      A.skipT = performance.now();
      if (A.truck) exit();
      A.level = null;
      A.choice = null;
      A.busy = null;
      const f = A.phases[A.ph];
      if (f) {
        f.list.forEach((a) => {
          if (!a.ok) complete(a, true);
        });
        settle();
        if (A.on) save();
        if (me.y > 1 || Math.hypot(me.x, me.z) < 11)
          put(2, 0, 15.5, 0.1, -0.02);
      }
      return true;
    }
    if (c === "KeyF") {
      if (A.truck) {
        if (Math.abs(T.v) < 0.2 && CAM.mode === "guida") exit();
        return true;
      }
      const t = target();
      if (t && t.near) {
        begin(t.a);
        return true;
      }
      const ld = !A.busy && F.ladder(me);
      if (ld && A.climb) {
        A.climb(ld);
        return true;
      }
      return false;
    }
    return [
      "KeyC",
      "KeyV",
      "KeyG",
      "KeyM",
      "KeyZ",
      "KeyX",
      "KeyU",
      "KeyJ",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "KeyI",
      "KeyE",
    ].includes(c);
  };
  function target() {
    const a = current();
    if (!a || A.busy || A.truck || A.level || A.choice || me.cl) return null;
    const p = v1.copy(a.p()),
      d = Math.hypot(p.x - me.x, p.z - me.z),
      dx = (p.x - me.x) / (d || 1),
      dz = (p.z - me.z) / (d || 1),
      f = dx * -Math.sin(me.yaw) + dz * -Math.cos(me.yaw);
    return {
      a,
      p,
      d,
      near:
        d < a.r &&
        (f > -0.1 || d < 1.6) &&
        (!a.top || (me.y > 8 && Math.sign(me.x) === a.leg().side)) &&
        (a.top || me.y < 8),
    };
  }
  // gioco in due: elenco dei lavori fatti, camion e rimorchio
  // gioco in due: la posa esatta di tutti i pezzi, per far vedere all'altro il montaggio vero
  A.poseState = () => {
    if (!A.on) return null;
    const r3 = (v) => Math.round(v * 1000) / 1000,
      gp = (g) => [
        g.visible ? 1 : 0,
        r3(g.position.x),
        r3(g.position.y),
        r3(g.position.z),
      ];
    return {
      P: {
        L: r3(P.L),
        lx: r3(P.lx),
        R: r3(P.R),
        hinge: r3(P.hinge),
        deck: r3(P.deck),
        wing: P.wing.map(r3),
      },
      out: A.out.map(r3),
      spk: A.spk.map(r3),
      g: gondSt.map(r3),
      cw: r3(A.cwK || 0),
      bk: [r3(F.legR.bk || 0), r3(F.legL.bk || 0)],
      pt: r3(F.ptK || 0),
      plug: F.plug.visible ? 1 : 0,
      gr: [
        F.entry,
        F.exit,
        F.pass,
        F.teli,
        F.poleG,
        F.spkG,
        F.jacks,
        F.pile,
      ].map(gp),
      hatch: r3(F.hatchK || 0),
    };
  };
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
          ok: A.phases.flatMap((f) =>
            f.list.filter((a) => a.ok).map((a) => a.id),
          ),
          busy:
            A.busy && A.busy.id
              ? [A.busy.id, +(A.busy.k || 0).toFixed(3)]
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
    } // l'operazione che l'altro sta facendo: la si vede avanzare passo passo, non solo quando e' finita
    if (o.busy) {
      const a = A.phases.flatMap((f) => f.list).find((q) => q.id === o.busy[0]);
      if (a && !a.ok && A.busy !== a && a.kind === "op") {
        a.k = o.busy[1];
        a.fx(a.k);
      }
    }
    if (o.T && T && !A.truck) {
      Object.assign(T, {
        x: o.T[0],
        z: o.T[1],
        psi: o.T[2],
        th: o.T[3],
        hitched: !!o.T[4],
        LT: o.T[5],
      });
      Object.assign(rig, {
        x: o.rig[0],
        z: o.rig[1],
        th: o.rig[2],
        pit: o.rig[3],
        rol: o.rig[4],
      });
      try {
        pose(T);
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
    if (me.cl) return "W sali, S scendi (imbracatura agganciata)";
    if (A.choice)
      return `Cassa ${booth.rot ? "girata verso la passerella" : "dritta verso il pubblico"}: ← → cambia, F conferma`;
    const t = target();
    if (!t || !t.near) {
      const ld = !A.busy && F.ladder(me);
      return ld
        ? ld.up
          ? "F: metti l’imbracatura e sali sull’anta"
          : "F: scendi dall’anta con l’imbracatura"
        : "";
    }
    return t.a.hold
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
      c = current();
    let h = `<b>${A.mode === "smonta" ? "Smontaggio" : "Montaggio"} ${A.ph + 1}/${A.phases.length} – ${f.name}</b><span>${f.why}</span><span><i>${n}/${f.list.length}</i></span>`;
    if (c) h += `<ul><li>▶ ${c.text}</li></ul>`;
    if (A.busy && A.busy.hold)
      h += `<ul><li>${Math.round(A.busy.k * 100)} %</li></ul>`;
    if (A.truck && !A.truck.solo) {
      const t = trailerAt(T);
      h += `<ul><li>Di lato ${(t.z >= 0 ? "a sinistra " : "a destra ") + Math.abs(t.z).toFixed(1)} m · mancano ${Math.max(0, t.x).toFixed(1)} m · storto ${((t.th - H) * 57.3).toFixed(0)}°</li></ul>`;
    }
    if (A.level) {
      const bx = clamp(rig.rol / 0.04, -1, 1) * 46,
        by = clamp(rig.pit / 0.04, -1, 1) * 46;
      h += `<ul><li style="display:flex;gap:12px;align-items:center;margin-top:8px"><span style="position:relative;width:120px;height:120px;border-radius:50%;background:#9fc22a;border:3px solid #222;display:inline-block"><em style="position:absolute;left:44px;top:44px;width:26px;height:26px;border:2px solid #222;border-radius:50%"></em><em style="position:absolute;left:${47 + bx}px;top:${47 - by}px;width:20px;height:20px;background:#eaffb0;border-radius:50%;box-shadow:inset 0 0 4px #567"></em></span><span>avanti/dietro ${(rig.pit * 57.3).toFixed(1)}° · lato ${(rig.rol * 57.3).toFixed(1)}°</span></li></ul>`;
    }
    return (
      h +
      `<span>F fai · N operai ${A.auto ? "<i>al lavoro</i>" : "da soli"}${A.career ? "" : " · B salta la fase"}</span>`
    );
  };
  A.update = (dt, time, keys) => {
    if (!A.on) return;
    const c = current();
    if (
      A.auto &&
      !A.busy &&
      !A.truck &&
      !A.level &&
      !A.choice &&
      !(crowd.workers[0] && crowd.workers[0].cl) &&
      c &&
      (A.wait = (A.wait || 0) + dt) > 0.25
    ) {
      A.wait = 0;
      begin(c);
    }
    const b = A.busy;
    if (b) {
      const sp = A.auto ? 1.4 + crowd.workers.length * 0.15 : 1;
      if (b.hold && !A.auto) {
        const p = v1.copy(b.p());
        if (A.fd && Math.hypot(p.x - me.x, p.z - me.z) < b.r + 1.5)
          b.k += dt / b.dur;
        else A.busy = null;
      } else if (!(
        b.top &&
        A.auto &&
        crowd.workers[0] &&
        !(crowd.workers[0].cl && crowd.workers[0].cl.ok)
      ))
        b.k += (dt / b.dur) * sp;
      b.k = Math.min(1, b.k);
      b.fx(b.k);
      if (b.k >= 1 && A.busy) {
        A.busy = null;
        complete(b);
      }
      if (!A.on) return;
    }
    if (A.truck) {
      const a = A.truck;
      if (A.snapT > 0) {
        A.snapT += dt;
        const k = smooth(0, 1.4, A.snapT);
        T.x = lerp(A.sn[0], KPX, k);
        T.z = lerp(A.sn[1], 0, k);
        T.psi = lerp(A.sn[2], H, k);
        T.th = lerp(A.sn[3], H, k);
        if (A.snapT > 1.5) {
          exit();
          complete(a);
          toast(
            a.hitch
              ? "Trattore sotto al collo d’oca: aggancia la ralla"
              : "In posizione! Adesso stabilizza il rimorchio",
            4,
          );
        }
      } else if (CAM.mode !== "guida" && a.rev) {
        if (!a.cv)
          a.cv = new THREE.CatmullRomCurve3(
            [
              [-19, 15],
              [-19, 9],
              [-18.6, 5],
              [-17.6, 1.5],
              [-15.2, 0.2],
              [-12, 0],
              [-9.5, 0],
              [KPX, 0],
            ].map((p) => V(p[0], 0, p[1])),
          );
        A.tk += dt;
        const k = Math.min(1, A.tk / 10),
          p = a.cv.getPointAt(k),
          t = a.cv.getTangentAt(Math.min(0.999, k));
        T.x = p.x;
        T.z = p.z;
        T.psi = T.th = Math.atan2(t.x, t.z);
        T.v = -2;
        if (k >= 1) {
          T.psi = H;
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
        if (!drive(T, g, s, keys.Space, dt, okDrive)) {
          audio.clunk(); // urto del camion (non e' un rumore del montaggio)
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
      if (A.on) {
        if (a.solo) pose(T);
        else syncRig();
      }
    }
    if (A.level) {
      if (A.level.auto) {
        rig.pit *= Math.exp(-dt * 1.5);
        rig.rol *= Math.exp(-dt * 1.5);
        rigPose();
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
    if (!A.on) return;
    marks.spot.visible = marks.path.visible =
      A.mode === "monta" && !SITE.done.has("guida") && A.ph === 0;
    marks.hitch.visible =
      A.mode === "smonta" &&
      !T.hitched &&
      A.phases[A.ph] &&
      A.phases[A.ph].list.some((a) => a.hitch);
    marks.b0.visible = !!A.choice && !booth.rot;
    marks.b1.visible = !!A.choice && !!booth.rot;
    A.straight = A.snapT > 0 ? 0.96 : 1;
    marks.park.visible = marks.out.visible =
      A.mode === "monta" && !SITE.done.has("via") && SITE.done.has("ralla");
    const t = target();
    marks.gem.visible = marks.ring.visible = !!t;
    if (t) {
      marks.gem.position.set(
        t.p.x,
        Math.max(t.p.y, 1) + 0.75 + Math.sin(time * 3) * 0.08,
        t.p.z,
      );
      marks.gem.rotation.y = time * 1.5;
      marks.gem.scale.setScalar(clamp(t.d / 9, 1, 3.2));
      marks.ring.position.set(t.p.x, t.a.top ? t.p.y - 0.95 : 0.04, t.p.z);
      marks.ring.material.color.set(t.near ? 0x4dff8a : 0xffd23c);
      marks.gem.material.color.copy(marks.ring.material.color);
    }
    const tp = t ? t.p : b ? b.p() : null;
    if (tp && !A.truck) {
      const pa = b || (t && t.a),
        top = b && pa.top;
      if (top && A.auto)
        Object.assign(crowd.asm, { up: pa.leg(), lx: 0, lz: 0.2 });
      else
        Object.assign(crowd.asm, {
          up: null,
          x: pa && pa.top ? 4 : tp.x + 1.2,
          z: pa && pa.top ? 4.2 : tp.z + 1.0,
          lx: tp.x,
          lz: tp.z,
        });
    }
    crowd.asm && (crowd.asm.act = b ? 1 : 0);
    A.eng = A.truck ? 0.4 + Math.abs(T.v) * 0.16 : 0;
  };
  // operaio che sale con l'imbracatura lungo la scaletta
  const harn = new THREE.Group();
  {
    const or = std({ color: 0xe0561a, roughness: 0.8 }),
      m = [],
      k = [];
    const t = (r0, y, sx, sz) => {
      const g = new THREE.TorusGeometry(r0, 0.022, 8, 26);
      g.rotateX(H);
      g.scale(sx, 1.4, sz);
      g.translate(0, y, 0);
      return g;
    };
    m.push(
      t(0.19, 1.02, 1, 0.8),
      t(0.1, 0.84, 0.95, 1).translate(0.1, 0, 0),
      t(0.1, 0.84, 0.95, 1).translate(-0.1, 0, 0),
    );
    for (const x of [-0.1, 0.1])
      m.push(
        beam([x, 1.02, 0.155], [x, 1.48, 0.13], 0.035, 0.012),
        beam([x, 1.02, -0.155], [-x, 1.46, -0.14], 0.035, 0.012),
        beam([x, 1.48, 0.13], [x, 1.5, -0.1], 0.035, 0.012),
      );
    k.push(
      cyl(0.03, 0.03, 0.02, 12, 0, 1.18, 0.165, H),
      cyl(0.028, 0.028, 0.03, 12, 0, 1.36, -0.17, H),
    );
    harn.add(mesh(m, or), mesh(k, M.inox));
    harn.visible = false;
    scene.add(harn);
  }
  const cp = V(0, 0, 0),
    ca = V(0, 0, 0);
  crowd.climb = (w, wi, dt, q, face) => {
    if (wi) return false;
    if (!q.up && !w.cl) {
      harn.visible = false;
      return false;
    }
    if (!w.cl) {
      const P2 = F.climbPts(q.up);
      w.cl = { l: q.up, P: P2, L: F.climbLen(P2), s: -1 };
    }
    const c = w.cl;
    w.path = [];
    const b = c.P[0];
    if (c.s < 0) {
      const dx = b.x - w.x,
        dz = b.z - w.z,
        d = Math.hypot(dx, dz);
      if (!q.up) {
        w.cl = null;
        return false;
      }
      if (d > 0.15) {
        const v = Math.min(d, 3.2 * dt);
        w.x += (dx / d) * v;
        w.z += (dz / d) * v;
        w.y *= Math.exp(-dt * 8);
        w.mv = 2.4;
        w.ph += dt * 9;
        w.ang = Math.atan2(dx, dz);
        return true;
      }
      c.s = 0;
    }
    const up = q.up === c.l;
    c.s = clamp(c.s + (up ? 1 : -1) * dt * 2.6, 0, c.L);
    c.ok = up && c.s >= c.L;
    F.climbAt(c.P, c.s, cp);
    w.x = cp.x;
    w.y = cp.y;
    w.z = cp.z;
    if (c.ok) {
      w.mv = 0;
      face(w, q.lx, q.lz, dt);
      w.reach = 1;
    } else {
      w.mv = 0.5;
      w.ph += dt * 7;
      w.ang = c.l.side > 0 ? -H : H;
      w.reach = 0.8;
    }
    harn.visible = true;
    harn.position.set(w.x, w.y, w.z);
    harn.rotation.y = w.ang;
    F.climbAt(c.P, Math.min(c.L, c.s + 1.3), ca);
    ca.x -= c.l.side * 0.3;
    ca.y += c.ok ? 1.0 : 0.3;
    F.cord(0, ca, V(w.x, w.y + 1.2, w.z));
    if (!up && c.s <= 0) {
      w.cl = null;
      harn.visible = false;
      F.cord(0, null);
      w.y = 0;
    }
    return true;
  };
  A.cam = (p, q, E) => {
    if (A.chase) {
      const th = T.LT ? lerp(T.th, T.psi, 0.35) : T.psi,
        d = T.LT ? 21 : 13,
        h = T.LT ? 10.5 : 8.5,
        y = th + A.cy;
      p.set(T.x + Math.sin(y) * d, h + A.cp * -8, T.z + Math.cos(y) * d);
      v1.set(T.x - Math.sin(T.psi) * 3, 1.2, T.z - Math.cos(T.psi) * 3);
      const dx = v1.x - p.x,
        dy = v1.y - p.y,
        dz = v1.z - p.z;
      q.setFromEuler(
        E.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0),
      );
    } else {
      p.set(
        T.x - Math.sin(T.psi) * 5.7 - Math.cos(T.psi) * 0.45,
        2.35,
        T.z - Math.cos(T.psi) * 5.7 + Math.sin(T.psi) * 0.45,
      );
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
  A.start = (r, m, o = {}) => {
    build();
    A.resetOk();
    A.keepT = !!o.keepT;
    start(r, m);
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
      legs: () => {},
      movePark: () => {
        marks.park.position.set(PARK[0], 0.03, PARK[1]);
      },
      names: {
        blu: "Scania nero (Free Style e carrello della cassa)",
        rosso: "Furgone (pezzi della pedana)",
      },
      spec: {
        P: 96e3,
        m0: 2300,
        mT: 0,
        F: 8600,
        vmax: 33,
        tank: 70,
        idle: 1,
        kwh: 0.27,
        st: 0.62,
        fuel: "diesel",
        len: 5,
      },
      noT2: 1,
      vanHome: VN.home,
      LT: LT0,
      K: -KPX,
      L: AXL,
      arrive: { x: 22, z: 15.5, psi: H, th: H },
      hitch: { x: KPX, z: 0, psi: H, th: H },
      white: { x: VW.x, z: VW.z - 4.9 },
      parkPsi: Math.PI,
      spawn: [2, 15.5, 0.1],
      shadowR: 30,
      shadowY: 7,
    };
  };
  A.pack = () => {
    build();
    A.resetOk();
    A.phases = A.mount;
    const k = [T, T2].map((t) => ({
        x: t.x,
        z: t.z,
        psi: t.psi,
        th: t.th,
        hitched: t.hitched,
      })),
      r0 = { ...rig };
    reset();
    A.on = false;
    [T, T2].forEach((t, i) => Object.assign(t, k[i]));
    Object.assign(rig, r0);
    tr.x = 1e6;
    rigPose();
    for (const m in marks) marks[m].visible = false;
    T.KP = KPX;
    crowd.asm = null;
    crowd.hidden = true;
    R.visible = true;
  };
  A.unpack = () => {
    build();
    crowd.hidden = false;
    stopAll(true);
  };
  A.dbg = () => ({
    W,
    T,
    T2,
    rig,
    root,
    current,
    complete,
    begin,
    target,
    settle,
    P,
  });
  return A;
}
