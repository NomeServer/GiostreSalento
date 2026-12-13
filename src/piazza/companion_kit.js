import * as THREE from "three";
import { clamp } from "../engine/util.js";
import { buildRemoteKit, saveL, restoreL } from "../engine/mirror.js";
import { SITE } from "../engine/site.js";
import { PROGRAMS } from "../engine/lightsfx.js";
import { pose } from "../engine/vehicles.js";
import { freezePacked, watchPacked, meltPacked, freezeMounted, mergeFrozen } from "../engine/freeze.js";
import { kitCassa } from "./kitcassa.js";

/* ===== LE GIOSTRE DEL FRATELLO IN PIAZZA, VERE =====
   Stesso modello e STESSO montaggio/smontaggio della giostra giocabile: gli operai automatici fanno ogni passo con le sue animazioni
   (camion, pezzi, gondole, pedane...), al passo con l'orologio della piazza; se il gioco va avanti veloce i passi si completano subito.
   Poi fa i giri da solo con luci, gente e musica. id = 'crazy' | 'freestyle' (e le prossime giostre: basta che abbiano il kit in mirror.js). */
const PLAY = { playing: true };
const plateRpm = (v) => v * (1.709 - 0.048 * v),
  crossRpm = (v) => v * (3.6 - 0.06 * v);
