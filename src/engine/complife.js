import * as THREE from "three";
import { clamp, lerp, smooth } from "./util.js";
import { PeopleSet } from "./people.js";
import { rideDef } from "./ridedef.js";
import { SITE } from "./site.js";

// pavimento di una giostra montata (coordinate della giostra): lo stesso che usa chi ci cammina sopra (pedane, scale, cassa).
// Il cantiere del giocatore (SITE) non c'entra: si mette da parte mentre si chiede.
export function kitFloorLocal(k, x, z, cur) {
  const sv = { on: SITE.on, ground: SITE.ground, floor: SITE.floor };
  SITE.on = false;
  SITE.ground = null;
  SITE.floor = null;
  let r = 0;
  try {
    const D = rideDef(k.kind);
    if (k.kind === "crazy") r = D && D.api && D.api.floorCrazy ? D.api.floorCrazy(x, z, cur) : 0;
    else if (k.K.F && k.K.F.floor) {
      const F = k.K.F,
        w = F.wingU,
        u = F.deckU;
      F.wingU = F.deckU = 1;
      try {
        r = F.floor(x, z, cur);
      } finally {
        F.wingU = w;
        F.deckU = u;
      }
    }
  } catch (e) {
    r = 0;
  } finally {
    Object.assign(SITE, sv);
  }
  return r || 0;
}
// dove sta in piedi chi arriva da terra salendo i gradini (max 45 cm alla volta) fino al punto
const climbY = (k, x, z) => {
  let y = 0;
  for (let i = 0; i < 8; i++) {
    const y2 = kitFloorLocal(k, x, z, y + 0.45);
    if (!(y2 > y + 1e-3)) break;
    y = y2;
  }
  return y;
};

/* ===== LA VITA ATTORNO ALLE GIOSTRE SENZA GIOCATORE (da solo, o in due per le giostre che nessuno ha preso) =====
   Niente voci: si vede la gente. Cassa aperta col cassiere allo sportello, il proprietario in cassa, due operai alla giostra,
   la fila allo sportello (si fa il biglietto), chi aspetta il giro, chi sale quando la giostra e' ferma, chi scende e se ne va,
   chi passeggia. La giostra parte solo quando la gente e' salita (C.holdStart) e si sale e si scende solo a giostra ferma.
   I posti (cassa, fila, attesa, entrata, uscita, operai, piazza) li da' ogni giostra nel suo pacchetto: def.life(),
   in coordinate della giostra; le altezze (pedane, scalini, passerelle) si trovano guardando giu' sul modello vero. */
const SH = [
    0x141416, 0x1d2129, 0x6a1c1c, 0xd8d4cc, 0x2a3a5c, 0x2c4a2e, 0x8a8a90, 0x302a44, 0x8a5a3a, 0xf0f0f0, 0x3c3c42, 0xb03a50, 0x3a6aa0,
    0xc0a040, 0xe9c46a, 0x2a9d8f,
  ].map((h) => new THREE.Color(h)),
  PN = [0x1c2433, 0x232326, 0x35435a, 0x121215, 0x4a5568, 0x5a4a3a, 0x8a8f98].map((h) => new THREE.Color(h)),
  UP = new THREE.Vector3(0, 1, 0),
  r = Math.random,
  pick = (a) => a[(r() * a.length) | 0],
  rv = () => [0, 1, 2, 3, 4, 0, 1, 2, 3, 5][(r() * 10) | 0];
const MAXA = 30; // gente per giostra (oltre a chi e' seduto)

