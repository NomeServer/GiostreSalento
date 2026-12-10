import * as THREE from "three";
import { L } from "./util.js";
import { rideDef, RIDE_DEFS } from "./ridedef.js";
import { SITE } from "./site.js";

/* ===== LA GIOSTRA DELL'ALTRO GIOCATORE, VERA =====
   Ogni giostra si costruisce con lo stesso codice della sua modalita' (modulo comune ridedef.js: anche le prossime).
   Chi la possiede manda (in binario, 20 volte al secondo se qualcosa si muove, 2 se e' tutto fermo) solo le parti cambiate
   dei pezzi che si sono mossi (posizione, rotazione, scala, visibilita', genitore) e i materiali che le luci non calcolano
   gia' da sole; chi la guarda li copia sul suo modello, prolungando il movimento fra un pacchetto e l'altro. */

// costruzione: si registrano i figli che ogni costruttore aggiunge alla scena (le "radici"), nello stesso ordine
export function captureRoots(scene, out, f) {
  const n0 = new Set(scene.children),
    r = f();
  for (const c of scene.children) if (!n0.has(c)) out.push(c);
  return r;
}
// come captureRoots, ma segna i pezzi nuovi: niente ombra del sole (casse, trattori: solo la giostra fa ombra col sole)
export function noSunRoots(scene, out, f) {
  const n0 = out.length,
    r = captureRoots(scene, out, f);
  for (let i = n0; i < out.length; i++) out[i].userData.noSun = 1;
  return r;
}
export function noSunFleet(f) {
  for (const k of ["T", "T2"])
    if (f && f[k] && f[k].g) f[k].g.userData.noSun = 1;
  return f;
}
export const saveL = () => {
  const s = {};
  for (const k in L) {
    const v = L[k].value;
    s[k] = Array.isArray(v)
      ? v.map((q) => (q && q.clone ? q.clone() : q))
      : v && v.clone
        ? v.clone()
        : v;
  }
  return s;
};
export const restoreL = (s) => {
  for (const k in s) {
    const v = s[k];
    if (Array.isArray(v))
      v.forEach((q, i) => {
        if (q && q.clone) L[k].value[i].copy(q);
        else L[k].value[i] = q;
      });
    else if (v && v.clone) L[k].value.copy(v);
    else L[k].value = v;
  }
};
const STUB = () => {
  const a = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}) });
  return a;
};
// la giostra dell'altro: stessa costruzione della mia (modulo comune), gente e voce finte, montaggio vero (si vede uguale)
function remoteKit(id, scene, env, roots) {
  const D = rideDef(id),
    P = D.build({
      scene,
      env,
      cap: (f) => captureRoots(scene, roots, f),
      capNoSun: (f) => noSunRoots(scene, roots, f),
    });
  const crowd = {
      agents: [],
      workers: [],
      net: [],
      foreign: [],
      hidden: false,
      place: () => {},
      clear: () => {},
      spawn: () => {},
      fillDemo: () => {},
    },
    asm = D.assembly(scene, {
      F: P.F,
      S: P.S,
      ride: P.ride,
      booth: P.booth,
      crowd,
      audio: STUB(),
      me: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
      put: () => {},
      toast: () => {},
      CAM: {},
      env,
    });
  // la cassa collegata al kit come nella giostra giocabile (scale e pavimento della cassa, luci della cassa)
  if (P.KIT && P.KIT.boothRef) P.KIT.boothRef.b = P.booth;
  for (const c of (P.S && P.S.col) || []) if (c.t === undefined) c.t = "cassa";
  noSunFleet(captureRoots(scene, roots, () => asm.fleet()));
  asm.hideMarks();
  return {
    ride: P.ride,
    F: P.F,
    S: P.S,
    booth: P.booth,
    screen: P.screen,
    KIT: P.KIT,
    asm,
    fx: P.fx,
    controls: [...P.booth.controls, ...P.S.controls],
    seatM: D.seatM(P),
    crowd, // (crowd.asm: dove lavorano gli operai del montaggio, coordinate della giostra)
  };
}
export const kitFor = (id) => !!RIDE_DEFS[id];