export function buildCompanionKit(id, scene, env) {
  // il montaggio dell'altro non deve toccare il mio cantiere (SITE) ne' le mie luci (L)
  const iso = (fn) => {
    const sS = {
        on: SITE.on,
        done: new Set(SITE.done),
        floor: SITE.floor,
        ground: SITE.ground,
      },
      sL = saveL();
    try {
      return fn();
    } finally {
      Object.assign(SITE, sS);
      restoreL(sL);
    }
  };
  const K = iso(() => buildRemoteKit(id, scene, env)),
    A = K.asm,
    CD = id === "crazy";
  A.noSave = true; // il montaggio automatico dell'altro non scrive il salvataggio del montaggio della giostra giocabile
  const wrap = new THREE.Group();
  wrap.visible = false;
  scene.add(wrap);
  for (const r of K.roots) wrap.add(r);
  const C = {
    K,
    wrap,
    kind: id,
    p: 1,
    want: "mounted",
    st: "mounted",
    running: false,
    mounted: true,
    root: CD ? K.ride.group : K.F.root,
    seats: CD ? K.ride.seats.length : K.F.seats.length,
    seatM: K.seatM,
    camera: null,
    phase: "",
  };
  // la cassa: quadro, console e schermi veri e usabili (motore comune, kitcassa.js)
  kitCassa(C, K, iso, CD);
  // giostra chiusa in viaggio: congelata (freeze.js); appena torna in piazza si scongela
  const melt = () => {
    if (!C.fz) return;
    meltPacked(wrap, C.fz);
    for (const [r, z] of C.fzOut || []) meltPacked(r, z);
    C.fz = C.fzOut = null;
  };
  // giostra montata: congelata e guscio unito (freeze.js freezeMounted/mergeFrozen, stesso cane da guardia del viaggio).
  // keep = le parti che la giostra muove da sola; quelle che nessuno ha detto le trova il cane da guardia.
  // Il Crazy compagno non si congela ancora (non c'e' in MOVERS).
  const MOVERS = {
    // braccio, piatto, maniglioni
    frysbee: () => {
      const F = K.F;
      return [F.pend, F.disc, ...F.gond.flatMap((q) => q.bars)];
    },
    // braccio, giostrina in cima, gondole (rotazione libera) e loro barre, i due cancelletti
    freestyle: () => {
      const F = K.F;
      return [F.arm, F.gir, ...F.gond.flatMap((q) => [q.rot, ...(q.bars || [])]), F.gate, F.gate2];
    },
    // i due bracci, pignoni, motore, barre e cappottine delle gondole
    kamikaze: () => {
      const F = K.F;
      return [...F.arms.map((a) => a.g), ...F.pins.map((p) => p.g), F.motSpin, ...F.gond.flatMap((q) => [...(q.bars || []), ...(q.hoods || [])])];
    },
  };
  // pezzi da lasciare a se' (come l'unione della giostra giocabile in main.js): comandi e simili
  const SKIP = (o) => !!(o.userData.ctl || o.userData.remote || o.userData.mergeSkip || (o.parent && o.parent.userData.pedBake));
  let fzMT = 0;
  const meltM = () => {
    fzMT = 0;
    if (!C.fzM) return;
    meltPacked(wrap, C.fzM);
    C.fzM = null;
  };
  C.fzM = null;
  C.noFreezeM = false; // (per le misure: true = giostra montata senza congelamento ne' guscio)
  const mountedFreeze = (dt) => {
    if (C.noFreezeM || !MOVERS[C.kind] || C.st !== "mounted" || C.want !== "mounted") return meltM();
    if (!C.fzM) {
      if ((fzMT += dt) < 2) return; // montaggio appena finito: si lascia assestare
      C.fzM = freezeMounted(wrap, MOVERS[C.kind]());
      C.fzM.mergeT = 3;
      return;
    }
    watchPacked(C.fzM);
    if (C.fzM.mergeT > 0 && (C.fzM.mergeT -= dt) <= 0) mergeFrozen(C.fzM, SKIP);
  };
  C.meltM = meltM;
  C.attach = (g) => {
    melt();
    if (wrap.parent !== g) {
      g.add(wrap);
      C.p = -1;
    }
    wrap.visible = true;
  };
  C.detach = () => {
    meltM();
    if (wrap.parent !== scene) scene.add(wrap);
    wrap.visible = false;
  };
  const list = (mode) =>
    (mode === "monta" ? A.mount : A.dism).flatMap((f) => f.list);
  // avanzamento voluto (0 = chiusa sul rimorchio, 1 = montata); se scende si sta smontando
  C.setProg = (p) => {
    p = clamp(p);
    if (p < 1) meltM(); // si torna a montare o si smonta: tutto scongelato prima che gli operai tocchino i pezzi
    const last = C.p;
    C.p = p;
    if (last < 0) {
      C.want = p >= 1 ? "mounted" : p <= 0 ? "packed" : "monta";
      return;
    }
    if (p >= 1) C.want = "mounted";
    else if (p <= 0) C.want = "packed";
    else if (p < last - 1e-6 || (C.want === "smonta" && p <= last))
      C.want = "smonta";
    else if (p > last + 1e-6 || C.want !== "smonta")
      C.want = C.want === "smonta" ? "smonta" : "monta";
  };
  function sync(dt, time) {
    let w = C.want;
    // l'orologio dice gia' montata (o chiusa) ma gli operai stanno ancora lavorando: finiscono i passi che mancano, con
    // l'animazione, senza saltarne; si salta solo se manca piu' di meta' del lavoro (salto grande di tempo, riposo)
    if ((w === "mounted" && C.st === "monta") || (w === "packed" && C.st === "smonta")) {
      const L = list(C.st),
        left = L.filter((a) => !a.ok).length;
      if (left > 0 && left <= L.length * 0.5 && A.on) {
        w = C.st;
        C.p = C.st === "monta" ? 1 : 0;
      }
    }
    C.mounted = C.st === "mounted";
    if (C.kind === "freestyle" && (w !== "packed" || (wrap.parent && wrap.parent !== scene))) {
      rig2Home(); // in piazza: secondo rimorchio dietro la pedana (anche con la giostra ancora chiusa), cassa giu' dal carrello
      if (w !== "packed") A.tow = false;
    }
    if (w === "mounted") {
      if (C.st !== "mounted") {
        iso(() => {
          if (A.on && A.mode === "monta")
            A.netApply({ mode: "monta", ok: list("monta").map((a) => a.id) });
          A.unpack();
          if (A.hideMarks) A.hideMarks();
        });
        C.st = "mounted";
      }
      return;
    }
    if (w === "packed") {
      if (C.st !== "packed") {
        iso(() => {
          if (A.on && A.mode === "smonta")
            A.netApply({ mode: "smonta", ok: list("smonta").map((a) => a.id) });
          A.pack();
        });
        C.st = "packed";
      }
      return;
    }
    if (C.st !== w) {
      iso(() => {
        if (w === "monta" && C.st === "mounted") A.pack();
        A.start(false, w, { keepT: true });
        A.auto = true;
      });
      C.st = w;
    }
    const L = list(w),
      done = L.filter((a) => a.ok).length,
      k = Math.floor((w === "monta" ? C.p : 1 - C.p) * L.length);
    // indietro rispetto all'orologio della piazza: gli operai lavorano piu' svelti (piu' passi di montaggio per fotogramma),
    // ma ogni lavoro si fa e si vede (contrappeso, gondole...). Si salta solo dopo un salto grande di tempo (riposo).
    const behind = k - done;
    iso(() => {
      if (behind > L.length * 0.5)
        A.netApply({ mode: w, ok: L.slice(0, k - 4).map((a) => a.id) });
      A.auto = done <= k || C.p >= 1 || C.p <= 0;
      const n = behind > 1 ? Math.min(10, 1 + behind) : 1;
      for (let i = 0; i < n; i++) A.update(dt, time + i * dt, {});
    });
    const cur = L.find((a) => !a.ok);
    C.phase = cur ? cur.t || cur.name || "" : "";
  }
  // in viaggio e al deposito: la giostra vera chiusa sul suo semirimorchio, lo Scania vero davanti; segue il camion del convoglio (T) e il suo rimorchio (o)
  C.travel = (T, o, vis) => {
    if (wrap.parent !== scene) return false;
    meltM();
    wrap.visible = vis;
    if (!vis) return true;
    if (C.kind === "freestyle" && K.F && K.F.rig2 && !R2.on)
      K.F.rig2.visible = false; // (sta nel posto suo al deposito)
    if (C.st !== "packed") {
      iso(() => {
        A.pack();
      });
      C.st = C.want = "packed";
      C.p = 0;
      C.mounted = false;
    }
    const f = C.fleet || (C.fleet = A.fleet());
    Object.assign(f.T, {
      x: T.x,
      z: T.z,
      psi: T.psi,
      th: T.th,
      st: T.st || 0,
      v: T.v || 0,
      y: T.y || 0,
      pit: T.pit || 0,
      rol: T.rol || 0,
    });
    f.T.g.visible = true;
    pose(f.T);
    // il rimorchio vero dietro al trattore: la ralla del Free Style sta alla sua distanza (non a quella del vecchio modello)
    let ox = o.x,
      oz = o.z;
    if (C.kind === "freestyle" && f.K) {
      ox = T.x + f.K * Math.sin(o.th);
      oz = T.z + f.K * Math.cos(o.th);
      A.tow = true; // la cassa viaggia sul suo carrello agganciato dietro (il secondo rimorchio del Free Style)
    }
    Object.assign(f.rig, {
      x: ox,
      z: oz,
      th: o.th,
      pit: o.pit || 0,
      rol: o.rol || 0,
      y: o.y || 0,
    });
    f.rigPose();
    if (f.T2) f.T2.g.visible = false;
    if (f.W) f.W.g.visible = false;
    // i pezzi sciolti viaggiano chiusi nel rimorchio bianco: non si lasciano in giro; il piatto si ripiega come sul camion vero
    for (const a of C.pcs ||
      (C.pcs = A.mount
        .flatMap((q) => q.list)
        .filter((q) => q.kind === "piece" && q.o)))
      a.o.visible = false;
    if (K.booth && K.booth.group && C.kind === "crazy")
      K.booth.group.visible = false; // (Kamikaze: cassa sul collo d'oca; Free Style: sul carrello)
    if (CD)
      iso(() => {
        K.ride.update(1 / 60, performance.now() / 1000);
        if (K.ride.instLocal) K.ride.instLocal();
      });
    if (C.st === "packed") {
      if (!C.fz) {
        const mv = (T) => (T ? [T.g, ...(T.front || [])] : []);
        C.fz = freezePacked(wrap, [...mv(f.T), ...mv(f.T2), f.W && f.W.g, K.F && K.F.rig2]);
        C.fzOut = new Map();
        if (typeof window !== "undefined" && window.__fzLog) window.__fzLog(C.kind, wrap, C.fz);
      } else {
        watchPacked(C.fz);
        for (const [, z] of C.fzOut) watchPacked(z, 100);
      }
      // pezzi della giostra finiti fuori dal contenitore (cassa e secondo rimorchio al deposito): rigidi anche loro
      if ((C.fzT = (C.fzT || 0) - 1) < 0) {
        C.fzT = 30;
        for (const r of [...K.roots, ...C.fz.parked.map((q) => q[0])]) {
          let p = r.parent;
          while (p && p !== wrap) p = p.parent;
          if (r.parent && !p && !C.fzOut.has(r)) C.fzOut.set(r, freezePacked(r, [r], false));
        }
      }
    }
    return true;
  };
  // il secondo mezzo della giostra (se ce l'ha), parcheggiato al deposito nel suo posto: Crazy Dance = Scania rosso col
  // rimorchio bianco, Free Style = furgone dei pezzi della pedana; il Kamikaze non ne ha. spot = { x, z, psi, y } (scena)
  // Free Style: il secondo rimorchio vero (Scania rosso, collo d'oca col gruppo, gondole e cassone) sta nella giostra dietro
  // la pedana; al deposito si stacca e si parcheggia nel suo posto, a giostra montata torna al suo posto in piazza
  const R2 = { q: new THREE.Quaternion(), c: null, on: false },
    rq = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      -Math.PI / 2,
    );
  // il secondo rimorchio torna al suo posto dietro la pedana, e si vede (prima restava nascosto se per strada era sparito)
  const rig2Home = () => {
    const g = K.F && K.F.rig2;
    if (!g) return;
    g.visible = true;
    if (!R2.on) return;
    if (R2.home) R2.home.add(g);
    g.position.set(0, 0, 0);
    g.quaternion.identity();
    R2.on = false;
  };
  C.rig2Park = (spot) => {
    const g = K.F && K.F.rig2;
    if (!g) return;
    if (!spot) {
      if (R2.on) g.visible = false;
      return;
    }
    if (!R2.on) {
      melt();
      R2.home = g.parent || R2.home;
      scene.add(g);
      R2.on = true;
    }
    if (!R2.c) {
      // il centro del secondo rimorchio nelle sue coordinate
      g.position.set(0, 0, 0);
      g.quaternion.identity();
      g.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g);
      R2.c = b.getCenter(new THREE.Vector3());
      R2.c.y = 0;
    }
    g.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), spot.psi)
      .multiply(rq);
    const c = R2.c.clone().applyQuaternion(g.quaternion);
    g.position.set(spot.x - c.x, spot.y || 0, spot.z - c.z);
    g.visible = true;
  };
  // spot.road: per strada dietro al convoglio; il camion sta in (x, z, psi) e il rimorchio bianco in spot.w = { x, z, th }
  C.second = (spot, vis, spot2) => {
    if (C.kind === "freestyle") C.rig2Park(vis ? spot2 : null);
    let parts = null;
    if (C.kind === "crazy" || C.kind === "frysbee") {
      // Crazy Dance: Scania rosso col rimorchio bianco; Frysbee: Scania bianco col secondo rimorchio carico
      const f = C.fleet || (C.fleet = A.fleet());
      if (f && f.T2) parts = { T2: f.T2, W: f.W, K2: f.K2 };
    } else if (C.kind === "freestyle" && K.F && K.F.van)
      parts = { T2: K.F.van };
    if (!parts) return false;
    const all = [parts.T2, parts.W].filter(Boolean);
    if (!vis || !spot) {
      if (C.secOn) {
        for (const v of all) {
          v.g.visible = false;
          if (v.home0) v.home0.add(v.g);
          // torna com'era nella giostra (non con le coordinate del parcheggio del deposito)
          if (v.save0) {
            Object.assign(v, v.save0.st);
            v.g.position.copy(v.save0.p);
            v.g.quaternion.copy(v.save0.q);
            if (v.poseL) v.poseL();
            else if ("psi" in v.save0.st) pose(v);
            v.g.position.copy(v.save0.p);
            v.g.quaternion.copy(v.save0.q);
          }
        }
        C.secOn = false;
      }
      return true;
    }
    for (const v of all)
      if (v.g.parent !== scene) {
        v.home0 = v.g.parent;
        const st = {};
        for (const k of ["x", "z", "psi", "th", "y", "pit", "rol", "v", "st"])
          if (k in v) st[k] = v[k];
        v.save0 = { st, p: v.g.position.clone(), q: v.g.quaternion.clone() };
        scene.add(v.g);
      }
    const T2 = parts.T2,
      c = Math.cos(spot.psi),
      s = Math.sin(spot.psi),
      y = spot.y || 0,
      rd = !!spot.road;
    Object.assign(T2, {
      x: rd ? spot.x : spot.x - s * 2.6,
      z: rd ? spot.z : spot.z - c * 2.6,
      psi: spot.psi,
      th: spot.psi,
      v: rd ? spot.v || 0 : 0,
      st: 0,
      y,
      pit: 0,
      rol: 0,
    });
    T2.g.visible = true;
    if (T2.poseL) T2.poseL();
    else pose(T2);
    if (parts.W) {
      parts.W.g.visible = true;
      if (rd && spot.w) {
        parts.W.g.position.set(spot.w.x, spot.w.y || y, spot.w.z);
        parts.W.g.rotation.set(0, spot.w.th + Math.PI, 0);
      } else {
        const k2 = parts.K2 || 4.9;
        parts.W.g.position.set(T2.x + k2 * s, y, T2.z + k2 * c);
        parts.W.g.rotation.set(0, spot.psi + Math.PI, 0);
      }
    }
    C.secOn = true;
    return true;
  };
  // giri in automatico: pausa per far salire, giro, frenata
  let ph = "idle",
    t = 3,
    dir = 1,
    vP = 6,
    vS = 5,
    idle = 4,
    tt = 0;
  // spegne luci, motori e insegne della giostra del compagno (vale per ogni giostra: Crazy, Free Style, Kamikaze...)
  C.allOff = (dt, time) => {
    ph = "idle";
    C.vP = C.vS = 0;
    iso(() => {
      if (CD) {
        const st = K.ride.state;
        Object.assign(st, { mains: false, power: false, motors: false, luci: false, whites: false, auto: false, fumo: false, refP: 0, refS: 0 });
        // (le luci si spengono in dissolvenza: qualche passo di seguito per arrivare a zero)
        if (K.fx && C.camera) for (let i = 0; i < 30; i++) K.fx.update(0.1, time + i * 0.1, st, C.camera);
      } else {
        const F = K.F,
          st = F.st;
        st.power = false;
        st.auto = 0;
        const X = K.fx;
        if (X && X.update) {
          X.running = false;
          for (let i = 0; i < 30; i++)
            X.update(0.1, time + i * 0.1, { mains: false, luci: false, funled: false, screenReady: false, whites: false });
        } else if (F.lit) F.lit(time, false, false, false, PROGRAMS[0], null, 0);
      }
      // e le luci vere rimaste (fari): a zero
      for (const r of K.roots)
        r.traverse((o) => {
          if (o.isLight) o.intensity = 0;
        });
    });
  };
  /* Frysbee e Kamikaze come giostre degli ALTRI (piazza, da solo e in due): luci spente e mai aggiornate (decisione
     2026-12-13, per alleggerire). Restano normali quando sono la giostra del giocatore (non passano da qui). */
  const SENZA_LUCI = C.kind === "frysbee" || C.kind === "kamikaze";
  C.update = (dt, time, night, open) => {
    melt();
    if (
      !wrap.visible ||
      (wrap.parent && wrap.parent !== scene && !wrap.parent.visible)
    )
      return;
    sync(dt, time);
    mountedFreeze(dt);
    C.open = open && C.st === "mounted";
    C.night = night;
    // il quadro: in automatico segue l'operaio, a mano comanda (C.man)
    const man = C.st === "mounted" && C.cassaPre(dt, open, night);
    // la cassa: stessa animazione della giostra giocabile (porta, serrande, console, piatti, lancette...)
    const B = K.booth;
    if (B && B.animate && C.st === "mounted")
      try {
        iso(() => B.animate(dt, CD ? K.ride.state : K.F.st, C.playing() ? PLAY : null));
      } catch (e) {
        /* (una cassa che non sa animarsi da sola resta ferma) */
      }
    // motore del piatto: da smontato abbassato al primo foro e incassato nel rimorchio, da montato rialzato al secondo foro col pistoncino (come la giostra giocabile)
    {
      const S = K.S;
      if (S && S.motArm) {
        const up = C.st === "mounted" ? 1 : 0,
          t = up ? -0.12 : 0,
          y = 0.92 + 0.28 * up,
          f = Math.min(1, dt * 1.2);
        S.motArm.rotation.z += (t - S.motArm.rotation.z) * f;
        S.motArm.position.y += (y - S.motArm.position.y) * f;
        if (S.motRod)
          S.motRod.scale.y = Math.max(0.05, S.motArm.position.y - 0.7);
      }
    }
    if (C.st !== "mounted") {
      C.running = false;
      // smontata, in viaggio o durante il montaggio: tutto spento (le luci restavano come nella piazza di prima)
      if (!C.dark) {
        C.dark = true;
        C.allOff(dt, time);
      }
      return;
    }
    C.dark = false;
    if (CD && man) {
      // guidata a mano dal giocatore (kitcassa.js ha gia' messo nel suo stato quello che dice il quadro)
      const st = K.ride.state;
      C.running = Math.abs(st.wp || 0) > 0.03 || Math.abs(st.ws || 0) > 0.05;
      ph = "idle";
      t = 6;
      iso(() => {
        K.ride.update(dt, time);
        if (K.ride.instLocal) K.ride.instLocal();
        if (K.fx && C.camera) K.fx.update(dt, time, st, C.camera);
      });
    } else if (CD) {
      const st = K.ride.state;
      if (open) {
        t -= dt;
        if (ph === "idle" && t < 0 && !C.holdStart) {
          ph = "run";
          t = 40 + Math.random() * 20;
          dir = Math.random() < 0.5 ? 1 : -1;
          vP = 5 + Math.random() * 3.5;
          vS = 4 + Math.random() * 4;
        } else if (ph === "run" && t < 0) {
          ph = "stop";
          t = 9;
        } else if (ph === "stop" && t < 0) {
          ph = "idle";
          t = 7 + Math.random() * 7;
        }
      } else if (ph === "run") {
        ph = "stop";
        t = 9;
      }
      Object.assign(st, {
        mains: !!(open || night),
        power: !!open,
        motors: !!open,
        luci: !!(open || night),
        whites: !!(night && open),
        screenReady: true,
        hold: false,
        auto: false,
        fumo: false,
        dir,
      });
      st.refP = ph === "run" ? plateRpm(vP) : 0;
      st.refS =
        ph === "run" ? crossRpm(vS * (1 + 0.25 * Math.sin(time * 0.07))) : 0;
      st.brakeP = st.brakeS = ph !== "run";
      C.vP = ph === "run" ? vP : 0;
      C.vS = ph === "run" ? vS : 0;
      C.running = ph === "run" || (ph === "stop" && t > 3);
      iso(() => {
        K.ride.update(dt, time);
        if (K.ride.instLocal) K.ride.instLocal();
        if (K.fx && C.camera) K.fx.update(dt, time, st, C.camera);
      });
    } else {
      const F = K.F,
        st = F.st;
      tt += dt;
      if (man) {
        F.ready = true;
        F.hold = false;
        idle = 8;
      } else if (open) {
        st.power = true;
        F.ready = true;
        F.hold = false;
        if (!st.auto && !C.holdStart && (idle -= dt) < 0) {
          F.gond.forEach((q) => {
            q.open = 0;
          });
          F.start();
          idle = 6 + Math.random() * 10;
        }
      } else if (!st.auto) st.power = false;
      C.running = !!(st.auto || Math.abs(st.w) > 0.05);
      if (SENZA_LUCI) {
        if (!C.luciSpente) {
          C.luciSpente = true;
          C.allOff(dt, time);
        }
        iso(() => F.update(dt, time));
        return;
      }
      iso(() => {
        F.update(dt, time);
        // luci vere della giostra (stesso motore Fun-Led della giostra giocabile: programmi che cambiano, cassa, insegne)
        const X = K.fx;
        if (X && X.update) {
          if (!C.fxMan) {
            X.running = !!(open && st.power);
            X.auto = true;
          }
          X.update(dt, time, {
            mains: !!(open || night),
            luci: !!(open || night),
            funled: true,
            screenReady: true,
            whites: !!(night && open),
          });
        } else
          F.lit(
            time,
            open && st.power,
            night && open,
            open && st.power,
            PROGRAMS[Math.floor(tt / 40) % PROGRAMS.length],
            null,
            0,
          );
      });
    }
  };
  return C;
}