export function buildLife(scene) {
  const people = new PeopleSet(scene, [70, 70, 60, 60, 54, 34, 30]);
  const mW = new THREE.Matrix4(),
    vA = new THREE.Vector3(),
    vB = new THREE.Vector3(),
    q4 = new THREE.Quaternion(),
    eu = new THREE.Euler(),
    tmpM = new THREE.Matrix4();
  const L = { on: true };
  const pose0 = () => ({ tl: 0, kl: 0, tr: 0, kr: 0, al: 0, el: 0, ar: 0, er: 0, rl: 0.1, rr: 0.1, hy: 0, ln: 0 });
  const mk = (v, o = {}) => ({
    v,
    x: 0,
    y: 0,
    z: 0,
    ang: r() * 6.28,
    sp: 1.05 + r() * 0.35,
    s: v === 5 ? 0.8 + r() * 0.06 : (v & 1 ? 0.93 : 0.98) + r() * 0.07,
    shirt: pick(SH),
    pants: pick(PN),
    look: [r() < 0.9 ? (r() * 2) | 0 : 2 + ((r() * 2) | 0), (r() * 5) | 0],
    ph: r() * 6.28,
    ph2: r() * 9,
    mv: 0,
    path: [],
    st: "passa",
    t: 0,
    reach: 0,
    phone: r() < 0.22,
    seat: -1,
    p: pose0(),
    ...o,
  });
  function setup(k) {
    const def = rideDef(k.kind);
    if (!def || !def.life) return null;
    const N = def.life(),
      P = (q) => ({ x: q[0], z: q[1], y: q[2] !== undefined ? q[2] : climbY(k, q[0], q[1]) });
    const S = {
      N,
      queue: N.queue.map((q) => P(q)),
      wait: N.wait.map((q) => ({ ...P(q), a: null })),
      entry: N.entry.map((q) => P(q)),
      exit: N.exit.map((q) => P(q)),
      work: N.work.map((q) => P(q)),
      inPath: (N.inPath || []).map((q) => P(q)),
      outPath: (N.outPath || []).map((q) => P(q)),
      gate: false, // cancelletto dell'entrata aperto (N.gate: dove sta l'operaio e dove guarda)
      gj: null, // l'operaio sta andando ad aprirlo / chiuderlo
      agents: [],
      seated: new Map(), // posto -> agente
      cyc: "carico",
      cycT: 0,
      callT: 0,
      stillT: 0,
      spT: 1,
      q: [], // fila: agenti in ordine (il primo e' allo sportello)
      cashR: 0,
      workers: [0, 1].map((i) =>
        mk(6, {
          st: "operaio",
          shirt: new THREE.Color(i ? 0x8a1c1c : 0x17181c),
          pants: new THREE.Color(i ? 0x20242c : 0x1a2030),
          s: 1.0 + i * 0.02,
          sp: 1.6,
          phone: false,
          look: [i, 0],
          wi: i,
        }),
      ),
      cash: mk(1, { shirt: new THREE.Color(0x8a1620), pants: new THREE.Color(0x20242c), look: [1, 2], s: 0.97, phone: false }),
      owner: mk(0, { shirt: new THREE.Color(0x2a2c30), pants: new THREE.Color(0x1c2433), look: [0, 1], s: 1.02, phone: false }),
    };
    S.workers.forEach((w, i) => {
      const h = S.work[i % S.work.length];
      Object.assign(w, { x: h.x, y: h.y, fy: h.y, z: h.z });
    });
    // all'inizio la piazza e' gia' viva: gente che passeggia, qualcuno in fila e qualcuno che aspetta il giro
    for (let i = 0; i < 9; i++) spawn(S, k, "passa", true);
    for (let i = 0; i < 3; i++) spawn(S, k, "coda", true);
    for (let i = 0; i < 4; i++) spawn(S, k, "attesa", true);
    return S;
  }
  const pubPt = (N) => [lerp(N.pub[0], N.pub[1], r()), lerp(N.pub[2], N.pub[3], r())];
  const edgePt = (N) => {
    const s = r() < 0.5 ? 0 : 1;
    return r() < 0.6 ? [N.pub[s], lerp(N.pub[2], N.pub[3], r())] : [lerp(N.pub[0], N.pub[1], r()), N.pub[3]];
  };
  const go = (a, x, z, y = 0) => {
    a.path.push({ x, z, y });
  };
  function spawn(S, k, st, now) {
    if (S.agents.length >= MAXA) return null;
    const N = S.N,
      a = mk(rv()),
      p = now ? pubPt(N) : edgePt(N);
    a.x = p[0];
    a.z = p[1];
    a.y = 0;
    a.st = st;
    if (st === "passa") {
      a.legs = 1 + ((r() * 3) | 0);
      const t = pubPt(N);
      go(a, t[0], t[1]);
    } else if (st === "coda") {
      if (S.q.length >= S.queue.length) {
        a.st = "passa";
        a.legs = 1;
        const t = pubPt(N);
        go(a, t[0], t[1]);
      } else S.q.push(a);
    } else if (st === "attesa") {
      const w = S.wait.filter((q) => !q.a);
      if (!w.length) return null;
      const q = pick(w);
      q.a = a;
      a.spot = q;
      a.tk = 1;
      if (now) Object.assign(a, { x: q.x, y: q.y, fy: q.y, z: q.z });
      else go(a, q.x, q.z, q.y);
    }
    S.agents.push(a);
    return a;
  }
  const leave = (S, a) => {
    if (a.spot) {
      a.spot.a = null;
      a.spot = null;
    }
    const i = S.q.indexOf(a);
    if (i >= 0) S.q.splice(i, 1);
    a.st = "via";
    a.path = [];
    const e = edgePt(S.N);
    go(a, e[0], e[1]);
  };
  // passo verso il prossimo punto del percorso
  const walk = (a, dt) => {
    const t = a.path[0];
    if (!t) {
      a.mv += (0 - a.mv) * Math.min(1, dt * 6);
      return true;
    }
    const dx = t.x - a.x,
      dz = t.z - a.z,
      d = Math.hypot(dx, dz);
    if (d < 0.08) {
      a.path.shift();
      return !a.path.length;
    }
    const v = Math.min(d / Math.max(dt, 1e-3), a.sp * (a.st === "via" || a.st === "esce" ? 1 : 0.9));
    a.mv += (v - a.mv) * Math.min(1, dt * 5);
    const s = Math.min(d, a.mv * dt);
    const k = d > 1e-4 ? s / d : 1;
    a.x += dx * k;
    a.z += dz * k;
    // i piedi seguono il pavimento vero della giostra (gradini, pedane, passerelle), un gradino alla volta
    if ((a.fT = (a.fT || 0) - dt) < 0 && curK) {
      a.fT = 0.07;
      a.fy = kitFloorLocal(curK, a.x, a.z, a.y + 0.45);
    }
    if (a.fy !== undefined) a.y += (a.fy - a.y) * Math.min(1, dt * 16);
    let da = Math.atan2(dx, dz) - a.ang;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    a.ang += da * Math.min(1, dt * 7);
    return false;
  };
  const face = (a, x, z, dt) => {
    let da = Math.atan2(x - a.x, z - a.z) - a.ang;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    a.ang += da * Math.min(1, dt * 4);
  };
  let curK = null;
  function step(S, k, dt, time, o) {
    curK = k;
    const open = o.open,
      // ferma davvero: bracci / piatto fermi e nessun programma in corso (si sale e si scende solo cosi')
      FS = k.K.F && k.K.F.st,
      still = k.kind === "crazy" ? !!k.K.ride.still : !!FS && !FS.auto && Math.abs(FS.w) < 0.03,
      seats = k.seats;
    S.stillT = still ? S.stillT + dt : 0;
    S.cycT += dt;
    // gente che arriva: secondo l'ora (stessa affluenza della mia piazza)
    const flow = open ? Math.max(0.15, o.flow || 0.5) : 0.12;
    if ((S.spT -= dt * flow) < 0) {
      S.spT = 3.2 + r() * 3.5;
      const n = 1 + (r() < 0.35 ? 1 : 0) + (r() < 0.12 ? 1 : 0);
      for (let i = 0; i < n; i++) spawn(S, k, open && r() < 0.62 ? "coda" : "passa", false);
    }
    // giro della giostra: si scende e si sale solo a giostra ferma (bracci fermi per il Kamikaze)
    if (!still && S.cyc !== "corsa") {
      S.cyc = "corsa";
      S.cycT = 0;
    }
    if (S.cyc === "corsa" && S.stillT > 1.6) {
      S.cyc = "scarico";
      S.cycT = 0;
      let d = 0.4;
      for (const [i, a] of S.seated) {
        a.del = d;
        d += 0.25 + r() * 0.35;
        void i;
      }
    }
    if (S.cyc === "scarico") {
      for (const [i, a] of S.seated) {
        if ((a.del -= dt) > 0) continue;
        S.seated.delete(i);
        const e = pick(S.exit);
        Object.assign(a, { x: e.x, y: e.y, fy: e.y, z: e.z, st: "esce", seat: -1, path: [], mv: 0.4 });
        // (Free Style: si scende dalla scala dell'uscita e si passa dal cancelletto dell'uscita)
        for (const q of S.outPath) go(a, q.x, q.z, q.y);
        const t = pubPt(S.N);
        go(a, t[0], t[1]);
        a.legs = r() < 0.5 ? 1 : 0;
        S.agents.push(a);
      }
      if (!S.seated.size && S.cycT > 1.5) {
        S.cyc = "carico";
        S.cycT = 0;
        S.callT = 0;
      }
    }
    // chi e' seduto: la gente e, se c'e', il giocatore (un giro con solo il giocatore a bordo si fa)
    const nSeat = S.seated.size + (k.riderMe >= 0 ? 1 : 0),
      // cancelletto dell'entrata (Free Style): si sale solo col cancelletto aperto, si parte solo col cancelletto chiuso
      hasGate = !!S.N.gate,
      gateOk = !hasGate || (S.gate && !S.gj);
    if (S.cyc === "carico" && still && open) {
      const boarding = S.agents.some((a) => a.st === "sale"),
        waiting = S.agents.some((a) => a.st === "attesa" && !a.path.length),
        full = nSeat >= seats;
      // senza nessuno seduto la giostra non parte (niente giri a vuoto)
      const ready = !boarding && (full || (!waiting && S.cycT > 6) || S.cycT > 40) && S.cycT > 4 && nSeat;
      // l'operaio apre il cancelletto quando c'e' chi aspetta e c'e' posto (non quando si e' pronti a partire)
      // (e solo quando chi e' sceso ha lasciato la pedana e la scala, come fa l'operaio della mia giostra)
      if (hasGate && !S.gate && !S.gj && waiting && !full && !ready && S.cycT > 1 && !S.agents.some((a) => a.st === "esce" && a.y > 0.6))
        S.gj = "apre";
      // l'operaio all'entrata chiama chi ha il biglietto, uno alla volta
      if (gateOk && (S.callT -= dt) < 0) {
        S.callT = 0.45 + r() * 0.4;
        const busy = S.agents.filter((a) => a.st === "sale").length;
        const free = seats - nSeat - busy;
        const w = S.agents.find((a) => a.st === "attesa" && !a.path.length);
        if (w && free > 0) {
          if (w.spot) {
            w.spot.a = null;
            w.spot = null;
          }
          w.st = "sale";
          const e = pick(S.entry);
          w.path = [];
          if (S.inPath.length) go(w, w.x, S.inPath[0].z, w.y);
          for (const q of S.inPath) go(w, q.x, q.z, q.y);
          go(w, e.x, e.z, e.y);
        }
      }
      if (ready && hasGate && (S.gate || S.gj)) {
        if (S.gate && !S.gj) S.gj = "chiude";
      } else if (ready) S.cyc = "pronta";
    }
    if (!open && hasGate && S.gate && !S.gj && !S.agents.some((a) => a.st === "sale")) S.gj = "chiude";
    if (!open && S.cyc === "carico" && !(hasGate && (S.gate || S.gj))) S.cyc = "pronta";
    k.holdStart = open && S.cyc !== "pronta";
    // la gente
    for (let i = S.agents.length - 1; i >= 0; i--) {
      const a = S.agents[i];
      a.t += dt;
      a.reach = Math.max(0, a.reach - dt);
      if (a.st === "coda") {
        const qi = S.q.indexOf(a),
          q = S.queue[Math.max(0, qi)];
        if (qi < 0) {
          leave(S, a);
          continue;
        }
        // in fila: si va al proprio posto passando per i posti davanti (scalini, passerelle)
        if (a.qi !== qi) {
          a.path = [];
          // appena arrivato: dalla coda della fila in avanti (cosi' si passa dai gradini)
          if (a.qi === undefined) for (let j = S.queue.length - 1; j > qi; j--) go(a, S.queue[j].x, S.queue[j].z, S.queue[j].y);
          go(a, q.x, q.z, q.y);
          a.qi = qi;
          a.qt = 0;
        }
        const arrived = walk(a, dt);
        if (arrived && qi === 0) {
          face(a, S.N.cash[0], S.N.cash[1], dt);
          if (!open) {
            leave(S, a);
            continue;
          }
          a.qt += dt;
          a.reach = a.qt > 0.8 && a.qt < 3.2 ? 1 : 0;
          if (a.qt > 0.8 && a.qt < 3.0) S.cashR = 1;
          if (a.qt > 3.4) {
            S.q.shift();
            a.qi = undefined;
            a.tk = 1;
            const w = S.wait.filter((p) => !p.a);
            if (!w.length) {
              leave(S, a);
              continue;
            }
            // si va ad aspettare il giro: prima si ripassa dai gradini della fila
            const sp = w.sort((p, q2) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q2.x - a.x, q2.z - a.z))[
              (r() * Math.min(4, w.length)) | 0
            ];
            sp.a = a;
            a.spot = sp;
            a.st = "attesa";
            a.path = [];
            for (let j = 1; j < Math.min(S.queue.length, S.N.backQ || 0); j++) go(a, S.queue[j].x + 0.35, S.queue[j].z, S.queue[j].y);
            go(a, sp.x, sp.z, sp.y);
          }
        } else if (arrived && a.qi > 0) face(a, S.queue[a.qi - 1].x, S.queue[a.qi - 1].z, dt);
        continue;
      }
      if (a.st === "attesa") {
        if (walk(a, dt)) {
          face(a, S.N.look[0], S.N.look[1], dt);
          if (!open && a.t > 8) leave(S, a);
        }
        continue;
      }
      if (a.st === "sale") {
        if (!still) {
          // la giostra e' ripartita: si aspetta il prossimo giro
          a.st = "attesa";
          const w = S.wait.find((p) => !p.a);
          if (w) {
            w.a = a;
            a.spot = w;
            a.path = [];
            go(a, w.x, w.z, w.y);
          }
          continue;
        }
        if (walk(a, dt)) {
          // seduto: un posto libero (se e' rimasto)
          const free = [];
          for (let j = 0; j < seats; j++) if (!S.seated.has(j) && j !== k.riderMe) free.push(j); // (il posto dove sono seduto io resta mio)
          S.agents.splice(i, 1);
          if (!free.length) continue;
          const sI = pick(free);
          a.seat = sI;
          a.st = "seduto";
          a.up = r() < 0.4 ? 0.7 : 0.15;
          S.seated.set(sI, a);
          S.workers[0].reach = 1;
        }
        continue;
      }
      if (a.st === "passa" || a.st === "esce") {
        if (walk(a, dt)) {
          if (a.legs-- > 0) {
            if (r() < 0.4) a.wt = 2 + r() * 6;
            const t = pubPt(S.N);
            go(a, t[0], t[1]);
          } else if (open && a.st === "passa" && r() < 0.3 && S.q.length < S.queue.length) {
            a.st = "coda";
            S.q.push(a);
          } else leave(S, a);
        }
        continue;
      }
      if (a.st === "via") {
        if (walk(a, dt)) S.agents.splice(i, 1);
      }
    }
    // operai: uno all'entrata quando si sale e si scende, l'altro fa la sua ronda; a giostra in moto guardano la giostra
    const G0 = S.N.gate;
    S.workers.forEach((w, i) => {
      w.reach = Math.max(0, w.reach - dt * 0.8);
      // Free Style: il primo operaio va al cancelletto dell'entrata, lo apre o lo chiude con la mano e torna al suo posto
      if (G0 && i === 0 && S.gj) {
        const gx = G0[0],
          gz = G0[1];
        if (!w.gjGo) {
          w.gjGo = 1;
          w.gjT = 0;
          w.path = [];
          go(w, gx, gz);
        }
        if (walk(w, dt)) {
          face(w, G0[2], G0[3], dt);
          w.reach = 1;
          if ((w.gjT += dt) > 0.9) {
            S.gate = S.gj === "apre";
            S.gj = null;
            w.gjGo = 0;
            w.path = [];
          }
        }
        return;
      }
      const h = S.work[i % S.work.length],
        at = !G0 && i === 0 && (S.cyc === "carico" || S.cyc === "scarico") ? S.entry[0] : h;
      if (!w.path.length && Math.hypot(at.x - w.x, at.z - w.z) > 0.3) {
        w.path = [];
        go(w, at.x + (i || G0 ? 0 : 0.6), at.z, at.y);
      }
      // (col cancelletto aperto l'operaio guarda chi sale)
      if (walk(w, dt)) face(w, G0 && i === 0 && S.gate ? G0[2] : S.N.look[0], G0 && i === 0 && S.gate ? G0[3] - 2 : S.N.look[1], dt);
    });
    // i cancelletti veri del modello: entrata come dice l'operaio; uscita aperta quando ci passa qualcuno (o il giocatore)
    const F = k.K.F;
    if (G0 && F) {
      F.gate2O = S.gate ? 1 : 0;
      F.gate2N = 0;
      if (F.gate2C) F.gate2C.off = (F.gate2A || 0) > 0.6;
      const B = S.N.exitGate;
      if (B) {
        const inB = (x, z) => x > B[0] && x < B[1] && z > B[2] && z < B[3];
        F.gateO = S.agents.some((a) => a.st === "esce" && inB(a.x, a.z)) || (k.meLocal && inB(k.meLocal.x, k.meLocal.z)) ? 1 : 0;
        if (F.gateC) F.gateC.off = !!F.gateO && Math.abs(F.gateA || 0) > 0.7;
      }
    }
    S.cashR = Math.max(0, S.cashR - dt);
  }
  // ---------- pose (come la gente della giostra) ----------
  const Lp = (p, q, v, k) => {
    p[q] += (v - p[q]) * k;
  };
  function poseWalk(a, dt, time) {
    const p = a.p,
      m = clamp(a.mv / 1.1),
      s = Math.sin(a.ph),
      c = Math.cos(a.ph),
      k = 1 - Math.exp(-dt * 12),
      id2 = Math.sin(time * 0.9 + a.ph2),
      idle = 1 - m;
    a.ph += dt * a.mv * 3.4;
    let ar = s * 0.42 * m,
      er = 0.18 + m * 0.25,
      al = -s * 0.42 * m,
      el = er,
      rr = 0.09,
      ln = m * 0.03;
    if (a.phone && idle > 0.5 && a.v !== 6) {
      ar = 0.75;
      er = 1.65;
      rr = -0.05;
      ln = 0.05;
    }
    if (a.reach > 0) {
      ar = lerp(ar, 1.35, a.reach);
      er = lerp(er, 0.35, a.reach);
      ln += 0.15 * a.reach;
    }
    Lp(p, "tl", s * 0.5 * m + 0.02, k);
    Lp(p, "tr", -s * 0.5 * m - 0.01, k);
    Lp(p, "kl", (Math.max(0, c) * 0.85 + 0.1) * m + 0.04, k);
    Lp(p, "kr", (Math.max(0, -c) * 0.85 + 0.1) * m + 0.04, k);
    Lp(p, "al", al, k);
    Lp(p, "ar", ar, k);
    Lp(p, "el", el, k);
    Lp(p, "er", er, k);
    Lp(p, "rl", 0.09, k);
    Lp(p, "rr", rr, k);
    Lp(p, "hy", id2 * 0.25 * idle, k);
    Lp(p, "ln", ln, k);
    return Math.abs(s) * 0.03 * m;
  }
  function poseSit(a, dt, time, thrill) {
    const p = a.p,
      k = 1 - Math.exp(-dt * 10),
      id2 = Math.sin(time * 0.9 + a.ph2),
      up = clamp(a.up + thrill * 0.6);
    Lp(p, "tl", 1.38 + id2 * 0.05, k);
    Lp(p, "tr", 1.38 - id2 * 0.05, k);
    Lp(p, "kl", 1.25, k);
    Lp(p, "kr", 1.25, k);
    Lp(p, "al", lerp(0.42, 2.75, up), k);
    Lp(p, "ar", lerp(0.42, 2.75, up) + id2 * 0.05, k);
    Lp(p, "el", lerp(1.75, 0.25, up), k);
    Lp(p, "er", lerp(1.75, 0.25, up), k);
    Lp(p, "rl", 0.03 + up * 0.2, k);
    Lp(p, "rr", 0.03 + up * 0.2, k);
    Lp(p, "hy", id2 * 0.5, k);
    Lp(p, "ln", -0.16, k);
  }
  const drawAt = (k, a, x, y, z, ang) => {
    vA.set(x, y, z).applyMatrix4(k.wrap.matrixWorld);
    q4.setFromAxisAngle(UP, ang + S_yaw);
    tmpM.compose(vA, q4, vB.set(a.s, a.s, a.s));
    people.add(a.v, tmpM, a.shirt, a.pants, a.look, a.p);
  };
  let S_yaw = 0;
  function draw(S, k, dt, time, o) {
    const w = k.wrap;
    w.updateWorldMatrix(true, false);
    eu.setFromRotationMatrix(mW.extractRotation(w.matrixWorld), "YXZ");
    S_yaw = eu.y;
    for (const a of S.agents) {
      const bob = poseWalk(a, dt, time);
      drawAt(k, a, a.x, a.y + bob, a.z, a.ang);
    }
    for (const a of S.workers) drawAt(k, a, a.x, a.y + poseWalk(a, dt, time), a.z, a.ang);
    // seduti: sul loro posto vero (si muovono con la giostra)
    const thrill = k.running ? 1 : 0;
    for (const [i, a] of S.seated) {
      poseSit(a, dt, time, thrill * (0.5 + 0.5 * Math.sin(time * 0.7 + a.ph2)));
      k.seatM(i, tmpM, a.s);
      tmpM.scale(vB.set(a.s, a.s, a.s));
      people.add(a.v, tmpM, a.shirt, a.pants, a.look, a.p);
    }
    if (o.open) {
      // cassiere seduto allo sportello e proprietario in cassa
      const c = S.cash,
        N = S.N,
        kk = 1 - Math.exp(-dt * 9),
        g2 = smooth(0, 0.35, S.cashR),
        b = Math.sin(time * 1.3) * 0.03,
        p = c.p;
      Object.assign(p, { tl: 1.42, kl: 1.3, tr: 1.42, kr: 1.3, rl: 0.04, rr: 0.04, ln: -0.05, al: 0.7, el: 1.1 });
      Lp(p, "ar", lerp(0.72 + b, 1.35, g2), kk);
      Lp(p, "er", lerp(1.15, 0.3, g2), kk);
      Lp(p, "hy", Math.sin(time * 0.6) * 0.18 * (1 - g2), kk);
      drawAt(k, c, N.cash[0], N.cash[2] + 0.645 - 0.93 * c.s + 0.06, N.cash[1], N.cash[3]);
      const ow = S.owner,
        q = ow.p,
        id3 = Math.sin(time * 0.8),
        dr = k.running ? 1 : 0;
      Lp(q, "ar", lerp(0.62 + id3 * 0.03, 1.2, dr * 0.7), kk);
      Lp(q, "er", lerp(1.0, 0.45, dr * 0.7), kk);
      Lp(q, "al", 0.1, kk);
      Lp(q, "el", 0.2, kk);
      Lp(q, "hy", id3 * 0.22, kk);
      Lp(q, "ln", lerp(0.04, 0.12, dr), kk);
      Lp(q, "tl", 0.02, kk);
      Lp(q, "tr", -0.01, kk);
      Lp(q, "kl", 0.06, kk);
      Lp(q, "kr", 0.06, kk);
      drawAt(k, ow, N.owner[0], N.owner[2], N.owner[1], N.owner[3]);
    }
  }
  // la cassa aperta: serrande su quando la giostra lavora
  function booth(k, dt, open) {
    const B = k.K.booth;
    if (!B || B.shutT === undefined) return;
    B.shutT = open ? 0 : 1;
    if (B.animate) return; // (le serrande le muove l'animazione della cassa)
    if (Math.abs(B.shutT - B.shut) > 1e-4) {
      B.shut += clamp(B.shutT - B.shut, -dt * 0.17, dt * 0.17);
      if (B.drawShut) B.drawShut();
    }
  }
  // di sera la giostra illumina la sua pedana, la gente e la piazza col colore delle sue luci (come la mia: luce che cade per terra)
  const glow = [0, 1, 2].map(() => {
    const l = new THREE.PointLight(0xffffff, 0, 46, 1.4);
    l.userData.keep = 1;
    l.visible = false;
    scene.add(l);
    return l;
  });
  const gC = new THREE.Color();
  function light(k, i, dt, time, o) {
    const l = glow[i];
    if (!l) return;
    const X = k.K.fx,
      a = X && X.avg,
      w = X ? X.whiteL || 0 : 0,
      on = o.open && o.night;
    l.visible = on;
    if (!on) return;
    gC.setRGB(0.12 + w * 0.8 + (a ? a.r : 0.3) * 0.9, 0.1 + w * 0.78 + (a ? a.g : 0.2) * 0.9, 0.09 + w * 0.75 + (a ? a.b : 0.3) * 0.9);
    const m = Math.max(gC.r, gC.g, gC.b, 0.01);
    l.color.copy(gC).multiplyScalar(1 / m);
    // un po' di respiro coi flash delle luci della giostra
    l.intensity = (1.2 + 0.9 * Math.min(1, m)) * (k.running ? 0.85 + 0.15 * Math.sin(time * 9) : 1);
    vA.set(0, 7.5, 5).applyMatrix4(k.wrap.matrixWorld);
    l.position.copy(vA);
  }
  /* ---------- il cantiere: due operai che montano o smontano la giostra dell'altro (vale per ogni giostra) ----------
     Vanno dove c'e' il lavoro (crowd.asm del montaggio, coordinate della giostra), guardano il pezzo e ci lavorano con le mani. */
  function crew(k, dt, time) {
    const cw = k.K.crowd && k.K.crowd.asm,
      w = k.wrap;
    if (!k.crew)
      k.crew = [0, 1].map((i) =>
        mk(6, {
          st: "operaio",
          shirt: new THREE.Color(i ? 0xf07a1a : 0x17181c),
          pants: new THREE.Color(0x20242c),
          s: 1.0 + i * 0.02,
          sp: 1.7,
          phone: false,
          look: [i, 0],
          x: cw ? cw.x + i * 1.4 : -6 + i * 1.4,
          z: cw ? cw.z + i * 0.5 : 14,
          y: 0,
          fy: 0,
        }),
      );
    curK = null; // (a giostra non montata si sta per terra: il pavimento della giostra montata non c'e' ancora)
    w.updateWorldMatrix(true, false);
    eu.setFromRotationMatrix(mW.extractRotation(w.matrixWorld), "YXZ");
    S_yaw = eu.y;
    k.crew.forEach((a, i) => {
      if (cw) {
        // il primo al pezzo, il secondo poco piu' in la' che aiuta
        const tx = cw.x + (i ? -1.5 : 0),
          tz = cw.z + (i ? 0.7 : 0),
          lx = cw.lx !== undefined ? cw.lx : cw.x - 1.2,
          lz = cw.lz !== undefined ? cw.lz : cw.z - 0.8;
        const far = Math.hypot(tx - a.x, tz - a.z);
        if (far > 40) Object.assign(a, { x: tx, z: tz, path: [] });
        else if (far > 0.35 && (!a.path.length || Math.hypot(a.path[a.path.length - 1].x - tx, a.path[a.path.length - 1].z - tz) > 0.6)) a.path = [{ x: tx, z: tz, y: 0 }];
        if (walk(a, dt)) {
          face(a, lx, lz, dt);
          // al lavoro: mani avanti, a colpi (avvita, tira, spinge)
          if (cw.act) a.reach = Math.max(a.reach, 0.55 + 0.45 * Math.abs(Math.sin(time * (2.2 + i * 0.7) + i)));
        }
      } else walk(a, dt);
      a.reach = Math.max(0, a.reach - dt * 0.8);
      a.y += (0 - a.y) * Math.min(1, dt * 8);
      drawAt(k, a, a.x, a.y + poseWalk(a, dt, time), a.z, a.ang);
    });
  }
  const act = new Set();
  /* kits: giostre montate in piazza senza giocatore; o = { open, flow, night, shut(k) }; build: giostre in montaggio o smontaggio.
     shut(k): quella giostra ha chiuso la serata (nessuno per mezz'ora): per lei e' come fuori orario */
  const oK = {};
  L.update = (dt, time, kits, o, build = []) => {
    people.begin();
    act.clear();
    let gi = 0;
    for (const k of kits) {
      if (!k.life) k.life = setup(k);
      if (!k.life) continue;
      act.add(k);
      Object.assign(oK, o);
      oK.open = o.open && !(o.shut && o.shut(k));
      // dove sono io (giocatore) nelle coordinate di questa giostra (cancelletto dell'uscita)
      if (o.me) {
        k.wrap.updateWorldMatrix(true, false);
        k.meLocal = k.wrap.worldToLocal((k.meL || (k.meL = new THREE.Vector3())).copy(o.me));
      } else k.meLocal = null;
      booth(k, dt, oK.open);
      step(k.life, k, dt, time, oK);
      draw(k.life, k, dt, time, oK);
      light(k, gi++, dt, time, oK);
    }
    for (const k of build) {
      act.add(k);
      crew(k, dt, time);
    }
    for (; gi < glow.length; gi++) glow[gi].visible = false;
    // giostre non piu' in piazza (smontate, lontane): si ricomincia da capo la prossima volta
    for (const k of L.known || [])
      if (!act.has(k)) {
        k.life = null;
        k.holdStart = false;
        k.crew = null;
      }
    L.known = [...act];
    people.end();
  };
  L.count = () => (L.known || []).reduce((n, k) => n + (k.life ? k.life.agents.length + k.life.seated.size + 4 : 0), 0);
  return L;
}
