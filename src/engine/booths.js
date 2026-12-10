/* ===== POSTI DELLE CASSE =====
   Stanno nel motore perche' li usano piu' giostre e le luci comuni: la cassa del Crazy Dance (BOOTH) e quella del
   Free Style (BOOTH_FS). Ognuna ha w() (locale -> mondo) e l() (mondo -> locale) secondo la sua rotazione ry. */
import { V } from "./util.js";

export const boothFns = (B) => {
  B.ry = 0;
  B.w = (x, z) => {
    const c = Math.cos(B.ry),
      n = Math.sin(B.ry);
    return [B.x + x * c + z * n, B.z - x * n + z * c];
  };
  B.l = (x, z) => {
    const c = Math.cos(B.ry),
      n = Math.sin(B.ry),
      a = x - B.x,
      b = z - B.z;
    return [a * c - b * n, a * n + b * c];
  };
  return B;
};
// Crazy Dance: centro cassa (fuori pedana, a sinistra); y = pedana del Crazy (0.73) + 0.06
export const BOOTH = boothFns(V(-9.21, 0.73 + 0.06, 8.65));
// Free Style: la sua posizione (in piazza / in due ci sono tutte e due le giostre)
export const BOOTH_FS = boothFns(V(8.5, 0.75, 7.55));
