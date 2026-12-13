// Il controllo delle misure del piazzale unico (lo usa verif.mjs: gira a ogni verifica, non si lancia a parte).
// Per ogni combinazione AMMESSA di giostre in piazza (ogni giostra pronta come "mia", e ogni scelta di MAX_COMP
// compagni fra le altre pronte, nell'ordine di RIDES) la disposizione automatica con le cinque aree vietate
// (piazzale.js) deve stare nel piazzale vero. Ritorna una riga per combinazione: { mia, compagni, fuori: [{k, perche}] }.
// Una giostra pronta senza misure (cantiere, folla, folla da compagno) e' un errore anche lei: non si puo' controllare.
import esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export async function moduli() {
  const out = await esbuild.build({
    stdin: {
      contents:
        'export * from "./src/piazza/piazzale.js"; export { RIDES } from "./src/engine/rides.js"; export { MAX_COMP } from "./src/piazza/company.js";',
      resolveDir: ROOT,
      loader: "js",
    },
    bundle: true,
    format: "esm",
    write: false,
    platform: "node",
    logLevel: "error",
    plugins: [
      {
        // company.js si porta dietro i modelli dei camion (three, materiali): qui serve solo MAX_COMP
        name: "solo-geometria",
        setup(b) {
          b.onResolve({ filter: /^three/ }, (a) => ({ path: a.path, namespace: "vuoto" }));
          b.onResolve({ filter: /engine[\\/](util|materials|fleet)\.js$|^\.\.\/engine\/(util|materials|fleet)\.js$/ }, (a) => ({ path: a.path, namespace: "vuoto" }));
          b.onLoad({ filter: /.*/, namespace: "vuoto" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => function () {} });", loader: "js" }));
        },
      },
    ],
  });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
}
export async function controllaPiazzale() {
  const M = await moduli();
  const { disponi, spazio, haMisure, RIDES, MAX_COMP, LOTTO } = M;
  const pronte = RIDES.filter((r) => r.pronta);
  const FP = Object.fromEntries(pronte.map((r) => [r.id, { hw: r.FP.hw, hd: r.FP.hd }]));
  const sub = (a, k) => (k === 0 ? [[]] : a.flatMap((x, i) => sub(a.slice(i + 1), k - 1).map((r) => [x, ...r])));
  const righe = [];
  const senza = pronte.filter((r) => !haMisure(r.id)).map((r) => r.id);
  for (const me of pronte)
    for (const ids of sub(pronte.filter((r) => r !== me).map((r) => r.id), Math.min(MAX_COMP, pronte.length - 1))) {
      if (senza.includes(me.id) || ids.some((i) => senza.includes(i))) {
        righe.push({ mia: me.id, compagni: ids, fuori: [...new Set([me.id, ...ids].filter((i) => senza.includes(i)))].map((k) => ({ k, perche: "senza misure" })) });
        continue;
      }
      const r = disponi(me.id, ids, FP);
      const sp = spazio(me.id);
      righe.push({ mia: me.id, compagni: ids, fuori: r.fuori.map((k) => ({ k, perche: sp.perche(r.items.find((o) => o.k === k)) || "si tocca con un'altra giostra" })), items: r.items });
    }
  return { righe, LOTTO };
}
