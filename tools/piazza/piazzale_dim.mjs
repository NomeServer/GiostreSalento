// Tappa 3: quanto deve essere grande il piazzale allargato? Ricavato dai modelli, non a occhio: impronte FP di rides.js
// e la disposizione automatica della riunione (riunione.js layout: distanze, regola dello spazio davanti alla mia
// giostra). La mia giostra sta all'origine col pubblico verso +z (come oggi). Le giostre si dispongono su un terreno
// senza bordi (spazio.ok sempre vero: contano le distanze fra giostre e lo spazio della fila); il piazzale che serve e'
// il rettangolo che contiene le quattro giostre con le loro distanze e lo spazio della fila, piu' 1 m di bordo. Per
// ognuna delle quattro giostre come "mia" si provano 32 angoli di partenza e i 6 ordini delle altre tre, e si tiene
// il piazzale piu' piccolo (area). Stampa anche il piazzale unico che contiene il migliore di ognuna (allineato
// sull'origine, cioe' sulla mia giostra).
// Uso: node tools/piazza/piazzale_dim.mjs [stretta]
//   stretta = la stessa ricerca ad anelli ma col passo di 1 m e 112 angoli (quanto stretto puo' disporre il giocatore
//   con la piantina, con le stesse regole); senza = la proposta automatica com'e' (passo 6 m, 28 angoli)
import esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = await esbuild.build({
  stdin: { contents: 'export * from "./src/piazza/riunione.js"; export { RIDES } from "./src/engine/rides.js";', resolveDir: ROOT, loader: "js" },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const M = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const { layout, corners, gapOf, DISTANZE, RIDES, PROPOSTA } = M;
const STRETTA = process.argv[2] === "stretta";
if (STRETTA) Object.assign(PROPOSTA, { passo: 1, angoli: 112, spicchi: 56 });

const fp = (id) => RIDES.find((r) => r.id === id).FP;
const perm = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
const spazio = { ok: () => true };
const D = DISTANZE.davanti;
const res = {};
for (const r of RIDES) {
  let b = null;
  for (const ord of perm(RIDES.filter((q) => q.id !== r.id).map((q) => q.id)))
    for (let k = 0; k < 32; k++) {
      const a0 = (k / 32) * Math.PI * 2;
      const items = [{ x: 0, z: 0, th: 0, me: true, k: r.id, ...fp(r.id) }, ...ord.map((id) => ({ x: 0, z: 0, th: 0, k: id, ...fp(id) }))];
      layout(items, { a0 }, spazio);
      const pts = [...items.flatMap((o) => corners(o, gapOf(o) - DISTANZE.tolleranza)), ...corners({ x: 0, z: D.dist, th: 0, hw: D.hw, hd: D.hd })];
      const L = -Math.min(...pts.map((p) => p[0])) + 1,
        R = Math.max(...pts.map((p) => p[0])) + 1,
        B = -Math.min(...pts.map((p) => p[1])) + 1,
        F = Math.max(...pts.map((p) => p[1])) + 1,
        area = (L + R) * (B + F);
      if (!b || area < b.area) b = { area, L, R, B, F, a0, ord, p: items.map((o) => ({ k: o.k, x: +o.x.toFixed(1), z: +o.z.toFixed(1), th: +o.th.toFixed(2) })) };
    }
  res[r.id] = b;
  const f = (v) => v.toFixed(1);
  console.log(`${STRETTA ? "stretta " : "proposta"} mia ${r.id.padEnd(10)} x [-${f(b.L)}, ${f(b.R)}] = ${f(b.L + b.R)} m   z [-${f(b.B)}, ${f(b.F)}] = ${f(b.B + b.F)} m   ${JSON.stringify(b.p)}`);
}
const U = ["L", "R", "B", "F"].reduce((o, k) => ((o[k] = Math.max(...Object.values(res).map((b) => b[k]))), o), {});
console.log(`piazzale unico per tutte e quattro: x [-${U.L.toFixed(1)}, ${U.R.toFixed(1)}] = ${(U.L + U.R).toFixed(1)} m   z [-${U.B.toFixed(1)}, ${U.F.toFixed(1)}] = ${(U.B + U.F).toFixed(1)} m`);
