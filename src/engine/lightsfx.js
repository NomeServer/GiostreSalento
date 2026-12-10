import * as THREE from "three";
import { V, rng, L, clamp, lerp, NL, NF } from "./util.js";
import { CAR_COL } from "./materials.js";
import { BOOTH } from "./booths.js";
import { funledStep } from "./funled.js";

// Programmi nell'ordine esatto dello schermo Fun-Led
export const PROGRAMS = [
  "Programma Completo",
  "Brilla",
  "STROBO",
  "Cambio Colore",
  "Scorrevole",
  "Evanescenza + Strobo",
  "Evanescenza",
  "Caleido",
  "Arcobaleno",
  "Flash Caleido",
  "Flash Colori Veloce",
  "Flash Colori",
  "Flash Rosso",
  "Flash verde",
  "Flash Blu",
  "Flash Azzuro",
  "Flash giallo",
  "Flash magenta",
  "Flash Arancio",
  "Flash Viola",
  "Random Strobo Nero",
  "Random Strobo Rosso",
  "Random Strobo Blu",
  "Random Strobo Verde",
  "Brilla colori",
  "Random Colori Fade",
  "Random Strobo Colori",
  "Strobo + random",
  "Flash Scorrevole",
  "Random",
  "39",
  "Rosso Blu",
  "Blu verde",
  "Rosso Verde",
  "Blu Giallo",
  "Magenta verde",
  "Arcobaleno 2",
  "Colore giostra",
  "40",
  "Piatto",
  "41",
  "42",
  "43",
  "44",
];
export const SWATCH = [
  "#000000",
  "#f00000",
  "#7fe010",
  "#c03fd0",
  "#f00000",
  "#000000",
  "#5a2db8",
  "#f0f0fa",
  "#1030b8",
  "#e8a020",
  "#d08010",
  "#f0f0fa",
  "#1030b8",
  "#e8a020",
  "#5cd0d0",
  "#4a20a8",
];
const C = (h) => new THREE.Color(h);
const COL = {
  R: C("#ff0000"),
  G: C("#00ff10"),
  B: C("#0018ff"),
  A: C("#00b0ff"),
  Y: C("#ffc000"),
  M: C("#ff00b0"),
  O: C("#ff4a00"),
  V: C("#6a00ff"),
  W: C("#f4f6ff"),
  K: C("#000000"),
  T: C("#00ffb0"),
};
const PAL = ["R", "G", "B", "Y", "M", "A", "O", "V", "W", "T"].map((k) => COL[k]);
const fract = (x) => x - Math.floor(x);
const hash = (a, b = 0) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const tmp = new THREE.Color();
const set = (o, c, k = 1) => {
  o.r = c.r * k;
  o.g = c.g * k;
  o.b = c.b * k;
};
const hue = (o, h, k = 1) => {
  tmp.setHSL(fract(h), 1, 0.5);
  set(o, tmp, k);
};
const two = (a, b) => (o, p, t) => {
  const k = Math.floor(t * 1.6);
  const s = (p.seg + k + (p.v > 0.5 ? 1 : 0)) & 1;
  const f = fract(t * 1.6);
  set(o, s ? a : b, 0.25 + 0.75 * Math.pow(Math.abs(Math.cos(f * Math.PI)), 0.4));
};
const flash =
  (c, sp = 3.2) =>
  (o, p, t) => {
    const f = fract(t * sp);
    set(o, c, Math.max(0.0, 1 - f * 1.25));
  };
const rstrobo = (c) => (o, p, t) => {
  const k = Math.floor(t * 14);
  set(o, c, hash(p.seg * 7 + ((p.v * 5) | 0), k) > 0.66 ? 1.25 : 0.02);
};

