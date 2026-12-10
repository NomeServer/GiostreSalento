import * as THREE from "three";
import { V, clamp, lerp, rng, smooth } from "../../engine/util.js";
import { PeopleSet } from "../../engine/people.js";
import { figRow, buildForeignFigs } from "../../engine/figs.js";
import { floorHeight, BOOTH, XL, XR, XE, ZB, deckX } from "./structure.js";

/* Gente della fiera, clienti (arrivano, fanno la fila, pagano, salgono, scendono) e operaio di pedana */
const SH = [
  0x141416, 0x1d2129, 0x6a1c1c, 0xd8d4cc, 0x2a3a5c, 0x2c4a2e, 0x8a8a90, 0x302a44, 0x8a5a3a, 0xf0f0f0, 0x3c3c42, 0x101012,
  0xb03a50, 0x3a6aa0, 0xc0a040,
].map((h) => new THREE.Color(h));
const PN = [0x1c2433, 0x232326, 0x35435a, 0x121215, 0x4a5568, 0x5a4a3a, 0x8a8f98].map((h) => new THREE.Color(h));
const LANES = [-5.5, 5.3];
export function buildCrowd(scene, ride) {
  const C = { agents: [], net: [], foreign: [], figs: [], queue: [], groups: [], boost: 0, snap: () => {}, coins: () => {} },
    r = Math.random,
    st = ride.state;
  const people = new PeopleSet(scene, [46, 46, 40, 40, 36, 24, 16]);
  /* ---------- posti in piedi sulla pedana ---------- */
  const spots = [];
  const add = (x, z) => spots.push({ x: x + (r() - 0.5) * 0.2, z: z + (r() - 0.5) * 0.2, a: null });
  for (const z of [10.6, 9.95, 9.35])
    for (let x = -7.35; x < 7.45; x += 0.66) {
      if (z > 10.4 && x < -4.0) continue;
      if (x < -6.5 && z > 9.4) continue;
      if (LANES.some((l) => Math.abs(x - l) < 0.62)) continue;
      add(x, z);
    }
  for (let z = -0.5; z < 8.85; z += 0.7)
    for (const r2 of [0, 1]) {
      if (!r2 && z > 6.85) continue;
      const x = deckX(z, r2),
        sg = r2 ? -1 : 1;
      add(x + sg * 0.5, z);
      if (z > 2.6) add(x + sg * 1.2, z);
    }
  const Q = [];
  for (let i = 0; i < 8; i++) Q.push({ x: BOOTH.x - 0.05 + i * 0.62, z: ZB + 0.46 });
  C.spots = spots;
  C.qPos = Q;
  /* ---------- agenti ---------- */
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
      s: v === 5 ? 0.8 + r() * 0.06 : (v & 1 ? 0.93 : 0.98) + r() * 0.07,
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
  const rv = () => [0, 1, 2, 3, 4, 0, 1, 2, 3, 5][(r() * 10) | 0];
  for (let i = 0; i < 36; i++) {
    const a = make(rv());
    a.x = (r() - 0.5) * 46;
    a.z = 15.9 + r() * 18;
    a.ang = r() * 6.28;
    a.t = r() * 8;
  }
  const W = (C.worker = make(6, {
    state: "posto",
    shirt: new THREE.Color(0x17181c),
    pants: new THREE.Color(0x1a2030),
    sp: 2.5,
    s: 1.02,
    phone: false,
    look: [0, 0],
  }));
  W.home = { x: -3.9, z: 8.6 };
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
  W.x = W.home.x;
  W.z = W.home.z;
  W.y = 0.95;
  W.tickets = 0;
  W.job = null;
  /* piu' operai: si chiamano e si mandano via quando si vuole; si dividono le gondole da aprire e chiudere */
  const NAMES = ["Mimmo", "Tonio", "Uccio", "Luca", "Gino", "Pippi"],
    HOMES = [
      [-3.9, 8.6],
      [3.9, 8.6],
      [-7.15, 5.0],
      [7.15, 5.0],
      [-1.6, 8.8],
      [1.6, 8.8],
    ],
    UNI = [
      [0x17181c, 0x1a2030],
      [0x8a1c1c, 0x20242c],
      [0x1c3a6a, 0x23262c],
      [0x2a5a2a, 0x2a2420],
      [0x3a3a40, 0x15171c],
      [0x6a4a1a, 0x1c2030],
    ];
  C.job = null;
  C.todo = [];
  C.workers = [W];
  W.name = NAMES[0];
  W.paid = 0;
  C.MAXW = 6;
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
      x: HOMES[n][0] * 0.8,
      z: 14.8,
      y: 0,
    });
    w.path = [];
    C.workers.push(w);
    if (C.job) w.job = "lavora";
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
  C.task = () => {
    if (C.job) return C.job;
    const w = C.workers.find((q) => q.job);
    return w ? w.job : null;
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
  const nCust = () => C.agents.reduce((n, a) => n + (a.grp && a.state !== "via" ? 1 : 0), 0);
  function spawnGroup() {
    if (nCust() > (C.promo > 0 ? 104 : 74)) return;
    const n = r() < 0.22 ? 1 : r() < 0.72 ? 2 : 3,
      sx = (r() < 0.5 ? -1 : 1) * (6 + r() * 18),
      sz = 24 + r() * 8,
      g = { m: [], paid: false, pat: 200 + r() * 160, born: 0 };
    C.groups.push(g);
    const lane = LANES[r() < 0.55 ? 0 : 1];
    for (let i = 0; i < n; i++) {
      const a = make(rv());
      a.x = sx + i * 0.5;
      a.z = sz + i * 0.3;
      a.grp = g;
      a.state = "arriva";
      a.lane = lane + (r() - 0.5) * 0.5;
      a.path = [
        { x: a.lane, z: 14.05 + r() * 0.4 },
        { x: a.lane, z: 10.95 },
      ];
      g.m.push(a);
    }
  }
  C.spawn = (n) => {
    for (let i = 0; i < n; i++) spawnGroup();
  };
  function takeSpot(a) {
    if (a.spot) return a.spot;
    const free = spots.filter((s) => !s.a);
    if (!free.length) return null;
    let best = null,
      bd = 1e9;
    for (let k = 0; k < 6; k++) {
      const s = free[(r() * free.length) | 0],
        d = Math.hypot(s.x - a.x, s.z - a.z) + r() * 3;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    best.a = a;
    a.spot = best;
    return best;
  }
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
  function leave(a) {
    freeSpot(a);
    unq(a);
    a.state = "via";
    a.lane = LANES[a.x < 0 ? 0 : 1] + (r() - 0.5) * 0.5;
    a.path = [
      { x: a.lane, z: 10.75 },
      { x: a.lane, z: 13.85 },
      { x: (r() - 0.5) * 46, z: 30 + r() * 5 },
    ];
  }
  /* ---------- vendita ---------- */
  C.front = () => {
    const a = C.queue[0];
    return a && a.state === "coda" && a.mv < 0.05 && Math.hypot(a.x - Q[0].x, a.z - Q[0].z) < 0.25 ? a : null;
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
      if (a.state === "coda") {
        unq(a);
        const s = takeSpot(a);
        a.state = "attesa";
        a.path = a.x < XL + 0.9 ? [{ x: XL + 0.95, z: ZB + 0.06 }] : [];
        if (s) a.path.push({ x: s.x, z: s.z });
      }
    });
  };
  C.refuse = (g) => g.m.forEach(leave);
  /* ---------- salita ---------- */
  const doorPt = (car, side, out = 1.12) => {
    const n = ride.carNode(car);
    return V(side * out, 0.2, 0.18).applyMatrix4(n.matrixWorld);
  };
  C.boardCall = () => {
    if (!ride.still) return 0;
    let n = 0;
    const gs = C.groups.filter((g) => g.paid && g.m.some((a) => a.ticket && ["attesa", "coda"].includes(a.state)));
    for (const g of gs) {
      const m = g.m.filter((a) => a.ticket && ["attesa", "coda"].includes(a.state));
      for (const a of m) {
        let seat = null;
        const pal = g.m.find((b) => b.seat && b !== a);
        if (pal) seat = ride.seats.find((s) => !s.agent && s.car === pal.seat.car);
        if (!seat) {
          const fr = ride.seats.filter((s) => !s.agent && ride.barOpen[s.car] > 0.5);
          const emp = fr.filter((s) => !ride.seats[s.car * 2 + (1 - s.q)].agent);
          const L = m.length > 1 || r() < 0.8 ? (emp.length ? emp : fr) : fr;
          seat = L[(r() * L.length) | 0];
        }
        if (!seat) return n;
        g.again = undefined;
        seat.agent = a;
        a.seat = seat;
        freeSpot(a);
        unq(a);
        a.state = "sale";
        a.path = [];
        a.side = seat.q ? 1 : -1;
        a.t = 0;
        a.stuck = 0;
        n++;
      }
    }
    return n;
  };
  C.seatedOrBoarding = () => ride.seats.filter((s) => s.agent).length;
  C.boardingLeft = () => C.agents.filter((a) => a.state === "sale" || a.state === "siede").length;
  function unboard(car) {
    for (const s of [ride.seats[car * 2], ride.seats[car * 2 + 1]])
      if (s.agent && s.agent.state === "seduto") {
        const a = s.agent;
        a.state = "scende";
        a.t = 0;
        a.del = r() * 0.8;
      }
  }
  /* ---------- operaio ---------- */
  C.workerBusy = () => !!C.task();
  const start = (job, cars) => {
      C.job = job;
      C.todo = cars;
      for (const w of C.workers) {
        w.job = "lavora";
        w.cur = undefined;
        w.side = undefined;
        w.stuck = 0;
      }
      return "ok";
    },
    nextCar = (w) => {
      let bi = -1,
        bd = 1e9;
      C.todo.forEach((c, i) => {
        const p = doorPt(c, 1, 0),
          d = Math.hypot(p.x - w.x, p.z - w.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      return bi < 0 ? undefined : C.todo.splice(bi, 1)[0];
    };
  C.close = () => {
    if (!ride.still) return "mosso";
    if (C.job) return "occupato";
    const L = [...Array(16).keys()].filter((c) => ride.barOpen[c] > 0.5);
    return L.length ? start("chiude", L) : "gia";
  };
  C.open = () => {
    if (!ride.still) return "mosso";
    if (C.job) return "occupato";
    const L = [...Array(16).keys()].filter((c) => ride.barOpen[c] < 0.5);
    return L.length ? start("apre", L) : "gia";
  };
  C.nearCar = (x, z, yaw) => {
    if (!ride.still) return -1;
    let b = -1,
      bd = 1.75;
    for (let c = 0; c < 16; c++) {
      const e = ride.carNode(c).matrixWorld.elements,
        dx = e[12] - x,
        dz = e[14] - z,
        d = Math.hypot(dx, dz);
      if (d < bd && (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / (d || 1) > 0.55) {
        bd = d;
        b = c;
      }
    }
    return b;
  };
  C.barToggle = (c) => {
    const open = ride.barOpen[c] > 0.5;
    if (open && C.agents.some((a) => a.seat && a.seat.car === c && (a.state === "sale" || a.state === "siede")))
      return { wait: true };
    ride.barOpen[c] = open ? 0 : 1;
    let n = 0;
    if (open) {
      for (const s of [ride.seats[c * 2], ride.seats[c * 2 + 1]])
        if (s.agent && s.agent.ticket) {
          s.agent.ticket = false;
          n++;
        }
    } else unboard(c);
    if (C.job && (C.job === "chiude") === open) {
      const i = C.todo.indexOf(c);
      if (i >= 0) C.todo.splice(i, 1);
      for (const w of C.workers)
        if (w.cur === c) {
          w.cur = undefined;
          w.side = undefined;
        }
    }
    return { open: !open, n };
  };
  C.allClosed = () => ride.seats.every((s) => !s.agent || ride.barOpen[s.car] < 0.5) && ride.barOpen.every((v) => v < 0.5);
  /* ---------- movimento ---------- */
  const obs = [];
  let carPos = [];
  function refreshObs() {
    obs.length = 0;
    ride.arms.forEach((A, k) => {
      const e = A.cross.matrixWorld.elements;
      obs.push({ x: e[12], z: e[14], r: 0.72, car: -1 });
    });
    obs.push({ x: 0, z: 0, r: 0.95, car: -1 });
    for (let c = 0; c < 16; c++) {
      const e = ride.carNode(c).matrixWorld.elements;
      obs.push({ x: e[12], z: e[14], r: 1.0, car: c });
    }
  }
  function moveTo(a, tx, tz, dt, o = {}) {
    const dx = tx - a.x,
      dz = tz - a.z,
      d = Math.hypot(dx, dz),
      sp = (o.sp || a.sp) * Math.min(1, d / 0.35 + 0.25);
    if (d < 0.06) {
      a.mv = lerp(a.mv, 0, 1 - Math.exp(-dt * 10));
      return true;
    }
    let vx = dx / d,
      vz = dz / d;
    const onP = o.plate;
    if (!onP) {
      const rr = Math.hypot(a.x, a.z);
      if (rr < 8.65 && a.z < 11.45) {
        const nx = a.x / rr,
          nz = a.z / rr,
          dot = vx * nx + vz * nz;
        if (rr < 7.7 || (dot < 0 && rr < 8.15)) {
          vx -= nx * Math.min(dot, 0);
          vz -= nz * Math.min(dot, 0);
          const tl = Math.hypot(vx, vz);
          if (tl < 0.25) {
            const sgn = nx * dz - nz * dx > 0 ? 1 : -1;
            vx += -nz * sgn;
            vz += nx * sgn;
          }
          if (rr < 7.57) {
            vx += nx * 1.2;
            vz += nz * 1.2;
          }
        }
      }
    } else if (a.stuck < 5)
      for (const q of obs) {
        if (q.car === o.car) continue;
        const ox = a.x - q.x,
          oz = a.z - q.z,
          dd = Math.hypot(ox, oz) + 1e-4,
          R = q.r + 0.28;
        if (dd < R + 0.55) {
          const nx = ox / dd,
            nz = oz / dd,
            dot = vx * nx + vz * nz;
          if (dot < 0) {
            const k = clamp((R + 0.55 - dd) / 0.55);
            vx -= nx * dot * k;
            vz -= nz * dot * k;
            const sgn = nx * vz - nz * vx >= 0 ? 1 : -1;
            vx += -nz * sgn * k * 0.9;
            vz += nx * sgn * k * 0.9;
          }
          if (dd < R) {
            a.x += nx * (R - dd) * 0.35;
            a.z += nz * (R - dd) * 0.35;
          }
        }
      }
    const l = Math.hypot(vx, vz) || 1;
    vx /= l;
    vz /= l;
    const st2 = Math.min(sp * dt, d);
    a.x += vx * st2;
    a.z += vz * st2;
    if (!o.free && (a.x < -9.45 || a.z < 11.45)) {
      if (a.z < 11.05 && a.z > 2.2) {
        a.x = clamp(a.x, a.z > ZB - 0.02 ? XE + 0.3 : deckX(a.z, 0) + 0.28, deckX(a.z, 1) - 0.28);
      }
    }
    const ta = Math.atan2(vx, vz);
    let da = ((ta - a.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.ang += da * (1 - Math.exp(-dt * 8));
    a.mv = lerp(a.mv, sp, 1 - Math.exp(-dt * 8));
    a.ph += (sp * dt * 4.1) / a.s;
    a.stuck += dt;
    return false;
  }
  const face = (a, x, z, dt) => {
    const ta = Math.atan2(x - a.x, z - a.z),
      da = ((ta - a.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.ang += da * (1 - Math.exp(-dt * 4));
    a.mv = lerp(a.mv, 0, 1 - Math.exp(-dt * 10));
  };
  const gy = (a, dt) => {
    const f = floorHeight(a.x, a.z, a.y);
    a.y += (f - a.y) * (1 - Math.exp(-dt * 12));
  };
  const tmpM = new THREE.Matrix4(),
    m2 = new THREE.Matrix4(),
    q4 = new THREE.Quaternion(),
    UP = V(0, 1, 0),
    vA = V(0, 0, 0),
    vB = V(0, 0, 0),
    eu = new THREE.Euler();
  const seatRoot = (a, out) => {
    const s = a.seat,
      n = ride.carNode(s.car);
    m2.makeTranslation(s.q ? 0.27 : -0.27, 0.6 - 0.93 * a.s, -0.44);
    return out.multiplyMatrices(n.matrixWorld, m2);
  };
  let spT = 3;
  /* gioco in due: l'host simula la gente e la manda, l'ospite la copia e la disegna soltanto */
  {
    const R2 = (v) => Math.round(v * 100) / 100,
      SEATS = () => ride.seats;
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
      refreshObs();
      // arrivi
      C.promo = Math.max(0, (C.promo || 0) - dt);
      spT -= dt * (C.boost > 0 ? 7 : C.promo > 0 ? 3 : 1) * (C.flow === undefined ? 1 : C.flow);
      C.boost = Math.max(0, C.boost - dt);
      if (G.open && spT < 0) {
        spT = 4.5 + r() * 5;
        spawnGroup();
      }
      // coda: i capigruppo in attesa senza biglietto si accodano
      if (C.queue.length < Q.length)
        for (const g of C.groups) {
          if (g.paid || C.queue.length >= Q.length) continue;
          const a = g.m[0];
          if (a && a.state === "attesa" && a.mv < 0.1) {
            freeSpot(a);
            a.state = "coda";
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
        a.sit = a.sit || 0;
        let up = 0;
        if (a.state === "passeggio") {
          if (a.path.length) {
            if (moveTo(a, a.path[0].x, a.path[0].z, dt)) {
              a.path.shift();
              a.t = 3 + r() * 14;
              a.look0 = r() < 0.6;
            }
          } else {
            a.t -= dt;
            if (a.look0) face(a, 0, 0, dt);
            else a.mv *= 0.9;
            if (a.t < 0) {
              let tx = (r() - 0.5) * 46,
                tz = 15.8 + r() * 18;
              if (Math.abs(tx - 7.35) < 1.6 && tz < 16.5) tz = 17.4;
              if (C.okPos && !C.okPos(tx, tz)) {
                a.t = 1;
                tx = a.x;
                tz = a.z;
              }
              a.path = [{ x: tx, z: tz }];
              a.stuck = 0;
            }
          }
          gy(a, dt);
        } else if (a.state === "arriva") {
          if (a.path.length) {
            if (moveTo(a, a.path[0].x, a.path[0].z, dt)) a.path.shift();
          } else {
            const s = takeSpot(a);
            if (!s) {
              leave(a);
            } else {
              a.state = "attesa";
              a.path = [{ x: s.x, z: s.z }];
            }
          }
          gy(a, dt);
        } else if (a.state === "attesa") {
          if (a.path.length) {
            if (moveTo(a, a.path[0].x, a.path[0].z, dt)) a.path.shift();
          } else {
            if (!a.spot) takeSpot(a);
            face(a, 0, 0, dt);
          }
          gy(a, dt);
        } else if (a.state === "coda") {
          const i = C.queue.indexOf(a),
            p = Q[Math.max(0, i)];
          if (moveTo(a, p.x, p.z, dt)) face(a, i === 0 ? p.x : p.x - 2, i === 0 ? BOOTH.z : p.z, dt);
          gy(a, dt);
        } else if (a.state === "via") {
          if (a.path.length) {
            if (moveTo(a, a.path[0].x, a.path[0].z, dt, { plate: Math.hypot(a.x, a.z) < 7.45, car: -2 })) a.path.shift();
          } else a.dead = true;
          gy(a, dt);
        } else if (a.state === "sale") {
          const p = doorPt(a.seat.car, a.side);
          const ok = moveTo(a, p.x, p.z, dt, { plate: true, car: a.seat.car, sp: a.sp * 1.25 });
          gy(a, dt);
          if (ok || Math.hypot(a.x - p.x, a.z - p.z) < 0.16 || a.stuck > 22) {
            a.state = "siede";
            a.t = 0;
            a.fx = a.x;
            a.fy = a.y;
            a.fz = a.z;
            a.fa = a.ang;
          }
        } else if (a.state === "siede" || a.state === "scende") {
          if (a.state === "scende" && a.del > 0) {
            a.del -= dt;
            a.M = seatRoot(a, a.M || new THREE.Matrix4());
          } else {
            a.t = Math.min(1, a.t + dt / 1.15);
            const k = a.state === "siede" ? a.t : 1 - a.t,
              kk = smooth(0, 1, k);
            if (a.state === "scende" && a.t <= dt * 1.2) {
              const p = doorPt(a.seat.car, a.side);
              a.fx = p.x;
              a.fz = p.z;
              a.fy = floorHeight(p.x, p.z, p.y);
              a.fa = Math.atan2(
                p.x - ride.carNode(a.seat.car).matrixWorld.elements[12],
                p.z - ride.carNode(a.seat.car).matrixWorld.elements[14],
              );
            }
            seatRoot(a, tmpM);
            vA.setFromMatrixPosition(tmpM);
            q4.setFromRotationMatrix(tmpM);
            eu.setFromQuaternion(q4, "YXZ");
            const hop = Math.sin(k * Math.PI) * 0.16;
            vB.set(a.fx, a.fy, a.fz).lerp(vA, kk);
            vB.y += hop;
            let da = ((eu.y - a.fa + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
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
                a.grp.done = (a.grp.done || 0) + 1;
                a.state = "esce";
                a.t = 0;
                a.M = null;
                a.stuck = 0;
                a.again = a.grp.again === undefined ? (a.grp.again = r() < 0.28) : a.grp.again;
              }
            }
          }
        } else if (a.state === "seduto") {
          a.sit = 1;
          const c = ride.cars[a.seat.car];
          const g0 = c.acc.length();
          up = (g0 > 17 && Math.sin(time * 0.7 + a.ph2) > 0.35) || G.cheer > 0 ? 1 : 0;
        } else if (a.state === "esce") {
          const R = Math.hypot(a.x, a.z),
            ta = Math.atan2(a.x, Math.max(a.z, 0.2)),
            tx = clamp(Math.sin(ta) * 8.35, -7.45, 7.45),
            tz = Math.max(3, Math.cos(ta) * 9.05);
          if (R > 7.65 || moveTo(a, tx, tz, dt, { plate: true, car: -2, sp: a.sp * 1.15 }) || a.stuck > 25) {
            if (a.again && G.open) {
              if (!a.ticket) {
                a.grp.paid = false;
                a.grp.born = 0;
                a.grp.pat = 220;
              }
              a.state = "attesa";
              a.path = [];
              const s = takeSpot(a);
              if (s) a.path = [{ x: s.x, z: s.z }];
              else leave(a);
            } else leave(a);
          }
          gy(a, dt);
        }
        a.up += clamp(up - a.up, -dt * 3, dt * 3);
      }
      /* operai */
      C.workers.forEach((W, wi) => {
        if (C.asm) {
          const q = C.asm,
            oa = wi * 1.25,
            ox = wi ? Math.cos(oa) * 1.5 : 0,
            oz = wi ? Math.sin(oa) * 1.5 : 0;
          W.stuck = 9;
          if (moveTo(W, q.x + ox, q.z + oz, dt, { plate: true, car: -2, sp: 2.4, free: 1 }) && q.lx !== undefined)
            face(W, q.lx, q.lz, dt);
          if (q.act) W.reach = Math.max(W.reach, 0.9);
          gy(W, dt);
        } else if (W.job === "lavora") {
          if (W.cur === undefined) {
            W.cur = C.job ? nextCar(W) : undefined;
            W.side = undefined;
            W.stuck = 0;
            if (W.cur === undefined) W.job = W.tickets ? "consegna" : "torna";
          } else {
            const c = W.cur;
            if (W.side === undefined) {
              let bd = 1e9;
              for (const s of [-1, 1]) {
                const p = doorPt(c, s, 0.98),
                  d = Math.hypot(p.x - W.x, p.z - W.z);
                if (d < bd) {
                  bd = d;
                  W.side = s;
                }
              }
              W.stuck = 0;
              W.wt = 0;
            }
            const p = doorPt(c, W.side, 0.98),
              ok = moveTo(W, p.x, p.z, dt, { plate: true, car: c, sp: 2.6 });
            if (ok || Math.hypot(W.x - p.x, W.z - p.z) < 0.18 || W.stuck > 7) {
              const e = ride.carNode(c).matrixWorld.elements;
              face(W, e[12], e[14], dt);
              W.wt += dt;
              W.reach = 1;
              const wait =
                C.job === "chiude"
                  ? C.agents.some((a) => a.seat && a.seat.car === c && (a.state === "sale" || a.state === "siede"))
                  : false;
              if (W.wt > 0.42 && !wait) {
                ride.barOpen[c] = C.job === "chiude" ? 0 : 1;
                C.snap(W, C.job);
                if (C.job === "chiude") {
                  for (const s of [ride.seats[c * 2], ride.seats[c * 2 + 1]])
                    if (s.agent && s.agent.ticket) {
                      s.agent.ticket = false;
                      W.tickets++;
                    }
                } else unboard(c);
                W.cur = undefined;
                W.side = undefined;
              } else if (wait && W.wt > 9) {
                for (const a of C.agents) if (a.seat && a.seat.car === c && a.state === "sale") a.stuck = 99;
              }
            }
          }
          gy(W, dt);
        } else if (W.job === "consegna") {
          const p = { x: XL + 0.45, z: BOOTH.z + ((wi % 3) - 1) * 0.6 };
          if (moveTo(W, p.x, p.z, dt, { plate: Math.hypot(W.x, W.z) < 7.45, car: -2, sp: 2.3 }) || W.stuck > 14) {
            face(W, BOOTH.x, BOOTH.z, dt);
            W.wt = (W.wt || 0) + dt;
            W.reach = 1;
            if (W.wt > 1.1) {
              G.deliver(W.tickets, W, !C.workers.some((o) => o !== W && (o.job === "consegna" || o.job === "lavora")));
              W.tickets = 0;
              W.wt = 0;
              W.job = "torna";
              W.stuck = 0;
            }
          } else W.wt = 0;
          gy(W, dt);
        } else if (W.job === "torna") {
          if (moveTo(W, W.home.x, W.home.z, dt, { plate: Math.hypot(W.x, W.z) < 7.45, car: -2 }) || W.stuck > 16) W.job = null;
          gy(W, dt);
        } else {
          face(W, 0, 1, dt);
          gy(W, dt);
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
    /* pose e disegno */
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
      p.al += (lerp(0.7 - b, 1.0, g2 * 0.7) - p.al) * k;
      p.el += (lerp(1.2, 0.7, g2) - p.el) * k;
      p.ln += (lerp(-0.04, 0.16, g2) - p.ln) * k;
      p.hy += (Math.sin(time * 0.6) * 0.18 * (1 - g2) - p.hy) * k;
      tmpM.compose(
        vA.set(BOOTH.x - 0.05, BOOTH.y + 0.645 - 0.93 * K.s + 0.06, BOOTH.z + 0.42),
        q4.setFromAxisAngle(UP, 0),
        vB.set(K.s, K.s, K.s),
      );
      people.add(K.v, tmpM, K.shirt, K.pants, K.look, p);
      C.figs.push(figRow(K.v, vA, 0, K));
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
      let run = clamp((a.mv - 1.6) / 1.2),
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
        const c2 = a.seat ? ride.cars[a.seat.car] : null,
          sway = c2 ? clamp(c2.w - st.ws, -4, 4) * 0.03 : 0;
        tl = lerp(tl, 1.42, S);
        tr = lerp(tr, 1.42, S);
        kl = lerp(kl, 1.22, S);
        kr = lerp(kr, 1.22, S);
        const ua = lerp(0.78, 2.75, a.up),
          ue = lerp(1.05, 0.25, a.up);
        al = lerp(al, ua, S);
        ar = lerp(ar, ua + id2 * 0.05, S);
        el = lerp(el, ue, S);
        er = lerp(er, ue, S);
        rl = lerp(rl, 0.02 + a.up * 0.2, S);
        rr = rl;
        ln = lerp(ln, -0.16, S);
        hy = lerp(hy, id2 * 0.5 + sway, S);
      }
      const L = (q, v) => {
        p[q] += (v - p[q]) * k;
      };
      L("tl", tl);
      L("tr", tr);
      L("kl", kl);
      L("kr", kr);
      L("al", al);
      L("ar", ar);
      L("el", el);
      L("er", er);
      L("rl", rl);
      L("rr", rr);
      L("hy", hy);
      L("ln", ln);
      if (a.state === "seduto") {
        seatRoot(a, tmpM);
        vA.set(a.s, a.s, a.s);
        tmpM.scale(vA);
      } else if ((a.state === "siede" || a.state === "scende") && a.M) {
        tmpM.copy(a.M);
        vA.set(a.s, a.s, a.s);
        tmpM.scale(vA);
      } else {
        const bob =
          Math.abs(s) * 0.03 * m + (idle > 0.5 && G.music ? Math.abs(Math.sin(time * 3.6 + a.ph2)) * 0.02 * G.level : 0);
        tmpM.compose(vA.set(a.x, a.y + bob - 0.01 * m, a.z), q4.setFromAxisAngle(UP, a.ang), vB.set(a.s, a.s, a.s));
      }
      people.add(a.v, tmpM, a.shirt, a.pants, a.look, p);
    }
    people.end();
  };
  // riempie tutto per la scena del menu
  C.fillDemo = () => {
    ride.seats.forEach((s) => {
      if (s.agent || r() < 0.15) return;
      const g = { m: [], paid: true, pat: 9e9, born: 0 };
      C.groups.push(g);
      const a = make(rv());
      a.grp = g;
      g.m.push(a);
      a.state = "seduto";
      a.sit = 1;
      a.seat = s;
      a.side = s.q ? 1 : -1;
      s.agent = a;
      Object.assign(a.p, { tl: 1.4, tr: 1.4, kl: 1.2, kr: 1.2, al: 0.8, ar: 0.8, el: 1, er: 1 });
    });
    ride.barOpen.fill(0);
    ride.bar.fill(0);
    for (let i = 0; i < 34; i++) {
      const g = { m: [], paid: true, pat: 9e9, born: 0 };
      C.groups.push(g);
      const a = make(rv());
      a.grp = g;
      g.m.push(a);
      a.state = "attesa";
      const s = takeSpot(a);
      a.x = s.x;
      a.z = s.z;
      a.y = floorHeight(a.x, a.z, 1.2);
    }
  };
  C.clear = () => {
    for (const s of ride.seats) s.agent = null;
    for (const s of spots) s.a = null;
    C.queue.length = 0;
    C.groups.length = 0;
    for (let i = C.agents.length - 1; i >= 0; i--) if (C.agents[i].grp) C.agents.splice(i, 1);
    ride.barOpen.fill(0);
    ride.bar.fill(0);
    C.job = null;
    C.todo = [];
    for (const W of C.workers) {
      W.job = null;
      W.cur = undefined;
      W.tickets = 0;
      W.x = W.home.x;
      W.z = W.home.z;
      W.y = 0.95;
      W.side = undefined;
    }
  };
  return C;
}
