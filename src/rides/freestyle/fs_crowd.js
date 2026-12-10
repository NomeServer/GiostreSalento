import * as THREE from "three";
import { V, clamp, lerp, smooth } from "../../engine/util.js";
import { PeopleSet } from "../../engine/people.js";
import { figRow, buildForeignFigs } from "../../engine/figs.js";
import { BOOTH_FS as BOOTH } from "../../engine/booths.js";
import { W2, SX, ZA, ZB, ZF, ZPC, ZP1, ZP0, DUP } from "./freestyle.js";

/* Gente del Free Style: fila alla cassa, passerella, scala d'entrata (destra), pedana, gondole; si esce dalla scala di sinistra e dal cancelletto */
const SH = [
    0x141416, 0x1d2129, 0x6a1c1c, 0xd8d4cc, 0x2a3a5c, 0x2c4a2e, 0x8a8a90, 0x302a44, 0x8a5a3a, 0xf0f0f0, 0x3c3c42, 0x101012,
    0xb03a50, 0x3a6aa0, 0xc0a040,
  ].map((h) => new THREE.Color(h)),
  PN = [0x1c2433, 0x232326, 0x35435a, 0x121215, 0x4a5568, 0x5a4a3a, 0x8a8f98].map((h) => new THREE.Color(h));
const RG = 4.2,
  SIDE = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
