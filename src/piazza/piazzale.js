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
export const LOTTO0 = { x0: -125, x1: 125, z0: -125, z1: 125 }; // il terreno nelle sue coordinate (centro = 0)
/* La corsia dei camion: dall'INGRESSO nel muro di sinistra (x = x0 del terreno, fascia larga 10 m, fissa a meta' del
   muro) verso la mia giostra, fino a 12 m alla sua sinistra; poi il RACCORDO, 10 m alla sua sinistra, che va dalla
   fascia fino alla mia folla (da li' passa il rimorchio bianco del Crazy). Vedi NOTE_PIAZZA.md.
   Nella riunione la mia giostra si puo' spostare (non girare): la fascia resta all'ingresso, il raccordo la segue.
   corsiaPer(fz, me): fz = z del centro della fascia, me = dove sta la mia giostra, nelle stesse coordinate. */
export const corsiaPer = (fz, me) => ({
  fascia: { z0: fz - 5, z1: fz + 5, xFine: me.x - 12 },
  raccordo: { x0: me.x - 25, x1: me.x - 15, z0: Math.min(fz - 5, me.z - 5), z1: Math.max(fz + 5, me.z + 16) },
});
/* Nel gioco la MIA giostra sta all'origine (il suo montaggio e' costruito li'): se nella riunione l'ho spostata di m
   sul terreno, e' il terreno a spostarsi di -m. LOTTO e CORSIA sono quelli del mondo, aggiornati sul posto da
   spostaMondo (chi li usa tiene lo stesso oggetto). */
export const LOTTO = { ...LOTTO0 };
export const CORSIA = corsiaPer(0, { x: 0, z: 0 });
export const SPOSTA = { x: 0, z: 0 }; // dove sta la mia giostra sul terreno (coordinate del terreno)
export function spostaMondo(m) {
  SPOSTA.x = m.x;
  SPOSTA.z = m.z;
  Object.assign(LOTTO, { x0: LOTTO0.x0 - m.x, x1: LOTTO0.x1 - m.x, z0: LOTTO0.z0 - m.z, z1: LOTTO0.z1 - m.z });
  const c = corsiaPer(-m.z, { x: 0, z: 0 });
  Object.assign(CORSIA.fascia, c.fascia);
  Object.assign(CORSIA.raccordo, c.raccordo);
}
export const corsiaRett = (lotto = LOTTO, corsia = CORSIA) => [
  { x0: lotto.x0 - 1, x1: corsia.fascia.xFine, z0: corsia.fascia.z0, z1: corsia.fascia.z1 },
  { ...corsia.raccordo },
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
/* ---- dove cammina la GENTE di una giostra degli altri (complife.js): il rettangolo dei passanti (pub), la fila,
   l'entrata e l'uscita, dai punti della giostra (def.life(), li registra piazza_kits.js), piu' le celle misurate con
   la sua gente vera (follaComp) dove ci sono. Coordinate della giostra, celle da 1 m (centri). */
const GENTE = {};
export function registraGente(id, N) {
  const set = new Set(),
    add = (x, z) => set.add(Math.floor(x) + "," + Math.floor(z));
  if (N.pub) for (let z = Math.floor(N.pub[2]); z < N.pub[3]; z++) for (let x = Math.floor(N.pub[0]); x < N.pub[1]; x++) add(x + 0.5, z + 0.5);
  for (const k of ["queue", "entry", "exit", "inPath", "outPath"])
    for (const q of N[k] || []) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) add(q[0] + dx, q[1] + dz);
  for (const [x, z] of celle(id, "follaComp")) add(x, z);
  GENTE[id] = [...set].map((t) => t.split(",").map((v) => +v + 0.5));
}
const gente = (id) => GENTE[id] || celle(id, "follaComp");
export const haMisure = (id) => !!(MISURE[id] && MISURE[id].cantiere && MISURE[id].folla && MISURE[id].follaComp);

