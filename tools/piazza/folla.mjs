// Tappa 3: le ZONE DELLA FOLLA di una giostra, misurate dalla gente vera (non dalle coordinate nel codice).
// Giostra montata (goAuto), giro di prova dato per fatto, poi ogni 15 s si chiama gente (crowd.spawn + boost, come i
// comandi del gioco) per MINUTI minuti. 4 volte al secondo la posizione di ogni persona (crowd.agents, tutti gli
// stati: arriva, passeggia, in fila, sale, se ne va, esce) lascia un cerchio di 0,5 m su una griglia da 0,5 m.
// Non misurato: chi scende dopo un giro (la giostra non gira da sola qui); quei percorsi stanno vicino alla giostra.
// Uscita: tools/piazza/folle/<giostra>.json e .png (verde = gente, rosso = impronta FP).
// Prima: node build.mjs. Uso: node tools/piazza/folla.mjs <giostra> [porta] [minuti]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { scrivi } from "./pngdiff.mjs";
const RIDE = process.argv[2] || "crazy",
  port = +(process.argv[3] || 9711),
  MIN = +(process.argv[4] || 6);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "folle");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const { ev, waitFor, close } = await open({ ride: RIDE, t: "giorno", extra: "&shot=1&compagni=0", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await waitFor("!!(window.__cds && __cds.goAuto)", 60000);
await ev("(()=>{__cds.goAuto();return 1})()");
await sleep(8000);
await ev(`(()=>{const N=480,H=120,K=2,G={g:new Uint8Array(N*N),n:0,max:0,stati:{}};window.__folla=G;const C=__cds.crowd;
const cell=(x,z)=>{const i=Math.floor((x+H)*K),j=Math.floor((z+H)*K);return i<0||j<0||i>=N||j>=N?-1:j*N+i};
G.timer=setInterval(()=>{try{let n=0;for(const a of C.agents||[]){if(a.x==null)continue;n++;G.stati[a.state]=(G.stati[a.state]||0)+1;
 for(let k=0;k<8;k++){const c=cell(a.x+Math.cos(k*0.785)*0.5,a.z+Math.sin(k*0.785)*0.5);if(c>=0)G.g[c]=1}const c=cell(a.x,a.z);if(c>=0)G.g[c]=1}
 G.n++;G.max=Math.max(G.max,n)}catch(e){G.err=String(e)}},250);return 1})()`);
const t0 = Date.now();
while (Date.now() - t0 < MIN * 60000) {
  log(
    await ev(`(()=>{const C=__cds.crowd,G=__cds.G;if(G&&G.prova)G.prova.ok=true;try{C.open&&C.open()}catch(e){};C.spawn(8);C.boost=14;
      return JSON.stringify({gente:(C.agents||[]).length,campioni:__folla.n,max:__folla.max,err:__folla.err||''})})()`),
  );
  await sleep(15000);
}
await ev("(()=>{clearInterval(__folla.timer);return 1})()");
const D = JSON.parse(await ev("JSON.stringify({g:Array.from(__folla.g),stati:__folla.stati})"));
const FP = JSON.parse(await ev(`JSON.stringify(window.GS.mod['rides.js'].RIDES.find(r=>r.id==='${RIDE}').FP)`));
const N = 480,
  H = 120,
  K = 2;
let x0 = 1e9,
  x1 = -1e9,
  z0 = 1e9,
  z1 = -1e9,
  m = 0,
  fuori = 0;
const celle = [];
for (let i = 0; i < N * N; i++)
  if (D.g[i]) {
    const x = (i % N) / K - H,
      z = Math.floor(i / N) / K - H;
    celle.push(i);
    m++;
    if (!(Math.abs(x + 0.25) <= FP.hw && Math.abs(z + 0.25) <= FP.hd)) fuori++;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 0.5);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z + 0.5);
  }
const R = { ride: RIDE, FP, minuti: MIN, griglia: { N, H, K }, m2: m / 4, fuoriFP_m2: fuori / 4, x: [x0, x1], z: [z0, z1], stati: D.stati };
log("risultato", JSON.stringify(R));
fs.writeFileSync(path.join(DIR, RIDE + ".json"), JSON.stringify({ ...R, celle }));
const px = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) {
  const c = D.g[i] ? [60, 220, 90] : (i % N) % 20 === 0 || Math.floor(i / N) % 20 === 0 ? [30, 30, 30] : [0, 0, 0];
  px.set(c, i * 3);
}
for (let x = -FP.hw; x <= FP.hw; x += 0.5)
  for (const z of [-FP.hd, FP.hd]) px.set([255, 0, 0], (Math.floor((z + H) * K) * N + Math.floor((x + H) * K)) * 3);
for (let z = -FP.hd; z <= FP.hd; z += 0.5)
  for (const x of [-FP.hw, FP.hw]) px.set([255, 0, 0], (Math.floor((z + H) * K) * N + Math.floor((x + H) * K)) * 3);
scrivi(path.join(DIR, RIDE + ".png"), N, N, px);
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
