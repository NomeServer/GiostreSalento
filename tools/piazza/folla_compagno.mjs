// Tappa 3: le ZONE DELLA FOLLA DI UN COMPAGNO, misurate dalla sua gente vera. La gente dei compagni non e' quella della
// mia giostra: la muove complife.js (buildLife: passanti, coda, attesa, entrata, uscita, operai; al massimo 30 per
// giostra). Qui: il kit vero del compagno (companion_kit.js, come quattro_piazzale.mjs) montato all'origine, girato 0,
// e la sua vita (complife.buildLife) aggiornata a piazza aperta, 4 passi da 0,05 s per fotogramma, per SIM minuti di
// piazza. Ogni passo la posizione di ogni persona e di ogni operaio (coordinate della giostra) lascia un cerchio di
// 0,5 m su una griglia da 0,5 m. Uscita: tools/piazza/folle/<giostra>_compagno.json e .png (stesso formato di folla.mjs).
// Prima: node build.mjs. Uso: node tools/piazza/folla_compagno.mjs <giostra> [porta] [minuti di piazza]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { scrivi } from "./pngdiff.mjs";
import { kitProva } from "./kit_build.mjs";
const RIDE = process.argv[2] || "freestyle",
  port = +(process.argv[3] || 9721),
  SIM = +(process.argv[4] || 20);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "folle");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const code = await kitProva();
// la mia giostra non conta qui: se il compagno e' il Crazy, io sono il Free Style, se no il Crazy
const { ev, waitFor, close } = await open({ ride: RIDE === "crazy" ? "freestyle" : "crazy", t: "giorno", extra: "&shot=1&compagni=0", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await waitFor("!!(window.__cds && window.GS && window.GS.mod)", 60000);
log("pacchetto", await ev(`window.GS.mod['ridedef.js'].loadRides(['${RIDE}']).then(()=>'ok',e=>'ERRORE '+e.message)`));
const r = await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const k=P.buildCompanionKit('${RIDE}',C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;k.noFreezeM=true;k.id='${RIDE}';
const g=new T.Group();C.scene.add(g);k.attach(g);k.setProg(0);k.update(0.016,0,false,true);k.setProg(1);k.update(0.016,0,false,true);
const L=window.GS.mod['complife.js'].buildLife(C.scene);
const N=480,H=120,K=2,G={g:new Uint8Array(N*N),passi:0,max:0,stati:{}};window.__fc=G;
const cell=(x,z)=>{const i=Math.floor((x+H)*K),j=Math.floor((z+H)*K);return i<0||j<0||i>=N||j>=N?-1:j*N+i};
const segna=(a)=>{if(a.x==null)return;for(let q=0;q<8;q++){const c=cell(a.x+Math.cos(q*0.785)*0.5,a.z+Math.sin(q*0.785)*0.5);if(c>=0)G.g[c]=1}const c=cell(a.x,a.z);if(c>=0)G.g[c]=1};
let t=0;G.run=true;
(function f(){if(!G.run)return;try{for(let s=0;s<4;s++){t+=0.05;k.update(0.05,t,false,true);L.update(0.05,t,[k],{open:true,night:false,flow:1});G.passi++;
 const S=k.life;if(S){let n=0;for(const a of S.agents){segna(a);n++;G.stati[a.st]=(G.stati[a.st]||0)+1}for(const w of S.workers||[])segna(w);G.max=Math.max(G.max,n)}}
}catch(e){G.err=String(e&&e.stack||e).slice(0,600);G.passi+=4}
 setTimeout(f,4)})(); // (non requestAnimationFrame: con la finestra coperta si ferma)
return 'ok'}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`);
log("kit", r);
if (r !== "ok") process.exit(1);
const passi = SIM * 60 * 20;
while ((await ev("__fc.passi")) < passi) {
  await sleep(10000);
  log(await ev("JSON.stringify({passi:__fc.passi,max:__fc.max,err:__fc.err||''})"));
}
await ev("(()=>{__fc.run=false;return 1})()");
const D = JSON.parse(await ev("JSON.stringify({g:Array.from(__fc.g),stati:__fc.stati})"));
const FP = JSON.parse(await ev(`JSON.stringify(window.GS.mod['rides.js'].RIDES.find(r=>r.id==='${RIDE}').FP)`));
const N = 480,
  H = 120,
  K = 2;
let x0 = 1e9,
  x1 = -1e9,
  z0 = 1e9,
  z1 = -1e9;
const celle = [];
for (let i = 0; i < N * N; i++)
  if (D.g[i]) {
    const x = (i % N) / K - H,
      z = Math.floor(i / N) / K - H;
    celle.push(i);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 0.5);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z + 0.5);
  }
const R = { ride: RIDE, compagno: true, FP, minutiPiazza: SIM, griglia: { N, H, K }, m2: celle.length / 4, x: [x0, x1], z: [z0, z1], stati: D.stati };
log("risultato", JSON.stringify(R));
fs.writeFileSync(path.join(DIR, RIDE + "_compagno.json"), JSON.stringify({ ...R, celle }));
const px = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) px.set(D.g[i] ? [60, 220, 90] : (i % N) % 20 === 0 || Math.floor(i / N) % 20 === 0 ? [30, 30, 30] : [0, 0, 0], i * 3);
for (let x = -FP.hw; x <= FP.hw; x += 0.5)
  for (const z of [-FP.hd, FP.hd]) px.set([255, 0, 0], (Math.floor((z + H) * K) * N + Math.floor((x + H) * K)) * 3);
for (let z = -FP.hd; z <= FP.hd; z += 0.5)
  for (const x of [-FP.hw, FP.hw]) px.set([255, 0, 0], (Math.floor((z + H) * K) * N + Math.floor((x + H) * K)) * 3);
scrivi(path.join(DIR, RIDE + "_compagno.png"), N, N, px);
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
