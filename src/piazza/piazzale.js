/* ===== LA PIAZZA: DOVE STANNO LE QUATTRO GIOSTRE (geometria pura, senza three) =====
   PIAZZA = le giostre insieme con la riunione; PIAZZALE = la mia giostra da sola (il terreno di sempre, qui non c'entra).
   Un solo terreno per tutte le giostre (non uno per giostra: ogni terreno in piu' e' un'altra serie di muri, urti,
   zone della folla e percorsi dei camion in coordinate del mondo). La MIA giostra sta sempre all'origine, girata col
   pubblico verso +z; i compagni (al massimo MAX_COMP, company.js) li dispone riunione.layout attorno a lei.
   Il "c'e' posto?" (spazio.ok) ha CINQUE aree vietate per un compagno:
     1) i BORDI del piazzale;
     2) il CANTIERE LOCALE della mia giostra (misurato da montaggio e smontaggio veri: tools/piazza/cantiere.mjs);
     3) lo SPAZIO DELLA FILA davanti alla mia (riunione.js DISTANZE.davanti, controllato da fits);
     4) le ZONE DELLA MIA FOLLA (misurate dalla gente vera: tools/piazza/folla.mjs);
     5) la CORSIA DEI CAMION dall'ingresso fisso.
   E in piu', perche' la corsia non attraversi la fila o la folla di nessuna delle quattro: la fila e la folla di un
   compagno (misurate con la sua gente, follaComp) non toccano la corsia (e stanno dentro il piazzale).
   Le misure arrivano da piazzale_dati.js (generato: tools/piazza/piazzale_dati.mjs). Convenzione degli angoli quella
   della riunione: il davanti di un oggetto girato di th e' (-sin th, cos th); in three.js e' rotation.y = -th. */
import { MISURE } from "./piazzale_dati.js";
import { DISTANZE, layout, fits } from "./riunione.js";

// Il terreno della piazza (metri, coordinate del mondo): 250 x 250 m, deciso (2026-12-13), la mia giostra al centro.
// verif.mjs controlla che ogni combinazione ammessa ci stia (tools/piazza/piazzale_check.mjs).
export const LOTTO = { x0: -125, x1: 125, z0: -125, z1: 125 };
// La corsia dei camion: dall'INGRESSO nel muro di sinistra (x = LOTTO.x0) verso la mia giostra, fascia z0..z1, fino a
// xFine; poi il RACCORDO che sale fino alla mia folla (da li' passa il rimorchio bianco del Crazy). Vedi NOTE_PIAZZA.md.
export const CORSIA = {
  fascia: { z0: -5, z1: 5, xFine: -12 },
  raccordo: { x0: -25, x1: -15, z0: -5, z1: 16 },
};
export const corsiaRett = (lotto = LOTTO) => [
  { x0: lotto.x0 - 1, x1: CORSIA.fascia.xFine, z0: CORSIA.fascia.z0, z1: CORSIA.fascia.z1 },
  { ...CORSIA.raccordo },
];
// angolo di partenza della ricerca ad anelli (riunione.layout c.a0): scelto con piazzale_dim.mjs
export const A0 = 0;

/* ---- griglie misurate: righe [z, x0, x1] -> insieme di celle (coordinate della giostra) ---- */
const cache = {};
const celle = (id, k) => {
  const key = id + k;
  if (cache[key]) return cache[key];
  const out = [];
  for (const [z, x0, x1] of (MISURE[id] && MISURE[id][k]) || []) for (let x = x0; x <= x1; x++) out.push([x + 0.5, z + 0.5]);
  return (cache[key] = out);
};
export const haMisure = (id) => !!(MISURE[id] && MISURE[id].cantiere && MISURE[id].folla && MISURE[id].follaComp);

/* ---- mondo: griglia da 1 m con le aree vietate della MIA giostra e la corsia ---- */
const B_CANT = 1,
  B_FOLLA = 2,
  B_CORSIA = 4;
