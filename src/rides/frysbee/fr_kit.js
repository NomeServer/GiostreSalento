import * as THREE from "three";
import { funledStep } from "../../engine/funled.js";
import { V, box, rbox, cyl, mesh, std, L, clamp, canvas } from "../../engine/util.js";
import { M } from "../../engine/materials.js";
import { SITE } from "../../engine/site.js";
import { PROGRAMS, SWATCH } from "../../engine/lightsfx.js";
import { buildFrysbee, GEN } from "./frysbee.js";
import { buildScreen } from "../../engine/screen.js";

/* Adattatori del Frysbee: stesse interfacce del Free Style / Kamikaze (ride, S, fx, F) usate da main.js, cassa e gente */
// cassa del Frysbee (quella del modellino, 3,6 x 3 m, pavimento a 1 m): al lato dx davanti, dietro la pedana d'uscita.
// Lo sportello dei biglietti guarda il pubblico (+z) con la sua pedana e 3 gradini, il finestrone col quadro guarda la
// giostra (-z), la porta con la scala e' sul fianco destro (+x), il divanetto contro il fianco sinistro.
export const TICK = { z0: 1.55, z1: 2.95, y: 0.76, st: 0.9, hw: 2.0, sw: 1.4 }; // pedana dei biglietti (coordinate della cassa)
// quadro del Frysbee nell'angolo sinistro del bancone verso la giostra, la console subito alla sua destra
export const CAS = { hx: 1.8, hz: 1.5, door: [-0.95, -0.05], seat: [0, 0.62], op: [-1.37, -0.45], sofa: [-1.4, 0.4], qd: [-1.37, 0.76, -1.05], dj: [-0.58, 0.76, -1.12], fl: [0.2, -1.15] };
export const BOOTH_FR = (() => {
  const B = V(10.9, 1.0, 11.0);
  B.ry = 0;
  B.w = (x, z) => {
    const c = Math.cos(B.ry),
      n = Math.sin(B.ry);
    return [B.x + x * c + z * n, B.z - x * n + z * c];
  };
  B.l = (x, z) => {
    const c = Math.cos(B.ry),
      n = Math.sin(B.ry),
      a = x - B.x,
      b = z - B.z;
    return [a * c - b * n, a * n + b * c];
  };
  return B;
})();
export const FR_SPOTS = [
  [BOOTH_FR.x, BOOTH_FR.z, BOOTH_FR.ry],
  [BOOTH_FR.x, BOOTH_FR.z, BOOTH_FR.ry],
];

// strumenti del quadro: multimetro digitale come al Crazy Dance (L1 L2 L3 in V oppure Hz, e gli ampere di ogni fase)
export function buildMeters(F) {
  const S = { canvas: canvas(512, 512), power: false, ready: false, hover: -1, page: 0, msg: "", dirty: true },
    q = S.canvas.getContext("2d"),
    st = F.st;
  let t = 0,
    T = 0,
    amp = 0;
  S.pick = () => null;
  S.update = (dt, power) => {
    t += dt;
    T -= dt;
    if (power !== S.power) {
      S.power = power;
      S.ready = power;
      S.dirty = true;
    }
    amp += ((power ? 14 + Math.abs(st.mot) * 52 + (st.brake ? 6 : 0) : 0) - amp) * (1 - Math.exp(-dt * 3));
    if (T > 0 && !S.dirty) return false;
    T = 0.25;
    S.dirty = false;
    S.amp = amp; // per l'amperometro a lancetta
    q.fillStyle = "#17181a";
    q.fillRect(0, 0, 512, 512);
    q.strokeStyle = "#c9ccd0";
    q.lineWidth = 3;
    q.strokeRect(12, 10, 488, 492);
    // solo volt (L1-L2, L2-L3, L3-L1) e frequenza: gli ampere li segna l'amperometro a lancetta
    let vals = ["", "", ""],
      fq = "";
    if (power) {
      const f = 50.1 - amp * 0.004 + Math.random() * 0.2 - 0.1;
      fq = f.toFixed(1);
      vals = [237 - amp * 0.05, 236 - amp * 0.06, 238 - amp * 0.05].map((v) => String(Math.min(240, (v + Math.random() * 1.4 - 0.7) | 0))); // monofase: massimo 240 V
    }
    q.fillStyle = "#e4e6e8";
    q.font = "bold 34px Arial";
    q.textAlign = "left";
    q.fillText("EM-100D", 34, 54);
    q.font = "bold 28px Arial";
    q.textAlign = "center";
    q.fillText("— V —", 300, 88);
    const rows = [...vals, fq],
      lab = ["L1-L2", "L2-L3", "L3-L1", "Hz"];
    for (let i = 0; i < 4; i++) {
      const y = 100 + i * 84 + (i === 3 ? 14 : 0);
      q.textAlign = "left";
      q.font = "bold 28px Arial";
      q.fillStyle = "#e4e6e8";
      q.fillText(lab[i], 30, y + 46);
      q.fillStyle = "#250505";
      q.fillRect(150, y, 330, 72);
      q.textAlign = "right";
      q.font = 'bold 72px "Consolas","Courier New",monospace';
      q.fillStyle = "#3a0a0a";
      q.fillText(i === 3 ? "88.8" : "888", 470, y + 62, 300);
      q.fillStyle = "#ff3a2a";
      q.fillText(rows[i], 470, y + 62, 300);
    }
    q.strokeStyle = "#c9ccd0";
    q.beginPath();
    q.moveTo(12, 440);
    q.lineTo(500, 440);
    q.stroke();
    q.fillStyle = "#e4e6e8";
    q.textAlign = "center";
    q.font = "24px Arial";
    q.fillText("Volt / Hz  -  Direct Multimeter", 256, 478);
    return true;
  };
  return S;
}

