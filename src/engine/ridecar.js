import * as THREE from "three";
import { buildCar } from "./fleet.js";

/* ===== LA BMW DI OGNI GIOSTRA =====
   Ogni giostra montata ha la sua BMW parcheggiata ~5 m dietro (il pubblico sta dalla parte di +z, dietro = -z),
   parallela al retro della giostra. Vale per tutte le giostre, anche le prossime: il posto si calcola dai pezzi veri
   della giostra montata (niente numeri per giostra). */
export const CAR_GAP = 5;
const CAR_HALF_W = 1.0; // mezza larghezza della BMW (parcheggiata di traverso: la larghezza e' verso la giostra)

// retro della giostra (coordinate di frame): min z dei pezzi visibili vicini al centro.
// Le matrici si compongono dai pezzi in su fino a frame (quelle "del mondo" dei pezzi fermi possono essere vecchie)
const bx = new THREE.Box3();
export function rideBack(roots, frame, R = 22, dbg = null) {
  let minZ = Infinity,
    x0 = Infinity,
    x1 = -Infinity;
  const walk = (o, M) => {
    if (!o.visible || o.userData.noCarBox) return;
    if (o.matrixAutoUpdate) o.updateMatrix();
    const m = new THREE.Matrix4().multiplyMatrices(M, o.matrix);
    if ((o.isMesh || o.isInstancedMesh) && !o.isSprite && o.geometry) {
      const g = o.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.boundingBox && isFinite(g.boundingBox.min.x)) {
        bx.copy(g.boundingBox).applyMatrix4(m);
        // (solo i pezzi della giostra: niente camion parcheggiati lontano, niente cose enormi)
        const cx = (bx.min.x + bx.max.x) / 2,
          cz = (bx.min.z + bx.max.z) / 2;
        const ok = !(Math.hypot(cx, cz) > R || bx.max.x - bx.min.x > 40 || bx.max.z - bx.min.z > 40 || bx.max.y < 0.05);
        if (dbg) dbg.push([o.name || o.type, ok, +bx.min.x.toFixed(1), +bx.max.x.toFixed(1), +bx.min.z.toFixed(1), +bx.max.z.toFixed(1)]);
        if (ok) {
          if (bx.min.z < minZ) minZ = bx.min.z;
          if (bx.min.x < x0) x0 = bx.min.x;
          if (bx.max.x > x1) x1 = bx.max.x;
        }
      }
    }
    for (const c of o.children) walk(c, m);
  };
  for (const r of roots) {
    // dalla radice fino a frame
    const M = new THREE.Matrix4();
    for (let p = r.parent; p && p !== frame; p = p.parent) {
      if (p.matrixAutoUpdate) p.updateMatrix();
      M.premultiply(p.matrix);
    }
    walk(r, M);
  }
  if (!isFinite(minZ)) return { z: -12, x: 0 };
  return { z: minZ, x: (x0 + x1) / 2 };
}
// la posa della BMW (coordinate di root): centro della macchina a 5 m dal retro, muso verso +x
export function carSpot(back) {
  return { x: back.x, z: back.z - CAR_GAP - CAR_HALF_W, rotY: -Math.PI / 2 };
}
// mette una BMW (buildCar) sul posto: il centro della carrozzeria (non l'asse dietro) sul punto
export function placeCar(T, spot, frame) {
  if (!T.c0) {
    // centro della carrozzeria rispetto all'origine della macchina (staccata da tutto mentre si misura)
    const g = T.g,
      par = g.parent,
      p = g.position.clone(),
      q = g.quaternion.clone();
    if (par) par.remove(g);
    g.position.set(0, 0, 0);
    g.quaternion.identity();
    g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    T.c0 = b.getCenter(new THREE.Vector3());
    T.c0.y = 0;
    g.position.copy(p);
    g.quaternion.copy(q);
    if (par) par.add(g);
  }
  const c = T.c0.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spot.rotY),
    v = new THREE.Vector3(spot.x - c.x, 0, spot.z - c.z);
  if (frame) {
    frame.updateWorldMatrix(true, false);
    v.applyMatrix4(frame.matrixWorld);
  }
  const yaw = spot.rotY + (frame ? Math.atan2(frame.matrixWorld.elements[8], frame.matrixWorld.elements[10]) : 0);
  return { x: v.x, y: v.y, z: v.z, yaw };
}
// BMW ferma di una giostra (le giostre dei compagni, o la mia quando non si viaggia): modello vero, colore suo
export function buildParkedCar(color) {
  const T = buildCar(color);
  T.g.rotation.order = "YXZ";
  T.g.userData.noSun = 1;
  T.g.traverse((o) => {
    o.userData.noCarBox = 1;
  });
  return T;
}
// pochette: si lascia nella BMW (un riquadro invisibile da cliccare, come il vecchio furgone)
export function carHit(T, label = "BMW: lascia i soldi della pochette") {
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 4.8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.8, -1.4);
  hit.userData.ctl = { id: "van", type: "btn", label };
  hit.userData.noCarBox = 1;
  T.g.add(hit);
  return hit;
}
