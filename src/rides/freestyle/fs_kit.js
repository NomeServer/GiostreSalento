import * as THREE from "three";
import { funledStep } from "../../engine/funled.js";
import { V, box, cyl, rbox, beam, mesh, xf, std, L, clamp, lerp, NL, smooth } from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { BOOTH_FS as BOOTH } from "../../engine/booths.js";
import { SITE } from "../../engine/site.js";
import { PROGRAMS } from "../../engine/lightsfx.js";
import { buildFreestyle, fsFloor, W2, ZE, SX, ZA, ZB, ZF, ZP0, ZP1, XR, XL } from "./freestyle.js";
import { buildScreen } from "../../engine/screen.js";
import { buildVan } from "../../engine/fs_van.js";
import { SWATCH } from "../../engine/lightsfx.js";

/* Adattatori del Free Style: stesse interfacce del Crazy Dance (ride, S, fx) usate da main.js e dal viaggio */
export function buildKit(scene) {
  BOOTH.set(8.5, 0.75, 7.55);
  L.uOcc.value = 1;
  const F = buildFreestyle(scene),
    st = F.st;
  const S = { col: [], controls: [], poles: [], washMats: [], subs: [], highs: [], rec: [], group: F.root, noland: 1 };
  /* ---------- gruppo elettrogeno: cassa a parte appoggiata a terra dietro al rimorchio, cavo per terra fino al telaio ---------- */
  const gp = (F.genG = new THREE.Group()),
    GX = 8.4,
    GZ = -2.6;
  F.root.add(gp);
  {
    const y0 = 0.89,
      w = [rbox(1.12, 1.3, 1.66, 0.03, GX, y0 + 0.78, GZ)],
      k = [
        box(1.18, 0.12, 1.72, GX, y0 + 0.08, GZ),
        cyl(0.05, 0.05, 0.34, 14, GX + 0.3, y0 + 1.58, GZ - 0.55),
        xf(cyl(0.06, 0.05, 0.05, 14, 0, 0, 0), GX + 0.3, y0 + 1.76, GZ - 0.55, 0.5),
        box(1.14, 0.05, 1.68, GX, y0 + 1.46, GZ),
      ],
      gz = [],
      cb = [];
    for (let i = 0; i < 12; i++)
      gz.push(
        box(0.012, 0.03, 0.62, GX + 0.565, y0 + 0.45 + i * 0.06, GZ - 0.4),
        box(0.62, 0.03, 0.012, GX - 0.12, y0 + 0.45 + i * 0.05, GZ - 0.835),
      );
    for (const q of [-0.45, 0.45]) gz.push(xf(new THREE.TorusGeometry(0.05, 0.014, 8, 16), GX + q, y0 + 1.5, GZ));
    gp.add(mesh(w, std({ color: 0xd8c9a4, roughness: 0.5 })), mesh(k, M.blackMetal), mesh(gz, M.galv));
    for (const q of [0, 0.07])
      cb.push(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            [
              [-4.85, 2.0 - q, F.rig2Z + 1.16],
              [-4.75, 0.05, F.rig2Z + 1.5],
              [-5.6, 0.03, -5.2 + q],
              [XL + 1.2, 0.03, -1.45 - q],
              [XL + 0.32, 0.05, -0.95 - q],
              [XL + 0.26, 0.5, -0.8 - q],
              [XL + 0.24, 1.5, -0.78 - q],
              [XL + 0.24, 2.0, -0.78 - q],
            ].map((v) => V(...v)),
          ),
          60,
          0.026,
          8,
        ),
      );
    cb.push(rbox(0.1, 0.34, 0.3, 0.02, XL + 0.25, 2.15, -0.8));
    F.genCable = mesh(cb, M.rubber);
    F.root.add(F.genCable);
    S.genPos = V(-5.55, 2.4, F.rig2Z);
    S.genC = document.createElement("canvas");
  }
  S.genCanvas = document.createElement("canvas");
  S.genCanvas.width = 512;
  S.genCanvas.height = 200;
  S.genTex = new THREE.CanvasTexture(S.genCanvas);
  S.genTex.colorSpace = THREE.SRGBColorSpace;
  {
    const P = new THREE.Group();
    P.position.set(GX + 0.18, 1.62, GZ + 0.85);
    gp.add(P);
    P.add(mesh([rbox(0.62, 0.42, 0.04, 0.01, 0, 0, 0)], M.black));
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.133), new THREE.MeshBasicMaterial({ map: S.genTex }));
    o.position.set(-0.08, 0.09, 0.025);
    P.add(o);
    const gb = (x, c, id, label) => {
      const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.4 }),
        q = new THREE.Mesh(cyl(0.036, 0.038, 0.03, 28, 0, 0, 0, Math.PI / 2), m);
      q.position.set(x, -0.09, 0.03);
      P.add(q);
      q.userData.ctl = { id, type: "btn", label };
      S.controls.push(q);
      return m;
    };
    S.genOn = gb(-0.14, 0x18a030, "genStart", "Gruppo elettrogeno: AVVIA");
    S.genOff = gb(0.06, 0xb01010, "genStop", "Gruppo elettrogeno: ARRESTA");
    S.genPanel = P;
  }
  gp.position.set(0, -0.84, 0);
  gp.add(
    mesh([box(1.3, 0.06, 0.12, GX, 0.87, GZ - 0.7), box(1.3, 0.06, 0.12, GX, 0.87, GZ + 0.7)], M.wood),
  ); /* appoggiato a terra su due travetti */
  gp.children.forEach((m) => {
    if (m !== S.genPanel) m.visible = false;
  });
  F.rig2.add(S.genPanel);
  S.genPanel.position.set(-5.05, 2.45, F.rig2Z + 1.16); // pannello sul gruppo del secondo rimorchio
  const envRef = { e: null },
    boothRef = { b: null };
  /* ---------- muri invisibili ---------- */
  const col = (ax, az, bx, bz, y0, y1, r, t) => {
    const c = { ax, az, bx, bz, y0, y1, r, t };
    S.col.push(c);
    return c;
  };
  for (const c of F.col) S.col.push({ ...c, t: "ante" });
  col(-8.4, 0, 6.35, 0, 0, 0.95, 1.05, "rig");
  col(GX, GZ - 0.5, GX, GZ + 0.5, 0, 1.7, 0.6, "rig");
  for (const x of [XL, XR]) col(x, -1, x, 1, 0, 3.3, 0.35, "rig");
  col(XL - 0.62, -1, XL - 0.62, 1, 0, 3.2, 0.4, "rig");
  col(-6.5, 0, -6.5, 0, 0, 4, 0.3, "rig");
  for (const z of [-0.5, 0.5]) col(5.3, z, 5.3, z, 0, 4, 0.2, "rig");
  const e = W2 + 0.02;
  F.deckCol = [
    [-e, ZE, e, ZE],
    [-e, -ZE, e, -ZE],
    ...[1, -1].flatMap((q) => [
      [q * e, -ZE, q * e, ZA - 0.04],
      [q * e, ZB + 0.04, q * e, ZE],
    ]),
  ].map((q) => col(...q, 1.2, 3.2, 0.07, "pedana"));
  F.gateCol = [1, -1].map((q) => col(q * e, ZA, q * e, ZB, 1.2, 3.2, 0.07, "pedana")); // con la pedana giu' non si entra dalle scale
  for (const q of [1, -1]) {
    const t = q > 0 ? "entrata" : "uscita";
    for (const d of [-0.6, 0.6]) col(q * SX + d, ZB + 0.04, q * SX + d, ZF, 0, 3.2, 0.05, t);
    col(q * (SX + 0.6), ZA, q * (SX + 0.6), ZB, 1.4, 3.2, 0.05, t);
    col(q * SX - 0.6, ZA - 0.03, q * SX + 0.6, ZA - 0.03, 0, 3.2, 0.05, t);
  }
  const X0 = -4.82,
    X1 = 6.35,
    EX0 = -SX - 0.66;
  for (const q of [
    [X0 + 0.05, ZP0 + 0.05, SX - 0.66, ZP0 + 0.05],
    [-3.4, ZP1 - 0.05, X1, ZP1 - 0.05],
    [X0 - 0.02, ZP0, X0 - 0.02, ZP1],
  ])
    col(...q, 0, 1.45, 0.05, "passerella");
  for (const q of [
    [EX0 + 0.04, ZP0, EX0 + 0.04, ZP1],
    [-SX + 0.66, ZP0 + 0.05, X0, ZP0 + 0.05],
  ])
    col(...q, 0, 1.45, 0.05, "uscita");
  col(X1 - 0.04, ZP0, X1 - 0.04, ZP1, 0, 1.45, 0.05, "passerella");
  F.gate2C = col(SX - 0.55, ZP0 + 0.05, SX + 0.55, ZP0 + 0.05, 0, 1.4, 0.05, "passerella");
  for (const q of [-1, 1]) col(q * e, -1.03, q * e, 1.03, 1.2, 3.2, 0.07, "pedana");
  F.gateC = col(EX0 + 0.08, ZP1 - 0.05, X0 - 0.04, ZP1 - 0.05, 0, 1.4, 0.05, "uscita");
  col(-9.0, 5.2, -10.0, 5.0, 0, 1.9, 0.5, "casse");
  col(-W2 + 0.4, ZE + 0.12, W2 - 0.5, ZE + 0.12, 0, 1.3, 0.1, "bianco");
  // furgone della ditta: ci si porta la pochette e in viaggio segue la giostra coi pezzi
  const VN = (F.van = buildVan(scene));
  VN.home = { x: 15.5, z: 8.9, psi: Math.PI, th: Math.PI, v: 0, st: 0, y: 0, pit: 0, rol: 0 };
  Object.assign(VN, VN.home);
  VN.poseL();
  VN.g.visible = false;
  {
    const h = F.safe.children[0];
    h.userData.ctl = { id: "van", type: "btn", label: "Cassaforte: lascia i soldi della pochette" };
    S.controls.push(h);
  }
  VN.col = col(0, 0, 0, 0, 0, 2.3, 1.0);
  VN.upd = () => {
    const q = VN.g.position,
      a = VN.g.rotation.y,
      c = VN.col;
    c.off = !VN.g.visible;
    c.ax = q.x - Math.sin(a) * 3.2;
    c.az = q.z - Math.cos(a) * 3.2;
    c.bx = q.x - Math.sin(a) * 0.1;
    c.bz = q.z - Math.cos(a) * 0.1;
    c.y0 = q.y;
    c.y1 = q.y + 2.3;
  };
  VN.upd();
  F.floor = (x, z, cur) => {
    const b = SITE.ground ? SITE.ground(x, z) : 0;
    let f = Math.max(b, fsFloor(F, x, z, cur));
    if (F.boothIn && F.boothIn()) {
      const [dx, dz] = BOOTH.l(x, z),
        inB =
          (dz > -0.05 && dz < 1.32 && Math.abs(dx) < 1.52) ||
          (dx > 0.18 && dx < 1.52 && dz > (boothRef.b ? boothRef.b.backZ : -1.24) - 0.02 && dz <= 0) ||
          (dx > -1.52 && dx <= 0.2 && dz > -0.92 && dz <= 0);
      const c = [];
      if (inB) c.push(BOOTH.y);
      if (Math.abs(dz - 0.42) < 0.48 && dx >= 1.5 && dx < 2.4)
        c.push(BOOTH.y - 0.16 - 0.19 * clamp(Math.floor((dx - 1.56) / 0.27), 0, 2));
      if (Math.abs(dx) < 1.3 && dz >= 1.36 && dz < 2.32)
        c.push(BOOTH.y - 0.16 - 0.19 * clamp(Math.floor((dz - 1.4) / 0.3), 0, 2));
      for (const y of c) if (y <= cur + 0.42 && y > f) f = y;
    }
    return f;
  };
  F.boothIn = () => !SITE.on || SITE.done.has("cassa");
  /* ---------- "ride" ---------- */
  const R = {
    F,
    state: Object.assign(st, { wp: 0, ws: 0, IP: 0, IS: 0, lift: [0, 0], liftV: [0, 0], liftCmd: [], thP: 0, pump: 0 }),
    seats: F.seats,
    barOpen: [],
    bar: [],
    group: new THREE.Group(),
    cars: F.gond,
  };
  F.gond.forEach((q, i) =>
    Object.defineProperty(R.barOpen, i, {
      get: () => q.open,
      set: (v) => {
        q.open = v;
      },
      enumerable: true,
    }),
  );
  R.still = true;
  R.paxCount = () => F.seats.filter((s) => s.agent).length;
  R.carNode = (c) => F.gond[c].body;
  R.update = (dt, t) => {
    F.update(dt, t);
    R.still = F.still && F.deckU > 0.99;
    st.wp = st.w * 0.35;
    st.ws = st.w * 0.6;
    st.pump = F.deckU !== st.deckT && st.power && F.ready ? 1 : 0;
    st.IP = 60 * Math.abs(st.mot);
  };
  R.reset = () => {
    if (F.ready) {
      Object.assign(st, { phi: 0, w: 0, mot: 0, auto: 0, step: "", lever: 0, free: false, deckT: 1, man: false, alarm: "" });
      F.giReset();
      F.gond.forEach((q) => {
        q.g = q.w = q.tight = q.open = q.bar = 0;
      });
      F.deckPose(1, 1);
    }
  };
  /* ---------- luci ---------- */
  const FL = buildScreen();
  const X = {
    program: "Programma Completo",
    autoI: 8,
    autoT: 0,
    lin: new THREE.Color(),
    swatch: -1,
    running: true,
    t: 0,
    speed: 1,
    auto: true,
    beat: 0,
    level: 0,
    smoke: 0,
    haze: 0.35,
    avg: new THREE.Color(),
    whiteL: 0,
    washL: 0,
    load: 0,
    spots: [],
    select: (n) => {
      X.program = n;
      X.swatch = -1;
      X.running = true;
      X.auto = n === "Programma Completo";
      X.autoT = 0;
      X.t = 0;
    },
  };
  const top = F.poles.map((p) => p.p);
  const spot = [0, 2].map((i) => {
    const s = new THREE.SpotLight(0xffffff, 0, 40, 0.95, 0.6, 1.8);
    s.position.copy(top[i]).add(V(0, 0.2, 0));
    s.target.position.set(0, 3, 0);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 34;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.02;
    F.root.add(s, s.target);
    return { s, i, pi: i };
  });
  X.spots = spot;
  const fl = [0, 2].map((i) => top[i].clone().add(V(0, -1.0, 0)));
  top.forEach((p, i) => {
    L.uFP.value[i].copy(p);
    L.uFD.value[i].copy(V(0, 3.6, 0).sub(p).normalize());
  });
  const c = new THREE.Color(),
    C2 = new THREE.Color(),
    wv = V(0, 0, 0);
  let bT = 0;
  // stato delle luci in rete: chi guarda fa girare lo stesso programma, allo stesso tempo, senza scelte a caso sue
  X.netGet = () => ({
    p: X.program,
    t: Math.round(X.t * 1000) / 1000,
    a: X.auto ? 1 : 0,
    ai: X.autoI,
    sw: X.swatch,
    sp: X.speed,
    r: X.running ? 1 : 0,
    b: Math.round((X.beat || 0) * 100) / 100,
  });
  X.netSet = (o) => {
    X.program = o.p;
    X.auto = !!o.a;
    X.autoI = o.ai;
    X.swatch = o.sw;
    X.speed = o.sp;
    X.running = !!o.r;
    X.beatT = o.b;
    X.autoT = -1e9;
    if (Math.abs(X.t - o.t) > 0.15) X.t = o.t;
  };
  X.update = (dt, time, s, cam) => {
    VN.upd();
    const on = s.mains && s.luci,
      fun = on && X.running && s.screenReady,
      wt = s.mains && s.whites ? 1 : 0,
      N = envRef.e ? envRef.e.night : 1;
    const name = funledStep(X, dt, fun); // effetti Fun-Led: modulo comune, uguali per tutte le giostre
    F.lit(X.t, fun, wt, on, name, X.swatch >= 0 ? X.lin.set(SWATCH[X.swatch]) : null, X.beat);
    X.whiteL += clamp(wt - X.whiteL, -dt * 6, dt * 5);
    const w = X.whiteL;
    X.avg.setRGB(0, 0, 0);
    F.poles.forEach((p, i) => {
      const q = p.c || C2;
      X.avg.add(q);
      const sp = spot.find((o) => o.i === i);
      if (sp) {
        c.setRGB(q.r * 150 + w * 250, q.g * 150 + w * 252, q.b * 150 + w * 260);
        const m = Math.max(c.r, c.g, c.b, 0.001);
        sp.s.color.copy(c).multiplyScalar(1 / m);
        sp.s.intensity = m * 2.2;
        L.uFC.value[i].set(0, 0, 0);
      } else L.uFC.value[i].set(q.r * 110 + w * 120, q.g * 110 + w * 121, q.b * 110 + w * 125);
    });
    X.avg.multiplyScalar(0.25);
    X.washL = fun ? Math.max(X.avg.r, X.avg.g, X.avg.b) : 0;
    const b = boothRef.b;
    if (b) {
      b.pilT = Math.max(0, (b.pilT || 0) - dt);
      if (F.pilot) {
        b.pilT = 3;
        F.pilot = 0;
      }
      const k = on ? (Math.floor(time * 3) & 1 ? 1 : 0.55) : 0;
      b.bulbM.color.setRGB(0.3 + k * 3.2, 0.28 + k * 2.4, 0.22 + k * 1.2);
      b.signMat.color.setScalar(on ? 1.1 : N > 0.5 ? 0.25 : 0.75);
    }
    X.load = (on ? 10 : 0) + X.washL * 14 + w * 20;
    X.haze = 0.3;
    const Nl = envRef.e && envRef.e.lotOn === false ? 0 : N;
    if (envRef.e) {
      envRef.e.lampPos.forEach((p, i) => {
        L.uFP.value[10 + i].copy(p);
        L.uFD.value[10 + i].set(0, -1, 0);
        L.uFC.value[10 + i].set(62 * Nl, 36 * Nl, 12 * Nl);
      });
      L.uFP.value[12].set(13, 7, 25);
      L.uFD.value[12].set(-0.5, -0.45, -0.75);
      L.uFP.value[13].set(-13, 7, 25);
      L.uFD.value[13].set(0.5, -0.45, -0.75);
      L.uFC.value[12].set(150 * N, 118 * N, 84 * N);
      L.uFC.value[13].set(112 * N, 98 * N, 130 * N);
    }
  };
  return { F, S, ride: R, fx: X, fl: FL, envRef, boothRef };
}
export { PROGRAMS };
