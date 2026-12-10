import * as THREE from "three";
import { V, clamp, lerp, smooth } from "../../engine/util.js";
import { PeopleSet } from "../../engine/people.js";
import { figRow, buildForeignFigs } from "../../engine/figs.js";
import { BOOTH_FR as BOOTH, TICK, CAS } from "./fr_kit.js";
import { YD as PDY, YP, WL, ZL0, ZL1, ZB0, ZB1, ZC0, ZC1, ZBM, ZCM, XL, XCE, XBE, XE0 } from "./frysbee.js";
const DR = 3.9,
  UX = XBE + 0.05,
  UZ = ZBM,
  GXE = -0.75; // cancelletto in cima alla salita (corsia sinistra della scalinata)

/* Gente del Frysbee (foto 59): biglietto allo sportello della cassa (pedana coi gradini), entrata dai gradini della pedana
   davanti, a sinistra fino in fondo, pedana di mezzo verso il centro, su per la corsia sinistra della scalinata (cancelletto
   in cima, l'operaio prende i biglietti sul pianerottolo), sul piatto dall'entrata davanti; uscita giu' per la corsia destra,
   pedana di mezzo verso destra fino dietro la cassa, gradini e cancelletto. Un solo operaio. */
const SH = [
    0x141416, 0x1d2129, 0x6a1c1c, 0xd8d4cc, 0x2a3a5c, 0x2c4a2e, 0x8a8a90, 0x302a44, 0x8a5a3a, 0xf0f0f0, 0x3c3c42, 0x101012,
    0xb03a50, 0x3a6aa0, 0xc0a040,
  ].map((h) => new THREE.Color(h)),
  PN = [0x1c2433, 0x232326, 0x35435a, 0x121215, 0x4a5568, 0x5a4a3a, 0x8a8f98].map((h) => new THREE.Color(h));
