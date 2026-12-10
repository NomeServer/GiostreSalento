// Oggetti tolti dalla scena (giostra dell'altro che esce o cambia, giostre di contorno quando si cambia piazza):
// si liberano geometrie, materiali e texture, altrimenti la memoria della scheda video cresce partita dopo partita.
// Si libera solo cio' che non usa piu' nessuno di quelli rimasti (materiali e texture condivisi restano).
function eachMat(o, f) {
  const m = o.material;
  if (Array.isArray(m)) m.forEach((q) => q && f(q));
  else if (m) f(m);
}
function eachTex(m, f) {
  for (const k in m) {
    const v = m[k];
    if (v && v.isTexture) f(v);
  }
  if (m.uniforms)
    for (const k in m.uniforms) {
      const v = m.uniforms[k] && m.uniforms[k].value;
      if (v && v.isTexture) f(v);
    }
}
export function disposeRoots(roots, keep) {
  for (const r of roots) r.removeFromParent();
  const used = new Set();
  for (const k of keep)
    k.traverse((o) => {
      if (o.geometry) used.add(o.geometry);
      eachMat(o, (m) => {
        used.add(m);
        eachTex(m, (t) => used.add(t));
      });
    });
  const done = new Set();
  const free = (x) => {
    if (!x || used.has(x) || done.has(x)) return;
    done.add(x);
    x.dispose();
  };
  for (const r of roots)
    r.traverse((o) => {
      free(o.geometry);
      eachMat(o, (m) => {
        eachTex(m, free);
        free(m);
      });
      if (o.isInstancedMesh && !done.has(o)) {
        done.add(o);
        o.dispose();
      }
      if (o.isLight && o.shadow && o.shadow.map) {
        o.shadow.map.dispose();
        o.shadow.map = null;
      }
    });
  return done.size;
}
