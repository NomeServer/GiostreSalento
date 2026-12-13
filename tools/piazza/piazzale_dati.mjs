// Dalle MISURE (cantiere.mjs -> cantieri/<giostra>.json, folla.mjs -> folle/<giostra>.json) ai dati del piazzale:
// src/piazza/piazzale_dati.js, per ogni giostra due griglie da 1 m nelle coordinate della giostra (giostra all'origine,
// pubblico verso +z): il CANTIERE LOCALE (solo l'area locale: i corridoi si buttano, si rifanno verso l'ingresso) e
// le ZONE DELLA FOLLA. Una cella da 1 m e' piena se dentro c'e' anche una sola cella misurata da 0,5 m.
// Formato: righe [z, x0, x1] (celle da x0 a x1 comprese, in metri interi: la cella [x, x+1) x [z, z+1)).
// Uso: node tools/piazza/piazzale_dati.mjs   (rifallo dopo ogni nuova misura; il file generato non si modifica a mano)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "../../src/piazza/piazzale_dati.js");
const RIDES = ["crazy", "freestyle", "kamikaze", "frysbee"];
const righe = (celle, N, H, K) => {
  const set = new Set();
  for (const i of celle) {
    const x = Math.floor((i % N) / K - H),
      z = Math.floor(Math.floor(i / N) / K - H);
    set.add(z * 1000 + x);
  }
  const byZ = new Map();
  for (const k of set) {
    const z = Math.round(k / 1000),
      x = k - z * 1000;
    if (!byZ.has(z)) byZ.set(z, []);
    byZ.get(z).push(x);
  }
  const out = [];
  for (const z of [...byZ.keys()].sort((a, b) => a - b)) {
    const xs = byZ.get(z).sort((a, b) => a - b);
    let a = xs[0],
      b = xs[0];
    for (const x of xs.slice(1)) {
      if (x === b + 1) b = x;
      else {
        out.push([z, a, b]);
        a = b = x;
      }
    }
    out.push([z, a, b]);
  }
  return out;
};
const D = {},
  mancano = [];
for (const id of RIDES) {
  const c = path.join(HERE, "cantieri", id + ".json"),
    f = path.join(HERE, "folle", id + ".json");
  const e = {};
  if (fs.existsSync(c)) {
    const j = JSON.parse(fs.readFileSync(c, "utf8"));
    if (!j.locale_celle) mancano.push(id + ": cantiere senza separazione locale/corridoi (rifai cantiere.mjs)");
    else e.cantiere = righe(j.locale_celle, j.griglia.N, j.griglia.H, j.griglia.K);
  } else mancano.push(id + ": cantiere non misurato");
  if (fs.existsSync(f)) {
    const j = JSON.parse(fs.readFileSync(f, "utf8"));
    e.folla = righe(j.celle, j.griglia.N, j.griglia.H, j.griglia.K);
  } else mancano.push(id + ": folla non misurata");
  const fc = path.join(HERE, "folle", id + "_compagno.json");
  if (fs.existsSync(fc)) {
    const j = JSON.parse(fs.readFileSync(fc, "utf8"));
    e.follaComp = righe(j.celle, j.griglia.N, j.griglia.H, j.griglia.K);
  } else mancano.push(id + ": folla da compagno non misurata (folla_compagno.mjs)");
  D[id] = e;
}
const txt = `/* GENERATO da tools/piazza/piazzale_dati.mjs dalle misure (cantiere.mjs, folla.mjs): non modificare a mano.
   Per giostra, griglie da 1 m nelle sue coordinate (giostra all'origine, pubblico verso +z): righe [z, x0, x1] =
   celle [x, x+1) x [z, z+1) per x da x0 a x1. cantiere = area LOCALE (montaggio + smontaggio, senza i corridoi);
   folla = dove cammina la gente della giostra aperta quando e' la MIA (folla.mjs, crowd della giostra giocabile);
   follaComp = dove cammina la gente della stessa giostra quando e' un COMPAGNO (folla_compagno.mjs, complife.js: coda,
   attesa, entrata, uscita, passanti, operai: e' la sua fila e la sua folla). */
export const MISURE = ${JSON.stringify(D)};
`;
fs.writeFileSync(OUT, txt);
console.log("scritto", OUT, Object.fromEntries(Object.entries(D).map(([k, v]) => [k, { cantiere: v.cantiere ? v.cantiere.length : 0, folla: v.folla ? v.folla.length : 0, follaComp: v.follaComp ? v.follaComp.length : 0 }])));
if (mancano.length) console.log("MANCANO:\n  " + mancano.join("\n  "));