export function buildFrKit(scene) {
  const BOOTH = BOOTH_FR;
  L.uOcc.value = 1;
  const F = buildFrysbee(scene),
    st = F.st;
  const S = { col: [], controls: [], poles: [], washMats: [], subs: [], highs: [], rec: [], group: F.root, noland: 1 };
  for (const c of F.col) S.col.push(c);
  /* ---------- pannello del gruppo elettrogeno (sul secondo rimorchio dietro all'attrazione, fianco verso la giostra) ---------- */
  F.genAt = GEN;
  S.genPos = V(GEN.x, 0, GEN.z + 1.6);
  S.genC = document.createElement("canvas");
  S.genCanvas = document.createElement("canvas");
  S.genCanvas.width = 512;
  S.genCanvas.height = 200;
  S.genTex = new THREE.CanvasTexture(S.genCanvas);
  S.genTex.colorSpace = THREE.SRGBColorSpace;
  {
    const P = new THREE.Group();
    P.position.set(GEN.x, GEN.y, GEN.z + 0.01);
    P.rotation.y = 0; // guarda la giostra
    F.root.add(P);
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
  const envRef = { e: null },
    boothRef = { b: null };
  F.floor = (x, z, cur) => {
    const b = SITE.ground ? SITE.ground(x, z) : 0;
    let f = Math.max(b, F.rideFloor(x, z, cur));
    const [dx, dz] = BOOTH.l(x, z),
      inB = Math.abs(dx) < CAS.hx + 0.05 && Math.abs(dz) < CAS.hz + 0.05;
    const c = [];
    if (inB) c.push(BOOTH.y);
    const legs = !boothRef.b || !boothRef.b.legs || boothRef.b.legs.visible;
    if (legs) {
      // porta sul fianco destro: pianerottolo di 90 cm e 5 gradini da 28 cm verso fuori
      const zc = (CAS.door[0] + CAS.door[1]) / 2;
      if (Math.abs(dz - zc) < 0.55 && dx > CAS.hx && dx < CAS.hx + 0.9) c.push(BOOTH.y);
      if (Math.abs(dz - zc) < 0.5 && dx >= CAS.hx + 0.9 && dx < CAS.hx + 0.9 + 5 * 0.28) c.push(BOOTH.y - (BOOTH.y / 6) * (Math.floor((dx - CAS.hx - 0.9) / 0.28) + 1));
      // pedana dei biglietti davanti allo sportello e i suoi 3 gradini
      if (Math.abs(dx) < TICK.hw && dz > TICK.z0 - 0.05 && dz < TICK.z1) c.push(TICK.y);
      if (Math.abs(dx) < TICK.sw && dz >= TICK.z1 && dz < TICK.z1 + TICK.st) c.push(TICK.y - (TICK.y / 4) * (Math.floor((dz - TICK.z1) / 0.3) + 1));
    }
    for (const y of c) if (y <= cur + 0.42 && y > f) f = y;
    return f;
  };
  F.boothIn = () => true;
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
  R.barOpen.length = F.gond.length;
  R.still = true;
  R.paxCount = () => F.seats.filter((s) => s.agent).length;
  R.carNode = (c) => F.gond[c].body;
  R.update = (dt, t) => {
    F.update(dt, t);
    R.still = F.still;
    st.wp = st.w * 0.35;
    st.ws = st.w * 0.6;
    st.pump = 0;
    st.IP = 60 * Math.abs(st.mot);
  };
  R.reset = () => {
    Object.assign(st, { phi: 0, w: 0, mot: 0, auto: 0, step: "", acc: 0, brake: false, alarm: "" });
    F.gond.forEach((q) => {
      q.open = q.bar = 0;
    });
    F.update(0.001);
  };
  /* ---------- luci (stesso schema del Free Style: aste Fun-Led, fari bianchi, programma dallo schermetto) ---------- */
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
  const spot = [0, 4].map((i) => {
    const s = new THREE.SpotLight(0xffffff, 0, 40, 0.95, 0.6, 1.8);
    s.position.copy(top[i]).add(V(0, 0.2, 0));
    s.target.position.set(top[i].x * 0.5, 2, 0);
    s.shadow.camera.far = 40;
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
  top.forEach((p, i) => {
    L.uFP.value[i].copy(p);
    L.uFD.value[i].copy(V(p.x * 0.6, 2.5, 0).sub(p).normalize());
  });
  const c = new THREE.Color();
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
  X.update = (dt, time, s) => {
    // levetta FUN-LED sul quadro: accende o spegne l'impianto (aste, fari Fun-Led, luci dei braccetti)
    const on0 = s.mains && s.luci,
      on = on0 && s.funled !== false,
      fun = on && X.running && s.screenReady,
      wt = s.mains && s.whites ? 1 : 0,
      N = envRef.e ? envRef.e.night : 1;
    const name = funledStep(X, dt, fun); // effetti Fun-Led: modulo comune, uguali per tutte le giostre
    F.lit(X.t, fun, wt, on, name, X.swatch >= 0 ? X.lin.set(SWATCH[X.swatch]) : null, X.beat);
    X.whiteL += clamp(wt - X.whiteL, -dt * 6, dt * 5);
    const w = X.whiteL;
    X.avg.setRGB(0, 0, 0);
    F.poles.forEach((p, i) => {
      const q = p.c;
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
    for (let i = F.poles.length; i < 10; i++) L.uFC.value[i].set(0, 0, 0);
    X.avg.multiplyScalar(1 / F.poles.length);
    X.washL = fun ? Math.max(X.avg.r, X.avg.g, X.avg.b) : 0;
    const b = boothRef.b;
    if (b) {
      b.pilT = Math.max(0, (b.pilT || 0) - dt);
      if (F.pilot) {
        b.pilT = 3;
        F.pilot = 0;
      }
      const k = on0 ? (Math.floor(time * 3) & 1 ? 1 : 0.55) : 0;
      b.bulbM.color.setRGB(0.3 + k * 3.2, 0.28 + k * 2.4, 0.22 + k * 1.2);
      if (b.redBulbM) b.redBulbM.color.setRGB(0.35 + k * 3.4, 0.04 + k * 0.25, 0.03 + k * 0.1);
      const k2 = on0 ? (Math.floor(time * 3) & 1 ? 0.55 : 1) : 0;
      if (b.whBulbM) b.whBulbM.color.setRGB(0.32 + k2 * 3.0, 0.3 + k2 * 2.7, 0.26 + k2 * 2.0);
      if (b.yelBulbM) b.yelBulbM.color.setRGB(0.35 + k2 * 3.4, 0.28 + k2 * 2.4, 0.06 + k2 * 0.3);
      if (b.chalM) b.chalM.color.setScalar(on0 ? 1.7 : 0.55);
      if (b.marsM) b.marsM.color.setScalar(on0 ? 2.2 : 0.45); // F.lli Marsico rossa, fissa
      b.signMat.color.setScalar(on0 ? 1.1 : N > 0.5 ? 0.25 : 0.75);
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