// elenco dei pezzi (stesso ordine da tutte e due le parti): luci escluse
export function collect(roots) {
  const nodes = [],
    mats = [],
    lights = [],
    seen = new Set();
  const walk = (o) => {
    if (o.isLight) {
      lights.push(o);
      return;
    }
    nodes.push(o);
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        if (m && !seen.has(m)) {
          seen.add(m);
          mats.push(m);
        }
    }
    for (const c of o.children) walk(c);
  };
  roots.forEach(walk);
  return { nodes, mats, lights, idx: new Map(nodes.map((n, i) => [n, i])) };
}

// la giostra dell'altro nella mia scena
export function buildRemoteKit(id, scene, env) {
  const roots = [],
    snapL = saveL(),
    sS = {
      on: SITE.on,
      done: new Set(SITE.done),
      floor: SITE.floor,
      ground: SITE.ground,
    },
    parts = remoteKit(id, scene, env, roots),
    L0 = saveL();
  restoreL(snapL);
  Object.assign(SITE, sS); // il kit dell'altro non deve toccare il mio cantiere
  for (const r of roots)
    r.traverse((o) => {
      if (o.isLight) {
        o.visible = false;
        o.intensity = 0;
        o.castShadow = false;
      }
    }); // luci vere: solo le piu' forti, senza ombre (vedi mirrorApply)
  const K = {
    id,
    roots,
    ...parts,
    ...collect(roots),
    raw: new Map(),
    on: true,
    Lk: L0,
  };
  K.controls.forEach((o) => {
    o.userData.remote = id;
  });
  return K;
}