export function buildCrowdFR(scene, F, ride) {
  const C = { agents: [], net: [], foreign: [], figs: [], queue: [], groups: [], boost: 0, snap: () => {} },
    r = Math.random,
    st = F.st;
  const people = new PeopleSet(scene, [46, 46, 40, 40, 36, 24, 16]);
  const spots = [],
    Q = [];
  C.spots = spots;
  C.qPos = Q;
  C.place = () => {
    const L = [],
      add = (x, z) => L.push({ x: x + (r() - 0.5) * 0.18, z: z + (r() - 0.5) * 0.14, a: null });
    // col biglietto: in fila sulla pedana di mezzo (corsia d'entrata, dal cancelletto indietro) e sulla pedana davanti
    let o = 0;
    for (let x = GXE - 0.5; x > XL + 0.6; x -= 0.6) L.push({ x, z: ZBM + (o & 1 ? 0.35 : -0.35), a: null, w: 1, o: o++ });
    for (let x = XL + 0.75; x < XCE - 0.6; x += 0.6) L.push({ x, z: ZCM + (o & 1 ? 0.35 : -0.35), a: null, w: 1, o: o++ });
    // senza biglietto: a terra davanti, a guardare
    for (let x = -8.5; x < 5.0; x += 0.8) for (const z of [12.9, 13.8, 14.7, 15.6]) add(x, z);
    spots.splice(0, spots.length, ...L);
    const w = (x, z) => {
      const q = BOOTH.w(x, z);
      return { x: q[0], z: q[1] };
    };
    // fila allo sportello: sulla pedana dei biglietti, giu' dai gradini, poi a terra verso il pubblico
    const q0 = w(0, TICK.z0 + 0.35),
      q1 = w(0, TICK.z1 - 0.35),
      q2 = w(0, TICK.z1 + TICK.st + 0.35);
    Q.splice(0, Q.length, q0, q1, q2, { x: q2.x + 0.3, z: q2.z + 0.7 }, { x: q2.x + 0.3, z: q2.z + 1.4 }, { x: q2.x + 0.3, z: q2.z + 2.1 });
    for (let i = 1; i < 4; i++) Q.push({ x: q2.x + 0.3, z: q2.z + 2.1 + i * 0.7 });
    const h = w(CAS.op[0], -CAS.hz - 0.5); // sulla pedana d'uscita, sotto il finestrone col quadro: l'operaio porge i biglietti
    C.HAND = [h.x, h.z];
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
      z = 16.5 + r() * 18;
    return [x, z];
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
      [0.9, ZL0 + 0.55], // sul pianerottolo, accanto al cancelletto: prende i biglietti
      [-0.9, ZL0 + 0.35],
      [3.5, ZBM],
      [-3.5, ZBM],
      [6.5, ZBM],
      [-6.5, ZBM],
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
    y: PDY,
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
      x: 8.4,
      z: 14.2,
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
  /* ---------- percorsi del Frysbee (pianta foto 59) ---------- */
  const N = {
      CG: [6.25, ZC1 + 1.25], // a terra davanti ai gradini dell'entrata
      CS: [6.25, ZC1 + 0.15],
      CM: [6.25, ZCM],
      CL: [XL + 0.75, ZCM], // in fondo a sinistra: si passa sulla pedana di mezzo
      BL: [XL + 0.75, ZBM],
      BS: [GXE, ZBM], // piede della scalinata, corsia d'entrata
      SB: [GXE, ZB0 - 0.1],
      ST: [GXE, ZL1 + 0.12], // in cima alla salita (cancelletto)
      LE: [GXE, ZL0 + 0.45],
      LX: [0.75, ZL0 + 0.45],
      XT: [0.75, ZL1 + 0.12], // in cima alla discesa
      XB: [0.75, ZB0 - 0.1],
      XM: [0.75, ZBM],
      XE: [XBE - 0.3, ZBM], // in fondo alla pedana d'uscita, dietro la cassa
      XG: [XBE + 1.3, ZBM],
      UB: [15.7, ZBM], // a terra dietro la cassa
      DE: [0, ZL0 - 0.15], // sul bordo del piatto, all'entrata davanti
      DI: [0, DR - 0.75],
    };
  const P = (l) => l.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p));
  const inB = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  // zone: G terra, T pedana dei biglietti, C pedana davanti (entrata), B pedana di mezzo a sinistra (entrata),
  // X pedana di mezzo a destra (uscita), S scalinata e pianerottolo, D piatto
  const zoneP = (x, z, ground) => {
    if (ground) return "G";
    if (Math.hypot(x, z) < DR + 0.05) return "D";
    if (inB(x, z, -WL, WL, ZL0 - 0.05, ZB0 - 0.02)) return "S";
    if (inB(x, z, XL, XBE + 0.95, ZB0 - 0.02, ZB1)) return x < 0 ? "B" : "X";
    if (inB(x, z, XL, XCE, ZB1, ZC1 + 0.95)) return "C";
    const [dx, dz] = BOOTH.l(x, z);
    if (Math.abs(dx) < TICK.hw && dz > TICK.z0 - 0.1 && dz < TICK.z1 + TICK.st - 0.05) return "T";
    return "G";
  };
  const zone = (a) => (a.y < 0.2 ? "G" : zoneP(a.x, a.z));
  const STAFF = new Set(["GX", "XS"]);
  const tk = (z) => {
    const q = BOOTH.w(0, z);
    return [q[0], q[1]];
  };
  // sul piatto: si gira attorno al centro (vano motore e attacco) su un cerchio di raggio 2
  const discArc = (a0, a1) => {
    let d = ((a1 - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.45)),
      out = [];
    for (let i = 1; i <= n; i++) {
      const a = a0 + (d * i) / n;
      out.push([Math.cos(a) * 2.05, Math.sin(a) * 2.05]);
    }
    return out;
  };
  const angOf = (x, z) => Math.atan2(z, x);
  const hop = (a, b, me) => {
    const k = a + b;
    if (k === "GT") return [tk(TICK.z1 + TICK.st + 0.35), tk(TICK.z1 - 0.2)];
    if (k === "TG") return [tk(TICK.z1 - 0.2), tk(TICK.z1 + TICK.st + 0.35)];
    if (k === "GC") return [...groundTo(me, N.CG[0], N.CG[1]), N.CG, N.CS, N.CM];
    if (k === "CG") return [[6.25, ZCM], N.CS, N.CG];
    if (k === "CB") return [[Math.max(me.x, XL + 0.75), ZCM], N.CL, N.BL];
    if (k === "BC") return [[Math.max(me.x, XL + 0.75), ZBM], N.BL, N.CL];
    if (k === "BS") return [[Math.min(me.x, GXE), ZBM], N.BS, N.SB, N.ST];
    if (k === "SB") return [N.ST, N.SB, N.BS];
    if (k === "SX") return [me.x > 0.2 ? [0.75, me.z] : N.LX, N.XT, N.XB, N.XM];
    if (k === "XS") return [N.XM, N.XB, N.XT, N.LX];
    if (k === "XG") return [[Math.max(me.x, 0.75), ZBM], N.XE, N.XG, N.UB];
    if (k === "GX") return [...groundTo(me, N.UB[0], N.UB[1]), N.UB, N.XG, N.XE];
    if (k === "SD") return [me.out ? N.LX : N.LE, [0, ZL0 + 0.1], N.DE, N.DI];
    if (k === "DS") {
      const a0 = angOf(me.x, me.z);
      return [...(Math.hypot(me.x, me.z) > 2.6 ? [[Math.cos(a0) * 2.05, Math.sin(a0) * 2.05]] : []), ...discArc(a0, Math.PI / 2), N.DI, N.DE, me.out ? N.LX : N.LE];
    }
    return null;
  };
  const ADJ = { G: ["T", "C", "X"], T: ["G"], C: ["G", "B"], B: ["C", "S"], S: ["B", "X", "D"], X: ["S", "G"], D: ["S"] };
  function route(a, x, z, staff, ground) {
    const z0 = zone(a),
      z1 = zoneP(x, z, ground);
    if (z0 === z1) {
      if (z0 === "G") return groundTo(a, x, z);
      if (z0 === "D") return Math.hypot(a.x, a.z) > 2.6 || Math.hypot(x, z) > 2.6 ? discArc(angOf(a.x, a.z), angOf(x, z)) : [];
      return [];
    }
    const prev = { [z0]: null },
      q = [z0];
    while (q.length) {
      const c = q.shift();
      if (c === z1) break;
      for (const n of ADJ[c] || [])
        if (!(n in prev) && (staff || !STAFF.has(c + n))) {
          prev[n] = c;
          q.push(n);
        }
    }
    if (!(z1 in prev)) return [];
    const ch = [];
    for (let c = z1; prev[c] !== null; c = prev[c]) ch.unshift([prev[c], c]);
    const out = [];
    const exiting = a.state === "esce" || a.state === "scende" || a.state === "via";
    let cur = { x: a.x, z: a.z, y: a.y, out: exiting };
    for (const [u, v] of ch) {
      const h = hop(u, v, cur) || [];
      out.push(...h);
      if (h.length) {
        const l = h[h.length - 1];
        cur = { x: l[0], z: l[1], y: 1.2, out: exiting };
      }
    }
    // sul piatto: dall'entrata fino davanti al posto girando attorno al centro
    if (z1 === "D") out.push(...discArc(Math.PI / 2, angOf(x, z)));
    return out;
  }
  // a terra: dietro la cassa (uscita) <-> davanti si gira attorno alla cassa, alla sua pedana dei biglietti e alla sua scala
  const back = (x, z) => z < 10.2 && x > 12.8;
  const groundTo = (a, x, z) => {
    const b0 = back(a.x, a.z),
      b1 = back(x, z);
    if (b0 === b1) return [];
    return b0 ? [[15.7, Math.max(a.z, ZBM)], [15.7, 14.6]] : [[15.7, 14.6], [15.7, z]];
  };
  const front = (a) => (zone(a) === "G" ? groundTo(a, 0, 16) : []);
  // posti d'attesa: col biglietto sulla passerella d'entrata (dal cancello indietro), senza a terra davanti
  const toSpot = (a, s) => P([...(s.w ? route(a, s.x, s.z) : zone(a) === "G" ? groundTo(a, s.x, s.z) : route(a, s.x, s.z, false, true)), [s.x, s.z]]);
  const toSeat = (a, car, q, staff) => {
    const seat = F.seats.find((s) => s.car === car && s.q === q) || F.seats.find((s) => s.car === car),
      p = F.standAt(seat);
    return P([...route(a, p.x, p.z, staff), [p.x, p.z]]);
  };
  const outWay0 = (a) => {
    const z = zone(a);
    if (z === "G") return groundTo(a, 0, 16);
    return route(a, 0, 16, false, true);
  };
  const toExit = (a) => P(outWay0(a));
  const outWay = (a) => P(outWay0(a));
  const TE = [GXE + 0.1, ZL1 - 0.35];
  function goTo(w, h) {
    w.path = P([...route(w, h[0], h[1], true), h]);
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
      a.path = P([[-4 + r() * 8, 15 + r() * 2]]);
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
    const f = spots.filter((s) => !s.a && (near ? s.w : !s.w));
    if (near && f.length) {
      // col biglietto: il posto libero piu' vicino al cancelletto
      const s = f.reduce((b, q) => (q.o < b.o ? q : b));
      s.a = a;
      a.spot = s;
      return s;
    }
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
        a.path = s ? toSpot(a, s) : [];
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
    const l = F.gond.map((_, i) => i).filter((c) => F.gond[c].open > 0.5);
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
    const l = F.gond.map((_, i) => i).filter((c) => F.gond[c].open < 0.5);
    return l.length ? start("apre", l) : "gia";
  };
  // cancelletto prima della scala: lo apre e lo chiude il primo operaio scendendo dal pianerottolo
  function gateJob(what) {
    const w = C.workers[0];
    C.gj = what;
    w.job = "gate";
    w.wt = 0;
    goTo(w, TE);
  }
  C.gateOpen = false;
  C.gj = null;
  C.pend = 0;
  C.nearCar = (x, z, yaw) => {
    if (!can()) return -1;
    let b = -1,
      bd = 2.0;
    for (let c = 0; c < F.gond.length; c++) {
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
  const nearG = (a) => a.y > 1.5 && Math.hypot(a.x, a.z) < DR + 0.1;
  C.onDeck = () =>
    C.agents.some(
      (a) => a.state !== "seduto" && (["siede", "scende"].includes(a.state) || (["sale", "esce"].includes(a.state) && nearG(a))),
    );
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
  const standPt = (a) => F.standAt(a.seat);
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
        gt: [C.gateOpen ? 1 : 0, F.gateUO ? 1 : 0, 0, 0],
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
        F.gateUO = !!o.gt[1];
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
      if ((G.open || G.sell) && spT < 0) {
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
      if (!G.open && !G.sell) for (const a of C.agents) if (a.grp && ["attesa", "coda", "arriva"].includes(a.state)) leave(a);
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
          if (a.ticket && a.y > PDY - 0.1 && a.z > ZL0 && a.z < ZL1 + 0.05) {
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
              a.fy = F.floor(p.x, p.z, PDY + 0.5);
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
          const l = F.gond.map((_, i) => i).filter((c) => F.gond[c].open > 0.5);
          if (l.length && can()) start("chiude", l);
        }
      }
      // cancelletto d'entrata (lo apre l'operaio) e d'uscita (si apre quando passa qualcuno)
      F.gateUO =
        C.agents.some((a) => Math.hypot(a.x - UX, a.z - UZ) < 1.3 && ["esce", "via"].includes(a.state)) ||
        C.workers.some((w) => Math.hypot(w.x - UX, w.z - UZ) < 1.2) ||
        !!C.gate2Me;
      F.gateE.rotation.y += clamp((C.gateOpen ? 1.45 : 0) - F.gateE.rotation.y, -dt * 2, dt * 2);
      F.gateU.rotation.y += clamp((F.gateUO ? -1.45 : 0) - F.gateU.rotation.y, -dt * 2.5, dt * 2.5);
      F.gateColE.off = F.gateE.rotation.y > 0.9;
      F.gateColU.off = F.gateU.rotation.y < -0.9;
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
                const p = F.standAt(F.seats.find((s) => s.car === c && s.q === 1)),
                  d = Math.hypot(p.x - Wk.x, p.z - Wk.z);
                if (d < bd) {
                  bd = d;
                  bi = i;
                }
              });
            if (bi < 0) {
              Wk.job = Wk.tickets ? "consegna" : "torna";
              if (Wk.job === "torna") goHome(Wk);
              else {
                // giu' per la corsia d'uscita fino sotto al finestrone col quadro (dietro la cassa)
                Wk.path = P([...route(Wk, C.HAND[0], C.HAND[1], true), C.HAND]);
                Wk.stuck = 0;
              }
              Wk.wt = 0;
            } else {
              Wk.cur = C.todo.splice(bi, 1)[0];
              Wk.path = toSeat(Wk, Wk.cur, 1, true);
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
            face(Wk, ...BOOTH.w(CAS.op[0], -CAS.hz), dt);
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
            face(Wk, GXE, ZL1 + 1, dt);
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
          if (C.gateOpen) face(Wk, GXE, ZL1 + 1, dt);
          else face(Wk, 0, 0, dt);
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
        vA.set(BOOTH.w(CAS.seat[0], CAS.seat[1])[0], BOOTH.y + 0.645 - 0.93 * K.s + 0.06, BOOTH.w(CAS.seat[0], CAS.seat[1])[1]),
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
        vA.set(BOOTH.w(CAS.op[0], CAS.op[1])[0], BOOTH.y, BOOTH.w(CAS.op[0], CAS.op[1])[1]),
        q4.setFromAxisAngle(UP, Math.PI + BOOTH.ry),
        vB.set(1, 1, 1),
      );
      people.add(0, tmpM, OP.shirt, OP.pants, OP.look, p);
      C.figs.push(figRow(0, vA, Math.PI + BOOTH.ry, { ...OP, s: 1 }));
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
  // nel giro c'e' un solo operaio (gli altri si assumono dal menu della ditta)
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
      w.y = F.floor(w.x, w.z, PDY + 0.1);
    }
  };
  return C;
}
