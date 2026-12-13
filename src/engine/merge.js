// Pezzi uguali in un solo disegno: i pezzi fermi di una giostra che hanno lo stesso genitore e lo stesso materiale
// vengono uniti in una sola mesh (stessa posizione, stesso materiale: identici a vederli). Gli originali restano dove
// sono (la rete, il montaggio, i comandi continuano a usarli) ma non si disegnano piu' (layers a zero).
// Appena uno di loro si muove, cambia materiale, si nasconde o cambia genitore, il gruppo si scioglie nello stesso
// fotogramma e tutto torna come prima; se poi resta fermo di nuovo, si riunisce.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const OBR = THREE.Object3D.prototype.onBeforeRender,
  WAIT = 3; // passaggi (secondi) da fermo prima di unire
function snap(o, s) {
  const p = o.position,
    q = o.quaternion,
    c = o.scale;
  s[0] = p.x;
  s[1] = p.y;
  s[2] = p.z;
  s[3] = q._x;
  s[4] = q._y;
  s[5] = q._z;
  s[6] = q._w;
  s[7] = c.x;
  s[8] = c.y;
  s[9] = c.z;
  return s;
}
function same(o, s) {
  const p = o.position,
    q = o.quaternion,
    c = o.scale;
  return (
    s[0] === p.x &&
    s[1] === p.y &&
    s[2] === p.z &&
    s[3] === q._x &&
    s[4] === q._y &&
    s[5] === q._z &&
    s[6] === q._w &&
    s[7] === c.x &&
    s[8] === c.y &&
    s[9] === c.z
  );
}
export const attrSig = (g) =>
  Object.keys(g.attributes)
    .filter((k) => k !== "aObj")
    .sort()
    .map((k) => k + g.attributes[k].itemSize + (g.attributes[k].normalized ? "n" : "") + g.attributes[k].array.constructor.name)
    .join(",") + (g.index ? "|i" : "|n");

// pezzo che si puo' unire (criterio comune: anche freeze.js lo usa per il guscio delle giostre montate)
export const mergeable = (o) =>
  o.isMesh &&
  !o.isInstancedMesh &&
  !o.isSkinnedMesh &&
  !o.isBatchedMesh &&
  !o.userData.isMerge &&
  !o.userData.merged &&
  !o.userData.noMerge &&
  o.visible &&
  o.layers.mask !== 0 &&
  o.parent &&
  o.material &&
  !Array.isArray(o.material) &&
  !o.material.transparent &&
  !o.material.userData.objSpace &&
  o.onBeforeRender === OBR &&
  o.geometry &&
  o.geometry.isBufferGeometry &&
  o.geometry.attributes.position &&
  !o.geometry.groups.length &&
  !(o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length);
