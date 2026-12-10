import * as THREE from "three";
import { store, salvaPresto } from "../../engine/profile.js";
import { V, clamp, smooth } from "../../engine/util.js";
import { KZ_CFG as C } from "./km_config.js";
import { buildScania } from "../../engine/fleet.js";
import {
  XF,
  XE,
  DY,
  LWY,
  SZ,
  PZF,
  PZR,
  TX0,
  GX,
  UX,
  UZ,
  BY,
} from "./kamikaze.js";

/* ===== MONTAGGIO E SMONTAGGIO DEL KAMIKAZE =====
   12 passi (KZ_CFG.steps), lo smontaggio li fa al contrario. Ogni passo ha i suoi lavori: si va al segno giallo e si preme F
   (o si tiene premuto F per i lavori lunghi), N = lo fanno gli operai, B = salta il passo.
   Stato del modello: F.setAsm([k1..k12]) con k da 0 (smontato / in trasporto) a 1 (montato).
   Stessa interfaccia del montaggio del Free Style (main.js: start, abort, update, key, stat, tip, canResume, fleet, hideMarks). */
const SAVE0 = "kzAsm1";
export function buildKmAssembly(
  scene,
  { F, booth, crowd, audio, me, put, toast },
) {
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
  const K = Array(12).fill(1),
    v1 = V(0, 0, 0);
  // ---------- i lavori di ogni passo ----------
  // ogni lavoro porta K[step] da j/n a (j+1)/n; p = dove si fa; hold = tieni premuto F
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
    ok: false,
  });
  const XS = [];
  for (let x = XF; x <= XE + 0.01; x += C.ped.bayX) XS.push(x);
  const steps = [
    C.rim.outX
      .flatMap((x) => [1, -1].map((sz) => [x, sz]))
      .map(([x, sz], j, a) =>
        job(
          0,
          a.length,
          j,
          "Stabilizzatore grande: tira fuori la trave e metti il martinetto su tacco e tavola",
          () => V(x, 0, sz * (SZ + 0.9)),
          3,
        ),
      ),
    [
      job(
        1,
        2,
        0,
        "Stabilizzatori piccoli sotto il rimorchio, lato pubblico",
        () => V(-2.5, 0, SZ + 0.9),
        3,
      ),
      job(
        1,
        2,
        1,
        "Stabilizzatori piccoli lato retro e livella: porta la bolla al centro con le frecce ↑ ↓ ← →",
        () => V(-2.5, 0, -SZ - 0.9),
        4,
        { level: true, r: 2.4 },
      ),
    ],
    [
      // prima la struttura di sostegno della cassa (gambe, traversi, binari, scala), poi la cassa ci va sopra
      job(
        2,
        2,
        0,
        "Struttura di sostegno della cassa: gambe sui tacchi, traversi, binari e scala",
        () => V(XF - 2.0, 0, 2.6),
        5,
      ),
      job(
        2,
        2,
        1,
        "Tieni premuto F: la cassa scivola sui binari dal rialzo dell'attacco e si posa sulla struttura, poi si apre e si alza l'insegna CHALLENGER",
        () => V(XF - 2.0, 0, 2.6),
        8,
        { hold: true },
      ),
    ],
    XS.map((x, j) =>
      job(
        3,
        XS.length,
        j,
        `Pedana a livello rimorchio: martinetti, correnti e traverse (numeri rosa), fasce e pannelli, campata ${j + 1}`,
        () => V(x, 0, PZF + 0.9),
        3,
      ),
    ),
    [
      job(
        4,
        2,
        0,
        "Sposta in avanti sui carrellini la gondola lato pubblico, fino sotto l'attacco del braccio",
        () => V(0, 0, PZF + 0.9),
        4,
      ),
      job(
        4,
        2,
        1,
        "Sposta in avanti sui carrellini la gondola lato retro, fino sotto l'attacco del braccio",
        () => V(0, 0, PZR - 1.0),
        4,
      ),
    ],
    [
      job(
        5,
        2,
        0,
        "Alza le code dei bracci (ripiegate verso il rimorchio) e apri le insegne KAMIKAZE",
        () => V(6.5, 0, 2.6),
        5,
      ),
      job(
        5,
        2,
        1,
        "Slega i due rosoni dal gruppo e montali sui mozzi",
        () => V(C.rim.tail + 1.2, 0, 1.6),
        6,
        { hold: true },
      ),
    ],
    [
      job(
        6,
        1,
        0,
        "Tieni premuto F: il pistone alza il corpo centrale",
        () => V(3.0, 0, PZF + 0.9),
        14,
        { hold: true },
      ),
    ],
    [
      job(
        7,
        2,
        0,
        "Rientra la gondola lato pubblico sotto l'attacco e agganciala",
        () => V(0, 0, PZF + 0.9),
        6,
        { hold: true },
      ),
      job(
        7,
        2,
        1,
        "Rientra la gondola lato retro sotto l'attacco e agganciala",
        () => V(0, 0, PZR - 1.0),
        6,
        { hold: true },
      ),
    ],
    [
      job(
        8,
        4,
        0,
        "Serpentina: telaio basso e pannelli lungo il davanti",
        () => V(-2.0, 0, PZF + 0.9),
        4,
      ),
      job(
        8,
        4,
        1,
        "Rialzi a cuneo accanto alle gondole",
        () => V(2.0, 0, PZF + 0.9),
        3,
      ),
      job(
        8,
        4,
        2,
        "Pedana dei biglietti, pedana davanti alla cassa e gradini",
        () => V(TX0 - 1.0, 0, 2.6),
        4,
      ),
      job(
        8,
        4,
        3,
        "Scalini d'uscita dietro la cassa e gradini in fondo alla serpentina",
        () => V(UX - 1.8, 0, UZ),
        3,
      ),
    ],
    [
      ...C.pali.front.map((x) => [x, PZF + 0.9]),
      ...C.pali.rear.map((x) => [x, PZR - 0.9]),
    ].map(([x, z], j, a) =>
      job(
        9,
        a.length,
        j,
        "Palo luce nella bussola, presa CEE, faro Fun-Led (e fari LED davanti)",
        () => V(x, 0, z),
        3,
      ),
    ),
    [
      job(
        10,
        3,
        0,
        "Recinzione davanti e cancello in fondo alla serpentina",
        () => V(GX, 0, PZF + 1.0),
        4,
      ),
      job(
        10,
        3,
        1,
        "Recinzione sul retro e cancelletto d'uscita dietro la cassa",
        () => V(UX - 1.8, 0, UZ),
        4,
      ),
      job(
        10,
        3,
        2,
        "Recinzione in testa e verso la pedana dei biglietti",
        () => V(XF - 2.0, 0, 2.6),
        4,
      ),
    ],
    [
      job(
        11,
        4,
        0,
        "Cavi sotto la pedana e scatole con le prese CEE",
        () => V(0, 0, PZF + 0.9),
        4,
      ),
      job(
        11,
        4,
        1,
        "Collega il gruppo elettrogeno",
        () => V(XE + 0.2, 0, 2.2),
        4,
        { hold: true },
      ),
      job(
        11,
        4,
        2,
        "Tieni premuto F: messa a terra sotto la cassa, pianta la puntazza con la mazza, ben profonda",
        () => V(XF - 2.6, 0, -1.9),
        6,
        { hold: true },
      ),
      job(
        11,
        4,
        3,
        "Collaudo dalla cassa: un giro a vuoto",
        () => V(XF - 2.0, 0, 2.6),
        5,
        { hold: true },
      ),
    ],
  ];
  const MOUNT = steps.map((list, i) => ({ name: C.steps[i], list }));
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
  const apply = () => {
    F.setAsm(K);
    // passo 3: prima la struttura di sostegno (prima meta'), poi la cassa ci scivola sopra (seconda meta')
    const ks = clamp(K[2] * 2),
      kb = clamp(K[2] * 2 - 1);
    if (booth && booth.group) {
      if (!A.bPos) A.bPos = booth.group.position.clone();
      // sui binari: parte dal rialzo dell'attacco (verso la giostra) e scivola sulla sua struttura
      const off =
        (1 - smooth(0, 1, kb)) *
        ((C.rim.front + C.rim.neckEnd) / 2 + 0.2 - A.bPos.x); // dal rialzo dell'attacco
      booth.group.visible = true;
      booth.base.visible = kb > 0.98;
      booth.group.position.set(
        A.bPos.x + off,
        A.bPos.y - (1 - smooth(0, 1, kb)) * 0.06,
        A.bPos.z,
      );
      booth.base.position.copy(booth.group.position);
      // insegna CHALLENGER: in viaggio smontata e richiusa sul tetto; si apre e si alza a cassa arrivata
      if (booth.chalFold) booth.chalFold(1 - smooth(0, 1, clamp(kb * 2 - 1)));
      // gambe, binari e scala: si montano PRIMA, la cassa ci arriva sopra
      if (booth.legs) {
        // la struttura sta ferma al suo posto (non scivola con la cassa) e si alza da terra mentre si monta
        const sy = Math.max(0.02, smooth(0, 1, ks)),
          dyc = (1 - smooth(0, 1, kb)) * 0.06,
          g0 = A.bPos.y; // da terra all'origine della cassa
        booth.legs.visible = ks > 0.02;
        booth.legs.scale.y = sy;
        booth.legs.position
          .set(-off, dyc - g0 * (1 - sy), 0)
          .applyQuaternion(booth.group.quaternion.clone().invert());
      }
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
    // collaudo dalla cassa (ultimo lavoro): giro in automatico con maniglioni e griglie chiusi
    if (a.step === 11 && a.j === 3 && !a.inv) F.gond.forEach((q) => (q.open = k < 0.999 ? 0 : 1));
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
          store.removeItem(SAVE0);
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
    crowd.asm = { x: -4, z: 6, act: 0 };
    if (!A.stash)
      A.stash = crowd.agents.filter((a) => !crowd.workers.includes(a));
    crowd.agents.splice(0, crowd.agents.length, ...crowd.workers);
    F.gond.forEach((q) => (q.open = 1));
    put(-4, 0, 9, 0.2, -0.05);
    toast(
      `${A.mode === "smonta" ? "Smontaggio" : "Montaggio"} del Kamikaze: segui il segno giallo. F = fai, N = lo fanno gli operai${A.career ? "" : ", B = salta il passo"}`,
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
    if (done)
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
    return { a, p, d, near: d < a.r };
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
        near = Math.hypot(p.x - me.x, p.z - me.z) < b.r + 1.5;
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
      gem.position.set(t.p.x, 1.5 + Math.sin(time * 3) * 0.08, t.p.z);
      gem.rotation.y = time * 1.5;
      ring.position.set(t.p.x, 0.04, t.p.z);
      ring.material.color.set(t.near ? 0x4dff8a : 0xffd23c);
      gem.material.color.copy(ring.material.color);
    }
    if (tp && crowd.asm)
      Object.assign(crowd.asm, {
        x: tp.x + 1.2,
        z: tp.z + 0.8,
        act: b ? 1 : 0,
      });
    A.eng = b && b.step === 1 ? 0.5 : 0;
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
  // in viaggio e al deposito (giostra del cugino): Scania vero agganciato al rimorchio vero, chiuso come da smontato, con
  // la cassa sul collo d'oca e la CHALLENGER richiusa. Stesse misure del viaggio: K = dalla torre alla ralla, L = all'asse di mezzo.
  A.fleet = () => {
    if (A.fl) return A.fl;
    const T = buildScania(0xb01218, true, "Kamikaze", "KZ 618 LE"),
      rig = { x: 0, z: 0, th: 0, pit: 0, rol: 0, y: 0 },
      E3 = new THREE.Euler(0, 0, 0, "YXZ"),
      qb = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2),
      neck = V((C.rim.front + C.rim.neckEnd) / 2 + 0.2, C.cassa.y - 0.06, 0);
    (F.root.parent || scene).add(T.g);
    T.g.visible = false;
    A.home = {
      p: F.root.position.clone(),
      q: F.root.quaternion.clone(),
      bp: booth && booth.group.position.clone(),
      bq: booth && booth.group.quaternion.clone(),
    };
    const rigPose = () => {
      // montata o in montaggio/smontaggio: la giostra sta al suo posto in piazza (il trattore e' gia' andato via)
      if (A.on || !A.packed) {
        F.root.position.copy(A.home.p);
        F.root.quaternion.copy(A.home.q);
        return;
      }
      F.root.position.set(rig.x, rig.y || 0, rig.z);
      F.root.quaternion
        .setFromEuler(E3.set(rig.pit, rig.th, rig.rol))
        .multiply(qb);
      F.root.updateMatrix();
      F.root.updateMatrixWorld(true);
      if (booth && booth.group) {
        booth.group.position.copy(neck).applyMatrix4(F.root.matrix);
        booth.group.quaternion.copy(F.root.quaternion);
        booth.group.visible = true;
        if (booth.base) booth.base.visible = false;
        if (booth.legs) booth.legs.visible = false;
        if (booth.chalFold) booth.chalFold(1);
      }
    };
    // niente secondo mezzo: per il viaggio un camion nascosto e un rimorchio vuoto (il motore li vuole sempre)
    const T2 = buildScania(0x8a1010, false, "", "");
    T2.g.visible = false;
    (F.root.parent || scene).add(T2.g);
    const Wd = { g: new THREE.Group(), open: () => {} };
    (F.root.parent || scene).add(Wd.g);
    const K0 = -(C.rim.front + 0.4), // dalla torre alla ralla
      H = Math.PI / 2; // rimorchio col collo d'oca verso -x della piazza
    const PARK = [-4, -15]; // dietro la giostra, non davanti al pubblico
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
        [-4, -15],
        [8, -15],
        [-16, -14],
        [-26, -4],
        [24, -12],
      ],
      noT2: 1,
      LT: K0 + C.rim.axles[1],
      K: K0,
      L: C.rim.axles[1],
      names: {
        blu: "Scania rosso (Kamikaze, cassa sul collo d'oca)",
        rosso: "-",
      },
      spec: {
        P: 331e3,
        m0: 7600,
        mT: 0,
        F: 80e3,
        vmax: 25.2,
        tank: 70,
        idle: 1,
        kwh: 0.27,
        st: 0.62,
        fuel: "diesel",
        len: 5,
      },
      // in piazza il rimorchio si ferma esattamente al suo posto (torre all'origine, collo d'oca verso -x)
      arrive: { x: -K0, z: 0, psi: H, th: H },
      hitch: { x: -K0, z: 0, psi: H, th: H },
      white: { x: -30, z: 30 },
      parkPsi: Math.PI / 2,
      spawn: [-11, 7, 0.6],
      shadowR: 34,
      shadowY: 9,
      boothOnTrailer: 1,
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
  void BY;
  void DY;
  void LWY;
  void SZ;
  return A;
}