export const FX = {
  Brilla: (o, p, t) => {
    const k = Math.floor(t * 9 + p.rnd * 9),
      f = fract(t * 9 + p.rnd * 9);
    set(o, COL.W, 0.07 + (hash(p.id, k) > 0.86 ? 1.5 * (1 - f) : 0));
  },
  STROBO: (o, p, t) => set(o, COL.W, fract(t * 11) < 0.28 ? 1.7 : 0),
  "Cambio Colore": (o, p, t) => set(o, PAL[Math.floor(t * 1.1) % PAL.length]),
  Scorrevole: (o, p, t) => {
    const c = PAL[Math.floor(t * 0.22) % PAL.length];
    const x = fract(p.v * 1.5 + p.u * 3 - t * 1.5);
    set(o, c, Math.pow(1 - x, 2.2) * 1.2 + 0.03);
  },
  "Evanescenza + Strobo": (o, p, t) => {
    const f = fract(t * 0.28);
    const c = PAL[Math.floor(t * 0.28) % PAL.length];
    if (f > 0.72) set(o, COL.W, fract(t * 12) < 0.3 ? 1.5 : 0);
    else set(o, c, Math.sin((f / 0.72) * Math.PI));
  },
  Evanescenza: (o, p, t) => {
    const c = PAL[Math.floor(t * 0.4) % PAL.length];
    set(o, c, Math.pow(Math.sin(fract(t * 0.4) * Math.PI), 1.3));
  },
  Caleido: (o, p, t) => {
    const y = Math.abs(p.v - 0.5) * 2,
      x = Math.abs(fract(p.u * 5) - 0.5) * 2;
    hue(o, x * 0.5 + y * 0.4 - t * 0.35, 0.25 + 0.9 * Math.pow(0.5 + 0.5 * Math.sin((y - x) * 6 - t * 5), 2));
  },
  Arcobaleno: (o, p, t) => hue(o, p.u * 2 + p.v * 0.25 - t * 0.25),
  "Flash Caleido": (o, p, t) => {
    const y = Math.abs(p.v - 0.5) * 2;
    const k = Math.floor(t * 4);
    hue(o, hash(k) + y * 0.4 + (p.seg % 2) * 0.3, fract(t * 4) < 0.55 ? 1.1 : 0.03);
  },
  "Flash Colori Veloce": (o, p, t) => {
    const k = Math.floor(t * 9);
    set(o, PAL[(hash(k) * PAL.length) | 0], fract(t * 9) < 0.6 ? 1.2 : 0);
  },
  "Flash Colori": (o, p, t) => {
    const k = Math.floor(t * 3);
    set(o, PAL[k % PAL.length], Math.max(0, 1.1 - fract(t * 3) * 1.2));
  },
  "Flash Rosso": flash(COL.R),
  "Flash verde": flash(COL.G),
  "Flash Blu": flash(COL.B),
  "Flash Azzuro": flash(COL.A),
  "Flash giallo": flash(COL.Y),
  "Flash magenta": flash(COL.M),
  "Flash Arancio": flash(COL.O),
  "Flash Viola": flash(COL.V),
  "Random Strobo Nero": (o, p, t) => {
    const k = Math.floor(t * 13);
    set(o, PAL[Math.floor(t * 0.5) % PAL.length], hash(p.seg * 3 + ((p.v * 4) | 0), k) > 0.6 ? 0 : 1);
  },
  "Random Strobo Rosso": rstrobo(COL.R),
  "Random Strobo Blu": rstrobo(COL.B),
  "Random Strobo Verde": rstrobo(COL.G),
  "Brilla colori": (o, p, t) => {
    const x = t * 7 + p.rnd * 9,
      k = Math.floor(x),
      f = fract(x);
    const on = hash(p.id, k) > 0.8;
    hue(o, hash(p.id, k + 5), on ? 1.4 * (1 - f) : 0.02);
  },
  "Random Colori Fade": (o, p, t) => {
    const x = t * 0.9 + hash(p.seg) * 3,
      k = Math.floor(x);
    hue(o, hash(p.seg, k), Math.sin(fract(x) * Math.PI));
  },
  "Random Strobo Colori": (o, p, t) => {
    const k = Math.floor(t * 13),
      r = hash(p.seg * 5 + ((p.v * 3) | 0), k);
    hue(o, hash(k, p.seg), r > 0.6 ? 1.3 : 0.01);
  },
  "Strobo + random": (o, p, t) => {
    const k = Math.floor(t * 0.7) & 1;
    k ? FX["STROBO"](o, p, t) : FX["Random Strobo Colori"](o, p, t);
  },
  "Flash Scorrevole": (o, p, t) => {
    const k = Math.floor(t * 10) % 10;
    const c = PAL[Math.floor(t * 0.5) % PAL.length];
    const d = (p.seg - k + 10) % 10;
    set(o, d === 0 ? COL.W : c, d === 0 ? 1.4 : d === 9 ? 0.7 : d === 8 ? 0.3 : 0.04);
  },
  Random: (o, p, t) => {
    const k = Math.floor(t * 2.4);
    hue(o, hash(p.seg + ((p.v * 3) | 0) * 11, k));
  },
  39: (o, p, t) => {
    const x = Math.abs(fract(t * 0.45) * 2 - 1);
    const d = Math.abs(p.v - x);
    set(o, COL.R, Math.exp(-d * d * 70) * 1.5 + 0.02);
  },
  "Rosso Blu": two(COL.R, COL.B),
  "Blu verde": two(COL.B, COL.G),
  "Rosso Verde": two(COL.R, COL.G),
  "Blu Giallo": two(COL.B, COL.Y),
  "Magenta verde": two(COL.M, COL.G),
  "Arcobaleno 2": (o, p, t) => hue(o, p.v * 0.9 + (p.seg & 1) * 0.5 - t * 0.45, 0.55 + 0.55 * Math.sin(p.v * 9 - t * 6)),
  "Colore giostra": (o, p, t, x) => {
    const a = Math.floor(fract(p.u + t * 0.06) * 4) & 3;
    set(o, CG[a], 0.8 + 0.25 * Math.sin(t * 4 + p.v * 6));
  },
  40: (o, p, t) => {
    const x = fract(p.u * 2 + p.v - t * 0.8);
    hue(o, t * 0.06, x < 0.35 ? 1.1 : 0.04);
  },
  Piatto: (o, p, t, x) => {
    const a = fract(p.u - x.thP / 6.2832);
    hue(o, a, 0.15 + 1.1 * Math.pow(0.5 + 0.5 * Math.cos(a * 6.283 * 2), 3));
  },
  41: (o, p, t) => {
    const r = p.type === "sphere" ? 0 : p.type === "step" ? 1.2 : 0.6 + p.v * 0.3;
    const w = fract(t * 0.9 - r * 0.8);
    set(o, PAL[Math.floor(t * 0.9 - r * 0.8 + 99) % PAL.length], Math.pow(1 - w, 1.5));
  },
  42: (o, p, t) => {
    const f = fract(t * 0.35) * 1.3;
    set(o, PAL[Math.floor(t * 0.35) % PAL.length], p.v < f ? 1 : 0.02);
  },
  43: (o, p, t) => {
    const d = fract(p.u - t * 0.4);
    set(o, d < 0.05 ? COL.W : COL.B, d < 0.05 ? 1.5 : Math.exp(-(1 - d) * 5) + Math.exp(-d * 30) + 0.02);
  },
  44: (o, p, t) => {
    const s = fract(t * 1.1) < 0.5 ? 0 : 1,
      on = fract(t * 9) < 0.55;
    set(o, s ? COL.B : COL.R, (p.seg & 1) === s && on ? 1.4 : 0.02);
  },
};
const CG = ["verde", "blu", "giallo", "rosso"].map((k) => new THREE.Color(CAR_COL[k]));

