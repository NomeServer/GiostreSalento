/* ===== RIUNIONE DEI GIOSTRAI: LA GEOMETRIA DELLA DISPOSIZIONE =====
   Estratta da Viaggio/src/mapui.js (righe 653-733, "riunione dei giostrai") il 2026-12-12: solo la geometria
   (rettangoli girati, sovrapposizione, distanze, regola dello spazio davanti, proposta di partenza). La mappa,
   findSlots e il pannello restano nel viaggio.
   Il mondo non c'e': chi chiama passa SPAZIO, cioe' il controllo "qui c'e' posto?" del suo terreno.
     spazio.ok(o, largo)  -> true se il rettangolo o {x, z, th, hw, hd, me} sta sul terreno libero
                             (largo = true: controllo piu' severo, quello che la proposta automatica usava con W.free(..., true))
   Nel viaggio era: tileOk + (o.me ? freeSite(x, z, th, FP, largo) : free(x, z, hw, hd, th, largo)).
   Un oggetto o: { x, z, th, hw, hd, me?, k?, name? }  (hw, hd = mezze misure; me = la mia giostra) */

/* Distanze: COPIATE COME DATI da mapui.js, non riviste. Il commento originale diceva:
   "fra due attrazioni si lasciano 2 m (1 m per parte); il Super Tagada' vuole 4 m (lato cassa)".
   Il codice pero' dava al Tagada' 3 m per parte (gapOf = 3), non 2: si riporta il numero del codice cosi' com'e'.
   DA RIFARE nella tappa 2 per le quattro giostre vere (il Tagada' qui non esiste): vedi NOTE_PIAZZA.md. */
export const DISTANZE = {
  perParte: 1, // m per lato fra due attrazioni qualsiasi
  speciali: [{ chi: /tagad/i, k: "tagada", perParte: 3 }], // per k o per nome
  tolleranza: 0.02, // m tolti alla distanza (era "gapOf(a) - 0.02")
  // spazio davanti alla mia giostra (per la fila): rettangolo 18 x 16 m, centrato 24 m davanti
  davanti: { dist: 24, hw: 9, hd: 8 },
};
// proposta di partenza: anelli attorno alla mia giostra (stessi numeri di mapui.js)
export const PROPOSTA = { margine: 2, passo: 6, rMax: 130, angoli: 28, spicchi: 14 /* passo angolare = PI / 14 */, fallbackX: 30, fallbackZ: 9 };

export const gapOf = (o) => {
  for (const s of DISTANZE.speciali) if (o.k === s.k || s.chi.test(o.name || "")) return s.perParte;
  return DISTANZE.perParte;
};
export const corners = (o, m = 0) => {
  const c = Math.cos(o.th),
    s = Math.sin(o.th);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => [o.x + u * (o.hw + m) * c - v * (o.hd + m) * s, o.z + u * (o.hw + m) * s + v * (o.hd + m) * c]);
};
// due rettangoli girati (con la loro distanza attorno) si toccano? (assi separatori)
export const overlap = (a, b) => {
  const A0 = corners(a, gapOf(a) - DISTANZE.tolleranza),
    B0 = corners(b, gapOf(b) - DISTANZE.tolleranza);
  for (const P of [A0, B0])
    for (let i = 0; i < 2; i++) {
      const nx = P[i + 1][1] - P[i][1],
        nz = P[i][0] - P[i + 1][0],
        pr = (Q) => {
          let lo = 1e9,
            hi = -1e9;
          for (const q of Q) {
            const d = q[0] * nx + q[1] * nz;
            lo = Math.min(lo, d);
            hi = Math.max(hi, d);
          }
          return [lo, hi];
        },
        [a0, a1] = pr(A0),
        [b0, b1] = pr(B0);
      if (a1 < b0 || b1 < a0) return false;
    }
  return true;
};
// "" = ci sta; altrimenti il motivo: "case" (terreno), "altri" (un'altra giostra), "davanti" (lo spazio della fila)
export const fits = (o, list, spazio) => {
  if (!spazio.ok(o, false)) return "case";
  const D = DISTANZE.davanti;
  for (const q of list)
    if (q !== o) {
      if (overlap(o, q)) return "altri";
      if (q.me && overlap(o, { x: q.x - D.dist * Math.sin(q.th), z: q.z + D.dist * Math.cos(q.th), th: q.th, hw: D.hw, hd: D.hd }) && !o.me)
        return "davanti";
    }
  return "";
};
// proposta di partenza: ognuno nel primo posto libero attorno alla mia giostra (items[0]), girato verso di lei.
// c = { a0 } angolo da cui partire (nel viaggio: la direzione della strada)
export const layout = (items, c, spazio) => {
  const me = items[0],
    P = PROPOSTA;
  for (let i = 1; i < items.length; i++) {
    const o = items[i];
    o.x = me.x;
    o.z = me.z;
    let done = false;
    for (let R = Math.min(me.hw, me.hd) + Math.min(o.hw, o.hd) + P.margine; R < P.rMax && !done; R += P.passo)
      for (let k = 0; k < P.angoli && !done; k++) {
        const a = c.a0 + ((k & 1 ? -1 : 1) * Math.ceil(k / 2) * Math.PI) / P.spicchi,
          x = me.x + Math.cos(a) * R,
          z = me.z + Math.sin(a) * R,
          t0 = Math.atan2(me.x - x, me.z - z);
        for (const th of [-t0, me.th, me.th + Math.PI / 2, me.th + Math.PI]) {
          o.x = x;
          o.z = z;
          o.th = th;
          if (!fits(o, items.slice(0, i), spazio) && spazio.ok(o, true)) {
            done = true;
            break;
          }
        }
      }
    if (!done) {
      o.x = me.x + P.fallbackX;
      o.z = me.z + i * P.fallbackZ;
    }
  }
};
