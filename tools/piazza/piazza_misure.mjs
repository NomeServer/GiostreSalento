// Punto 4: la PIAZZA vera (modo piazza: ?modo=piazza), misurata e fotografata. La mia giostra al centro, i compagni
// (piazza_kits.js) gia' montati nelle piazzole della riunione. Grafica Alta, giorno, drone fermo nello stesso punto.
// Stati, nella STESSA sessione:
//   A) piazza finita: la mia montata (goAuto) con la gente, i compagni aperti con la loro;
//   B) la mia A META' MONTAGGIO (dal menu, operai automatici, misura quando e' a meta' delle fasi);
//   C) SMONTAGGIO (dal menu, operai automatici, misura a meta' delle fasi);
//   e, per confronto, D) solo la mia, montata, compagni staccati dalla scena (PZ.show(false)).
// Per ogni stato: draw call e triangoli per fotogramma (tutte le passate), fps, p99, fotogrammi oltre 25 ms.
// Foto: dall'alto (drone al massimo dello zoom) e da tre punti a mezz'altezza, in tools/piazza/foto_piazza/.
// Prima: node build.mjs (con le misure complete in piazzale_dati.js). Uso: node tools/piazza/piazza_misure.mjs [giostra] [porta] [secondi]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { misura } from "./mis.mjs";
const RIDE = process.argv[2] || "crazy",
  port = +(process.argv[3] || 9881),
  SEC = +(process.argv[4] || 20);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto_piazza");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const { send, ev, waitFor, close } = await open({ ride: RIDE, t: "giorno", extra: "&shot=1&modo=piazza", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
const st = () =>
  ev(`JSON.stringify({kits:Object.values(__cds.PZ.kits).map(k=>k.kind+':'+k.st),fuori:__cds.PZ.fuori,pos:__cds.PZ.items.slice(1).map(o=>[o.k,+o.x.toFixed(1),+o.z.toFixed(1),+o.th.toFixed(2)])})`);
log("piazza", await st());
const lenta = (m) => `${m.calls} dc, ${m.tri} tri, ${m.fps} fps, p99 ${m.p99}, max ${m.max}`;
const oltre25 = async (sec) => {
  await ev(`(()=>{const S={fm:[],t0:performance.now()};let p=0;(function f(n){if(p)S.fm.push(n-p);p=n;if(n-S.t0<${sec * 1000})requestAnimationFrame(f);else S.done=1})(performance.now());window.__O=S;return 1})()`);
  await sleep(sec * 1000 + 300);
  return JSON.parse(await ev("JSON.stringify({n:__O.fm.length,oltre25:__O.fm.filter(x=>x>25).length})"));
};
const drone = async (orbit, pitch, dist) => {
  await ev(`(()=>{__cds.setCam('drone');return 1})()`);
  await sleep(1200);
  await ev(`(()=>{const C=__cds.CAM;C.orbit=${orbit};C.pitch=${pitch};C.dist=${dist};C.dragging=true;C.blend=1;return 1})()`);
  await sleep(1500);
};
const foto = async (nome) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(DIR, `${RIDE}_${nome}.png`), Buffer.from(r.result.data, "base64"));
};
const stato = async (nome) => {
  await drone(0.6, -0.35, 60);
  await sleep(2000);
  const m = await misura(ev, SEC);
  const o = await oltre25(10);
  log(nome, lenta(m), `oltre 25 ms: ${o.oltre25}/${o.n}`);
  return { ...m, ...o };
};
const R = {};
// A) piazza finita
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(15000); // la mia si accende e arriva la gente; i compagni girano gia'
R.A = await stato("A) piazza finita");
await drone(0.5, -0.9, 1e3);
await ev("(()=>{const C=__cds.CAM;C.dist=Math.min(C.dist,1e9);return 1})()");
await ev("(()=>{document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:100}));return 1})()");
await sleep(2500);
await foto("dall_alto");
for (const [k, o] of [
  [1, 0.6],
  [2, 2.4],
  [3, 4.2],
]) {
  await drone(o, -0.5, 70);
  await sleep(1000);
  await foto("vista" + k);
}
// D) solo la mia (compagni staccati)
await ev("(()=>{__cds.PZ.show(false);return 1})()");
R.D = await stato("D) solo la mia (compagni staccati)");
await ev("(()=>{__cds.PZ.show(true);return 1})()");
// B) a meta' montaggio (operai automatici)
const lavoro = async (bottone, modo) => {
  await ev(`(()=>{__cds.menu(true);document.querySelector('${bottone}').click();return 1})()`);
  await waitFor(`__cds.asm.on && __cds.asm.mode==='${modo}'`, 60000);
  await sleep(1500);
  await ev("(()=>{const A=__cds.asm;A.career=false;if(!A.auto)A.key('KeyN',true);return 1})()");
  const ok = await waitFor("(()=>{const A=__cds.asm;if(A.on&&!A.auto)A.key('KeyN',true);return !A.on||A.ph>=Math.floor(A.phases.length/2)})()", 15 * 60000);
  log(modo, "fase", await ev("__cds.asm.ph+'/'+__cds.asm.phases.length"), ok ? "" : "(NON arrivato a meta')");
};
await lavoro("#goasm", "monta");
R.B = await stato("B) mia a meta' montaggio");
await foto("meta_montaggio");
// C) smontaggio: si finisce il montaggio (salta fase), poi smontaggio a meta'
await ev(`(async()=>{const A=__cds.asm;let n=0;while(A.on&&n<200){A.key('KeyB',true);n++;await new Promise(r=>setTimeout(r,250))}return n})()`);
await lavoro("#godis", "smonta");
R.C = await stato("C) smontaggio");
await foto("smontaggio");
fs.writeFileSync(path.join(DIR, RIDE + "_misure.json"), JSON.stringify({ piazza: JSON.parse(await st()), ...R }, null, 1));
log("errori", JSON.stringify(await ev("__cds.log()")));
await close();
process.exit(0);
