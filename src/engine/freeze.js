import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mergeable, mergeMesh, attrSig } from "./merge.js";
// Pezzi fermi: three ricalcola a ogni fotogramma la matrice di ogni oggetto, anche di quelli che non si muovono mai.
// Un gruppo che non si muove piu' (pezzo di Salento costruito, struttura fissa) si "congela" una volta sola:
// la matrice resta quella giusta e non si ricalcola piu'. Se un giorno va spostato: thawTree e poi si muove come sempre.
// (Un congelatore automatico con controllo a ogni fotogramma e' stato provato: costava piu' di quanto risparmiava.)
export function freezeTree(root) {
  root.traverse((o) => {
    if (o.isCamera || o.isBone || o.userData.noFreeze) return;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  root.updateMatrixWorld(true);
}
export function thawTree(root) {
  root.traverse((o) => {
    o.matrixAutoUpdate = true;
  });
}
// per le prove: pezzi congelati che qualcuno ha spostato senza aggiornare la matrice (dovrebbero essere zero)
export function staleFrozen(root) {
  const out = [];
  const m = root.matrix.clone();
  root.traverse((o) => {
    if (o.matrixAutoUpdate) return;
    m.compose(o.position, o.quaternion, o.scale);
    for (let i = 0; i < 16; i++)
      if (Math.abs(m.elements[i] - o.matrix.elements[i]) > 1e-5) {
        let path = [];
        for (let q = o; q && q !== root; q = q.parent) path.push(q.name || q.type);
        out.push(path.join("<") + " geo=" + (o.geometry ? o.geometry.type : "") + " mat=" + (o.material ? o.material.type : ""));
        break;
      }
  });
  return out;
}

// Giostra chiusa sul rimorchio (viaggio): tutto rigido, si muovono solo le radici dei mezzi.
// - i sottoalberi nascosti grandi si staccano (three aggiorna le matrici anche degli oggetti invisibili) e si
//   riattaccano al loro posto con meltPacked
// - keep: nodi che si sa che si muovono (radici dei mezzi, ruote sterzanti)
// - controllo continuo a rotazione (poche centinaia di nodi a fotogramma): un nodo congelato che qualcuno sposta
//   torna automatico da solo (si vede al massimo qualche fotogramma in ritardo, una volta)
const sizeOf = (o) => {
  let n = 0;
  o.traverse(() => n++);
  return n;
};
// opt.mounted (giostra montata, freezeMounted): i nodi gia' fermi per conto loro restano come sono (matrice intatta, e
// fermi anche dopo lo scongelamento); il cane da guardia controlla anche visibilita', materiale, geometria e genitore.
export function freezePacked(root, keep = [], park = true, opt = {}) {
  const parked = [];
  // i nodi in keep non si staccano mai: qualcuno li tiene in mano (es. il secondo rimorchio del Free Style)
  const ks = new Set(keep.filter(Boolean));
  const walk = (o) => {
    for (const c of o.children.slice()) {
      if (park && !c.visible && !c.isLight && !ks.has(c) && sizeOf(c) >= 40) {
        parked.push([c, o, o.children.indexOf(c)]);
        o.remove(c);
      } else walk(c);
    }
  };
  walk(root);
  const was = [];
  if (opt.mounted) {
    root.traverse((o) => {
      if (!o.matrixAutoUpdate) was.push(o);
      else if (!(o.isCamera || o.isBone || o.userData.noFreeze)) {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      }
    });
    root.updateMatrixWorld(true);
  } else freezeTree(root);
  for (const k of keep) if (k) k.matrixAutoUpdate = true;
  const snap = [],
    at = new Map();
  root.traverse((o) => {
    if (o.matrixAutoUpdate) return;
    const e = [o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, o.material, o.geometry, o.parent];
    snap.push(e);
    at.set(o, e);
  });
  return { parked, snap, at, was: opt.mounted ? was : null, i: 0, healed: 0, touched: 0 };
}
// F.touch (giostra montata col guscio unito): chiamato per ogni nodo che si e' mosso (moved) o che ha cambiato
// visibilita', materiale, geometria o genitore; il guscio che ne dipende si scioglie e si rifa' senza di lui.
export function watchPacked(F, per = 400) {
  const S = F.snap;
  for (let k = 0; k < per && S.length; k++) {
    if (F.i >= S.length) F.i = 0;
    const e = S[F.i],
      o = e[0];
    if (o.matrixAutoUpdate || !o.position.equals(e[1]) || !o.quaternion.equals(e[2]) || !o.scale.equals(e[3])) {
      o.matrixAutoUpdate = true;
      S[F.i] = S[S.length - 1];
      S.pop();
      if (F.at) F.at.delete(o);
      F.healed++;
      if (F.touch) F.touch(o, true);
    } else {
      if (F.touch && (o.visible !== e[4] || o.material !== e[5] || o.geometry !== e[6] || o.parent !== e[7])) {
        const onlyMat = o.visible === e[4] && o.geometry === e[6] && o.parent === e[7];
        e[4] = o.visible;
        e[5] = o.material;
        e[6] = o.geometry;
        e[7] = o.parent;
        F.touch(o, false, onlyMat);
      }
      F.i++;
    }
  }
  // giostra montata: un sottoalbero parcheggiato (era nascosto) che qualcuno rende visibile torna al suo posto
  if (F.unpark)
    for (let j = F.parked.length - 1; j >= 0; j--) {
      const [c, p, i] = F.parked[j];
      if (!c.visible || c.parent) continue;
      p.add(c);
      const a = p.children;
      a.splice(a.indexOf(c), 1);
      a.splice(Math.min(i, a.length), 0, c);
      F.parked.splice(j, 1);
      F.touched++;
    }
}
export function meltPacked(root, F) {
  if (F.shadows) for (const g of [...F.shadows]) unshadow(F, g);
  if (F.groups) for (const g of [...F.groups]) dissolve(F, g);
  for (let j = F.parked.length - 1; j >= 0; j--) {
    const [c, p, i] = F.parked[j];
    if (c.parent) continue; // qualcuno l'ha gia' rimesso altrove
    p.add(c);
    const a = p.children;
    a.splice(a.indexOf(c), 1);
    a.splice(Math.min(i, a.length), 0, c);
  }
  thawTree(root);
  if (F.was) for (const o of F.was) o.matrixAutoUpdate = false;
}

// ---------- giostra montata: congelata e guscio unito ----------
// A montaggio finito la giostra si congela (freezePacked, keep = le parti che la giostra muove) e, dopo un po' di
// assestamento, i pezzi fermi si uniscono per CORPO RIGIDO e materiale: corpo = il primo antenato che si muove (keep, o un
// nodo che il cane da guardia ha visto muoversi), altrimenti la radice. La mesh unita sta dentro al corpo; gli originali
// si STACCANO dalla scena (regola: nascosto = staccato, mai visible=false) e restano pronti. Il cane da guardia
// (watchPacked) li controlla anche staccati: se un pezzo si muove, si accende/spegne, cambia materiale o genitore, il
// guscio che lo contiene si scioglie e si rifa' senza di lui. Un nodo toccato due volte non si unisce piu'.
// meltPacked scioglie tutto e rimette ogni pezzo al suo posto.
export function freezeMounted(root, keep = []) {
  const F = freezePacked(root, keep, true, { mounted: true });
  Object.assign(F, { root, unpark: true, groups: new Set(), dep: new Map(), hot: new Map(), skip: null, shadows: new Set(), shadowOn: true });
  F.touch = (o, moved, onlyMat) => touch(F, o, moved, onlyMat);
  return F;
}
// unisce il guscio (dopo l'assestamento): skip(o) = pezzi da lasciare a se' (comandi, ecc.)
export function mergeFrozen(F, skip) {
  F.skip = skip || null;
  const list = [];
  F.root.traverse((o) => list.push(o));
  build(F, list);
  if (F.shadowOn) for (const b of allBodies(F)) shadowBody(F, b);
  return F.groups.size;
}
const _inv = new THREE.Matrix4(),
  _rel = new THREE.Matrix4();
// il corpo rigido di un pezzo, o null se non si puo' unire (nascosto, sotto un nodo irrequieto, fuori dalla radice)
function bodyOf(F, o) {
  if (!o.visible || o.matrixAutoUpdate || (F.hot.get(o) || 0) >= 2) return null;
  let b = null;
  for (let p = o.parent; ; p = p.parent) {
    if (!p || !p.visible || (F.hot.get(p) || 0) >= 2) return null;
    if (p === F.root) return b || p;
    if (!b && p.matrixAutoUpdate) b = p;
  }
}
function build(F, list) {
  const buckets = new Map();
  for (const o of list) {
    if (o.children.length || !mergeable(o) || (F.skip && F.skip(o))) continue;
    const b = bodyOf(F, o);
    if (!b) continue;
    const k = [b.id, o.material.id, attrSig(o.geometry), o.castShadow, o.receiveShadow, o.layers.mask, o.renderOrder, o.frustumCulled].join("|");
    let q = buckets.get(k);
    if (!q) buckets.set(k, (q = { b, list: [] }));
    q.list.push(o);
  }
  const bodies = new Set();
  if (!buckets.size) return bodies;
  F.root.updateMatrixWorld(true);
  for (const { b, list } of buckets.values()) {
    bodies.add(b);
    if (list.length < 2) continue;
    _inv.copy(b.matrixWorld).invert();
    const m = mergeMesh(list, (o) => _rel.multiplyMatrices(_inv, o.matrixWorld));
    if (!m) continue;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    b.add(m);
    const g = { mesh: m, body: b, items: [], deps: [] };
    for (const o of list) {
      const p = o.parent;
      g.items.push([o, p, p.children.indexOf(o)]);
      p.remove(o);
      o.userData.merged = g;
      const e = F.at.get(o);
      if (e) e[7] = null;
      for (let n = o, up = p; n && n !== b; n = up, up = n && n.parent) {
        let s = F.dep.get(n);
        if (!s) F.dep.set(n, (s = new Set()));
        if (!s.has(g)) {
          s.add(g);
          g.deps.push(n);
        }
      }
    }
    F.groups.add(g);
  }
  return bodies;
}
function dissolve(F, g) {
  g.mesh.removeFromParent();
  g.mesh.geometry.dispose();
  const back = [];
  for (let j = g.items.length - 1; j >= 0; j--) {
    const [o, p, i] = g.items[j];
    o.userData.merged = null;
    back.push(o);
    if (o.parent) continue; // qualcuno l'ha gia' rimesso altrove
    p.add(o);
    const a = p.children;
    a.splice(a.indexOf(o), 1);
    a.splice(Math.min(i, a.length), 0, o);
    o.matrixWorldNeedsUpdate = true;
    const e = F.at.get(o);
    if (e) e[7] = p;
  }
  for (const n of g.deps) {
    const s = F.dep.get(n);
    if (s && s.delete(g) && !s.size) F.dep.delete(n);
  }
  F.groups.delete(g);
  return back;
}
function touch(F, o, moved, onlyMat) {
  F.touched++;
  let gs = F.dep.get(o);
  // cambiato solo il materiale (una spia che si accende): all'ombra non interessa
  if (onlyMat && gs && ![...gs].some((g) => !g.shadow)) return;
  F.hot.set(o, (F.hot.get(o) || 0) + 1);
  if (!gs || !gs.size) return;
  // prima si sciolgono i gusci d'ombra dei corpi toccati (i pezzi tornano a fare ombra da se'), poi i gusci per
  // materiale; rifatti questi, si rifanno le ombre dei corpi
  const bodies = new Set();
  for (const g of gs) bodies.add(g.body);
  for (const g of [...F.shadows]) if (bodies.has(g.body)) unshadow(F, g);
  const back = [];
  for (const g of [...gs]) if (!g.shadow) back.push(...dissolve(F, g));
  for (const b of build(F, back)) bodies.add(b);
  if (F.shadowOn) for (const b of bodies) shadowBody(F, b);
}

// ---------- guscio d'OMBRA per corpo rigido ----------
// Nelle passate d'ombra conta solo la profondita': il materiale non serve. Per ogni corpo rigido, i pezzi fermi che
// fanno ombra (i gusci per materiale e i pezzi rimasti a se') diventano UN solo disegno con le sole posizioni, sullo
// strato SHADOW_L: lo vedono soltanto le telecamere d'ombra dei faretti (main.js accende lo strato su di loro), mai la
// vista. I pezzi che rappresenta smettono di fare ombra da se' (castShadow=false) e la riprendono quando si scioglie.
// Restano fuori (fanno ombra da se') i pezzi il cui disegno d'ombra dipende dal materiale: ritaglio alfa, rilievo,
// piani di taglio, materiale d'ombra proprio. Il lato della faccia che fa ombra si conserva: un guscio per lato.
// Le ombre del sole hanno il loro strato (main.js SUN_L) e non vedono questo.
export const SHADOW_L = 6;
const _shMat = new Map();
function shadowMat(side, shadowSide) {
  const k = side + "|" + shadowSide;
  let m = _shMat.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false });
    m.shadowSide = shadowSide;
    m.name = "guscio d'ombra";
    _shMat.set(k, m);
  }
  return m;
}
const shadowPlain = (o) => {
  const m = o.material;
  return (
    !Array.isArray(m) &&
    m.visible &&
    !m.wireframe &&
    !(m.alphaTest > 0 && (m.map || m.alphaMap)) &&
    !m.alphaToCoverage &&
    !(m.displacementMap && m.displacementScale !== 0) &&
    !(m.clippingPlanes && m.clippingPlanes.length) &&
    !o.customDepthMaterial &&
    !o.customDistanceMaterial &&
    !o.isInstancedMesh &&
    !o.isSkinnedMesh &&
    !o.morphTargetInfluences
  );
};
const _ch = new THREE.Matrix4(),
  _id = new THREE.Matrix4();
