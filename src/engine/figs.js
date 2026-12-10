// Figure ferme disegnate a parte dalla gente (cassiere allo sportello, operatore in cassa): non camminano e non
// sono fra gli "agenti", ma l'altro giocatore deve vederle lo stesso sulla mia giostra.
// Riga in rete: [v, x, y, z, angolo, scala, maglia, pantaloni, look0, look1, ...posa (12 valori)]
import * as THREE from "three";

const POSE = ["tl", "kl", "tr", "kr", "al", "el", "ar", "er", "rl", "rr", "hy", "ln"];
const R2 = (v) => Math.round(v * 100) / 100;

// chi possiede la giostra: una figura disegnata in questo fotogramma (pos = posizione appena usata per disegnarla)
export function figRow(v, pos, ang, f) {
  return [
    v,
    R2(pos.x),
    R2(pos.y),
    R2(pos.z),
    R2(ang),
    R2(f.s),
    f.shirt.getHex(),
    f.pants.getHex(),
    f.look[0],
    f.look[1],
    ...POSE.map((k) => R2(f.p[k] || 0)),
  ];
}

// chi guarda: figure dell'altro, gia' portate nelle mie coordinate
export function buildForeignFigs() {
  const list = [],
    m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0);
  return {
    list,
    rows: [],
    set(rows) {
      this.rows = rows;
      list.length = rows.length;
      rows.forEach((r, i) => {
        const f = list[i] || (list[i] = { shirt: new THREE.Color(), pants: new THREE.Color(), look: [0, 0], p: {} });
        f.v = r[0];
        f.x = r[1];
        f.y = r[2];
        f.z = r[3];
        f.ang = r[4];
        f.s = r[5];
        f.shirt.setHex(r[6]);
        f.pants.setHex(r[7]);
        f.look[0] = r[8];
        f.look[1] = r[9];
        POSE.forEach((k, j) => {
          f.p[k] = r[10 + j];
        });
      });
    },
    draw(people) {
      for (const f of list) {
        m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(UP, f.ang), s.set(f.s, f.s, f.s));
        people.add(f.v, m, f.shirt, f.pants, f.look, f.p);
      }
    },
  };
}
