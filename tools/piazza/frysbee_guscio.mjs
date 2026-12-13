// Tappa 2: il Frysbee compagno, da solo accanto al mio Crazy Dance montato (piazzale, piazza aperta), PRIMA e DOPO il
// congelamento + guscio unito (freeze.js freezeMounted/mergeFrozen). Stati nella stessa sessione, drone fermo:
//   a)     solo la mia giostra
//   m)     Frysbee in montaggio (avanzamento come nel viaggio: +1/150 al secondo), per vedere quanto pesa mentre si monta
//   prima) Frysbee montato senza congelamento ne' guscio (kit.noFreezeM = true), come oggi
//   dopo)  Frysbee montato, congelato e col guscio unito
// Per ogni stato: draw call e triangoli medi per fotogramma, fps, p99, matrici mondo e nodi visitati per fotogramma.
// Dopo: gruppi uniti, pezzi uniti, nodi che il cane da guardia ha visto muoversi, pezzi congelati spostati (staleFrozen),
// foto prima/dopo con la giostra ferma (stessa posa) in tools/piazza/foto/.
// Prima: node build.mjs. Uso: node tools/piazza/frysbee_guscio.mjs [porta] [secondi]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { misura } from "./mis.mjs";
import { kitProva } from "./kit_build.mjs";
const port = +(process.argv[2] || 9901),
  SEC = +(process.argv[3] || 20);
const FOTO = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto");
fs.mkdirSync(FOTO, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const code = await kitProva();

const { send, ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
log("pacchetto", await ev("window.GS.mod['ridedef.js'].loadRides(['frysbee']).then(()=>'ok',e=>'ERRORE '+e.message)"));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(12000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(3000);

// matrici per fotogramma (solo in questa pagina)
await ev(`(()=>{const T=window.GS.core.THREE,O=T.Object3D.prototype,M=T.Matrix4.prototype;
const K=window.__mx={nodi:0,mondo:0,dep:0};
const umw=O.updateMatrixWorld,mm=M.multiplyMatrices;
O.updateMatrixWorld=function(f){K.nodi++;K.dep++;try{return umw.call(this,f)}finally{K.dep--}};
M.multiplyMatrices=function(a,b){if(K.dep)K.mondo++;return mm.call(this,a,b)};
const S={n:[],w:[]};window.__mxS=S;
(function f(){S.n.push(K.nodi);S.w.push(K.mondo);K.nodi=K.mondo=0;if(S.n.length>100000){S.n.length=S.w.length=0}requestAnimationFrame(f)})();
return 1})()`);
const mat = async (sec) => {
  await ev("(()=>{const S=__mxS;S.n.length=S.w.length=0;return 1})()");
  const m = await misura(ev, sec);
  const x = JSON.parse(await ev("(()=>{const S=__mxS,a=v=>Math.round(v.slice(2).reduce((x,y)=>x+y,0)/Math.max(1,v.length-2));return JSON.stringify({mondo:a(S.w),nodi:a(S.n)})})()"));
  return { ...m, ...x };
};
const foto = async (nome) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(FOTO, nome + ".png"), Buffer.from(r.result.data, "base64"));
};
const R = {};
R.a = await mat(SEC);
log("a) solo la mia", JSON.stringify(R.a));

// il Frysbee accanto, da montare; il kit si aggiorna a ogni fotogramma col dt vero, piazza aperta
const fatto = await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,k:'crazy',...fp('crazy')},{x:0,z:0,th:0,k:'frysbee',...fp('frysbee')}];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
const it=items[1],k=P.buildCompanionKit('frysbee',C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;k.noFreezeM=true;
const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
k.attach(g);k.setProg(0);
const S=window.__K={k,g,p:0,ramp:true,open:true};
let last=performance.now();
(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;
 if(S.ramp){S.p=Math.min(1,S.p+dt/150);k.setProg(S.p)}
 k.update(dt,t/1000,C.env.night>0.5,S.open);requestAnimationFrame(f)})(last);
