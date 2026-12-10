import * as THREE from "three";
import { store, salvaPresto } from "../../engine/profile.js";
import { V, clamp, smooth } from "../../engine/util.js";
import { buildScania } from "../../engine/fleet.js";
import { FR_STEPS, frState } from "./fr_steps.js";

/* ===== MONTAGGIO E SMONTAGGIO DEL FRYSBEE =====
   I 21 passi detti dal giostraio (fr_steps.js), lo smontaggio li fa al contrario. Ogni passo ha i suoi lavori: si va al
   segno giallo e si preme F (o si tiene premuto F per i lavori lunghi), N = lo fanno gli operai, B = salta il passo.
   Stato del modello: F.setAsm([k1..k21]) con k da 0 (smontato / in trasporto) a 1 (montato).
   Stessa interfaccia del montaggio del Kamikaze (main.js: start, abort, update, key, stat, tip, canResume, fleet, hideMarks). */
const SAVE0 = "frAsm1";
export function buildFrAssembly(scene, { F, booth, crowd, audio, me, put, toast }) {
  const A = {
    on: false,
    mode: "monta",
    ph: 0,
    busy: null,
    auto: false,
    packed: false,
    eng: 0,
    phases: [],
  };
  const NS = FR_STEPS.length,
    K = Array(NS).fill(1),
    v1 = V(0, 0, 0);
  const job = (step, n, j, text, p, dur, o = {}) => ({
    id: `s${step}.${j}`,
    kind: "op",
    step,
    n,
    j,
    text,
    t: text,
    p,
    dur,
    r: o.r || 1.8,
    hold: !!o.hold,
    level: !!o.level,
    y: o.y, // lavoro in alto (si sale sulla scala del braccio)
    ok: false,
  });
  const steps = FR_STEPS.map((S, i) => S.jobs.map((q, j) => job(i, S.jobs.length, j, q[0], () => V(q[1], 0, q[2]), q[3] || 3, q[4] || {})));
  const MOUNT = steps.map((list, i) => ({ name: FR_STEPS[i].name, list }));
  // smontaggio: stessi passi al contrario, ogni lavoro torna indietro
  const DISM = MOUNT.slice()
    .reverse()
    .map((f) => ({
      name: "Smonta: " + f.name.charAt(0).toLowerCase() + f.name.slice(1),
      list: f.list
        .slice()
        .reverse()
        .map((a) => ({ ...a, id: "-" + a.id, inv: true, ok: false })),
    }));
  // ---------- segni a terra ----------
  const marks = new THREE.Group();
  scene.add(marks);
  const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22),
      new THREE.MeshBasicMaterial({ color: 0xffd23c }),
    ),
    ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffd23c,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
      }),
    );
  ring.rotation.x = -Math.PI / 2;
  marks.add(gem, ring);
  marks.visible = false;
  A.hideMarks = () => (marks.visible = false);
  // ---------- stato ----------
  // la cassa: sul secondo rimorchio (nascosta) -> scaricata a terra davanti (passo 2) -> al suo posto (passo 18)
  const BT = V(9.6, 0.12, 15.6);
  const apply = () => {
    F.setAsm(K);
    if (booth && booth.group) {
      if (!A.bPos) A.bPos = booth.group.position.clone();
      const down = K[1] >= 0.5,
        fin = K[17] >= 0.5;
      booth.group.visible = down;
      const p = fin ? A.bPos : BT;
      booth.group.position.copy(p);
      booth.base.position.copy(p);
      booth.base.visible = fin;
      if (booth.legs) {
        booth.legs.visible = fin;
        booth.legs.scale.y = 1;
        booth.legs.position.set(0, 0, 0);
      }
      if (booth.chalFold) booth.chalFold(fin ? 0 : 1);
    }
  };
  const setAll = (v) => {
    K.fill(v);
    apply();
  };
  const current = () => {
    const f = A.phases[A.ph];
    return f ? f.list.find((a) => !a.ok) : null;
  };
  // applica il lavoro a (k da 0 a 1 = quanto e' fatto)
  const fx = (a, k) => {
    if (a.step === NS - 1 && !a.inv) F.gond.forEach((q) => (q.open = 0)); // al collaudo i maniglioni sono chiusi in automatico
    const v = (a.j + (a.inv ? 1 - k : k)) / a.n;
    K[a.step] = a.inv ? Math.min(K[a.step], v) : Math.max(K[a.step], v);
    apply();
  };
  function complete(a, quick) {
    fx(a, 1);
    a.ok = true;
    if (!quick) {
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
        `Passo ${A.ph + 1} di ${A.phases.length}: ${A.phases[A.ph].name}`,
        4.5,
      );
    if (A.ph >= A.phases.length) {
      const m = A.mode;
      if (m === "smonta") {
        A.packed = true;
        try {
          if (!A.noSave) store.removeItem(SAVE0);
        } catch (e) {
          /* niente */
        }
        stopAll(false, true);
        if (A.finishedJ && A.finishedJ(m)) return; // nel viaggio: tutto agganciato, si riparte
      } else {
        stopAll(true);
        if (A.finishedJ) A.finishedJ(m); // nel viaggio: giostra montata in piazza
      }
      if (A.finished) A.finished(m);
    }
  }
  const save = () => {
    if (A.noSave) return; // (giostra della compagnia: non tocca il salvataggio del mio montaggio)
    try {
      store.setItem(
        SAVE0,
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
  A.canResume = () => {
    try {
      return (
        (JSON.parse(store.getItem(SAVE0) || "{}").ok || []).length > 0
      );
    } catch (e) {
      return false;
    }
  };
  A.start = (resume, mode) => {
    let saved = null;
    if (resume)
      try {
        saved = JSON.parse(store.getItem(SAVE0) || "null");
      } catch (e) {
        saved = null;
      }
    A.mode = saved ? saved.mode : mode || "monta";
    A.phases = A.mode === "smonta" ? DISM : MOUNT;
    if (A.home) {
      F.root.position.copy(A.home.p);
      F.root.quaternion.copy(A.home.q);
      if (booth && A.home.bq) booth.group.quaternion.copy(A.home.bq);
    }
    for (const f of [...MOUNT, ...DISM]) for (const a of f.list) a.ok = false;
    A.ph = 0;
    A.busy = null;
    A.auto = false;
    A.on = true;
    A.packed = false;
    setAll(A.mode === "smonta" ? 1 : 0);
    if (saved)
      for (const f of A.phases)
        for (const a of f.list) if (saved.ok.includes(a.id)) complete(a, true);
    settle();
    if (!A.on) return;
    save();
    // via la gente: restano gli operai
    crowd.hidden = false;
    crowd.asm = { x: -4, z: 13, act: 0 };
    if (!A.stash)
      A.stash = crowd.agents.filter((a) => !crowd.workers.includes(a));
    crowd.agents.splice(0, crowd.agents.length, ...crowd.workers);
    F.gond.forEach((q) => (q.open = 1));
    put(-6, 0, 17, 0.25, -0.05);
    toast(
      `${A.mode === "smonta" ? "Smontaggio" : "Montaggio"} del Frysbee: segui il segno giallo. F = fai, N = lo fanno gli operai${A.career ? "" : ", B = salta il passo"}`,
      7,
    );
  };
  function stopAll(done, packed) {
    A.on = false;
    if (A.lv) {
      F.root.rotation.set(0, F.root.rotation.y, 0);
      A.lv = null;
    }
    A.busy = null;
    marks.visible = false;
    crowd.asm = null;
    if (A.stash) {
      crowd.agents.push(...A.stash);
      A.stash = null;
    }
    if (!packed) setAll(1);
    if (booth && A.bPos && !packed) {
      booth.group.visible = booth.base.visible = true;
      if (booth.legs) booth.legs.visible = true;
      booth.group.position.copy(A.bPos);
      booth.base.position.copy(A.bPos);
    }
    if (crowd.place) crowd.place();
    if (done && !A.noSave)
      try {
        store.removeItem(SAVE0);
      } catch (e) {
        /* niente */
      }
  }
  A.abort = () => {
    if (!A.on) return;
    save();
    stopAll(false);
  };
  const target = () => {
    const a = current();
    if (!a || A.busy) return null;
    const p = v1.copy(a.p()),
      d = Math.hypot(p.x - me.x, p.z - me.z);
    return { a, p, d, near: d < a.r && (a.y == null || me.y > a.y - 1) };
  };
  A.key = (c, down) => {
    if (!A.on) return false;
    if (c === "KeyF") {
      A.fd = down;
      if (!down) return true;
      const t = target();
      if (t && t.near) {
        if (t.a.level && !t.a.inv) startLevel(t.a);
        else A.busy = Object.assign(t.a, { k: 0 });
        return true;
      }
      return false;
    }
    if (A.lv && c.startsWith("Arrow")) {
      A.lv.keys[c] = down;
      return true;
    }
    if (!down) return ["KeyN", "KeyB"].includes(c);
    if (c === "KeyN") {
      A.auto = !A.auto;
      toast(A.auto ? "Lavorano gli operai" : "Lavori tu", 2.5);
      return true;
    }
    if (c === "KeyB") {
      if (A.career) {
        toast("Nel viaggio il montaggio si fa tutto, passo per passo: niente salti di fase", 3);
        return true;
      }
      A.busy = null;
      const f = A.phases[A.ph];
      if (f) {
        f.list.forEach((a) => !a.ok && complete(a, true));
        settle();
        if (A.on) save();
      }
      return true;
    }
    return false;
  };
  // livella: il rimorchio parte storto, coi martinetti (frecce) si porta la bolla al centro
  const startLevel = (a) => {
    A.lv = {
      a,
      pit: (Math.random() < 0.5 ? -1 : 1) * (0.015 + Math.random() * 0.02),
      rol: (Math.random() < 0.5 ? -1 : 1) * (0.012 + Math.random() * 0.02),
      keys: {},
      ok: 0,
    };
    A.busy = null;
  };
  const levelStep = (dt) => {
    const L = A.lv,
      sp = 0.012 * dt,
      K = L.keys;
    if (A.auto) {
      L.pit -= Math.sign(L.pit) * Math.min(Math.abs(L.pit), sp * 0.9);
      L.rol -= Math.sign(L.rol) * Math.min(Math.abs(L.rol), sp * 0.9);
    } else {
      L.pit += ((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0)) * sp;
      L.rol += ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * sp;
    }
    F.root.rotation.set(L.rol, F.root.rotation.y, L.pit);
    if (Math.abs(L.pit) < 0.0025 && Math.abs(L.rol) < 0.0025) {
      if ((L.ok += dt) > 0.6) {
        F.root.rotation.set(0, F.root.rotation.y, 0);
        A.lv = null;
        complete(L.a);
        toast("Attrazione a livello", 3);
      }
    } else L.ok = 0;
  };
  A.update = (dt, time) => {
    if (!A.on) return;
    if (A.lv) levelStep(dt);
    const c = current();
    if (
      A.auto &&
      !A.busy &&
      !A.lv &&
      c &&
      (A.wait = (A.wait || 0) + dt) > 0.4
    ) {
      A.wait = 0;
      if (c.level && !c.inv) startLevel(c);
      else A.busy = Object.assign(c, { k: 0 });
    }
    const b = A.busy;
    if (b) {
      const p = v1.copy(b.p()),
        near = Math.hypot(p.x - me.x, p.z - me.z) < b.r + 1.5 && (b.y == null || me.y > b.y - 1.5);
      if (A.auto) b.k += (dt / b.dur) * (1.3 + crowd.workers.length * 0.15);
      else if (b.hold) {
        if (A.fd && near) b.k += dt / b.dur;
      } else b.k += dt / b.dur;
      b.k = Math.min(1, b.k);
      fx(b, b.k);
      if (b.k >= 1) {
        A.busy = null;
        complete(b);
      }
      if (!A.on) return;
    }
    const t = A.lv ? null : target(),
      tp = t ? t.p : b ? b.p() : null;
    marks.visible = !!t;
    if (t) {
      const gy = t.a.y != null ? t.a.y + 1.5 : 0;
      gem.position.set(t.p.x, gy + 1.5 + Math.sin(time * 3) * 0.08, t.p.z);
      gem.rotation.y = time * 1.5;
      ring.position.set(t.p.x, gy + 0.04, t.p.z);
      ring.material.color.set(t.near ? 0x4dff8a : 0xffd23c);
      gem.material.color.copy(ring.material.color);
    }
    if (tp && crowd.asm)
      Object.assign(crowd.asm, {
        x: tp.x + 1.2,
        z: tp.z + 0.8,
        act: b ? 1 : 0,
      });
    A.eng = b && [6, 7, 8, 12].includes(b.step) ? 0.5 : 0;
  };
  A.tip = () => {
    if (!A.on) return "";
    if (A.lv)
      return A.auto
        ? "Gli operai stanno livellando"
        : "Frecce ↑ ↓ ← →: porta la bolla al centro";
    const t = target();
    if (A.busy) return A.busy.hold && !A.auto ? "Tieni premuto F" : "";
    if (!t) return "";
    return t.near ? (t.a.hold ? "Tieni premuto F: " : "F: ") + t.a.text : "";
  };
  A.stat = () => {
    if (!A.on) return null;
    const f = A.phases[A.ph];
    if (!f) return "";
    const n = f.list.filter((a) => a.ok).length,
      c = current();
    let h = `<b>${A.mode === "smonta" ? "Smontaggio" : "Montaggio"} ${A.ph + 1}/${A.phases.length} – ${f.name}</b><span><i>${n}/${f.list.length}</i></span>`;
    if (c) h += `<ul><li>▶ ${c.text}</li></ul>`;
    if (A.busy) h += `<ul><li>${Math.round(A.busy.k * 100)} %</li></ul>`;
    if (A.lv) {
      const bx = clamp(A.lv.rol / 0.04, -1, 1) * 46,
        by = clamp(A.lv.pit / 0.04, -1, 1) * 46;
      h += `<ul><li style="display:flex;gap:12px;align-items:center;margin-top:8px"><span style="position:relative;width:120px;height:120px;border-radius:50%;background:#9fc22a;border:3px solid #222;display:inline-block"><em style="position:absolute;left:44px;top:44px;width:26px;height:26px;border:2px solid #222;border-radius:50%"></em><em style="position:absolute;left:${47 + bx}px;top:${47 - by}px;width:20px;height:20px;background:#eaffb0;border-radius:50%;box-shadow:inset 0 0 4px #567"></em></span><span>avanti/dietro ${(A.lv.pit * 57.3).toFixed(1)}° · lato ${(A.lv.rol * 57.3).toFixed(1)}°</span></li></ul>`;
    }
    return (
      h +
      `<span>F fai · N operai ${A.auto ? "<i>al lavoro</i>" : "da soli"}${A.career ? "" : " · B salta il passo"}</span>`
    );
  };
  // in viaggio e al deposito: Scania vero agganciato al rimorchio vero, chiuso come da smontato (il secondo rimorchio con
  // la cassa, la pedana e il gruppo per ora non viaggia: compare in piazza). K = dal centro alla ralla, L = all'asse di mezzo.
  A.fleet = () => {
    if (A.fl) return A.fl;
    const T = buildScania(0xf1f1f1, true, "Frysbee", "FR 404 LE"),
      rig = { x: 0, z: 0, th: 0, pit: 0, rol: 0, y: 0 },
      E3 = new THREE.Euler(0, 0, 0, "YXZ"),
      qb = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2);
    (F.root.parent || scene).add(T.g);
    T.g.visible = false;
    A.home = {
      p: F.root.position.clone(),
      q: F.root.quaternion.clone(),
      bp: booth && booth.group.position.clone(),
      bq: booth && booth.group.quaternion.clone(),
    };
    let last = [];
    const rigPose = () => {
      if (A.on || !A.packed) {
        last = [];
        F.root.position.copy(A.home.p);
        F.root.quaternion.copy(A.home.q);
        return;
      }
      // ricalcolo forzato di tutto il modello solo se il rimorchio si e' davvero mosso (prima: a ogni fotogramma)
      const y = rig.y || 0,
        pit = rig.pit || 0,
        rol = rig.rol || 0;
      if (!(rig.x === last[0] && y === last[1] && rig.z === last[2] && rig.th === last[3] && pit === last[4] && rol === last[5])) {
        last = [rig.x, y, rig.z, rig.th, pit, rol];
        F.root.position.set(rig.x, y, rig.z);
        F.root.quaternion.setFromEuler(E3.set(pit, rig.th, rol)).multiply(qb);
        F.root.updateMatrix();
        F.root.updateMatrixWorld(true);
      }
      if (booth && booth.group) booth.group.visible = false;
    };
    // il secondo mezzo: Scania bianco col secondo rimorchio carico (cassa, 4 gruppi di sedili, pedana e gruppo elettrogeno).
    // Il rimorchio sta lungo x (testa a -x): girato di 90 gradi la ralla va a +z (K2) e l'asse di mezzo a -z (L2), come il rimorchio bianco
    const T2 = buildScania(0xf1f1f1, false, "Frysbee", "FR 405 LE");
    T2.g.visible = false;
    (F.root.parent || scene).add(T2.g);
    const Wd = { g: new THREE.Group(), open: () => {} };
    const mkT2 = (F.MF && F.MF.buildT2) || F.buildT2;
    if (mkT2) {
      const t2 = mkT2(Wd.g);
      t2.rotation.y = Math.PI / 2;
      t2.traverse((o) => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
    }
    Wd.g.visible = false;
    (F.root.parent || scene).add(Wd.g);
    const K0 = 8.22, // dal centro della giostra alla ralla
      LA = 7.77, // all'asse di mezzo del rimorchio
      H = Math.PI / 2;
    const PARK = [-4, -22];
    return (A.fl = {
      T,
      T2,
      W: Wd,
      rig,
      rigPose,
      sync: rigPose,
      legs: () => {},
      movePark: () => {},
      PARK,
      parkList: [
        [-4, -22],
        [10, -22],
        [-18, -20],
        [-28, -4],
        [26, -14],
      ],
      t2Home: { x: -1.5 - 5.4, z: 15.5, th: H }, // Scania del secondo rimorchio, col rimorchio dove sta nel modellino (davanti)
      t2Ride: 1, // fuori dal viaggio il secondo rimorchio e' quello del modellino (montaggio e piazza)
      K2: 5.4,
      L2: 4.9,
      LT: K0 + LA,
      K: K0,
      L: LA,
      names: {
        blu: "Scania bianco (Frysbee)",
        rosso: "Scania bianco (secondo rimorchio Frysbee)",
      },
      spec: {
        P: 331e3,
        m0: 7600,
        mT: 15000,
        F: 80e3,
        vmax: 25.2,
        tank: 500,
        idle: 3,
        kwh: 0.245,
        st: 0.8,
        fuel: "diesel",
        len: 9,
      },
      arrive: { x: -K0, z: 0, psi: H, th: H },
      hitch: { x: -K0, z: 0, psi: H, th: H },
      white: { x: -30, z: 30 },
      parkPsi: Math.PI / 2,
      spawn: [-11, 7, 0.6],
      shadowR: 34,
      shadowY: 16,
      parkAtStart: 1,
    });
  };
  // per la giostra automatica (companion_kit.js): stesse funzioni del montaggio del Free Style
  A.mount = MOUNT;
  A.dism = DISM;
  A.netApply = (o) => {
    if (!o || !A.on) return;
    if (o.mode && o.mode !== A.mode) A.start(false, o.mode);
    const ok = new Set(o.ok || []);
    for (const f of A.phases)
      for (const a of f.list) if (!a.ok && ok.has(a.id)) complete(a, true);
    settle();
  };
  A.pack = () => {
    A.on = false;
    A.busy = null;
    A.lv = null;
    F.root.rotation.set(0, F.root.rotation.y, 0);
    setAll(0);
    A.packed = true;
    marks.visible = false;
    if (crowd) {
      crowd.asm = null;
      crowd.hidden = true; // chiusa sul rimorchio: niente gente in piazza
    }
  };
  A.unpack = () => {
    A.on = false;
    A.busy = null;
    A.lv = null;
    F.root.rotation.set(0, F.root.rotation.y, 0);
    setAll(1);
    A.packed = false;
    if (crowd) crowd.hidden = false;
    // tornata dal viaggio: la giostra e la cassa di nuovo al loro posto, lo Scania via
    if (A.home) {
      F.root.position.copy(A.home.p);
      F.root.quaternion.copy(A.home.q);
      if (booth && A.home.bq) booth.group.quaternion.copy(A.home.bq);
      A.fl.T.g.visible = false;
    }
    if (booth && A.bPos) {
      booth.group.position.copy(A.bPos);
      booth.base.position.copy(A.bPos);
    }
    marks.visible = false;
  };
  return A;
}
