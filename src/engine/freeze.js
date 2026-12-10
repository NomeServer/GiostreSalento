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
export function freezePacked(root, keep = [], park = true) {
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
  freezeTree(root);
  for (const k of keep) if (k) k.matrixAutoUpdate = true;
  const snap = [];
  root.traverse((o) => {
    if (!o.matrixAutoUpdate) snap.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });
  return { parked, snap, i: 0, healed: 0 };
}
export function watchPacked(F, per = 400) {
  const S = F.snap;
  for (let k = 0; k < per && S.length; k++) {
    if (F.i >= S.length) F.i = 0;
    const [o, p, q, s] = S[F.i];
    if (o.matrixAutoUpdate || !o.position.equals(p) || !o.quaternion.equals(q) || !o.scale.equals(s)) {
      o.matrixAutoUpdate = true;
      S[F.i] = S[S.length - 1];
      S.pop();
      F.healed++;
    } else F.i++;
  }
}
export function meltPacked(root, F) {
  for (let j = F.parked.length - 1; j >= 0; j--) {
    const [c, p, i] = F.parked[j];
    if (c.parent) continue; // qualcuno l'ha gia' rimesso altrove
    p.add(c);
    const a = p.children;
    a.splice(a.indexOf(c), 1);
    a.splice(Math.min(i, a.length), 0, c);
  }
  thawTree(root);
}