// chi possiede la giostra: cosa e' cambiato dall'ultima volta, pezzo per pezzo e solo le parti cambiate
// (posizione, rotazione, scala, visibile, genitore). Un pezzo che si e' appena fermato si manda ancora una volta
// "fermo", cosi' chi guarda smette di prolungarne il movimento. skip: istanze e materiali che le luci calcolano
// gia' da sole anche dall'altra parte (motore delle luci locale): non si mandano, tranne nei pacchetti completi.
export function mirrorWriter(
  nodes,
  mats,
  idx,
  scene,
  lights = [],
  skip = null,
) {
  const last = new Array(nodes.length),
    lastM = new Array(mats.length),
    e = 1e-4,
    r4 = (v) => Math.round(v * 1e4) / 1e4,
    r3 = (v) => Math.round(v * 1000) / 1000;
  let moving = new Set();
  const inst = [];
  nodes.forEach((o, i) => {
    if (o.isInstancedMesh) inst.push([i, o]);
  });
  const lastC = new Map(),
    lastX = new Map(),
    lastL = new Array(lights.length);
  const same = (a, b) => {
    if (!b || a.length !== b.length) return false;
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
    return true;
  };
  const near = (l, k, v) => Math.abs(l[k] - v) < e;
  return (full) => {
    const n = [],
      m = [],
      ic = [],
      im = [],
      li = [],
      now = new Set();
    for (const [i, o] of inst) {
      if (o.instanceColor && (full || !(skip && skip.ic.has(i)))) {
        const s = o.instanceColor.array,
          c = new Array(s.length);
        for (let k = 0; k < s.length; k++)
          c[k] = Math.round(Math.min(s[k], 20) * 100);
        if (full || !same(c, lastC.get(i))) {
          lastC.set(i, c);
          ic.push([i, c]);
        }
      }
      if (!o.userData.mirNoMat) {
        const s = o.instanceMatrix.array,
          c = new Array(o.count * 16);
        for (let k = 0; k < c.length; k++)
          c[k] = Math.round(s[k] * 1000) / 1000;
        if (full || !same(c, lastX.get(i))) {
          lastX.set(i, c);
          im.push([i, c]);
        }
      }
    }
    lights.forEach((l, j) => {
      const r2 = (x) => Math.round(x * 100) / 100,
        a = [
          r2(l.intensity),
          r2(l.color.r),
          r2(l.color.g),
          r2(l.color.b),
          l.visible ? 1 : 0,
        ];
      if (full || !same(a, lastL[j])) {
        lastL[j] = a;
        li.push([j, ...a]);
      }
    });
    nodes.forEach((o, i) => {
      const p = o.position,
        q = o.quaternion,
        s = o.scale,
        par =
          o.parent === scene ? -1 : idx.has(o.parent) ? idx.get(o.parent) : -3,
        v = o.visible ? 1 : 0;
      let l = last[i],
        k = 0;
      if (full || !l) {
        k = 31;
        l = last[i] = new Array(12);
      } else {
        if (!near(l, 0, p.x) || !near(l, 1, p.y) || !near(l, 2, p.z)) k |= 1;
        if (
          !near(l, 3, q.x) ||
          !near(l, 4, q.y) ||
          !near(l, 5, q.z) ||
          !near(l, 6, q.w)
        )
          k |= 2;
        if (!near(l, 7, s.x) || !near(l, 8, s.y) || !near(l, 9, s.z)) k |= 4;
        if (l[10] !== v) k |= 8;
        if (l[11] !== par) k |= 16;
      }
      if (!(k & 7)) {
        l[10] = v;
        l[11] = par;
        if (moving.has(i)) k |= 32;
        if (k) {
          const a = [i, k];
          if (k & 8) a.push(v);
          if (k & 16) a.push(par);
          n.push(a);
        }
        return;
      }
      now.add(i);
      const a = [i, k];
      if (k & 1) {
        l[0] = p.x;
        l[1] = p.y;
        l[2] = p.z;
        a.push(r4(p.x), r4(p.y), r4(p.z));
      }
      if (k & 2) {
        l[3] = q.x;
        l[4] = q.y;
        l[5] = q.z;
        l[6] = q.w;
        a.push(q.x, q.y, q.z, q.w);
      }
      if (k & 4) {
        l[7] = s.x;
        l[8] = s.y;
        l[9] = s.z;
        a.push(r4(s.x), r4(s.y), r4(s.z));
      }
      if (k & 8) a.push(v);
      if (k & 16) a.push(par);
      l[10] = v;
      l[11] = par;
      n.push(a);
    });
    moving = now;
    mats.forEach((mt, j) => {
      if (!full && skip && skip.m.has(j)) return;
      const c = mt.color,
        em = mt.emissive,
        a = [
          c ? c.r : 0,
          c ? c.g : 0,
          c ? c.b : 0,
          em ? em.r : 0,
          em ? em.g : 0,
          em ? em.b : 0,
          mt.emissiveIntensity ?? 1,
          mt.opacity ?? 1,
        ],
        l = lastM[j];
      let k = 0;
      if (full || !l) k = 15;
      else {
        if (
          Math.abs(a[0] - l[0]) >= 0.004 ||
          Math.abs(a[1] - l[1]) >= 0.004 ||
          Math.abs(a[2] - l[2]) >= 0.004
        )
          k |= 1;
        if (
          Math.abs(a[3] - l[3]) >= 0.004 ||
          Math.abs(a[4] - l[4]) >= 0.004 ||
          Math.abs(a[5] - l[5]) >= 0.004
        )
          k |= 2;
        if (Math.abs(a[6] - l[6]) >= 0.004) k |= 4;
        if (Math.abs(a[7] - l[7]) >= 0.004) k |= 8;
      }
      if (!k) return;
      const L = lastM[j] || (lastM[j] = a.slice()),
        out = [j, k];
      if (k & 1) for (let q = 0; q < 3; q++) out.push(r3((L[q] = a[q])));
      if (k & 2) for (let q = 3; q < 6; q++) out.push(r3((L[q] = a[q])));
      if (k & 4) out.push(r3((L[6] = a[6])));
      if (k & 8) out.push(r3((L[7] = a[7])));
      m.push(out);
    });
    return { n, m, ic, im, li, cnt: nodes.length };
  };
}

