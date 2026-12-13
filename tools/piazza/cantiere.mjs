// Tappa 3: il CANTIERE della mia giostra, misurato da un montaggio e uno smontaggio VERI (non dalle coordinate nel
// codice). Profilo nuovo; montaggio dal menu (#goasm) con gli operai che fanno da soli (tasto N:
// guidano anche i camion lungo il percorso), poi smontaggio (#godis) allo stesso modo.
// Durante il lavoro, 4 volte al secondo: ogni mesh che si e' spostata dalla sua posizione iniziale (camion, rimorchi,
// furgoni, pezzi portati, scale...) lascia a terra la sua impronta (gli 8 angoli del suo box, nel mondo, proiettati
// su x-z: il loro inviluppo convesso), e ogni operaio un cerchio di 0,5 m. La gente a istanze non si muove come mesh
// e resta fuori. Tutto su una griglia da 0,5 m.
// Uscita in tools/piazza/cantieri/<giostra>.json (griglia, conteggi, riquadri) e <giostra>.png (nero = mai; area
// LOCALE: arancio = montaggio, blu = smontaggio, bianco = entrambi; viola = CORRIDOI; rosso = impronta FP di rides.js).
// Prima: node build.mjs. Uso: node tools/piazza/cantiere.mjs <crazy|freestyle|kamikaze|frysbee> [porta]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { scrivi } from "./pngdiff.mjs";
const RIDE = process.argv[2] || "crazy",
  port = +(process.argv[3] || 9701);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "cantieri");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const { ev, waitFor, close } = await open({ ride: RIDE, t: "giorno", extra: "&shot=1&compagni=0", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=bassa]')&&document.querySelector('[data-q=bassa]').click()");
await waitFor("!!(window.__cds && document.querySelector('#go'))", 60000);

// registratore nella pagina: griglia 0,5 m da -120 a 120
await ev(`(()=>{const T=window.GS.core.THREE,C=__cds,N=480,H=120,K=2,G={mon:new Uint8Array(N*N),smo:new Uint8Array(N*N),loc:new Uint8Array(N*N),cor:new Uint8Array(N*N),fase:'mon',E:10,FP:null,on:false,campioni:0,mossi:new Set()};window.__cant=G;
const v=new T.Vector3(),M=new T.Matrix4();let base=null;
const meshes=()=>{const a=[];C.scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.geometry&&o.geometry.attributes.position)a.push(o)});return a};
G.base=()=>{base=new Map();C.scene.updateMatrixWorld(true);for(const o of meshes())base.set(o,o.matrixWorld.clone());};
const cell=(x,z)=>{const i=Math.floor((x+H)*K),j=Math.floor((z+H)*K);return i<0||j<0||i>=N||j>=N?-1:j*N+i};
const fill=(pts,arr)=>{// inviluppo convesso (catena monotona) e riempimento per righe
 pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];
 for(const p of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
 for(let i=pts.length-1;i>=0;i--){const p=pts[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
 const h=lo.slice(0,-1).concat(up.slice(0,-1));if(h.length<3){for(const p of pts){const c=cell(p[0],p[1]);if(c>=0)arr[c]=1}return}
 let z0=1e9,z1=-1e9;for(const p of h){z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
 for(let z=Math.floor(z0*K)/K+0.5/K;z<=z1;z+=1/K){let xa=1e9,xb=-1e9;for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length];if((a[1]<=z&&b[1]>=z)||(b[1]<=z&&a[1]>=z)){const x=a[1]===b[1]?a[0]:a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);xa=Math.min(xa,x,a[1]===b[1]?b[0]:x);xb=Math.max(xb,x,a[1]===b[1]?b[0]:x)}}
  for(let x=Math.floor(xa*K)/K;x<=xb;x+=1/K){const c=cell(x+0.25,z);if(c>=0)arr[c]=1}}};
const vic=(x,z)=>!G.FP||(Math.abs(x)<=G.FP.hw+G.E&&Math.abs(z)<=G.FP.hd+G.E);
G.campiona=()=>{if(!base)return;const arr=G[G.fase];G.campioni++;
 for(const o of meshes()){const b=base.get(o);if(b&&b.equals(o.matrixWorld)&&!G.mossi.has(o))continue;if(!b&&!G.mossi.has(o)){base.set(o,o.matrixWorld.clone());continue}
  G.mossi.add(o);let vis=true;for(let p=o;p;p=p.parent)if(!p.visible){vis=false;break}if(!vis)continue;
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const bb=g.boundingBox;if(!isFinite(bb.min.x))continue;const pts=[];
  for(let k=0;k<8;k++){v.set(k&1?bb.max.x:bb.min.x,k&2?bb.max.y:bb.min.y,k&4?bb.max.z:bb.min.z).applyMatrix4(o.matrixWorld);if(v.y<6)pts.push([v.x,v.z])}
  if(pts.length){fill(pts.map(p=>p.slice()),arr);let cx=0,cz=0;for(const p of pts){cx+=p[0];cz+=p[1]}fill(pts,vic(cx/pts.length,cz/pts.length)?G.loc:G.cor)}}
 for(const w of (C.crowd&&C.crowd.workers)||[]){const x=w.x??(w.p&&w.p.x),z=w.z??(w.p&&w.p.z);if(x==null)continue;const LZ=vic(x,z)?G.loc:G.cor;for(let a=0;a<8;a++){const c=cell(x+Math.cos(a)*0.5,z+Math.sin(a)*0.5);if(c>=0){arr[c]=1;LZ[c]=1}}}};
G.timer=setInterval(()=>{if(G.on)try{G.campiona()}catch(e){G.err=String(e)}},250);
return 1})()`);

await ev(`(()=>{__cant.FP=window.GS.mod['rides.js'].RIDES.find(r=>r.id==='${RIDE}').FP;return 1})()`);
const lavoro = async (fase, bottone, attesa) => {
  await ev(`(()=>{__cant.fase='${fase}';return 1})()`);
  await ev(`(()=>{try{__cds.menu(true)}catch(e){};document.querySelector('${bottone}').click();return 1})()`);
  if (!(await waitFor(`__cds.asm.on && __cds.asm.mode==='${fase === "mon" ? "monta" : "smonta"}'`, 60000))) {
    log("lavoro non partito:", fase, await ev("JSON.stringify({on:__cds.asm.on,mode:__cds.asm.mode})"));
    return false;
  }
  await sleep(1500);
  await ev("(()=>{__cant.base();__cant.on=true;const A=__cds.asm;A.career=false;if(!A.auto)A.key('KeyN',true);return 1})()");
  const t0 = Date.now();
  let ult = "";
  while (Date.now() - t0 < attesa) {
    await sleep(5000);
    const s = JSON.parse(await ev("(()=>{const A=__cds.asm,f=A.phases&&A.phases[A.ph];return JSON.stringify({on:A.on,auto:!!A.auto,ph:A.ph,fase:f&&f.name,manca:f?f.list.filter(a=>!a.ok).map(a=>a.name||a.id||a.k||'?').slice(0,4):[],camion:!!A.truck,n:__cant.campioni,mossi:__cant.mossi.size,err:__cant.err||''})})()"));
    // se gli operai si sono fermati (fine di una fase che li ferma) si rimettono al lavoro
    if (s.on && !s.auto) await ev("(()=>{__cds.asm.key('KeyN',true);return 1})()");
    const r = JSON.stringify({ ...s, n: undefined, mossi: undefined });
    if (r !== ult) log(fase, r);
    ult = r;
    if (!s.on) break;
    // smontaggio: a fasi finite resta da portare via il camion, e quello lo guida il GIOCATORE (gli operai no): si
    // chiude qui; il corridoio d'uscita del camion va trattato a parte (verso l'uscita del piazzale)
    if (await ev("(()=>{const A=__cds.asm;return A.mode==='smonta'&&A.ph>=A.phases.length&&!A.truck})()")) {
      log(fase, "fasi finite: resta il camion da portare via (lo guida il giocatore)");
      break;
    }
  }
  await sleep(3000); // il camion che se ne va
  await ev("(()=>{__cant.on=false;return 1})()");
  log(fase, "finito in", Math.round((Date.now() - t0) / 1000), "s", await ev("JSON.stringify({on:__cds.asm.on,campioni:__cant.campioni,mossi:__cant.mossi.size,err:__cant.err||'',toast:[...document.querySelectorAll('#toast,.toast')].map(e=>e.textContent).join(' / ')})"));
  return true;
};
await lavoro("mon", "#goasm", 25 * 60000);
await sleep(4000);
await lavoro("smo", "#godis", 25 * 60000);

const D = JSON.parse(await ev("JSON.stringify({mon:Array.from(__cant.mon),smo:Array.from(__cant.smo),loc:Array.from(__cant.loc),cor:Array.from(__cant.cor)})"));
const N = 480,
  H = 120,
  K = 2;
const FP = JSON.parse(await ev(`JSON.stringify((window.GS.mod['rides.js']||{}).RIDES?window.GS.mod['rides.js'].RIDES.find(r=>r.id==='${RIDE}').FP:null)`));
const box = (arr) => {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9,
    n = 0;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      if (arr[j * N + i]) {
        n++;
        x0 = Math.min(x0, i / K - H);
        x1 = Math.max(x1, (i + 1) / K - H);
        z0 = Math.min(z0, j / K - H);
        z1 = Math.max(z1, (j + 1) / K - H);
      }
  return n ? { m2: n / (K * K), x: [x0, x1], z: [z0, z1] } : null;
};
const tutto = D.mon.map((v, i) => v | D.smo[i]);
const fuori = tutto.map((v, i) => (v && FP && !(Math.abs((i % N) / K - H + 0.25) <= FP.hw && Math.abs(Math.floor(i / N) / K - H + 0.25) <= FP.hd) ? 1 : 0));
// LOCALE: impronta dei pezzi e degli operai col centro entro E=10 m dall'ingombro FP (curva dietro, area operai,
// ingombro); CORRIDOI: il resto (camion che arrivano e se ne vanno). Solo la locale sopravvive: i corridoi si rifanno
// verso l'ingresso fisso del piazzale.
const solo = D.cor.map((v, i) => (v && !D.loc[i] ? 1 : 0));
const R = { ride: RIDE, FP, E: 10, griglia: { N, H, K }, montaggio: box(D.mon), smontaggio: box(D.smo), tutto: box(tutto), fuoriFP: box(fuori), locale: box(D.loc), corridoi: box(solo) };
log("risultato", JSON.stringify(R));
const idx = (a) => a.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
fs.writeFileSync(path.join(DIR, RIDE + ".json"), JSON.stringify({ ...R, celle: idx(tutto), locale_celle: idx(D.loc), corridoi_celle: idx(solo) }));
// mappa: 1 pixel = 0,5 m, +z in basso (pubblico verso il basso)
const px = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) {
  const a = D.mon[i],
    b = D.smo[i];
  const c = D.loc[i] ? (a && b ? [255, 255, 255] : a ? [255, 140, 0] : [60, 120, 255]) : a || b ? [150, 60, 170] : (i % N) % 20 === 0 || Math.floor(i / N) % 20 === 0 ? [30, 30, 30] : [0, 0, 0];
  px[i * 3] = c[0];
  px[i * 3 + 1] = c[1];
  px[i * 3 + 2] = c[2];
}
if (FP)
  for (let x = -FP.hw; x <= FP.hw; x += 0.5)
    for (const z of [-FP.hd, FP.hd])
      for (const [X, Z] of [
        [x, z],
        [z * (FP.hw / FP.hd) * 0 + (x === -FP.hw ? -FP.hw : x), z],
      ]) {
        const i = Math.floor((X + H) * K),
          j = Math.floor((Z + H) * K);
        if (i >= 0 && j >= 0 && i < N && j < N) px.set([255, 0, 0], (j * N + i) * 3);
      }
if (FP)
  for (let z = -FP.hd; z <= FP.hd; z += 0.5)
    for (const x of [-FP.hw, FP.hw]) {
      const i = Math.floor((x + H) * K),
        j = Math.floor((z + H) * K);
      if (i >= 0 && j >= 0 && i < N && j < N) px.set([255, 0, 0], (j * N + i) * 3);
    }
scrivi(path.join(DIR, RIDE + ".png"), N, N, px);
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