// pezzo che puo' entrare nel guscio d'ombra: come per l'unione, ma il materiale conta solo per cio' che cambia la
// profondita' (shadowPlain); trasparenza e disegno a se' (onBeforeRender) nell'ombra non contano
// (le unioni fatte dalla giostra stessa nel modello sono pezzi fermi come gli altri; le mie si prendono a parte)
const shadowable = (o) =>
  o.isMesh &&
  !o.userData.isShadowShell &&
  !o.userData.merged &&
  o.visible &&
  o.castShadow &&
  (o.layers.mask & 1) !== 0 &&
  o.parent &&
  o.material &&
  o.geometry &&
  o.geometry.isBufferGeometry &&
  o.geometry.attributes.position &&
  !o.geometry.groups.length &&
  !(o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) &&
  shadowPlain(o);
// matrice del pezzo rispetto al corpo, dalle matrici locali (i nodi fra i due sono congelati: le loro matrici sono buone)
function relTo(o, b) {
  _ch.copy(o.matrix);
  for (let p = o.parent; p && p !== b; p = p.parent) _ch.premultiply(p.matrix);
  return _ch;
}
function shadowBody(F, b) {
  if (!b.parent && b !== F.root) return;
  const buckets = new Map();
  const add = (o) => {
    const m = o.material,
      k = m.side + "|" + m.shadowSide;
    let q = buckets.get(k);
    if (!q) buckets.set(k, (q = { side: m.side, shadowSide: m.shadowSide, list: [] }));
    q.list.push(o);
  };
  const mine = new Set([...F.groups].map((g) => g.mesh));
  // il corpo stesso, se e' una mesh (si muove col corpo: matrice identita')
  if (b !== F.root && shadowable(b)) add(b);
  b.traverse((o) => {
    if (o === b || !o.castShadow || !o.visible) return;
    if (mine.has(o)) {
      if (o.parent === b && shadowPlain(o)) add(o);
      return;
    }
    // i comandi (F.skip) restano fuori dai gusci per materiale ma non da quello d'ombra
    if (o.children.length || !shadowable(o) || bodyOf(F, o) !== b) return;
    add(o);
  });
  for (const { side, shadowSide, list } of buckets.values()) {
    if (list.length < 2) continue;
    const gs = [];
    for (const o of list) {
      const src = o.geometry,
        g = new THREE.BufferGeometry();
      g.setAttribute("position", src.attributes.position.clone());
      if (src.index) g.setIndex(src.index.clone());
      const M = o === b ? _id : mine.has(o) ? o.matrix : relTo(o, b);
      g.applyMatrix4(M);
      if (M.determinant() < 0) flipIdx(g);
      gs.push(g);
    }
    // tutti con indice o tutti senza
    if (gs.some((g) => g.index) && gs.some((g) => !g.index)) for (let i = 0; i < gs.length; i++) if (gs[i].index) gs[i] = gs[i].toNonIndexed();
    const geo = mergeGeometries(gs, false);
    gs.forEach((g) => g.dispose());
    if (!geo) continue;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, shadowMat(side, shadowSide));
    mesh.layers.set(SHADOW_L);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.name = "guscio d'ombra";
    mesh.userData.isMerge = 1;
    mesh.userData.noMerge = 1;
    mesh.userData.isShadowShell = 1;
    b.add(mesh);
    const g = { shadow: true, mesh, body: b, items: list.slice(), deps: [] };
    for (const o of list) {
      o.castShadow = false;
      for (let n = o; n && n !== b; n = n.parent) {
        let s = F.dep.get(n);
        if (!s) F.dep.set(n, (s = new Set()));
        if (!s.has(g)) {
          s.add(g);
          g.deps.push(n);
        }
      }
    }
    F.shadows.add(g);
  }
}
// i corpi rigidi: la radice e ogni nodo che si muove (keep, o visto muoversi dal cane da guardia)
function allBodies(F) {
  const out = [];
  F.root.traverse((o) => {
    if (o === F.root || (o.matrixAutoUpdate && (o.children.length || o.isMesh))) out.push(o);
  });
  return out;
}
function unshadow(F, g) {
  g.mesh.removeFromParent();
  g.mesh.geometry.dispose();
  for (const o of g.items) o.castShadow = true;
  for (const n of g.deps) {
    const s = F.dep.get(n);
    if (s && s.delete(g) && !s.size) F.dep.delete(n);
  }
  F.shadows.delete(g);
}
function flipIdx(g) {
  if (!g.index) {
    const A = g.attributes.position,
      a = A.array;
    for (let i = 0; i + 8 < a.length; i += 9)
      for (let k = 0; k < 3; k++) {
        const t = a[i + 3 + k];
        a[i + 3 + k] = a[i + 6 + k];
        a[i + 6 + k] = t;
      }
    return;
  }
  const a = g.index.array;
  for (let i = 0; i + 2 < a.length; i += 3) {
    const t = a[i + 1];
    a[i + 1] = a[i + 2];
    a[i + 2] = t;
  }
}
// acceso/spento a mano (misure e confronti): spento scioglie tutti i gusci d'ombra e non li rifa'
export function shadowShells(F, on) {
  if (!F || !F.shadows) return 0;
  F.shadowOn = !!on;
  for (const g of [...F.shadows]) unshadow(F, g);
  if (on) {
    for (const b of allBodies(F)) shadowBody(F, b);
  }
  return F.shadows.size;
}