/* ---- mondo: griglia da 1 m con le aree vietate della MIA giostra e la corsia ---- */
const B_CANT = 1,
  B_FOLLA = 2,
  B_CORSIA = 4;
export function mondo(myId, lotto = LOTTO, me = { x: 0, z: 0 }, corsia = CORSIA) {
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
    const c = at(x + me.x, z + me.z);
    if (c >= 0) g[c] |= B_CANT;
  }
  for (const [x, z] of celle(myId, "folla")) {
    const c = at(x + me.x, z + me.z);
    if (c >= 0) g[c] |= B_FOLLA;
  }
  for (const r of corsiaRett(lotto, corsia))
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
// (x, z) del mondo dentro il rettangolo della giostra q, con margine m
const sotto = (q, x, z, m) => {
  const c = Math.cos(q.th),
    s = Math.sin(q.th),
    dx = x - q.x,
    dz = z - q.z;
  return Math.abs(dx * c + dz * s) < q.hw + m && Math.abs(-dx * s + dz * c) < q.hd + m;
};
// la gente di o passa sotto q? (o e q sono due giostre della riunione; la gente della MIA e' gia' nella griglia: B_FOLLA)
const genteSotto = (o, q) => {
  if (o.me || !o.k) return false;
  for (const [lx, lz] of gente(o.k)) {
    const [x, z] = aMondo(o, lx, lz);
    if (sotto(q, x, z, 0.5)) return true;
  }
  return false;
};
export function spazio(myId, lotto = LOTTO, me = { x: 0, z: 0 }, corsia = CORSIA) {
  const W = mondo(myId, lotto, me, corsia),
    m = DISTANZE.perParte;
  /* le altre giostre gia' messe (sp.lista; con sp.tutti = false solo quelle prima di o, come fa la proposta ad
     anelli che le mette una alla volta): la gente di o non passa sotto di loro, e la loro non passa sotto o */
  const altre = (o) => {
    const L = sp.lista;
    if (!L) return "";
    const i = L.indexOf(o);
    for (let j = 0; j < L.length; j++) {
      const q = L[j];
      if (q === o || (!sp.tutti && i >= 0 && j > i)) continue;
      if (genteSotto(o, q) || genteSotto(q, o)) return "gente";
    }
    return "";
  };
  // la mia giostra (spostata nella riunione): il suo cantiere, la sua folla, il suo ingombro e il raccordo della corsia
  // dentro i muri
  const mio = (o) => {
    const r = corsiaRett(lotto, corsia)[1];
    if (r.x0 < lotto.x0 + 1 || r.z0 < lotto.z0 + 1 || r.z1 > lotto.z1 - 1) return "bordi";
    for (const [x, z] of rett(o, 0, 0, o.hw, o.hd, 1)) if (!dentro(lotto, x, z)) return "bordi";
    for (const k of ["cantiere", "folla"]) for (const [x, z] of celle(o.k, k)) if (!dentro(lotto, x + o.x, z + o.z)) return "bordi";
    return "";
  };
  const motivo = (o, largo) => {
    if (o.me) return mio(o) || altre(o);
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
    return altre(o);
  };
  const sp = { ok: (o, largo) => !motivo(o, largo), perche: (o) => motivo(o, false), W, lista: null, tutti: true };
  return sp;
}
/* La disposizione: io all'origine, i compagni (ids, gia' tagliati al tetto) attorno. FP = { id: {hw, hd} }.
   Ritorna { items, fuori: [nomi dei compagni che non ci stanno] }. */
export function disponi(myId, ids, FP, lotto = LOTTO, a0 = A0, me = { x: 0, z: 0 }, corsia = CORSIA) {
  const items = [{ x: me.x, z: me.z, th: 0, me: true, k: myId, ...FP[myId] }, ...ids.map((id) => ({ x: 0, z: 0, th: 0, k: id, ...FP[id] }))];
  const sp = spazio(myId, lotto, me, corsia);
  sp.lista = items;
  sp.tutti = false;
  layout(items, { a0 }, sp);
  sp.tutti = true;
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