export function buildLights(scene, S, ride, booth, env) {
  const X = {
    program: "Colore giostra",
    swatch: -1,
    running: true,
    t: 0,
    speed: 1,
    auto: false,
    autoT: 0,
    autoI: 1,
    beat: 0,
    level: 0,
    smoke: 0,
    haze: 0.35,
  };
  const r = rng(99),
    px = [];
  const poles = S.led.poles,
    steps = S.led.steps,
    sph = ride.sphereLeds;
  let id = 0;
  poles.info.forEach((l, i) =>
    px.push({ type: "pole", id: id++, m: poles.mesh, i, pole: l.pole, seg: l.pole, u: l.pole / 10, v: l.y / 18, rnd: r() }),
  );
  steps.info.forEach((l, i) =>
    px.push({
      type: "step",
      id: id++,
      m: steps.mesh,
      i,
      seg: Math.floor(l.i / 4) + l.r,
      u: fract((l.i / l.n) * 0.6 + 0.9),
      v: l.i / l.n,
      rnd: r(),
    }),
  );
  ride.sphereLedInfo.forEach((l, i) =>
    px.push({
      type: "sphere",
      id: id++,
      m: sph,
      i,
      seg: i % 10,
      u: fract(Math.atan2(l.d.z, l.d.x) / 6.283 + 1),
      v: clamp((l.p.y - 0.7) / 2.1),
      rnd: r(),
    }),
  );
  const wash = S.poles.map((p, i) => ({
      type: "wash",
      id: id++,
      seg: i,
      u: i / 10,
      v: 0.5,
      rnd: r(),
      fun: p.fun,
      o: new THREE.Color(),
    })),
    nFun = S.poles.filter((p) => p.fun).length,
    dome = [0, 1, 2, 3].map((i) => ({ type: "dome", id: id++, seg: i * 2, u: i / 4, v: 0.5, rnd: r() }));
  // ombre: 3 pali con SpotLight veri
  X.spots = [0, 3, 7].map((pi) => {
    const p = S.poles[pi],
      s = new THREE.SpotLight(0xffffff, 0, 34, 1.02, 0.7, 2);
    s.position.copy(p.top).add(V(0, 0.2, 0));
    s.target.position.set(p.inw.x * -1, 1.6, p.inw.z * -1);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 26;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.02;
    s.shadow.radius = 2.5;
    scene.add(s, s.target);
    return { s, pi };
  });
  const isSpot = (i) => X.spots.find((q) => q.pi === i);
  S.poles.forEach((p, i) => {
    L.uLA.value[i].copy(p.a);
    L.uLB.value[i].copy(p.b);
    L.uFP.value[i].copy(p.top);
    const c = V(0, 1.9, 0);
    L.uFD.value[i].copy(c.sub(p.top).normalize());
  });
  L.uLA.value[11].set(-10.05, 0.45, 11.75);
  L.uLB.value[11].set(7.45, 0.45, 11.75); // gradini
  L.uLA.value[12].set(BOOTH.x - 0.9, BOOTH.y + 0.36, BOOTH.z + 1.5);
  L.uLB.value[12].set(BOOTH.x + 0.9, BOOTH.y + 0.36, BOOTH.z + 1.5);
  env.lampPos.forEach((p, i) => {
    L.uFP.value[10 + i].copy(p);
    L.uFD.value[10 + i].set(0, -1, 0);
  });

  L.uFP.value[12].set(13, 7, 25);
  L.uFD.value[12].set(-0.5, -0.45, -0.75);
  L.uFP.value[13].set(-13, 7, 25);
  L.uFD.value[13].set(0.5, -0.45, -0.75);
  // aloni e stelle dei fari
  const halo = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.06, "rgba(255,255,255,.65)");
    gr.addColorStop(0.18, "rgba(255,255,255,.18)");
    gr.addColorStop(0.45, "rgba(255,255,255,.045)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(128, 128);
      g.rotate((k * Math.PI) / 3 + 0.3);
      const l = g.createLinearGradient(-128, 0, 128, 0);
      l.addColorStop(0, "rgba(255,255,255,0)");
      l.addColorStop(0.5, "rgba(255,255,255,.30)");
      l.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = l;
      g.beginPath();
      g.moveTo(-128, 0);
      g.lineTo(0, -2);
      g.lineTo(128, 0);
      g.lineTo(0, 2);
      g.fill();
      g.restore();
    }
    return new THREE.CanvasTexture(c);
  })();
  const mkHalo = (p, s) => {
    const m = new THREE.SpriteMaterial({
      map: halo,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      color: 0x000000,
      fog: false,
    });
    const o = new THREE.Sprite(m);
    o.position.copy(p);
    o.scale.setScalar(s);
    o.renderOrder = 20;
    scene.add(o);
    return o;
  };
  const hW = [];
  S.poles.forEach((p) =>
    p.whites.forEach((w) => hW.push({ o: mkHalo(w.c.clone().addScaledVector(w.d, 0.1), 2.1), d: w.d, p: w.c })),
  );
  const hC = S.poles
    .filter((p) => p.fun)
    .map((p) => ({ o: mkHalo(p.wash.c.clone().addScaledVector(p.wash.d, 0.1), 2.6), d: p.wash.d, p: p.wash.c, i: p.i }));
  const hL = env.lampHeads.map((b) => mkHalo(b.position, 3.2));
  const hS = mkHalo(V(0, 3.4, 0), 4.6);
  // fumo
  const sm = (() => {
    const N = 150,
      geo = new THREE.InstancedBufferGeometry();
    const b = new THREE.PlaneGeometry(1, 1);
    geo.index = b.index;
    geo.setAttribute("position", b.attributes.position);
    geo.setAttribute("uv", b.attributes.uv);
    const A = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      A[i * 4] = r();
      A[i * 4 + 1] = r();
      A[i * 4 + 2] = r();
      A[i * 4 + 3] = r();
    }
    geo.setAttribute("aR", new THREE.InstancedBufferAttribute(A, 4));
    geo.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader:
        "attribute vec4 aR;uniform float uT;varying vec2 vU;varying float vA;varying float vS;void main(){float life=fract(uT*.045+aR.x);float ang=aR.y*6.283;float rad=2.+life*7.+aR.z*2.;vec3 c=vec3(cos(ang+life*.6)*rad,1.6+life*2.2*aR.w+.2,sin(ang+life*.6)*rad);c.y-=c.z*.12;float s=1.6+life*4.2;vec4 mv=viewMatrix*vec4(c,1.);float ro=aR.z*6.+life*1.5;vec2 p=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*position.xy*s;mv.xy+=p;vU=uv;vS=aR.w*9.;vA=smoothstep(0.,.15,life)*smoothstep(1.,.45,life);vA*=smoothstep(.6,2.5,-mv.z);gl_Position=projectionMatrix*mv;}",
      fragmentShader:
        "varying vec2 vU;varying float vA,vS;uniform float uA;uniform vec3 uC;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 d=vU-.5;float r=1.-smoothstep(.1,.5,length(d));float q=n(vU*3.+vS)*.6+n(vU*7.+vS)*.4;float a=r*smoothstep(.25,.8,q)*vA*uA;if(a<.003)discard;gl_FragColor=vec4(uC,a);}",
    });
    const o = new THREE.Mesh(geo, mat);
    o.frustumCulled = false;
    o.renderOrder = 12;
    scene.add(o);
    return mat;
  })();

  const acc = Array.from({ length: 10 }, () => new THREE.Color()),
    o = new THREE.Color(),
    sAcc = new THREE.Color(),
    stAcc = new THREE.Color(),
    avg = new THREE.Color(),
    lin = new THREE.Color(),
    wv = V(0, 0, 0);
  X.avg = avg;
  X.whiteL = 0;
  X.washL = 0;
  let whiteV = 0;
  X.select = (name) => {
    X.program = name;
    X.swatch = -1;
    X.running = true;
    X.auto = name === "Programma Completo";
    X.autoT = 0;
    X.t = 0;
  };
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

  X.update = (dt, time, st, cam) => {
    const on = st.mains && st.luci && X.running && st.screenReady;
    const ctx = { thP: st.thP };
    const name = funledStep(X, dt, on);
    const fx = FX[name] || FX["Arcobaleno"];
    const sw = X.swatch >= 0 ? lin.set(SWATCH[X.swatch]) : null;
    const t = X.t;
    const bt = 1 + X.beat * 0.35;
    // palla centrale: la accende la sua levetta (con la corrente del gruppo), non le luci LED; i colori sono quelli del Fun-Led
    const ballOn = st.palla !== undefined ? !!(st.mains && st.palla) : on;
    const ev = (p) => {
      if (p.type === "sphere" ? !ballOn : !on) {
        o.r = o.g = o.b = 0;
      } else if (sw) set(o, sw);
      else fx(o, p, t, ctx);
    };
    for (const c of acc) c.setRGB(0, 0, 0);
    sAcc.setRGB(0, 0, 0);
    stAcc.setRGB(0, 0, 0);
    let ns = 0,
      nst = 0;
    const base = env.mode === "giorno" ? 0.42 : env.mode === "sera" ? 0.1 : 0.05;
    const wl0 = whiteV;
    for (const p of px) {
      ev(p);
      const a = p.m.instanceColor.array,
        k = p.i * 3,
        b = p.type === "sphere" ? 6.5 : p.type === "step" ? 2.6 : 4.2;
      const bs = p.type === "sphere" ? base * 1.5 + wl0 * 0.25 : base;
      a[k] = bs + o.r * b * bt;
      a[k + 1] = bs + o.g * b * bt;
      a[k + 2] = bs + o.b * b * bt;
      if (p.type === "pole") acc[p.pole].add(o);
      else if (p.type === "sphere") {
        sAcc.add(o);
        ns++;
      } else {
        stAcc.add(o);
        nst++;
      }
    }
    poles.mesh.instanceColor.needsUpdate = steps.mesh.instanceColor.needsUpdate = sph.instanceColor.needsUpdate = true;
    sAcc.multiplyScalar(1 / ns);
    stAcc.multiplyScalar(1 / nst);
    // bianchi (scarica graduale)
    whiteV += clamp((st.whites && st.mains ? 1 : 0) - whiteV, -dt * 6, dt * 5);
    X.whiteL = whiteV;
    const wl = whiteV;
    S.whiteMat.color.setRGB(0.03 + wl * 16, 0.03 + wl * 16, 0.03 + wl * 16.6);
    avg.setRGB(0, 0, 0);
    for (let i = 0; i < 10; i++) {
      const c = acc[i].multiplyScalar(1 / 38);
      L.uLC.value[i].set(c.r, c.g, c.b).multiplyScalar(9);
      const w = wash[i];
      if (w.fun) {
        ev(w);
        w.o.lerp(o, 0.55);
        avg.add(w.o);
      }
      S.washMats[i].color.setRGB(0.01 + w.o.r * 11, 0.01 + w.o.g * 11, 0.01 + w.o.b * 11);
      const R = w.o.r * 76 + wl * 105,
        G = w.o.g * 76 + wl * 106,
        Bq = w.o.b * 76 + wl * 110;
      const sp = isSpot(i);
      if (sp) {
        sp.s.color.setRGB(R, G, Bq);
        const mx = Math.max(R, G, Bq, 0.001);
        sp.s.color.multiplyScalar(1 / mx);
        sp.s.intensity = mx * 2.4;
        L.uFC.value[i].set(0, 0, 0);
      } else L.uFC.value[i].set(R, G, Bq);
    }
    avg.multiplyScalar(nFun ? 1 / nFun : 0);
    X.washL = Math.max(avg.r, avg.g, avg.b);
    // sfera centrale
    wv.set(0, 1.55, 0).applyMatrix4(ride.platter.matrixWorld);
    L.uLA.value[10].copy(wv);
    wv.set(0, 2.35, 0).applyMatrix4(ride.platter.matrixWorld);
    L.uLB.value[10].copy(wv);
    L.uLC.value[10].set(sAcc.r, sAcc.g, sAcc.b).multiplyScalar(16);
    hS.position.copy(L.uLA.value[10]);
    hS.material.color.copy(sAcc).multiplyScalar(0.35);
    L.uLC.value[11].set(stAcc.r, stAcc.g, stAcc.b).multiplyScalar(env.mode === "giorno" ? 0.3 : 1.5);
    const sg = st.mains && st.luci ? 1 : 0;
    booth.signMat.color.setRGB(0.04 + sg * 1.9, 0.04 + sg * 1.7, 0.04 + sg * 1.7);
    L.uLC.value[12].set(sg * 1.5, sg * 0.85, sg * 0.7);
    const N = env.night,
      NL0 = env.lotOn === false ? 0 : N;
    for (let i = 0; i < 2; i++) L.uFC.value[10 + i].set(i < env.lampPos.length ? 62 * NL0 : 0, i < env.lampPos.length ? 36 * NL0 : 0, i < env.lampPos.length ? 12 * NL0 : 0);
    // le due luci sui pali delle catenarie: nel piazzale tolte con le catenarie; nelle piazze del viaggio restano
    const NC = env.lotOn === false ? N : 0;
    L.uFC.value[12].set(150 * NC, 118 * NC, 84 * NC);
    L.uFC.value[13].set(112 * NC, 98 * NC, 130 * NC);
    // fari vetture e cupole
    const la = ride.carLens.instanceColor.array;
    for (let i = 0; i < 16; i++) {
      const k = st.auto && st.power ? 2.4 : 0.16;
      la[i * 3] = k;
      la[i * 3 + 1] = k * 0.86;
      la[i * 3 + 2] = k * 0.62;
    }
    ride.carLens.instanceColor.needsUpdate = true;
    const da = ride.domeLens.instanceColor.array;
    dome.forEach((p, i) => {
      ev(p);
      const k = st.auto && st.power ? 1 : 0;
      const dz = base * 1.3 + wl0 * 0.25;
      da[i * 3] = dz + o.r * 4.5 * k + k * 0.25;
      da[i * 3 + 1] = dz + o.g * 4.5 * k + k * 0.25;
      da[i * 3 + 2] = dz + o.b * 4.5 * k + k * 0.25;
    });
    ride.domeLens.instanceColor.needsUpdate = true;
    // aloni
    const hv = (h, r0, g0, b0, k) => {
      wv.copy(cam.position).sub(h.p);
      const d = wv.length(),
        f = clamp((wv.dot(h.d) / d) * 1.3 + 0.25) * k;
      h.o.material.color.setRGB(r0 * f, g0 * f, b0 * f);
    };
    hW.forEach((h) => hv(h, wl, wl, wl * 1.04, 0.62));
    hC.forEach((h) => {
      const q = wash[h.i].o;
      hv(h, q.r, q.g, q.b, 0.6);
    });
    hL.forEach((h) => h.material.color.setRGB(0.8 * NL0, 0.45 * NL0, 0.14 * NL0));
    X.smoke += clamp((st.fumo && st.power ? 1 : 0) - X.smoke, -dt * 0.12, dt * 0.4);
    X.haze = 0.35 + X.smoke * 0.9;
    sm.uniforms.uT.value = time;
    sm.uniforms.uA.value = X.smoke * 0.34;
    sm.uniforms.uC.value.setRGB(
      avg.r * 0.9 + sAcc.r * 0.5 + wl * 0.55 + 0.012,
      avg.g * 0.9 + sAcc.g * 0.5 + wl * 0.55 + 0.012,
      avg.b * 0.9 + sAcc.b * 0.5 + wl * 0.58 + 0.016,
    );
    if (env.mode === "giorno") sm.uniforms.uC.value.addScalar(0.6);
    X.load = X.washL * 30 + wl * 22 + (on ? 12 : 0);
  };
  return X;
}