// percorso ad anello attorno alle gondole: s in [0,4) = lato + posizione
const ringPt = (s) => {
  s = ((s % 4) + 4) % 4;
  const k = Math.floor(s),
    t = (s - k - 0.5) * 2 * RG;
  return k === 0 ? [t, RG] : k === 1 ? [RG, -t] : k === 2 ? [-t, -RG] : [-RG, t];
};
const ringS = (x, z) => {
  const ax = Math.abs(x),
    az = Math.abs(z);
  return az >= ax
    ? (z > 0 ? 0 : 2) + 0.5 + clamp((z > 0 ? x : -x) / (2 * RG), -0.5, 0.499)
    : (x > 0 ? 1 : 3) + 0.5 + clamp((x > 0 ? -z : z) / (2 * RG), -0.5, 0.499);
};
const ringPath = (a, b) => {
  let d = ((((b - a) % 4) + 6) % 4) - 2;
  const out = [],
    sg = Math.sign(d),
    n = [];
  for (let k = 0; k < 4; k++) {
    let q = k;
    let e = sg > 0 ? (((q - a) % 4) + 4) % 4 : (((a - q) % 4) + 4) % 4;
    if (e > 0.02 && e < Math.abs(d) - 0.02) n.push([e, q]);
  }
  n.sort((x, y) => x[0] - y[0]);
  for (const [, q] of n) out.push(ringPt(q));
  out.push(ringPt(b));
  return out;
};
export function buildCrowdFS(scene, F, ride) {
  const C = { agents: [], net: [], foreign: [], figs: [], queue: [], groups: [], boost: 0, snap: () => {} },
    r = Math.random,
    st = F.st;
  const people = new PeopleSet(scene, [46, 46, 40, 40, 36, 24, 16]);
  const spots = [],
    Q = [];
  C.spots = spots;
  C.qPos = Q;
  C.place = () => {
    const rot = BOOTH.ry !== 0,
      L = [],
      add = (x, z) => L.push({ x: x + (r() - 0.5) * 0.18, z: z + (r() - 0.5) * 0.14, a: null });
    for (let x = -2.9; x < 4.7; x += 0.66) for (const z of [ZPC - 0.36, ZPC + 0.3]) add(x, z);
    for (let x = -3.2; x < 5.6; x += 0.9)
      for (const z of rot ? [10.2, 11.1, 12.0] : [9.5, 10.4, 11.3]) if (!rot || x < 2.0) add(x, z);
    spots.splice(0, spots.length, ...L);
    const w = (x, z) => {
      const q = BOOTH.w(x, z);
      return { x: q[0], z: q[1] };
    };
    Q.splice(0, Q.length, w(0, 1.72));
    for (let i = 1; i < 8; i++) Q.push(rot ? w(0.5 + i * 0.62, 1.95 + i * 0.05) : w(-i * 0.3, 2.35 + i * 0.62));
    C.HAND = rot ? [6.1, 7.3] : [6.1, 7.06];
  };
  C.place();
  let id = 0;
  function make(v, o = {}) {
    const a = {
      id: id++,
      v,
      x: 0,
      y: 0,
      z: 0,
      ang: 0,
      sp: 1.15 + r() * 0.35,
      s: v === 5 ? 0.85 + r() * 0.06 : (v & 1 ? 0.93 : 0.98) + r() * 0.07,
      shirt: SH[(r() * SH.length) | 0],
      pants: PN[(r() * PN.length) | 0],
      look: [r() < 0.9 ? (r() * 2) | 0 : 2 + ((r() * 2) | 0), (r() * 5) | 0],
      ph: r() * 6.28,
      mv: 0,
      path: [],
      state: "passeggio",
      t: 0,
      sit: 0,
      up: 0,
      reach: 0,
      phone: r() < 0.25,
      ph2: r() * 9,
      stuck: 0,
      p: { tl: 0, kl: 0, tr: 0, kr: 0, al: 0, el: 0, ar: 0, er: 0, rl: 0.1, rr: 0.1, hy: 0, ln: 0 },
      ...o,
    };
    C.agents.push(a);
    return a;
  }
  const rv = () => [0, 1, 2, 3, 4, 0, 1, 2, 3, 4][(r() * 10) | 0];
  const wander = () => {
    const x = (r() - 0.5) * 50,
      z = 13.8 + r() * 20;
    return [x, Math.abs(x - BOOTH.x) < 4 && z < 18 ? z + 6 : z];
  };
  for (let i = 0; i < 36; i++) {
    const a = make(rv()),
      w = wander();
    a.x = w[0];
    a.z = w[1];
    a.ang = r() * 6.28;
    a.t = r() * 8;
  }
  const NAMES = ["Mimmo", "Tonio", "Uccio", "Luca", "Gino", "Pippi"],
    HOMES = [
      [SX + 0.34, 2.16],
      [SX - 0.28, 2.14],
      [-SX - 0.2, 2.2],
      [4.6, ZPC + 0.42],
      [-3.0, 8.5],
      [0, 8.5],
    ],
    UNI = [
      [0x17181c, 0x1a2030],
      [0x8a1c1c, 0x20242c],
      [0x1c3a6a, 0x23262c],
      [0x2a5a2a, 0x2a2420],
      [0x3a3a40, 0x15171c],
      [0x6a4a1a, 0x1c2030],
    ];
  const W = (C.worker = make(6, {
    state: "posto",
    shirt: new THREE.Color(0x17181c),
    pants: new THREE.Color(0x1a2030),
    sp: 2.5,
    s: 1.02,
    phone: false,
    look: [0, 0],
  }));
  Object.assign(W, {
    home: { x: HOMES[0][0], z: HOMES[0][1] },
    x: HOMES[0][0],
    z: HOMES[0][1],
    y: DUP,
    tickets: 0,
    job: null,
    name: NAMES[0],
    paid: 0,
  });
  const K = (C.cashier = {
    v: 1,
    on: false,
    reach: 0,
    shirt: new THREE.Color(0x8a1620),
    pants: new THREE.Color(0x20242c),
    look: [1, 2],
    s: 0.97,
    p: { tl: 1.42, kl: 1.3, tr: 1.42, kr: 1.3, al: 0.7, el: 1.1, ar: 0.7, er: 1.1, rl: 0.04, rr: 0.04, hy: 0, ln: -0.05 },
    M: new THREE.Matrix4(),
  });
  const OP = (C.oper = {
    on: false,
    shirt: new THREE.Color(0x1c3a6a),
    pants: new THREE.Color(0x1a1d24),
    look: [0, 3],
    s: 1.0,
    reach: 0,
    p: { tl: 0, kl: 0.04, tr: 0, kr: 0.04, al: 0.75, el: 0.9, ar: 0.75, er: 0.9, rl: 0.05, rr: 0.05, hy: 0, ln: 0.06 },
  });
  C.job = null;
  C.todo = [];
  C.workers = [W];
  C.MAXW = 6;
  C.task = () => {
    if (C.job) return C.job;
    if (C.gj || C.pend) return "cancelletto";
    const w = C.workers.find((q) => q.job);
    return w ? w.job : null;
  };
  C.hire = () => {
    if (C.workers.length >= C.MAXW) return null;
    const n = NAMES.findIndex((q) => !C.workers.some((w) => w.name === q)),
      w = make(6, {
        state: "posto",
        shirt: new THREE.Color(UNI[n][0]),
        pants: new THREE.Color(UNI[n][1]),
        sp: 2.3 + r() * 0.4,
        s: 0.98 + r() * 0.06,
        phone: false,
        look: [0, n % 5],
      });
    Object.assign(w, {
      home: { x: HOMES[n][0], z: HOMES[n][1] },
      name: NAMES[n],
      paid: 0,
      tickets: 0,
      job: "torna",
      x: HOMES[n][0],
      z: 15,
      y: 0,
    });
    goHome(w);
    C.workers.push(w);
    return w;
  };
  C.fire = (w) => {
    if (C.workers.length < 2) return false;
    const i = C.workers.indexOf(w);
    if (i < 0) return false;
    if (w.cur !== undefined) C.todo.push(w.cur);
    C.left = (C.left || 0) + w.tickets;
    C.workers.splice(i, 1);
    const k = C.agents.indexOf(w);
    if (k >= 0) C.agents.splice(k, 1);
    if (w === C.worker) C.worker = C.workers[0];
    return true;
  };
  C.mkExtra = (o) => {
    const a = make(o.f ? 1 : 6, {
      state: "posto",
      shirt: new THREE.Color(o.shirt),
      phone: false,
      look: [o.i % 2, o.i % 5],
      s: 0.96 + (o.i % 3) * 0.04,
    });
    C.agents.pop();
    return Object.assign(a, { x: o.x, z: o.z, y: o.y, ang: o.ang, who: o.who, talk: 0, sit: 0 });
  };
  /* ---------- percorsi ---------- */
  const IN = [
      [-4.08, 8.7],
      [-4.08, ZPC],
    ],
    onP = (a) => a.y > 1.2 && Math.abs(a.x - BOOTH.x) > 2 && Math.abs(a.x) < W2 + 0.1,
    onL = (a) => a.y > 1.6 && Math.abs(a.x) >= W2 + 0.1 && Math.abs(a.x) < 6.4 && a.z < ZB + 0.1,
    sideOf = (car) => (car + (F.giN || 0)) % 4,
    onW = (a) => a.x > -4.82 && a.x < 6.4 && a.z > 6 && a.z < ZP1 + 0.1,
    onX = (a) => a.x <= -4.82 && a.x > -6.4 && a.z > 5.9 && a.z < ZP1; // sulla pedana, sulla passerella
  const P = (l) => l.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p));
  const front = (a) => (a.x > -3 ? [[Math.max(-3, a.x), 8.75]] : []),
    toSpot = (a, s) =>
      s.z < ZP1
        ? onW(a)
          ? P([
              [a.x, ZPC],
              [s.x, ZPC],
              [s.x, s.z],
            ])
          : P([...(onX(a) ? [[-SX, 8.6]] : front(a)), ...IN, [s.x, ZPC], [s.x, s.z]])
        : onW(a)
          ? P([[a.x, ZPC], ...IN.slice().reverse(), [s.x, s.z]])
          : P([...(onX(a) ? [[-SX, 8.6]] : []), [s.x, s.z]]);
  const LZ = 2.78,
    toSeat = (a, car, q) => {
      const c = sideOf(car),
        sgn = a.x < 0 && onL(a) ? -1 : 1,
        pre =
          onP(a) || onL(a)
            ? []
            : [
                ...(onW(a) ? [[Math.min(a.x, SX), ZPC]] : [...(onX(a) ? [[-SX, 8.6]] : front(a)), ...IN]),
                [SX, ZPC],
                [SX, ZF + 0.05],
                [SX, LZ],
              ],
        l = (q - 1.5) * 0.54,
        tgt = c === 0 ? [l, RG] : c === 1 ? [RG, -l] : c === 2 ? [-l, -RG] : [-RG, l],
        s0 = onP(a) ? ringS(a.x, a.z) : ringS(sgn * RG, 2.58);
      return P([...pre, ...(onP(a) ? [] : [[sgn * (W2 - 0.25), LZ]]), ...ringPath(s0, ringS(...tgt)), tgt]);
    };
  const toExit = (a) =>
    P([...ringPath(ringS(a.x, a.z), ringS(-RG, 2.58)), [-W2 + 0.2, 2.58], [-SX, 2.58], [-SX, ZF + 0.1], [-SX, ZPC], [-SX, 8.7]]);
  const outWay = (a) => {
    if (onP(a)) return toExit(a);
    if (onX(a)) return P([[-SX, 8.7]]);
    if (onW(a)) return P([[a.x, ZPC], ...IN.slice().reverse()]);
    return [];
  };
  // strade degli operai: dalla pedana al pianerottolo, giu' per la scala fino alla passerella, alla finestra della cassa
  const DOWN = [
      [SX, LZ],
      [SX, ZF + 0.05],
    ],
    toLand = (w, sg) => (onP(w) ? [...ringPath(ringS(w.x, w.z), ringS(sg * RG, 2.58)), [sg * (W2 - 0.25), LZ]] : []);
  function goTo(w, h) {
    const up = Math.abs(h[0]) > W2 && Math.abs(h[0]) < 6.4 && h[1] < ZB,
      sg = h[0] < 0 ? -1 : 1,
      wk = !up && h[0] > -4.8 && h[0] < 6.4 && h[1] < ZP1;
    let l;
    const st0 = Math.abs(w.x - SX) < 0.7 && w.z > ZB && w.z < ZF + 0.1;
    if (st0) {
      w.path = P(
        up && sg > 0
          ? [[SX, LZ], h]
          : up
            ? [[SX, LZ], [W2 - 0.25, LZ], ...ringPath(ringS(RG, 2.58), ringS(-RG, 2.58)), [-W2 + 0.25, LZ], h]
            : [
                [SX, ZF + 0.05],
                [SX, ZPC],
                ...(wk
                  ? []
                  : [
                      [-4.08, ZPC],
                      [-4.08, 8.7],
                    ]),
                h,
              ],
      );
      w.stuck = 0;
      return;
    }
    if (up)
      l = onP(w)
        ? toLand(w, sg)
        : onL(w)
          ? Math.sign(w.x) === sg
            ? []
            : [[-sg * (W2 - 0.25), LZ], ...ringPath(ringS(-sg * RG, 2.58), ringS(sg * RG, 2.58)), [sg * (W2 - 0.25), LZ]]
          : [
              ...(onW(w) ? [[Math.min(w.x, SX), ZPC]] : [...front(w), ...IN]),
              [SX, ZPC],
              [SX, ZF + 0.05],
              [SX, LZ],
              ...(sg < 0 ? [[W2 - 0.25, LZ], ...ringPath(ringS(RG, 2.58), ringS(-RG, 2.58)), [-W2 + 0.25, LZ]] : []),
            ];
    else {
      l = onP(w)
        ? [...toLand(w, 1), ...DOWN, [SX, ZPC]]
        : onL(w)
          ? w.x < 0
            ? [[-W2 + 0.25, LZ], ...ringPath(ringS(-RG, 2.58), ringS(RG, 2.58)), [W2 - 0.25, LZ], ...DOWN, [SX, ZPC]]
            : [...DOWN, [SX, ZPC]]
          : onW(w)
            ? [[w.x, ZPC]]
            : wk
              ? [...front(w), ...IN]
              : [];
      if (!wk && (onP(w) || onL(w) || onW(w))) l.push([-4.08, ZPC], [-4.08, 8.7]);
    }
    w.path = P([...l, h]);
    w.stuck = 0;
  }
  function goHome(w) {
    goTo(w, [w.home.x, w.home.z]);
  }
  const nCust = () => C.agents.reduce((n, a) => n + (a.grp && a.state !== "via" ? 1 : 0), 0);
  function spawnGroup() {
    if (nCust() > (C.promo > 0 ? 90 : 62)) return;
    const n = r() < 0.2 ? 1 : r() < 0.62 ? 2 : r() < 0.8 ? 3 : 4,
      sx = (r() < 0.5 ? -1 : 1) * (6 + r() * 18),
      sz = 26 + r() * 8,
      g = { m: [], paid: false, pat: 200 + r() * 160, born: 0 };
    C.groups.push(g);
    for (let i = 0; i < n; i++) {
      const a = make(rv());
      a.x = sx + i * 0.5;
      a.z = sz + i * 0.3;
      a.grp = g;
      a.state = "arriva";
      a.path = P([[-2 + r() * 8, 13 + r() * 2]]);
      g.m.push(a);
    }
  }
  C.spawn = (n) => {
    for (let i = 0; i < n; i++) spawnGroup();
  };
  const freeSpot = (a) => {
      if (a.spot) {
        a.spot.a = null;
        a.spot = null;
      }
    },
    unq = (a) => {
      const i = C.queue.indexOf(a);
      if (i >= 0) C.queue.splice(i, 1);
    };
  function takeSpot(a, near) {
    freeSpot(a);
    const f = spots.filter((s) => !s.a && (near ? s.z < 7.6 : s.z > 8));
    const L = f.length ? f : spots.filter((s) => !s.a);
    if (!L.length) return null;
    const s = L[(r() * L.length) | 0];
    s.a = a;
    a.spot = s;
    return s;
  }
  function leave(a) {
    freeSpot(a);
    unq(a);
    a.state = "via";
    const w = [(r() - 0.5) * 46, 32 + r() * 5];
    a.path = [...outWay(a), ...P([w])];
    a.stuck = 0;
  }
  C.front = () => {
    const a = C.queue[0];
    return a && a.state === "coda" && a.mv < 0.05 && Math.hypot(a.x - Q[0].x, a.z - Q[0].z) < 0.3 ? a : null;
  };
  C.waiting = () => C.groups.filter((g) => !g.paid && g.m.some((a) => ["coda", "attesa"].includes(a.state))).length;
  C.ticketed = () => C.agents.filter((a) => a.ticket && ["attesa", "coda"].includes(a.state));
  C.near = (x, z, d = 1.9) => {
    let b = null,
      bd = d;
    for (const a of C.agents)
      if (a.grp && !a.grp.paid && ["attesa", "coda"].includes(a.state)) {
        const q = Math.hypot(a.x - x, a.z - z);
        if (q < bd) {
          bd = q;
          b = a;
        }
      }
    return b;
  };
  C.sell = (g) => {
    g.paid = true;
    g.pat = 9999;
    g.m.forEach((a) => {
      a.ticket = true;
      a.happy = 1.2;
      if (a.state === "coda" || a.state === "attesa") {
        unq(a);
        const s = takeSpot(a, true);
        a.state = "attesa";
        a.path = s
          ? BOOTH.l(a.x, a.z)[1] > 1 && Math.abs(BOOTH.l(a.x, a.z)[0]) < 2
            ? [...P([BOOTH.ry ? [2.9, 9.2] : BOOTH.w(-2.1, 2.2)]), ...toSpot(a, s)]
            : toSpot(a, s)
          : [];
      }
    });
  };
  C.refuse = (g) => g.m.forEach(leave);
  const can = () => ride.still && F.deckU > 0.99;
  C.boardCall = () => {
    if (!can() || !C.gateOpen) return 0;
    let n = 0;
    const gs = C.groups.filter((g) => g.paid && g.m.some((a) => a.ticket && a.state === "attesa"));
    for (const g of gs)
      for (const a of g.m.filter((q) => q.ticket && q.state === "attesa")) {
        const pal = g.m.find((b) => b.seat && b !== a),
          fr = F.seats.filter((s) => !s.agent && F.gond[s.car].open > 0.5);
        let seat = (pal && fr.find((s) => s.car === pal.seat.car)) || fr[(r() * fr.length) | 0];
        if (!seat) return n;
        g.again = undefined;
        seat.agent = a;
        a.seat = seat;
        freeSpot(a);
        unq(a);
        a.state = "sale";
        a.path = toSeat(a, seat.car, seat.q);
        a.t = 0;
        a.stuck = 0;
        n++;
      }
    return n;
  };
  C.seatedOrBoarding = () => F.seats.filter((s) => s.agent).length;
  C.boardingLeft = () => C.agents.filter((a) => a.state === "sale" || a.state === "siede").length;
  const unboard = (C.unboard = (car) => {
    for (const s of F.seats)
      if (s.car === car && s.agent && s.agent.state === "seduto") {
        const a = s.agent;
        a.state = "scende";
        a.t = 0;
        a.del = 0.3 + r() * 1.4;
      }
  });
  C.workerBusy = () => !!C.task();
  const start = (job, cars) => {
    C.job = job;
    C.todo = cars;
    for (const w of C.workers) {
      w.job = "lavora";
      w.cur = undefined;
      w.path = [];
      w.stuck = 0;
    }
    return "ok";
  };
  C.close = () => {
    if (!can()) return "mosso";
    if (C.job || C.pend) return "occupato";
    const l = [0, 1, 2, 3].filter((c) => F.gond[c].open > 0.5);
    if (!l.length && !C.gateOpen) return "gia";
    if (C.gateOpen || C.gj) {
      C.pend = 1;
      if (C.gateOpen && !C.gj) gateJob("chiude");
      return "ok";
    }
    return start("chiude", l);
  };
  C.open = () => {
    if (!can()) return "mosso";
    if (C.job) return "occupato";
    const l = [0, 1, 2, 3].filter((c) => F.gond[c].open < 0.5);
    return l.length ? start("apre", l) : "gia";
  };
  // cancelletto prima della scala: lo apre e lo chiude il primo operaio scendendo dal pianerottolo
  function gateJob(what) {
    const w = C.workers[0];
    C.gj = what;
    w.job = "gate";
    w.wt = 0;
    goTo(w, [SX, ZF - 0.25]);
    w.path = P([...(onL(w) ? [[SX, LZ]] : []), [SX, ZF - 0.25]]);
  }
  C.gateOpen = false;
  C.gj = null;
  C.pend = 0;
  C.nearCar = (x, z, yaw) => {
    if (!can()) return -1;
    let b = -1,
      bd = 2.0;
    for (let c = 0; c < 4; c++) {
      const e = F.gond[c].body.matrixWorld.elements,
        dx = e[12] - x,
        dz = e[14] - z,
        d = Math.hypot(dx, dz);
      if (d < bd && (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / (d || 1) > 0.4) {
        bd = d;
        b = c;
      }
    }
    return b;
  };
  C.barToggle = (c) => {
    const open = F.gond[c].open > 0.5;
    if (open && C.agents.some((a) => a.seat && a.seat.car === c && (a.state === "sale" || a.state === "siede")))
      return { wait: true };
    F.gond[c].open = open ? 0 : 1;
    let n = 0;
    if (open) {
      for (const s of F.seats)
        if (s.car === c && s.agent && s.agent.ticket) {
          s.agent.ticket = false;
          n++;
        }
    } else unboard(c);
    if (C.job && (C.job === "chiude") === open) {
      const i = C.todo.indexOf(c);
      if (i >= 0) C.todo.splice(i, 1);
      for (const w of C.workers) if (w.cur === c) w.cur = undefined;
    }
    return { open: !open, n };
  };
  C.allClosed = () => F.allClosed();
  C.onDeck = () =>
    C.agents.some(
      (a) =>
        a.state !== "seduto" &&
        ["sale", "siede", "scende", "esce"].includes(a.state) &&
        (a.state !== "esce" || (a.y > 1.2 && Math.abs(a.x) < W2 + 0.1)) &&
        !(a.state === "sale" && a.y < 1.2),
    ) || C.workers.some(onP);
  /* ---------- movimento ---------- */
  function go(a, dt, sp = a.sp) {
    const t = a.path[0];
    if (!t) {
      a.mv = lerp(a.mv, 0, 1 - Math.exp(-dt * 10));
      return true;
    }
    const dx = t.x - a.x,
      dz = t.z - a.z,
      d = Math.hypot(dx, dz),
      last = a.path.length === 1;
    if (d < (last ? 0.07 : 0.16)) {
      a.path.shift();
      return !a.path.length;
    }
    const s2 = Math.min((last ? Math.min(1, d / 0.35 + 0.25) : 1) * sp * dt, d);
    a.x += (dx / d) * s2;
    a.z += (dz / d) * s2;
    const da = ((Math.atan2(dx, dz) - a.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.ang += da * (1 - Math.exp(-dt * 8));
    a.mv = lerp(a.mv, sp, 1 - Math.exp(-dt * 8));
    a.ph += (sp * dt * 4.1) / a.s;
    a.stuck += dt;
    return false;
  }
  const face = (a, x, z, dt) => {
    const da = ((Math.atan2(x - a.x, z - a.z) - a.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.ang += da * (1 - Math.exp(-dt * 4));
    a.mv = lerp(a.mv, 0, 1 - Math.exp(-dt * 10));
  };
  const gy = (a, dt) => {
      const f = F.floor(a.x, a.z, a.y);
      a.y += (f - a.y) * (1 - Math.exp(-dt * 14));
    },
    tmpM = new THREE.Matrix4(),
    m2 = new THREE.Matrix4(),
    q4 = new THREE.Quaternion(),
    UP = V(0, 1, 0),
    vA = V(0, 0, 0),
    vB = V(0, 0, 0),
    eu = new THREE.Euler();
  const seatRoot = (a, out) => F.seatM(a.seat, out, a.s);
  const standPt = (a) => toSeat({ y: 3, x: 0, z: RG }, a.seat.car, a.seat.q).pop();
  let spT = 3;
  /* gioco in due: l'host simula la gente e la manda, l'ospite la copia e la disegna soltanto */
  {
    const R2 = (v) => Math.round(v * 100) / 100,
      SEATS = () => F.seats;
    C.netGet = () => {
      const gi = new Map(C.groups.map((g, i) => [g, i]));
      return {
        a: (C.away ? C.agents.filter((a) => !C.workers.includes(a)) : C.agents).map((a) => [
          a.id,
          a.v,
          R2(a.x),
          R2(a.y),
          R2(a.z),
          R2(a.ang),
          R2(a.mv),
          R2(a.sit || 0),
          R2(a.up || 0),
          R2(a.reach || 0),
          a.state,
          a.seat ? SEATS().indexOf(a.seat) : -1,
          a.ticket ? 1 : 0,
          a.shirt.getHex(),
          a.pants.getHex(),
          a.look[0],
          a.look[1],
          R2(a.s),
          a.phone ? 1 : 0,
          a.side || 0,
          a.grp && gi.has(a.grp) ? gi.get(a.grp) : -1,
          R2(a.happy || 0),
          R2(a.t || 0),
        ]),
        g: C.groups.map((g) => (g.paid ? 1 : 0)),
        q: C.queue.map((a) => a.id),
        w: C.workers.map((w) => [w.id, w.name || "", w.tickets || 0, w.job || ""]),
        k: C.cashier.on ? 1 : 0,
        j: C.job || "",
        f: C.figs.slice(),
        o: C.oper && C.oper.on ? 1 : 0,
        gt: [C.gateOpen ? 1 : 0, F.gateO ? 1 : 0, F.gate2O ? 1 : 0, F.gate2N ? 1 : 0],
      };
    };
    C.netSet = (o) => {
      C.mirror = true;
      const map = new Map(C.agents.map((a) => [a.id, a])),
        keep = new Set(),
        SE = SEATS();
      SE.forEach((q) => {
        q.agent = null;
      });
      C.groups = o.g.map((p) => ({ m: [], paid: !!p, born: 0, pat: 9e9 }));
      for (const q of o.a) {
        let a = map.get(q[0]);
        if (!a) {
          a = make(q[1]);
          a.id = q[0];
          a.x = q[2];
          a.y = q[3];
          a.z = q[4];
          a.ang = q[5];
          map.set(a.id, a);
        }
        keep.add(a.id);
        a.v = q[1];
        a.tx = q[2];
        a.ty = q[3];
        a.tz = q[4];
        a.ta = q[5];
        a.mv = q[6];
        a.sit = q[7];
        a.up = q[8];
        a.reach = q[9];
        if (a.state !== q[10]) {
          a.state = q[10];
          a.M = null;
        }
        a.seat = q[11] >= 0 ? SE[q[11]] : null;
        if (a.seat) a.seat.agent = a;
        a.ticket = !!q[12];
        a.shirt.setHex(q[13]);
        a.pants.setHex(q[14]);
        a.look = [q[15], q[16]];
        a.s = q[17];
        a.phone = !!q[18];
        a.side = q[19];
        a.grp = q[20] >= 0 ? C.groups[q[20]] : null;
        if (a.grp) a.grp.m.push(a);
        a.happy = q[21];
        a.t = q[22];
        a.path = [];
      }
      for (let i = C.agents.length - 1; i >= 0; i--) if (!keep.has(C.agents[i].id)) C.agents.splice(i, 1);
      C.queue = o.q.map((id) => map.get(id)).filter(Boolean);
      C.workers = o.w
        .map(([id, name, tk, job]) => {
          const w = map.get(id);
          if (w) {
            w.name = name;
            w.tickets = tk;
            w.job = job || null;
          }
          return w;
        })
        .filter(Boolean);
      if (C.workers[0]) C.worker = C.workers[0];
      C.cashier.on = !!o.k;
      C.job = o.j || null;
      if (C.oper) C.oper.on = !!o.o;
      if (o.gt) {
        C.gateOpen = !!o.gt[0];
        F.gateO = !!o.gt[1];
        F.gate2O = o.gt[2];
        F.gate2N = !!o.gt[3];
      }
    };
    function mirrorStep(dt) {
      const k = 1 - Math.exp(-dt * 10);
      for (const a of C.agents) {
        if (a.tx === undefined) continue;
        const d = Math.hypot(a.tx - a.x, a.tz - a.z);
        if (d > 3) {
          a.x = a.tx;
          a.z = a.tz;
          a.y = a.ty;
        } else {
          a.x += (a.tx - a.x) * k;
          a.z += (a.tz - a.z) * k;
          a.y += (a.ty - a.y) * k;
        }
        let da = a.ta - a.ang;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        a.ang += da * k;
        if (!a.sit) a.ph += dt * a.mv * 3.4;
        if ((a.state === "siede" || a.state === "scende") && a.seat) {
          a.M = seatRoot(a, a.M || new THREE.Matrix4());
        }
      }
    }
    C.mirrorStep = mirrorStep;
  }
  C.foreignSet = (list, toScene, seatM) => {
    const map = new Map(C.foreign.map((a) => [a.fid, a])),
      keep = new Set();
    for (const q of list) {
      let a = map.get(q[0]);
      if (!a) {
        a = make(q[1]);
        C.agents.pop();
        a.fid = q[0];
        const o = toScene(q[2], q[4]);
        a.x = o.x;
        a.z = o.z;
        a.y = q[3];
        C.foreign.push(a);
        map.set(q[0], a);
      }
      keep.add(q[0]);
      const o = toScene(q[2], q[4]);
      a.tx = o.x;
      a.tz = o.z;
      a.ty = q[3];
      a.ta = q[5] + o.th;
      a.mv = q[6];
      a.sit = q[7];
      a.up = q[8];
      a.reach = q[9];
      a.state = q[10];
      a.seatI = q[11];
      a.shirt.setHex(q[13]);
      a.pants.setHex(q[14]);
      a.look = [q[15], q[16]];
      a.s = q[17];
      a.phone = !!q[18];
      a.seatM = q[11] >= 0 && seatM ? seatM : null;
    }
    for (let i = C.foreign.length - 1; i >= 0; i--) if (!keep.has(C.foreign[i].fid)) C.foreign.splice(i, 1);
  };
  // cassiere e operatore dell'altra giostra (figure ferme, vedi figs.js)
  const FF = buildForeignFigs();
  C.foreignFigs = (rows) => FF.set(rows);
  // i miei operai fuori dalla giostra (al deposito o in macchina): figure ferme, le vede anche l'altro giocatore
  const CF = buildForeignFigs();
  C.carFigs = (rows) => CF.set(rows);
  C.foreignStep = (dt) => {
    const k = 1 - Math.exp(-dt * 10);
    for (const a of C.foreign) {
      if (a.seatM) {
        if (!a.M) a.M = new THREE.Matrix4();
        a.seatM(a.seatI, a.M, a.s);
        a.state = "siede";
        a.x = a.M.elements[12];
        a.z = a.M.elements[14];
        continue;
      }
      const d = Math.hypot(a.tx - a.x, a.tz - a.z);
      if (d > 3) {
        a.x = a.tx;
        a.z = a.tz;
        a.y = a.ty;
      } else {
        a.x += (a.tx - a.x) * k;
        a.z += (a.tz - a.z) * k;
        a.y += (a.ty - a.y) * k;
      }
      let da = a.ta - a.ang;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      a.ang += da * k;
      if (!a.sit) a.ph += dt * a.mv * 3.4;
    }
  };
  C.update = (dt, time, G) => {
    if (C.foreign.length) C.foreignStep(dt);
    if (C.mirror) C.mirrorStep(dt);
    else {
      C.promo = Math.max(0, (C.promo || 0) - dt);
      spT -= dt * (C.boost > 0 ? 7 : C.promo > 0 ? 3 : 1) * (C.flow === undefined ? 1 : C.flow);
      C.boost = Math.max(0, C.boost - dt);
      if (G.open && spT < 0) {
        spT = 5 + r() * 5;
        spawnGroup();
      }
      if (C.queue.length < Q.length)
        for (const g of C.groups) {
          if (g.paid || C.queue.length >= Q.length) continue;
          const a = g.m[0];
          if (a && a.state === "attesa" && a.mv < 0.1 && !a.path.length) {
            freeSpot(a);
            a.state = "coda";
            a.path = outWay(a);
            C.queue.push(a);
            break;
          }
        }
      for (const g of C.groups) {
        g.born += dt;
        if (!g.paid && g.born > g.pat) {
          g.m.forEach(leave);
          g.paid = true;
        }
      }
      if (!G.open) for (const a of C.agents) if (a.grp && ["attesa", "coda", "arriva"].includes(a.state)) leave(a);
      for (const a of C.agents) {
        a.reach = Math.max(0, a.reach - dt * 1.6);
        a.happy = Math.max(0, (a.happy || 0) - dt);
        let up = 0;
        if (a.state === "passeggio") {
          if (a.path.length) {
            if (go(a, dt)) {
              a.t = 3 + r() * 14;
              a.look0 = r() < 0.6;
            }
          } else {
            a.t -= dt;
            if (a.look0) face(a, 0, 0, dt);
            else a.mv *= 0.9;
            if (a.t < 0) {
              let [tx, tz] = wander();
              if (C.okPos && !C.okPos(tx, tz)) {
                a.t = 1;
                tx = a.x;
                tz = a.z;
              }
              a.path = P([[tx, tz]]);
            }
          }
          gy(a, dt);
        } else if (a.state === "arriva") {
          if (go(a, dt)) {
            const s = takeSpot(a, false);
            if (!s) leave(a);
            else {
              a.state = "attesa";
              a.path = toSpot(a, s);
            }
          }
          gy(a, dt);
        } else if (a.state === "attesa") {
          if (a.path.length) go(a, dt);
          else {
            if (!a.spot) {
              const s = takeSpot(a, a.ticket);
              if (s) a.path = toSpot(a, s);
            }
            face(a, 0, 0, dt);
          }
          gy(a, dt);
        } else if (a.state === "coda") {
          if (a.path.length) go(a, dt);
          else {
            const i = C.queue.indexOf(a),
              p = Q[Math.max(0, i)],
              d = Math.hypot(p.x - a.x, p.z - a.z);
            if (d > 0.12) {
              a.path = P([[p.x, p.z]]);
              go(a, dt);
            } else face(a, BOOTH.x, BOOTH.z, dt);
          }
          gy(a, dt);
        } else if (a.state === "via") {
          if (go(a, dt)) a.dead = true;
          gy(a, dt);
        } else if (a.state === "sale") {
          if (a.ticket && a.y > 1.9 && a.x > W2 - 0.6) {
            a.ticket = false;
            const w0 = C.workers[0];
            w0.tickets++;
            w0.reach = 1;
            a.reach = 0.9;
          }
          if (!can()) {
            a.mv *= 0.9;
          } else if (go(a, dt, a.sp * 1.2) || a.stuck > 45) {
            a.state = "siede";
            a.t = 0;
            a.fx = a.x;
            a.fy = a.y;
            a.fz = a.z;
            a.fa = a.ang;
          }
          gy(a, dt);
        } else if (a.state === "siede" || a.state === "scende") {
          if (a.state === "scende" && a.del > 0) {
            a.del -= dt;
            a.M = seatRoot(a, a.M || new THREE.Matrix4());
          } else {
            if (a.state === "scende" && a.t === 0) {
              const p = standPt(a);
              a.fx = p.x;
              a.fz = p.z;
              a.fy = F.floor(p.x, p.z, 2.4);
              a.fa = Math.atan2(p.x, p.z);
            }
            a.t = Math.min(1, a.t + dt / 1.25);
            const k = a.state === "siede" ? a.t : 1 - a.t,
              kk = smooth(0, 1, k);
            seatRoot(a, tmpM);
            vA.setFromMatrixPosition(tmpM);
            q4.setFromRotationMatrix(tmpM);
            eu.setFromQuaternion(q4, "YXZ");
            vB.set(a.fx, a.fy, a.fz).lerp(vA, kk);
            vB.y += Math.sin(k * Math.PI) * 0.18;
            const da = ((eu.y - a.fa + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            a.M = (a.M || new THREE.Matrix4()).compose(vB, q4.setFromAxisAngle(UP, a.fa + da * kk), vA.set(1, 1, 1));
            a.sit = smooth(0.25, 1, k);
            a.mv = (1 - Math.abs(k - 0.5)) * 0.4;
            a.ph += dt * 5;
            if (a.t >= 1) {
              if (a.state === "siede") {
                a.state = "seduto";
                a.sit = 1;
              } else {
                a.seat.agent = null;
                a.seat = null;
                a.ticket = false;
                a.sit = 0;
                a.x = a.fx;
                a.y = a.fy;
                a.z = a.fz;
                a.ang = a.fa;
                a.state = "esce";
                a.M = null;
                a.stuck = 0;
                a.path = toExit(a);
                a.again = a.grp.again === undefined ? (a.grp.again = r() < 0.25) : a.grp.again;
              }
            }
          }
        } else if (a.state === "seduto") {
          a.sit = 1;
          up = G.cheer > 0 || (Math.abs(st.w) > 0.9 && Math.sin(time * 0.7 + a.ph2) > 0.45) ? 1 : 0;
        } else if (a.state === "esce") {
          if (go(a, dt, a.sp * 1.15) || a.stuck > 60) {
            if (a.again && G.open) {
              a.grp.paid = false;
              a.grp.born = 0;
              a.grp.pat = 220;
              const s = takeSpot(a, false);
              if (s) {
                a.state = "attesa";
                a.path = toSpot(a, s);
              } else leave(a);
            } else leave(a);
          }
          gy(a, dt);
        }
        a.up += clamp(up - a.up, -dt * 3, dt * 3);
      }
      // quando tutti sono scesi e i due operai sono pronti al loro posto, si apre il cancelletto
      if (!C.asm) {
        const rdy = C.workers.every((w) => !w.job && !w.path.length),
          off = C.agents.some((a) => a.state === "scende" || (a.state === "esce" && a.y > 0.6));
        if (!C.gateOpen && !C.gj && !C.job && !C.pend && can() && G.open && rdy && !off && F.gond.some((q) => q.open > 0.5))
          gateJob("apre");
        if (C.gateOpen && !C.gj && !C.job && !C.pend && (!G.open || !can()) && rdy) gateJob("chiude");
        if (C.pend && C.gateOpen && !C.gj) gateJob("chiude");
        if (C.pend && !C.gateOpen && !C.gj && !C.job) {
          C.pend = 0;
          const l = [0, 1, 2, 3].filter((c) => F.gond[c].open > 0.5);
          if (l.length && can()) start("chiude", l);
        }
      }
      F.gate2O = C.gateOpen ? 1 : 0;
      F.gate2N =
        C.workers.some((w) => w.job && w.y < 1.6 && Math.hypot(w.x - SX, w.z - ZP0) < 0.8 && w.job !== "gate") || !!C.gate2Me;
      if (F.gate2C) F.gate2C.off = (F.gate2A || 0) > 0.6;
      F.gateO =
        C.agents.some(
          (a) => a.x < -4.9 && a.x > -6.4 && a.z > 6.3 && a.z < 8.4 && ["esce", "via", "attesa", "coda"].includes(a.state),
        ) || !!C.gateMe;
      if (F.gateC) F.gateC.off = F.gateO && Math.abs(F.gateA || 0) > 0.7;
      C.workers.forEach((Wk, wi) => {
        if (C.asm) {
          const q = C.asm;
          if (C.climb && C.climb(Wk, wi, dt, q, face)) return;
          const oa = wi * 1.25,
            tx = q.x + (wi ? Math.cos(oa) * 1.5 : 0),
            tz = q.z + (wi ? Math.sin(oa) * 1.5 : 0);
          if (Math.hypot(tx - Wk.x, tz - Wk.z) > 0.25) {
            Wk.path = P([[tx, tz]]);
            go(Wk, dt, 2.6);
          } else if (q.lx !== undefined) face(Wk, q.lx, q.lz, dt);
          if (q.act) Wk.reach = Math.max(Wk.reach, 0.9);
          gy(Wk, dt);
          return;
        }
        if (Wk.job === "lavora") {
          if (Wk.cur === undefined) {
            let bi = -1,
              bd = 1e9;
            if (C.job)
              C.todo.forEach((c, i) => {
                const s = ringS(...SIDE[sideOf(c)].map((v) => v * RG)),
                  a0 = onP(Wk) ? ringS(Wk.x, Wk.z) : ringS(RG, 2.58),
                  d = Math.abs(((((s - a0) % 4) + 6) % 4) - 2);
                if (d < bd) {
                  bd = d;
                  bi = i;
                }
              });
            if (bi < 0) {
              Wk.job = Wk.tickets ? "consegna" : "torna";
              if (Wk.job === "torna") goHome(Wk);
              else goTo(Wk, C.HAND);
              Wk.wt = 0;
            } else {
              Wk.cur = C.todo.splice(bi, 1)[0];
              Wk.path = toSeat(Wk, Wk.cur, 1.5);
              Wk.wt = 0;
              Wk.stuck = 0;
            }
          } else if (go(Wk, dt, 2.5) || Wk.stuck > 25) {
            const c = Wk.cur,
              e = F.gond[c].body.matrixWorld.elements;
            face(Wk, e[12], e[14], dt);
            Wk.wt += dt;
            Wk.reach = 1;
            const wait =
              C.job === "chiude" &&
              C.agents.some((a) => a.seat && a.seat.car === c && (a.state === "sale" || a.state === "siede"));
            if (Wk.wt > 1.2 && !wait) {
              F.gond[c].open = C.job === "chiude" ? 0 : 1;
              C.snap(Wk, C.job);
              if (C.job === "chiude") {
                for (const s of F.seats)
                  if (s.car === c && s.agent && s.agent.ticket) {
                    s.agent.ticket = false;
                    Wk.tickets++;
                  }
              } else unboard(c);
              Wk.cur = undefined;
            } else if (wait && Wk.wt > 14)
              for (const a of C.agents) if (a.seat && a.seat.car === c && a.state === "sale") a.stuck = 99;
          }
          gy(Wk, dt);
        } else if (Wk.job === "consegna") {
          if (go(Wk, dt, 2.4)) {
            face(Wk, ...BOOTH.w(-1.5, -0.54), dt);
            Wk.wt += dt;
            Wk.reach = 1;
            F.pilot = 1;
            if (Wk.wt > 1.9) {
              G.deliver(Wk.tickets, Wk, !C.workers.some((o) => o !== Wk && (o.job === "consegna" || o.job === "lavora")));
              Wk.tickets = 0;
              Wk.job = "torna";
              goHome(Wk);
            }
          }
          gy(Wk, dt);
        } else if (Wk.job === "gate") {
          if (go(Wk, dt, 2.1)) {
            face(Wk, SX, ZP0 + 1, dt);
            Wk.wt += dt;
            Wk.reach = 1;
            if (Wk.wt > 0.8) {
              C.gateOpen = C.gj === "apre";
              C.gj = null;
              C.snap(Wk, "gate");
              Wk.job = "torna";
              goHome(Wk);
            }
          }
          gy(Wk, dt);
        } else if (Wk.job === "torna") {
          if (go(Wk, dt, 2.2)) Wk.job = null;
          gy(Wk, dt);
        } else {
          if (C.gateOpen) face(Wk, SX, 6, dt);
          else face(Wk, 0, 2, dt);
          gy(Wk, dt);
        }
      });
      if (C.job && !C.todo.length && !C.workers.some((w) => w.job === "lavora" && w.cur !== undefined)) {
        const was = C.job;
        C.job = null;
        if (was === "chiude" && !C.workers.some((w) => w.tickets)) G.deliver(0, null, true);
      }
      for (let i = C.agents.length - 1; i >= 0; i--)
        if (C.agents[i].dead) {
          const a = C.agents[i];
          freeSpot(a);
          unq(a);
          C.agents.splice(i, 1);
          if (a.grp) {
            const k = a.grp.m.indexOf(a);
            if (k >= 0) a.grp.m.splice(k, 1);
          }
        }
      C.groups = C.groups.filter((g) => g.m.length);
    }
    /* disegno */
    people.begin();
    C.figs.length = 0;
    if (C.extra)
      for (const a of C.extra) {
        a.talk = Math.max(0, (a.talk || 0) - dt);
        a.mv = 0;
        a.reach = a.talk > 0 ? 0.25 + 0.3 * Math.abs(Math.sin(time * 4 + a.ph2)) : 0;
      }
    FF.draw(people);
    CF.draw(people);
    for (const r of CF.rows) C.figs.push(r);
    if (C.hidden && !C.extra && !C.net.length && !C.foreign.length) {
      people.end();
      return;
    }
    if (K.on && !C.away) {
      K.reach = Math.max(0, K.reach - dt * 0.9);
      const k = 1 - Math.exp(-dt * 9),
        g2 = smooth(0, 0.35, K.reach),
        b = Math.sin(time * 1.3) * 0.03,
        p = K.p;
      p.ar += (lerp(0.72 + b, 1.35, g2) - p.ar) * k;
      p.er += (lerp(1.15, 0.3, g2) - p.er) * k;
      p.hy += (Math.sin(time * 0.6) * 0.18 * (1 - g2) - p.hy) * k;
      tmpM.compose(
        vA.set(BOOTH.w(0, 0.46)[0], BOOTH.y + 0.645 - 0.93 * K.s + 0.06, BOOTH.w(0, 0.46)[1]),
        q4.setFromAxisAngle(UP, BOOTH.ry),
        vB.set(K.s, K.s, K.s),
      );
      people.add(K.v, tmpM, K.shirt, K.pants, K.look, p);
      C.figs.push(figRow(K.v, vA, BOOTH.ry, K));
    }
    if (OP.on && !C.hidden && !C.away) {
      OP.reach = Math.max(0, OP.reach - dt * 0.6);
      const p = OP.p,
        g2 = smooth(0, 0.4, OP.reach),
        k = 1 - Math.exp(-dt * 7),
        id3 = Math.sin(time * 0.8);
      p.ar += (lerp(0.62 + id3 * 0.03, 1.2, g2) - p.ar) * k;
      p.er += (lerp(1.0, 0.45, g2) - p.er) * k;
      p.hy += (id3 * 0.22 * (1 - g2) - p.hy) * k;
      p.ln += (lerp(0.04, 0.14, g2) - p.ln) * k;
      tmpM.compose(
        vA.set(BOOTH.w(-0.42, 0.06)[0], BOOTH.y, BOOTH.w(-0.42, 0.06)[1]),
        q4.setFromAxisAngle(UP, Math.atan2(-0.75, -0.95) + BOOTH.ry),
        vB.set(1, 1, 1),
      );
      people.add(0, tmpM, OP.shirt, OP.pants, OP.look, p);
      C.figs.push(figRow(0, vA, Math.atan2(-0.75, -0.95) + BOOTH.ry, { ...OP, s: 1 }));
    }
    for (const a of C.net.length || C.foreign.length
      ? [...(C.hidden ? C.extra || [] : C.extra ? [...C.agents, ...C.extra] : C.agents), ...C.net, ...C.foreign]
      : C.hidden
        ? C.extra
        : C.extra
          ? [...C.agents, ...C.extra]
          : C.agents) {
      if (C.away && a.v === 6 && C.workers.includes(a)) continue; // operai al deposito o in macchina con me
      const p = a.p,
        m = clamp(a.mv / 1.1) * (1 - a.sit),
        s = Math.sin(a.ph),
        c = Math.cos(a.ph),
        k = 1 - Math.exp(-dt * 12),
        id2 = Math.sin(time * 0.9 + a.ph2),
        S = a.sit;
      const run = clamp((a.mv - 1.6) / 1.2),
        amp = 0.5 + run * 0.25;
      let tl = s * amp * m + 0.02,
        tr = -s * amp * m - 0.01,
        kl = (Math.max(0, c) * 0.85 + 0.1) * m + 0.04,
        kr = (Math.max(0, -c) * 0.85 + 0.1) * m + 0.04,
        al = -s * 0.42 * m,
        ar = s * 0.42 * m,
        el = 0.18 + m * 0.25 + run * 0.8,
        er = el,
        rl = 0.09,
        rr = 0.09,
        hy = id2 * 0.25 * (1 - m),
        ln = run * 0.12 + m * 0.03;
      const idle = (1 - m) * (1 - S);
      if (a.phone && idle > 0.5 && a.v !== 6) {
        ar = 0.75;
        er = 1.65;
        rr = -0.05;
        ln = 0.05;
      }
      if (a.reach > 0) {
        ar = lerp(ar, 1.35, a.reach);
        er = lerp(er, 0.35, a.reach);
        al = lerp(al, 1.1, a.reach * 0.8);
        el = lerp(el, 0.5, a.reach * 0.8);
        ln += 0.22 * a.reach;
      }
      if (a.happy > 0) {
        ar = a.v === 6 ? 2.5 : 1.1;
        er = a.v === 6 ? 0.5 : 1.2;
      }
      if (a.state === "coda" && a === C.queue[0] && a.mv < 0.05) {
        ar = 1.25;
        er = 0.45;
      }
      if (S > 0) {
        const sw = clamp(st.w, -2, 2) * 0.12;
        tl = lerp(tl, 1.35 + sw + id2 * 0.06, S);
        tr = lerp(tr, 1.35 + sw - id2 * 0.06, S);
        kl = lerp(kl, 1.25 + sw * 1.5, S);
        kr = lerp(kr, 1.25 + sw * 1.5, S);
        const ua = lerp(0.42, 2.75, a.up),
          ue = lerp(1.75, 0.25, a.up);
        al = lerp(al, ua, S);
        ar = lerp(ar, ua + id2 * 0.05, S);
        el = lerp(el, ue, S);
        er = lerp(er, ue, S);
        rl = lerp(rl, 0.03 + a.up * 0.2, S);
        rr = rl;
        ln = lerp(ln, -0.16, S);
        hy = lerp(hy, id2 * 0.5, S);
      }
      const Lp = (q, v) => {
        p[q] += (v - p[q]) * k;
      };
      Lp("tl", tl);
      Lp("tr", tr);
      Lp("kl", kl);
      Lp("kr", kr);
      Lp("al", al);
      Lp("ar", ar);
      Lp("el", el);
      Lp("er", er);
      Lp("rl", rl);
      Lp("rr", rr);
      Lp("hy", hy);
      Lp("ln", ln);
      if (a.state === "seduto") {
        seatRoot(a, tmpM);
        tmpM.scale(vA.set(a.s, a.s, a.s));
      } else if ((a.state === "siede" || a.state === "scende") && a.M) {
        tmpM.copy(a.M);
        tmpM.scale(vA.set(a.s, a.s, a.s));
      } else {
        const bob =
          Math.abs(s) * 0.03 * m + (idle > 0.5 && G.music ? Math.abs(Math.sin(time * 3.6 + a.ph2)) * 0.02 * G.level : 0);
        tmpM.compose(vA.set(a.x, a.y + bob - 0.01 * m, a.z), q4.setFromAxisAngle(UP, a.ang), vB.set(a.s, a.s, a.s));
      }
      people.add(a.v, tmpM, a.shirt, a.pants, a.look, p);
    }
    people.end();
  };
  {
    const w2 = C.hire();
    Object.assign(w2, { x: HOMES[1][0], z: HOMES[1][1], y: DUP, job: null, path: [] });
  }
  C.fillDemo = () => {
    F.seats.forEach((s) => {
      if (s.agent || r() < 0.12) return;
      const g = { m: [], paid: true, pat: 9e9, born: 0 };
      C.groups.push(g);
      const a = make(rv());
      a.grp = g;
      g.m.push(a);
      a.state = "seduto";
      a.sit = 1;
      a.seat = s;
      s.agent = a;
      Object.assign(a.p, { tl: 1.4, tr: 1.4, kl: 1.2, kr: 1.2, al: 0.9, ar: 0.9, el: 1.7, er: 1.7 });
    });
    F.gond.forEach((q) => {
      q.open = q.bar = 0;
    });
    for (let i = 0; i < 22; i++) {
      const g = { m: [], paid: true, pat: 9e9, born: 0 };
      C.groups.push(g);
      const a = make(rv());
      a.grp = g;
      g.m.push(a);
      a.state = "attesa";
      const s = takeSpot(a, i < 14);
      if (s) {
        a.x = s.x;
        a.z = s.z;
        a.y = F.floor(a.x, a.z, 0.5);
      }
    }
  };
  C.clear = () => {
    for (const s of F.seats) s.agent = null;
    for (const s of spots) s.a = null;
    C.queue.length = 0;
    C.groups.length = 0;
    for (let i = C.agents.length - 1; i >= 0; i--) if (C.agents[i].grp) C.agents.splice(i, 1);
    F.gond.forEach((q) => {
      q.open = q.bar = 0;
    });
    C.job = null;
    C.todo = [];
    C.gateOpen = false;
    C.gj = null;
    C.pend = 0;
    for (const w of C.workers) {
      w.job = null;
      w.cur = undefined;
      w.tickets = 0;
      w.path = [];
      w.x = w.home.x;
      w.z = w.home.z;
      w.y = F.floor(w.x, w.z, DUP + 0.1);
    }
  };
  return C;
}
