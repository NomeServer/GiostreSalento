import * as THREE from "three";
import { clamp } from "./util.js";
import { buildRemoteKit, saveL, restoreL } from "./mirror.js";
import { SITE } from "./site.js";

/* ===== IL CRAZY DANCE VERO DEL FRATELLO (quando giochi col Free Style) =====
   Stesso modello e stesso montaggio della giostra giocabile: in piazza i pezzi si montano un passo alla volta, poi fa i giri da solo con luci e gente. */
const plateRpm = (v) => v * (1.709 - 0.048 * v),
  crossRpm = (v) => v * (3.6 - 0.06 * v);
export function buildCompanionCD(scene, env) {
  // il montaggio dell'altro non deve toccare il mio cantiere (SITE) ne' le mie luci (L)
  const iso = (fn) => {
    const sS = { on: SITE.on, done: new Set(SITE.done), floor: SITE.floor, ground: SITE.ground },
      sL = saveL();
    try {
      return fn();
    } finally {
      Object.assign(SITE, sS);
      restoreL(sL);
    }
  };
  const K = iso(() => buildRemoteKit("crazy", scene, env)),
    A = K.asm,
    st = K.ride.state;
  K.controls.forEach((o) => {
    o.userData.ctl = null;
  });
  const wrap = new THREE.Group();
  wrap.visible = false;
  scene.add(wrap);
  for (const r of K.roots) wrap.add(r);
  const C = {
    K,
    wrap,
    kind: "crazy",
    p: -1,
    mounted: true,
    running: false,
    root: K.ride.group,
    seats: K.ride.seats.length,
    seatM: K.seatM,
    camera: null,
  };
  C.attach = (g) => {
    if (wrap.parent !== g) g.add(wrap);
    wrap.visible = true;
  };
  C.detach = () => {
    if (wrap.parent !== scene) scene.add(wrap);
    wrap.visible = false;
  };
  let k0 = -1;
  const ids = () => A.mount.flatMap((f) => f.list.map((a) => a.id));
  C.setProg = (p) => {
    p = clamp(p);
    if (p === C.p) return;
    C.p = p;
    iso(() => {
      if (p >= 1) {
        if (!C.mounted) {
          if (A.on) A.netApply({ mode: "monta", ok: ids() });
          A.unpack();
          C.mounted = true;
          k0 = -1;
        }
        return;
      }
      const L = ids(),
        k = Math.floor(p * L.length);
      if (k === k0 && !C.mounted) return;
      if (C.mounted || !A.on || k < k0) {
        A.start(false, "monta", { keepT: true });
        C.mounted = false;
        k0 = 0;
      }
      if (k > 0) A.netApply({ mode: "monta", ok: L.slice(0, k) });
      k0 = k;
      if (A.hideMarks) A.hideMarks();
    });
  };
  // giri in automatico: pausa per far salire, giro di 40-60 s, frenata
  let ph = "idle",
    t = 3,
    dir = 1,
    vP = 6,
    vS = 5;
  C.update = (dt, time, night, open, site) => {
    if (!wrap.visible) return;
    C.open = open && C.mounted;
    if (!C.mounted) {
      C.running = false;
      return;
    }
    if (open) {
      t -= dt;
      if (ph === "idle" && t < 0) {
        ph = "run";
        t = 40 + Math.random() * 20;
        dir = Math.random() < 0.5 ? 1 : -1;
        vP = 5 + Math.random() * 3.5;
        vS = 4 + Math.random() * 4;
        C.onStart && C.onStart(C);
      } else if (ph === "run" && t < 0) {
        ph = "stop";
        t = 9;
        C.onStop && C.onStop(C);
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
    st.refS = ph === "run" ? crossRpm(vS * (1 + 0.25 * Math.sin(time * 0.07))) : 0;
    if (ph === "run" && t < 20 && t > 19.9) dir = -dir;
    st.brakeP = st.brakeS = ph !== "run";
    C.running = ph === "run" || (ph === "stop" && t > 3);
    C.phase = ph;
    iso(() => {
      K.ride.update(dt, time);
      if (K.fx && C.camera) K.fx.update(dt, time, st, C.camera);
    });
  };
  C.setProg(1);
  return C;
}