return 'ok'}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`);
if (fatto !== "ok") {
  log(fatto);
  await close();
  process.exit(1);
}
await sleep(25000); // operai al lavoro da 25 s
R.m = await mat(SEC);
R.m.prog = +(await ev("__K.p")).toFixed(2);
log("m) Frysbee in montaggio", JSON.stringify(R.m), "fase", await ev("__K.k.phase"));

await ev("(()=>{__K.ramp=false;__K.k.setProg(1);return 1})()");
await waitFor("__K.k.st==='mounted'", 180000);
await sleep(10000);
R.prima = await mat(SEC);
log("prima) montato, com'e' oggi", JSON.stringify(R.prima));
// foto con la giostra ferma (stessa posa): piazza chiusa, si aspetta che si fermi
await ev("(()=>{__K.open=false;return 1})()");
await waitFor("!__K.k.running", 120000);
await sleep(4000);
await foto("frysbee_prima");
await ev("(()=>{__K.open=true;return 1})()");

await ev("(()=>{__K.k.noFreezeM=false;return 1})()");
await waitFor("__K.k.fzM && __K.k.fzM.mergeT<=0", 30000);
await sleep(8000);
const st = () =>
  ev(`(()=>{const F=__K.k.fzM;let n=0;for(const g of F.groups)n+=g.items.length;
return JSON.stringify({gruppi:F.groups.size,pezziUniti:n,congelati:F.snap.length,parcheggiati:F.parked.length,mossiVisti:F.healed,toccati:F.touched,spostatiCongelati:window.GS.mod['freeze.js'].staleFrozen(__K.k.wrap).length})})()`);
log("guscio", await st());
R.dopo = await mat(SEC);
log("dopo) congelato + guscio unito", JSON.stringify(R.dopo));
log("guscio dopo la misura", await st());
await ev("(()=>{__K.open=false;return 1})()");
await waitFor("!__K.k.running", 120000);
await sleep(4000);
await foto("frysbee_dopo");
log("guscio a giostra ferma", await st());

// cane da guardia: (1) si alza di 0,5 m un pezzo unito (staccato): il suo gruppo si scioglie, lui torna in scena alzato,
// gli altri si riuniscono senza di lui; (2) si spegne un gruppo che contiene pezzi uniti: il guscio non deve piu' mostrarli
log(
  "cane 1",
  await ev(`(async()=>{const K=__K.k,F=K.fzM,g=[...F.groups].sort((a,b)=>b.items.length-a.items.length)[3],o=g.items[0][0],g0=F.groups.size;
o.position.y+=0.5;const t0=performance.now();while(!o.parent&&performance.now()-t0<5000)await new Promise(r=>requestAnimationFrame(r));
const ms=Math.round(performance.now()-t0);o.updateWorldMatrix(true,false);
return JSON.stringify({inScena:!!o.parent,ms,gruppoSciolto:!F.groups.has(g),gruppiPrima:g0,gruppiDopo:F.groups.size,suoGruppo:!!o.userData.merged,automatico:o.matrixAutoUpdate,mossiVisti:F.healed})})()`),
);
log(
  "cane 2",
  await ev(`(async()=>{const K=__K.k,F=K.fzM;let G=null;for(const [n,s] of F.dep)if(!n.isMesh&&n.parent&&s.size&&n.children.length>3){G=n;break}
if(!G)return 'nessun gruppo con pezzi uniti';const sotto=[];for(const g of F.groups)for(const [o] of g.items){for(let p=g.items.find(x=>x[0]===o)[1];p;p=p.parent)if(p===G){sotto.push(o);break}}
G.visible=false;const t0=performance.now();while(sotto.some(o=>o.userData.merged)&&performance.now()-t0<5000)await new Promise(r=>requestAnimationFrame(r));
const r={nodo:G.name||G.type,pezziUnitiSotto:sotto.length,ancoraUniti:sotto.filter(o=>o.userData.merged).length,tuttiInScena:sotto.every(o=>o.parent),ms:Math.round(performance.now()-t0)};
G.visible=true;return JSON.stringify(r)})()`),
);
log("guscio dopo le prove", await st());

// smontaggio: il guscio si scioglie e tutto torna com'era
await ev("(()=>{__K.k.setProg(0.99);return 1})()");
await sleep(1000);
log("dopo setProg(0.99)", await ev("JSON.stringify({fzM:!!__K.k.fzM,unioni:(()=>{let n=0;__K.k.wrap.traverse(o=>{if(o.name==='unione')n++});return n})(),st:__K.k.st})"));
log("canvas", await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height"), "errori", await ev("__cds.log()"));
console.log("RIS", JSON.stringify(R));
await close();
process.exit(0);