// chi guarda: copia i pezzi; le radici (figli della scena) passano dalle coordinate dell'altro al mondo e poi alle mie.
// Previsione: ogni pezzo ha la sua velocita' (spostamento e rotazione fra due pacchetti, col tempo di chi li manda);
// fra un pacchetto e l'altro il movimento continua da solo (al massimo EXTRA secondi), e quando arriva la posa vera
// la differenza si assorbe in fretta e senza scatti (DECAY). Un pezzo "fermo" smette subito di muoversi.
const tm = new THREE.Matrix4(),
  tp = new THREE.Vector3(),
  tq = new THREE.Quaternion(),
  ts = new THREE.Vector3(),
  np = new THREE.Vector3(),
  nq = new THREE.Quaternion(),
  ns = new THREE.Vector3(),
  iq = new THREE.Quaternion(),
  dq = new THREE.Quaternion(),
  eqI = new THREE.Quaternion(),
  wq = new THREE.Quaternion(),
  wv = new THREE.Vector3(),
  KM = new THREE.Matrix4(),
  A1 = new THREE.Matrix4(),
  A2 = new THREE.Matrix4();
const EXTRA = 0.15,
  DECAY = 12;
function tState(K, i, o) {
  const T = K.T || (K.T = new Map());
  let t = T.get(i);
  if (!t) {
    const p = o.position,
      q = o.quaternion,
      c = o.scale;
    t = {
      o,
      raw: [
        p.x,
        p.y,
        p.z,
        q.x,
        q.y,
        q.z,
        q.w,
        c.x,
        c.y,
        c.z,
        o.visible ? 1 : 0,
        -3,
      ],
      root: false,
      p: p.clone(),
      q: q.clone(),
      v: new THREE.Vector3(),
      w: new THREE.Vector3(),
      ep: new THREE.Vector3(),
      eq: new THREE.Quaternion(),
      ta: 0,
      te: 0,
      ts: -1,
    };
    T.set(i, t);
  }
  return t;
}
// posa voluta (nelle mie coordinate) dai valori dell'altro
function target(K, t) {
  const r = t.raw;
  if (t.root) {
    tm.compose(
      tp.set(r[0], r[1], r[2]),
      tq.set(r[3], r[4], r[5], r[6]),
      ts.set(r[7], r[8], r[9]),
    ).premultiply(K.KM);
    tm.decompose(np, nq, ns);
  } else {
    np.set(r[0], r[1], r[2]);
    nq.set(r[3], r[4], r[5], r[6]);
    ns.set(r[7], r[8], r[9]);
  }
}
function place(t) {
  const o = t.o;
  t.v.set(0, 0, 0);
  t.w.set(0, 0, 0);
  t.ep.set(0, 0, 0);
  t.eq.identity();
  o.position.copy(t.p);
  o.quaternion.copy(t.q);
  if (!o.matrixAutoUpdate) o.updateMatrix();
}
export function mirrorApply(K, msg, scene, org, myOrg) {
  if (msg.cnt !== K.nodes.length) {
    if (!K.warn) {
      K.warn = 1;
      console.warn(
        "giostra dell’altro: pezzi diversi",
        msg.cnt,
        K.nodes.length,
      );
    }
  }
  KM.makeRotationY(myOrg.th);
  A1.makeTranslation(-myOrg.x, -(myOrg.h || 0), -myOrg.z);
  KM.multiply(A1);
  A2.makeTranslation(org[0], org[3] || 0, org[1]);
  KM.multiply(A2);
  A1.makeRotationY(-org[2]);
  KM.multiply(A1);
  if (!K.KM || !K.KM.equals(KM)) K.KM = KM.clone();
  if (msg.full) K.gotFull = true;
  // prima del primo pacchetto completo non si sa dove stanno i pezzi dell'altro: si aspetta
  if (!K.gotFull) return;
  const act = K.act || (K.act = new Set()),
    now = performance.now(),
    hid = typeof document !== "undefined" && document.hidden, // finestra nascosta: niente fotogrammi, i pezzi vanno subito al loro posto
    orgK = myOrg.x + "," + myOrg.z + "," + myOrg.th + "|" + org.join(","),
    orgMoved = K.orgKey !== undefined && K.orgKey !== orgK;
  K.orgKey = orgK;
  mirrorSmooth(K);
  for (const e of msg.n) {
    const i = e[0],
      o = K.nodes[i];
    if (!o) continue;
    const t = tState(K, i, o),
      r = t.raw,
      k = e[1];
    let j = 2;
    if (k & 1) {
      r[0] = e[j++];
      r[1] = e[j++];
      r[2] = e[j++];
    }
    if (k & 2) {
      tq.set(e[j], e[j + 1], e[j + 2], e[j + 3]).normalize();
      j += 4;
      r[3] = tq.x;
      r[4] = tq.y;
      r[5] = tq.z;
      r[6] = tq.w;
    }
    if (k & 4) {
      r[7] = e[j++];
      r[8] = e[j++];
      r[9] = e[j++];
    }
    if (k & 8) r[10] = e[j++];
    if (k & 16) r[11] = e[j++];
    o.visible = !!r[10];
    const par = r[11];
    let rep = false;
    if (par === -1) {
      if (o.parent !== scene) {
        scene.add(o);
        rep = true;
      }
      t.root = true;
    } else {
      t.root = false;
      const pn = par >= 0 ? K.nodes[par] : null;
      if (pn && o.parent !== pn) {
        pn.add(o);
        rep = true;
      }
    }
    if (!(k & 39) && !rep && !msg.full) continue;
    target(K, t);
    o.scale.copy(ns);
    // velocita' fra questo pacchetto e il precedente (tempo di chi manda: niente sbalzi della rete)
    const dts = (msg.ts - t.ts) / 1000;
    if (k & 32 || !(dts > 0.004 && dts < 0.4) || orgMoved || rep) {
      t.v.set(0, 0, 0);
      t.w.set(0, 0, 0);
    } else {
      if (k & 1) t.v.subVectors(np, t.p).divideScalar(dts);
      else t.v.set(0, 0, 0);
      if (k & 2) {
        dq.multiplyQuaternions(nq, iq.copy(t.q).invert());
        if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
        const sn = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
        if (sn < 1e-7) t.w.set(0, 0, 0);
        else
          t.w
            .set(dq.x / sn, dq.y / sn, dq.z / sn)
            .multiplyScalar((2 * Math.acos(Math.min(1, dq.w))) / dts);
      } else t.w.set(0, 0, 0);
    }
    t.ts = msg.ts;
    t.p.copy(np);
    t.q.copy(nq);
    t.ta = t.te = now;
    // errore fra quello che si vede e la posa vera: si assorbe piano (salti grossi, cambi di genitore e pacchetti completi: subito)
    let snap =
      hid ||
      rep ||
      msg.full ||
      orgMoved ||
      o.position.distanceToSquared(np) > 9;
    if (!snap) {
      t.ep.subVectors(o.position, np);
      t.eq.multiplyQuaternions(o.quaternion, iq.copy(nq).invert());
      if (t.eq.w < 0) t.eq.set(-t.eq.x, -t.eq.y, -t.eq.z, -t.eq.w);
      if (t.eq.w < 0.82) snap = true; // piu' di ~70 gradi
    }
    if (snap) {
      const v = t.v.clone(),
        w = t.w.clone();
      place(t);
      t.v.copy(v);
      t.w.copy(w);
    }
    act.add(t);
  }
  // la mia origine (o quella dell'altro) si e' spostata: le radici vanno subito al posto nuovo
  if (orgMoved && K.T)
    for (const t of K.T.values())
      if (t.root) {
        target(K, t);
        t.p.copy(np);
        t.q.copy(nq);
        t.o.scale.copy(ns);
        place(t);
      }
  clearTimeout(K.sT);
  K.sT = setTimeout(() => mirrorSmooth(K), 200); // senza fotogrammi (finestra in secondo piano) i pezzi arrivano lo stesso
  for (const [i, c] of msg.ic || []) {
    const o = K.nodes[i];
    if (!o || !o.instanceColor || (K.fxIc && K.fxIc.has(i))) continue;
    const s = o.instanceColor.array,
      n = Math.min(s.length, c.length);
    for (let k = 0; k < n; k++) s[k] = c[k] / 100;
    o.instanceColor.needsUpdate = true;
  }
  for (const [i, c] of msg.im || []) {
    const o = K.nodes[i];
    if (!o || !o.isInstancedMesh) continue;
    const s = o.instanceMatrix.array,
      n = Math.min(s.length, c.length);
    for (let k = 0; k < n; k++) s[k] = c[k];
    o.instanceMatrix.needsUpdate = true;
  }
  if (msg.li && msg.li.length && !K.fxLocal) {
    const Ls = K.lights || [];
    for (const [j, I, r, g, b, v] of msg.li) {
      const l = Ls[j];
      if (!l) continue;
      l.userData.wI = I;
      l.userData.wV = v;
      l.color.setRGB(r, g, b);
    }
    const on = Ls.filter((l) => l.userData.wV && l.userData.wI > 0)
      .sort((a, b) => b.userData.wI - a.userData.wI)
      .slice(0, 4);
    for (const l of Ls) {
      const k = on.includes(l);
      l.visible = k;
      l.intensity = k ? l.userData.wI : 0;
    }
  }
  for (const q of msg.m) {
    const mt = K.mats[q[0]];
    if (!mt || (K.fxMat && K.fxMat.has(mt))) continue;
    const k = q[1];
    let j = 2;
    if (k & 1) {
      if (mt.color) mt.color.setRGB(q[j], q[j + 1], q[j + 2]);
      j += 3;
    }
    if (k & 2) {
      if (mt.emissive) mt.emissive.setRGB(q[j], q[j + 1], q[j + 2]);
      j += 3;
    }
    if (k & 4) {
      if (mt.emissiveIntensity !== undefined) mt.emissiveIntensity = q[j];
      j++;
    }
    if (k & 8) {
      if (mt.opacity !== undefined) mt.opacity = q[j];
      j++;
    }
  }
}

// chi guarda, a ogni fotogramma: posa vera + movimento previsto + errore che si spegne
export function mirrorSmooth(K) {
  if (!K.act || !K.act.size) return;
  const now = performance.now();
  for (const t of K.act) {
    const o = t.o,
      tau = Math.min(Math.max(0, now - t.ta) / 1000, EXTRA),
      dec = Math.exp((-Math.max(0, now - t.te) / 1000) * DECAY),
      wl = t.w.length(),
      mv = wl > 0 || t.v.x !== 0 || t.v.y !== 0 || t.v.z !== 0;
    if (!mv && dec < 2e-3) {
      K.act.delete(t);
      place(t);
      continue;
    }
    o.position.copy(t.p).addScaledVector(t.v, tau).addScaledVector(t.ep, dec);
    if (wl > 0)
      o.quaternion.multiplyQuaternions(
        wq.setFromAxisAngle(wv.copy(t.w).divideScalar(wl), wl * tau),
        t.q,
      );
    else o.quaternion.copy(t.q);
    if (t.eq.w < 1) o.quaternion.premultiply(eqI.identity().slerp(t.eq, dec));
    if (!o.matrixAutoUpdate) o.updateMatrix();
  }
}