// la mesh unita di una lista di pezzi con lo stesso materiale; rel(o) = matrice del pezzo nello spazio di chi la terra'
// (qui il genitore comune; in freeze.js il corpo rigido). Non la aggiunge alla scena.
export function mergeMesh(list, rel) {
  const mat = list[0].material,
    gs = [];
  for (const o of list) {
    const M = rel(o),
      src = o.geometry,
      g = src.clone();
    // lo "sporco" dei metalli si calcola sulle coordinate proprie del pezzo: si conservano quelle originali
    if (mat.userData.macro) g.setAttribute("aObj", (src.attributes.aObj || src.attributes.position).clone());
    else if (g.attributes.aObj) g.deleteAttribute("aObj");
    g.applyMatrix4(M);
    // pezzo specchiato (scala negativa): three gira le facce in base all'oggetto, che nell'unione non e' piu' specchiato
    if (M.determinant() < 0) flip(g);
    for (const k of Object.keys(g.attributes)) if (!(k in src.attributes) && k !== "aObj") g.deleteAttribute(k);
    gs.push(g);
  }
  const geo = mergeGeometries(gs, false);
  gs.forEach((g) => g.dispose());
  if (!geo) return null;
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  const m = new THREE.Mesh(geo, mat),
    o0 = list[0];
  m.castShadow = o0.castShadow;
  m.receiveShadow = o0.receiveShadow;
  m.layers.mask = o0.layers.mask;
  m.renderOrder = o0.renderOrder;
  m.frustumCulled = o0.frustumCulled;
  m.userData.isMerge = 1;
  m.userData.noMerge = 1;
  m.name = "unione";
  return m;
}
function flip(g) {
  if (g.index) {
    const a = g.index.array;
    for (let i = 0; i + 2 < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    return;
  }
  for (const k of Object.keys(g.attributes)) {
    const A = g.attributes[k],
      n = A.itemSize,
      a = A.array;
    for (let v = 0; v + 2 < A.count; v += 3)
      for (let j = 0; j < n; j++) {
        const i1 = (v + 1) * n + j,
          i2 = (v + 2) * n + j,
          t = a[i1];
        a[i1] = a[i2];
        a[i2] = t;
      }
  }
}

export function buildMerger(opts) {
  const groups = new Set(),
    cand = new WeakMap();
  let t = 0;
  const ok = (o) => mergeable(o) && !(opts.skip && opts.skip(o));
  function changed(it) {
    const o = it.o;
    return (
      o.parent !== it.par ||
      o.material !== it.mat ||
      o.geometry !== it.geo ||
      !o.visible ||
      o.layers.mask !== 0 ||
      o.castShadow !== it.cs ||
      o.receiveShadow !== it.rs ||
      !same(o, it.s)
    );
  }
  function dissolve(g) {
    for (const it of g.items) {
      if (it.o.layers.mask === 0) it.o.layers.mask = it.mask;
      if (it.fz) {
        it.o.matrixAutoUpdate = it.mau;
        it.o.matrixWorldAutoUpdate = it.mwau;
        it.o.matrixWorldNeedsUpdate = true;
      }
      it.o.userData.merged = null;
      const c = cand.get(it.o);
      if (c) c.n = 0;
    }
    g.mesh.removeFromParent();
    g.mesh.geometry.dispose();
    groups.delete(g);
  }
  function merge(list) {
    const par = list[0].parent,
      mat = list[0].material,
      m = mergeMesh(list, (o) => {
        o.updateMatrix();
        return o.matrix;
      });
    if (!m) return false;
    par.add(m);
    const g = { mesh: m, items: [] };
    for (const o of list) {
      g.items.push({
        o,
        par,
        mat,
        geo: o.geometry,
        cs: o.castShadow,
        rs: o.receiveShadow,
        mask: o.layers.mask,
        s: snap(o, new Float64Array(10)),
        mau: o.matrixAutoUpdate,
        mwau: o.matrixWorldAutoUpdate,
        fz: !o.children.length,
      });
      o.layers.mask = 0;
      o.userData.merged = g;
      // non si disegna: la sua matrice nel mondo non serve a ogni fotogramma (sotto un braccio che si muove sono migliaia)
      // (three ricalcola anche la matrice propria a ogni fotogramma: si ferma pure quella, tanto se si muove il gruppo si scioglie)
      if (!o.children.length) {
        o.matrixAutoUpdate = false;
        o.matrixWorldAutoUpdate = false;
      }
    }
    groups.add(g);
    return true;
  }
  const M = {
    on: true,
    get groups() {
      return groups.size;
    },
    get merged() {
      let n = 0;
      for (const g of groups) n += g.items.length;
      return n;
    },
    // prima di ogni disegno
    update(dt) {
      for (const g of groups)
        for (const it of g.items)
          if (!M.on || changed(it)) {
            dissolve(g);
            break;
          }
      if (!M.on || (t -= dt) > 0) return;
      t = 1;
      const buckets = new Map(),
        seen = new Set();
      for (const r of opts.roots())
        r.traverse((o) => {
          if (o.userData.isMerge) seen.add(o);
          if (!ok(o)) return;
          let c = cand.get(o);
          if (!c || c.geo !== o.geometry || c.mat !== o.material || !same(o, c.s)) {
            if (!c) cand.set(o, (c = { s: new Float64Array(10), n: 0 }));
            snap(o, c.s);
            c.geo = o.geometry;
            c.mat = o.material;
            c.n = 0;
            return;
          }
          if (++c.n < WAIT) return;
          const k =
            o.parent.id +
            "|" +
            o.material.id +
            "|" +
            attrSig(o.geometry) +
            "|" +
            o.castShadow +
            o.receiveShadow +
            "|" +
            o.layers.mask +
            "|" +
            o.renderOrder +
            o.frustumCulled;
          let b = buckets.get(k);
          if (!b) buckets.set(k, (b = []));
          b.push(o);
        });
      // gruppi di giostre tolte (l'altro giocatore se n'e' andato): si dimenticano
      for (const g of [...groups]) if (!seen.has(g.mesh)) dissolve(g);
      for (const list of buckets.values()) if (list.length >= 2) merge(list);
    },
    clear() {
      for (const g of [...groups]) dissolve(g);
    },
  };
  return M;
}
