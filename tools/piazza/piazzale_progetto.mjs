// Tappa 3: le MISURE del piazzale unico, dalle cinque aree vietate (piazzale.js) e dalla disposizione automatica
// della riunione. Per ogni combinazione ammessa (ogni giostra come "mia", i compagni di setComp: tetto MAX_COMP) e per
// 32 angoli di partenza a0, la disposizione su un piazzale senza bordi; si misura il rettangolo che contiene tutto:
// ingombri dei compagni con la loro distanza, il mio cantiere locale, la mia folla, lo spazio della mia fila, la fila
// e la folla dei compagni (follaComp: la loro gente misurata). Si tiene l'a0 che da' il rettangolo unico (tutte le combinazioni insieme) piu' piccolo,
// si aggiunge il bordo, e si controlla che col piazzale vero ogni combinazione ci stia. La corsia va dal muro di
// sinistra (ingresso) alla mia giostra: non decide le misure, ma i compagni la devono lasciare libera.
// Uso: node tools/piazza/piazzale_progetto.mjs [bordo=2]
import esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = await esbuild.build({
  stdin: {
    contents:
      'export * from "./src/piazza/piazzale.js"; export * from "./src/piazza/riunione.js"; export { RIDES } from "./src/engine/rides.js"; export { MISURE } from "./src/piazza/piazzale_dati.js";',
    resolveDir: ROOT,
    loader: "js",
  },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
  external: ["three"],
});
const M = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const { disponi, corners, gapOf, DISTANZE, RIDES, MISURE, CORSIA } = M;
const BORDO = +(process.argv[2] || 2);
const MAXC = 3;
const pronte = RIDES.filter((r) => r.pronta);
const FP = Object.fromEntries(pronte.map((r) => [r.id, { hw: r.FP.hw, hd: r.FP.hd }]));
const comb = [];
const sub = (a, k) => (k === 0 ? [[]] : a.flatMap((x, i) => sub(a.slice(i + 1), k - 1).map((r) => [x, ...r])));
for (const me of pronte) for (const s of sub(pronte.filter((r) => r !== me).map((r) => r.id), Math.min(MAXC, pronte.length - 1))) comb.push([me.id, s]);
const aMondo = (o, lx, lz) => [o.x + lx * Math.cos(o.th) - lz * Math.sin(o.th), o.z + lx * Math.sin(o.th) + lz * Math.cos(o.th)];
const D = DISTANZE.davanti;
const bboxDi = (items, myId) => {
  const P = [];
  for (const o of items) {
    if (!o.me) P.push(...corners(o, gapOf(o) - DISTANZE.tolleranza));
    if (o.me) P.push(...corners({ x: o.x - D.dist * Math.sin(o.th), z: o.z + D.dist * Math.cos(o.th), th: o.th, hw: D.hw, hd: D.hd }));
    for (const k of o.me ? ["folla", "cantiere"] : ["follaComp"])
      for (const [z, x0, x1] of MISURE[o.k][k]) for (const lx of [x0, x1 + 1]) for (const lz of [z, z + 1]) P.push(aMondo(o, lx, lz));
    if (o.me) P.push(...corners(o, 0));
  }
  const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (const [x, z] of P) Object.assign(b, { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), z0: Math.min(b.z0, z), z1: Math.max(b.z1, z) });
  return b;
};
const GRANDE = { x0: -300, x1: 300, z0: -300, z1: 300 };
let best = null;
for (let k = 0; k < 32; k++) {
  const a0 = (k / 32) * Math.PI * 2;
  const U = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  let fuori = 0;
  const per = [];
  for (const [me, ids] of comb) {
    const r = disponi(me, ids, FP, GRANDE, a0);
    fuori += r.fuori.length;
    const b = bboxDi(r.items, me);
    per.push({ me, b });
    Object.assign(U, { x0: Math.min(U.x0, b.x0), x1: Math.max(U.x1, b.x1), z0: Math.min(U.z0, b.z0), z1: Math.max(U.z1, b.z1) });
  }
  const area = (U.x1 - U.x0) * (U.z1 - U.z0);
  if (!fuori && (!best || area < best.area)) best = { a0, k, U, area, per };
}
const r1 = (v) => Math.round(v * 10) / 10;
console.log("combinazioni:", comb.map(([m, s]) => m + "+" + s.join(",")).join("  "));
console.log("a0 migliore:", best.k + "/32", "=", r1(best.a0), "rad");
for (const p of best.per) console.log("  mia", p.me.padEnd(9), "x", r1(p.b.x0), "..", r1(p.b.x1), " z", r1(p.b.z0), "..", r1(p.b.z1), " =", r1(p.b.x1 - p.b.x0), "x", r1(p.b.z1 - p.b.z0));
const L = { x0: Math.floor(best.U.x0 - BORDO), x1: Math.ceil(best.U.x1 + BORDO), z0: Math.floor(best.U.z0 - BORDO), z1: Math.ceil(best.U.z1 + BORDO) };
console.log("PIAZZALE UNICO:", JSON.stringify(L), "=", L.x1 - L.x0, "x", L.z1 - L.z0, "m", "corsia:", JSON.stringify(CORSIA));
// controllo col piazzale vero
let ok = true;
for (const [me, ids] of comb) {
  const r = disponi(me, ids, FP, L, best.a0);
  const pos = r.items.slice(1).map((o) => `${o.k}(${r1(o.x)},${r1(o.z)},${r1(o.th)})`).join(" ");
  console.log(r.fuori.length ? "NO" : "OK", "mia", me, "->", pos, r.fuori.length ? "FUORI: " + r.fuori.join(",") : "");
  if (r.fuori.length) ok = false;
}
console.log(ok ? "TUTTE LE COMBINAZIONI CI STANNO" : "ALCUNE NON CI STANNO");
