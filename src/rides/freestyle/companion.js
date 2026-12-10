import * as THREE from "three";
import { V, lerp, clamp, smooth } from "../../engine/util.js";
import { buildFreestyle, PY, GR, GY, AL, ANGL, ANGR } from "./freestyle.js";
import { PROGRAMS } from "../../engine/lightsfx.js";

/* ===== L'ALTRA GIOSTRA DEI F.LLI MARSICO NEL LUNA PARK: IL FREE STYLE VERO =====
   Lo stesso modello della giostra giocabile, sul suo semirimorchio: viaggia chiuso dietro allo Scania nero,
   in piazza i suoi operai lo montano a passi (come nel montaggio vero), lavora coi giri in automatico, poi si smonta al contrario.
   wrap = gruppo del rimorchio per il convoglio: ralla a z = -K, ruote a z = +L. */
const H = Math.PI / 2,
  KC = 6.0,
  LC = 6.35;
export function buildCompanionFS(scene, crowd) {
  const F = buildFreestyle(scene),
    R = F.root,
    st = F.st,
    C = { F, K: KC, L: LC, LT: KC + LC, p: -1, mounted: false };
  const wrap = (C.wrap = new THREE.Group());
  scene.remove(R);
  wrap.add(R);
  R.rotation.set(0, -H, 0);
  R.position.set(0, 0, 2);
  scene.add(wrap);
  wrap.rotation.order = "YXZ";
  R.traverse((o) => {
    if (o.isMesh) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius < 2.2) o.castShadow = false;
    }
  }); // meno ombre: e' una giostra sullo sfondo
  F.cwStore.x0 = 1.2;
  if (F.van) F.van.g.visible = false;
  if (F.safe) F.safe.visible = true;
  // pose dei pezzi (come nel montaggio della giostra giocabile)
  const P = { L: 0, R: 0, hinge: 0, deck: 0 };
  const legs = () => {
    F.legPose(-1, lerp(F.FOLD.L, ANGL, smooth(0, 1, P.L)));
    const q =
      P.R <= 1
        ? lerp(F.FOLD.R, 0, smooth(0, 1, P.R))
        : lerp(0, ANGR, smooth(1, 2, P.R));
    F.legPose(1, q);
    F.armFold(1 - smooth(0, 1, P.hinge));
    F.arm.rotation.set(0, 0, 0);
    F.ramPose();
  };
  function cwPose(k) {
    const c = F.cw;
    if (k >= 1) {
      if (c.parent !== F.arm) F.arm.add(c);
      c.position.set(0, 0, 0);
      c.rotation.set(0, 0, 0);
      return;
    }
    if (c.parent !== R) R.add(c);
    const a = smooth(0, 0.4, k) * H,
      q = smooth(0.4, 1, k);
    c.position.set(
      lerp(F.cwStore.x0, 0, smooth(0, 0.4, k)),
      lerp(F.cwStore.y + 5.2 * Math.sin(a), PY, q),
      0,
    );
    c.rotation.set(0, 0, H + a);
  }
  const gTarget = (k) => V(Math.sin(k * H) * GR, PY + GY, Math.cos(k * H) * GR),
    gStore = (k) => ({
      p: V(
        [-2.35, 2.7, -2.7, 2.35][k],
        F.deck.position.y + 0.68,
        k === 0 || k === 1 ? 0.5 : -0.5,
      ),
      a: k === 0 || k === 1 ? 0 : Math.PI,
    });
  function gond(k, u) {
    const g = F.gond[k].pos;
    if (F.gPack) F.gPack(k, 1 - smooth(0, 0.2, u));
    g.visible = true;
    if (u >= 1) {
      if (g.parent !== F.gir) F.gir.add(g);
      const a = k * H;
      g.position.set(Math.sin(a) * GR, GY - AL, Math.cos(a) * GR);
      g.rotation.set(0, a, 0);
      return;
    }
    if (g.parent !== R) R.add(g);
    const s = gStore(k),
      t = gTarget(k),
      q = smooth(0.12, 1, u);
    g.position.copy(s.p).lerp(t, q);
    g.position.y += Math.sin(clamp(u) * Math.PI) * 1.6;
    g.rotation.set(0, lerp(s.a, k * H, q), 0);
  }
  // i passi del montaggio, in ordine (frazioni dell'avanzamento 0..1)
  const SEG = [
    [
      "ante",
      0,
      0.08,
      "Aprono le ante laterali",
      [
        [5.5, 2.6],
        [-5.5, 2.6],
        [5.5, -2.6],
      ],
    ],
    [
      "gambaR",
      0.08,
      0.18,
      "Alzano dritta l’anta lato ruote",
      [
        [6.2, 2.9],
        [6.8, 2.2],
        [5.6, 3.4],
      ],
    ],
    [
      "gambaL",
      0.18,
      0.32,
      "Alzano l’anta lato trattore e aprono l’asta",
      [
        [-5.9, 2.9],
        [-6.6, 2.2],
        [-5.2, 3.4],
      ],
    ],
    [
      "gambaR2",
      0.32,
      0.4,
      "L’anta lato ruote scende contro l’asta",
      [
        [6.2, 2.9],
        [6.9, 2.4],
        [5.5, 3.3],
      ],
    ],
    [
      "bulloni",
      0.4,
      0.47,
      "Bulloni in cima alle ante e spinotto del motore",
      [
        [3.6, 2.4],
        [-3.3, 2.4],
        [0, 3.4],
      ],
    ],
    [
      "contrappeso",
      0.47,
      0.56,
      "Alzano il contrappeso con la carrucola",
      [
        [1.6, 4.8],
        [2.6, 4.2],
        [0.6, 4.4],
      ],
    ],
    [
      "braccetti",
      0.56,
      0.64,
      "Aprono i 4 braccetti",
      [
        [0, 4.2],
        [1.2, 4.8],
        [-1.2, 4.8],
      ],
    ],
    [
      "gondole",
      0.64,
      0.8,
      "Montano le 4 gondole",
      [
        [3, 4.4],
        [-3, 4.4],
        [0, 5.2],
      ],
    ],
    [
      "pedana",
      0.8,
      0.9,
      "Alzano la pedana coi pistoni",
      [
        [7.9, 3.2],
        [-7.9, 3.2],
        [7.9, -3.2],
      ],
    ],
    [
      "scale",
      0.9,
      1.0,
      "Scale, passerella, teli, fari e casse",
      [
        [2, 8.4],
        [-5.6, 7.6],
        [6.9, 7.2],
      ],
    ],
  ];
  C.phase = "";
  function packed() {
    F.ready = false;
    F.hold = true;
    F.giA = F.giN = 0;
    F.gir.rotation.y = 0;
    Object.assign(st, {
      phi: 0,
      w: 0,
      mot: 0,
      auto: 0,
      step: "",
      power: false,
      lever: 0,
      free: false,
      deckT: 0,
    });
    F.gond.forEach((q) => {
      q.g = q.w = q.open = q.bar = q.tight = 0;
      q.rot.rotation.x = 0;
    });
    F.rails = 0;
    F.sheave.visible = false;
    F.setRope(null);
    F.hatch(0);
    F.ptPose(0);
  }
  C.setProg = (p) => {
    if (performance.now() - C.poseT < 2000) return;
    p = clamp(p);
    if (Math.abs(p - C.p) < (p <= 0 || p >= 1 ? 1e-4 : 0.0012)) return;
    C.p = p;
    if (p >= 1) {
      if (!C.mounted) {
        F.mounted();
        F.ready = true;
        F.hold = false;
        if (F.pile) F.pile.visible = false;
        if (F.van) F.van.g.visible = false;
        C.mounted = true;
      }
      C.phase = "";
      return;
    }
    if (C.mounted || p === 0) packed();
    C.mounted = false;
    const u = {};
    for (const [id, a, b, txt] of SEG) {
      u[id] = clamp((p - a) / (b - a));
      if (p >= a && p < b) C.phase = txt;
    }
    F.outPose(F.out.map((_, i) => clamp(u.ante * 4 - i) * 0.95));
    P.R = u.gambaR + u.gambaR2;
    P.L = u.gambaL;
    P.hinge = u.gambaL;
    legs();
    F.bolts(F.legR, u.bulloni);
    F.bolts(F.legL, u.bulloni);
    F.plug.visible = u.bulloni > 0.5;
    F.ptPose(u.gambaR2 > 0 && u.contrappeso < 1 ? 1 : 0);
    cwPose(u.contrappeso);
    for (let k = 0; k < 4; k++) F.spkOne(k, clamp(u.braccetti * 4 - k));
    for (let k = 0; k < 4; k++) gond(k, clamp(u.gondole * 4 - k));
    F.deckPose(u.pedana, [u.pedana, u.pedana]);
    const r = u.scale;
    F.pass.visible = r > 0.15;
    F.entry.visible = r > 0.3;
    F.exit.visible = r > 0.45;
    F.teli.visible = r > 0.6;
    F.poleG.visible = true;
    F.poleG.position.y = 0;
    F.spkG.visible = r > 0.9;
    F.jacks.visible = p > 0.02;
    F.pile.visible = p < 0.9;
    F.pile.position.set(0, 0, 0);
    F.van && (F.van.g.visible = false);
  };
  C.setProg(0);
  // operai del Free Style che lavorano attorno
  const W = [];
  C.worker = (i) => W[i];
  const workers = (dt, on) => {
    if (!crowd || !crowd.mkExtra) return;
    if (!W.length)
      for (let i = 0; i < 3; i++) {
        const a = crowd.mkExtra({
          who: "Operaio Free Style",
          x: 0,
          z: 0,
          y: -50,
          ang: 0,
          shirt: [0x1b1c1f, 0x2a2a2e, 0x17181c][i],
          f: 0,
          i: i + 5,
        });
        a.mv = 0;
        a.ph = 0;
        W.push(a);
      }
    const seg = SEG.find((s) => C.p >= s[1] && C.p < s[2]);
    R.updateMatrixWorld(true);
    W.forEach((a, i) => {
      const inN = crowd.net.includes(a);
      if (!on || !seg) {
        a.y = -50;
        if (inN) crowd.net.splice(crowd.net.indexOf(a), 1);
        return;
      }
      if (!inN) crowd.net.push(a);
      const q = seg[4][i],
        t = V(q[0], 0, q[1]).applyMatrix4(R.matrixWorld),
        d = Math.hypot(t.x - a.x, t.z - a.z);
      if (a.y < -10 || d > 30) {
        a.x = t.x;
        a.z = t.z;
      }
      const k = Math.min(1, (dt * 1.6) / Math.max(d, 0.01));
      a.x += (t.x - a.x) * k;
      a.z += (t.z - a.z) * k;
      a.y = C.ground ? C.ground(a.x, a.z) : t.y;
      a.mv = d > 0.15 ? 1.2 : a.mv * 0.9;
      a.ph += dt * a.mv * 3.4;
      const c = V(0, 0, 0).applyMatrix4(R.matrixWorld);
      a.ang =
        d > 0.15
          ? Math.atan2(t.x - a.x, t.z - a.z)
          : Math.atan2(c.x - a.x, c.z - a.z);
      a.reach = d < 0.3 ? 0.4 + 0.3 * Math.sin(performance.now() / 300 + i) : 0;
    });
  };
  C.poseT = 0;
  C.applyPose = (ps) => {
    if (!ps) return;
    C.poseT = performance.now();
    if (C.mounted) {
      packed();
      C.mounted = false;
    }
    C.p = -1;
    F.ready = false;
    F.hold = true;
    F.outPose(ps.out);
    P.L = ps.P.L;
    P.R = ps.P.R;
    P.hinge = ps.P.hinge;
    legs();
    if (ps.P.lx)
      F.legPose(-1, lerp(F.FOLD.L, ANGL, smooth(0, 1, P.L)) - 0.05 * ps.P.lx);
    F.ramPose();
    F.bolts(F.legR, ps.bk[0]);
    F.bolts(F.legL, ps.bk[1]);
    F.plug.visible = !!ps.plug;
    F.ptPose(ps.pt);
    cwPose(ps.cw);
    ps.spk.forEach((u, k) => F.spkOne(k, u));
    ps.g.forEach((u, k) => gond(k, u));
    F.deckPose(ps.P.deck, ps.P.wing);
    [F.entry, F.exit, F.pass, F.teli, F.poleG, F.spkG, F.jacks, F.pile].forEach(
      (g, i) => {
        const q = ps.gr[i];
        if (!g || !q) return;
        g.visible = !!q[0];
        g.position.set(q[1], q[2], q[3]);
      },
    );
  };
  C.remote = 0;
  C.remoteState = (o) => {
    C.remote = performance.now();
    F.ready = true;
    F.hold = false;
    F.netSet(o);
  };
  // giri in automatico quando il luna park e' aperto
  let idle = 4,
    tt = 0;
  C.update = (dt, time, night, open, site) => {
    if (F.rig2 && F.rig2.parent === F.root) F.rig2.visible = C.p > 0; // (al deposito sta nel suo posto)
    workers(dt, site && C.p > 0 && C.p < 1);
    if (!C.mounted) return;
    tt += dt;
    if (C.remote && performance.now() - C.remote < 1500) {
      F.update(dt, time);
      F.lit(
        time,
        true,
        night,
        true,
        PROGRAMS[Math.floor(tt / 40) % PROGRAMS.length],
        null,
        0,
      );
      tt += dt;
      return;
    }
    if (open) {
      st.power = true;
      F.ready = true;
      F.hold = false;
      if (!st.auto) {
        if ((idle -= dt) < 0) {
          F.start();
          idle = 6 + Math.random() * 10;
        }
      }
    } else if (!st.auto) st.power = false;
    F.update(dt, time);
    const prog = PROGRAMS[Math.floor(tt / 40) % PROGRAMS.length];
    F.lit(
      time,
      open && st.power,
      night && open,
      open && st.power,
      prog,
      null,
      0,
    );
  };
  return C;
}