export function mondo(myId, lotto = LOTTO) {
  const X0 = Math.floor(lotto.x0) - 2,
    Z0 = Math.floor(lotto.z0) - 2,
    NX = Math.ceil(lotto.x1) - X0 + 4,
    NZ = Math.ceil(lotto.z1) - Z0 + 4,
    g = new Uint8Array(NX * NZ);
  const at = (x, z) => {
    const i = Math.floor(x) - X0,
      j = Math.floor(z) - Z0;
    return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i;
  };
  for (const [x, z] of celle(myId, "cantiere")) {
    const c = at(x, z);
    if (c >= 0) g[c] |= B_CANT;
  }
  for (const [x, z] of celle(myId, "folla")) {
    const c = at(x, z);
    if (c >= 0) g[c] |= B_FOLLA;
  }
  for (const r of corsiaRett(lotto))
    for (let z = Math.floor(r.z0); z < r.z1; z++)
      for (let x = Math.floor(Math.max(r.x0, X0)); x < r.x1; x++) {
        const c = at(x + 0.5, z + 0.5);
        if (c >= 0) g[c] |= B_CORSIA;
      }
  return { g, at, lotto, myId };
}
const dentro = (L, x, z, m = 0) => x >= L.x0 + m && x <= L.x1 - m && z >= L.z0 + m && z <= L.z1 - m;
// da coordinate dell'oggetto o (x, z, th) al mondo
const aMondo = (o, lx, lz) => {
  const c = Math.cos(o.th),
    s = Math.sin(o.th);
  return [o.x + lx * c - lz * s, o.z + lx * s + lz * c];
};
// celle (passo 1 m, centri) di un rettangolo dell'oggetto: [-hw, hw] x [-hd, hd] attorno a (cx, cz) locale, con margine m
function* rett(o, cx, cz, hw, hd, m) {
  for (let lz = cz - hd - m + 0.5; lz <= cz + hd + m; lz += 1) for (let lx = cx - hw - m + 0.5; lx <= cx + hw + m; lx += 1) yield aMondo(o, lx, lz);
}
/* Il "c'e' posto?" del piazzale per la riunione. Ritorna l'oggetto spazio { ok(o, largo), perche(o) }. */
export function spazio(myId, lotto = LOTTO) {
  const W = mondo(myId, lotto),
    m = DISTANZE.perParte;
  const motivo = (o, largo) => {
    if (o.me) return "";
    const mm = m + (largo ? 0.5 : 0);
    // 1) bordi + 2) cantiere + 4) folla + 5) corsia sotto l'ingombro del compagno (con la sua distanza per parte)
    for (const [x, z] of rett(o, 0, 0, o.hw, o.hd, mm)) {
      if (!dentro(lotto, x, z)) return "bordi";
      const c = W.at(x, z),
        b = c < 0 ? 0 : W.g[c];
      if (b & B_CANT) return "cantiere";
      if (b & B_FOLLA) return "folla";
      if (b & B_CORSIA) return "corsia";
    }
    // la fila e la folla del compagno (misurate con la SUA gente, complife: coda, attesa, entrata, uscita, passanti):
    // non sulla corsia, e dentro il piazzale
    if (o.k)
      for (const [lx, lz] of celle(o.k, "follaComp")) {
        const [x, z] = aMondo(o, lx, lz);
        if (!dentro(lotto, x, z)) return "folla fuori";
        const c = W.at(x, z);
        if (c >= 0 && W.g[c] & B_CORSIA) return "folla sulla corsia";
      }
    return "";
  };
  return { ok: (o, largo) => !motivo(o, largo), perche: (o) => motivo(o, false), W };
}
/* La disposizione: io all'origine, i compagni (ids, gia' tagliati al tetto) attorno. FP = { id: {hw, hd} }.
   Ritorna { items, fuori: [nomi dei compagni che non ci stanno] }. */
export function disponi(myId, ids, FP, lotto = LOTTO, a0 = A0) {
  const items = [{ x: 0, z: 0, th: 0, me: true, k: myId, ...FP[myId] }, ...ids.map((id) => ({ x: 0, z: 0, th: 0, k: id, ...FP[id] }))];
  const sp = spazio(myId, lotto);
  layout(items, { a0 }, sp);
  const fuori = [];
  for (let i = 1; i < items.length; i++) if (fits(items[i], items.slice(0, i), sp) || !sp.ok(items[i], false)) fuori.push(items[i].k);
  return { items, fuori };
}
/* Dove puo' guidare un camion della mia giostra: dentro il piazzale e fuori dalle piazzole dei compagni. */
export function okGuida(items, lotto = LOTTO) {
  const comp = items.filter((o) => !o.me);
  return (x, z) => {
    if (!dentro(lotto, x, z, 1)) return x < lotto.x0 + 1 && x > lotto.x0 - 30 && z > CORSIA.fascia.z0 && z < CORSIA.fascia.z1; // l'ingresso e' aperto
    for (const o of comp) {
      const c = Math.cos(o.th),
        s = Math.sin(o.th),
        dx = x - o.x,
        dz = z - o.z,
        lx = dx * c + dz * s,
        lz = -dx * s + dz * c;
      if (Math.abs(lx) < o.hw + 0.5 && Math.abs(lz) < o.hd + 0.5) return false;
    }
    return true;
  };
}
