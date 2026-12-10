// Geometrie uguali condivise: tanti pezzi (bulloni, gradini, tubi) hanno ognuno la sua copia identica della stessa forma.
// Qui i pezzi uguali usano una sola copia (meno memoria della scheda video). Si condividono solo forme mai modificate;
// se il gioco ne modifica una (raro), quel pezzo torna subito alla sua copia originale.
const STATIC = 35044; // THREE.StaticDrawUsage
const MAXF = 60000; // forme molto grandi: sono uniche, non serve confrontarle
function attrs(g) {
  const a = Object.keys(g.attributes).sort();
  return a.map((k) => g.attributes[k]);
}
function eligible(g) {
  if (!g || !g.isBufferGeometry || g.userData.noShare) return false;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  const p = g.attributes.position;
  if (!p || p.array.length > MAXF) return false;
  for (const a of attrs(g)) if (a.isInterleavedBufferAttribute || a.version !== 0 || a.usage !== STATIC) return false;
  if (g.index && g.index.version !== 0) return false;
  return true;
}
function hash(g) {
  let h = 2166136261 >>> 0;
  const mix = (v) => {
    h = Math.imul(h ^ v, 16777619) >>> 0;
  };
  for (const k of Object.keys(g.attributes).sort()) {
    const a = g.attributes[k].array;
    for (let i = 0; i < k.length; i++) mix(k.charCodeAt(i));
    mix(a.length);
    const u = a.byteOffset % 4 === 0 ? new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2) : a;
    for (let i = 0; i < u.length; i++) mix(u[i]);
  }
  if (g.index) {
    const a = g.index.array;
    mix(a.length);
    for (let i = 0; i < a.length; i++) mix(a[i]);
  }
  for (const gr of g.groups) mix(gr.start * 7 + gr.count * 13 + (gr.materialIndex || 0));
  return h;
}
function equal(a, b) {
  const ka = Object.keys(a.attributes).sort(),
    kb = Object.keys(b.attributes).sort();
  if (ka.join() !== kb.join()) return false;
  for (const k of ka) {
    const x = a.attributes[k],
      y = b.attributes[k];
    if (x.itemSize !== y.itemSize || x.normalized !== y.normalized || x.array.constructor !== y.array.constructor) return false;
    const p = x.array,
      q = y.array;
    if (p.length !== q.length) return false;
    for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
  }
  if (!!a.index !== !!b.index) return false;
  if (a.index) {
    const p = a.index.array,
      q = b.index.array;
    if (p.length !== q.length) return false;
    for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
  }
  if (a.groups.length !== b.groups.length) return false;
  return a.groups.every(
    (g, i) => g.start === b.groups[i].start && g.count === b.groups[i].count && g.materialIndex === b.groups[i].materialIndex,
  );
}
const vers = (g) => attrs(g).reduce((s, a) => s + a.version, 0) + (g.index ? g.index.version : 0);

export function buildSharer() {
  const canon = new Map(), // hash -> [geometrie]
    seen = new WeakSet(),
    watch = [];
  const S = {
    get shared() {
      return watch.length;
    },
    // pezzi nuovi delle radici date
    run(roots) {
      for (const r of roots)
        r.traverse((o) => {
          if (!o.isMesh || o.isSkinnedMesh || o.userData.isMerge) return;
          const g = o.geometry;
          if (seen.has(o) || !eligible(g)) return;
          seen.add(o);
          const k = hash(g);
          let list = canon.get(k);
          if (!list) canon.set(k, (list = []));
          const c = list.find((q) => q === g || equal(q, g));
          if (!c) return list.push(g);
          if (c === g) return;
          o.geometry = c;
          watch.push({ o, orig: g, c, v: vers(g), vc: vers(c) });
        });
    },
    // ogni tanto: qualcuno ha modificato una forma condivisa (o l'originale)? quel pezzo torna alla sua
    check() {
      for (let i = watch.length - 1; i >= 0; i--) {
        const w = watch[i];
        if (w.o.geometry !== w.c) {
          watch.splice(i, 1);
          continue;
        }
        if (vers(w.orig) !== w.v || vers(w.c) !== w.vc) {
          w.o.geometry = w.orig;
          watch.splice(i, 1);
        }
      }
    },
  };
  return S;
}
