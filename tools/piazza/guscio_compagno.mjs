// Tappa 2: UNA giostra compagna da sola accanto al mio Crazy Dance montato (piazzale, piazza aperta), PRIMA e DOPO il
// congelamento + guscio unito (freeze.js). Stati nella stessa sessione, drone fermo:
//   a) solo la mia; prima) compagno montato senza congelamento ne' guscio (noFreezeM); dopo) congelato + guscio unito
// Poi, a giostra FERMA (piazza chiusa, stessa posa): i pezzi SPECCHIATI del compagno (matrice nel mondo negativa) con
// la loro sorte (uniti o no) e le foto di ognuno con telecamera fissata, guscio ACCESO e poi SCIOLTO (noFreezeM),
// nella stessa sessione. Foto in tools/piazza/foto/specchiati/<giostra>_comp_<unito|sciolto>_<n>.png
// Prima: node build.mjs. Uso: node tools/piazza/guscio_compagno.mjs <freestyle|kamikaze|frysbee> [porta] [secondi] [etichetta]
// In piu': <giostra>_comp_evidenziati_<n>.png = stessa vista, guscio sciolto, i pezzi specchiati dipinti di rosso (solo per la foto)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { misura } from "./mis.mjs";
import { kitProva } from "./kit_build.mjs";
const RIDE = process.argv[2] || "freestyle",
  port = +(process.argv[3] || 9981),
  SEC = +(process.argv[4] || 20),
  TAG = process.argv[5] || ""; // etichetta delle foto (es. "senzagiro" per la controprova con la build senza la riga che rigira)
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto", "specchiati");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const code = await kitProva();

const { send, ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
log("pacchetto", await ev(`window.GS.mod['ridedef.js'].loadRides(['${RIDE}']).then(()=>'ok',e=>'ERRORE '+e.message)`));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(12000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(3000);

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
const R = {};
R.a = await mat(SEC);
log("a) solo la mia", JSON.stringify(R.a));

const fatto = await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,k:'crazy',...fp('crazy')},{x:0,z:0,th:0,k:'${RIDE}',...fp('${RIDE}')}];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
const it=items[1],k=P.buildCompanionKit('${RIDE}',C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;k.noFreezeM=true;
const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
k.attach(g);k.setProg(0);k.update(0.016,0,false,false);k.setProg(1);
const S=window.__K={k,g,open:true};let last=performance.now();
(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;k.update(dt,t/1000,C.env.night>0.5,S.open);requestAnimationFrame(f)})(last);
return 'ok'}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`);
if (fatto !== "ok") {
  log(fatto);
  await close();
  process.exit(1);
}
await waitFor("__K.k.st==='mounted'", 180000);
await sleep(10000);
R.prima = await mat(SEC);
log("prima) montato, com'e' oggi", JSON.stringify(R.prima));

await ev("(()=>{__K.k.noFreezeM=false;return 1})()");
await waitFor("__K.k.fzM && __K.k.fzM.mergeT<=0", 30000);
await sleep(8000);
const st = () =>
  ev(`(()=>{const F=__K.k.fzM;if(!F)return 'niente guscio';let n=0;for(const g of F.groups)n+=g.items.length;
return JSON.stringify({gruppi:F.groups.size,pezziUniti:n,congelati:F.snap.length,parcheggiati:F.parked.length,mossiVisti:F.healed,toccati:F.touched,spostatiCongelati:window.GS.mod['freeze.js'].staleFrozen(__K.k.wrap).length})})()`);
log("guscio", await st());
R.dopo = await mat(SEC);
log("dopo) congelato + guscio unito", JSON.stringify(R.dopo));
log("guscio dopo la misura", await st());

// giostra ferma, stessa posa per le foto; il guscio si rifa' da capo a giostra ferma (sciolto e riacceso)
await ev("(()=>{__K.open=false;return 1})()");
await waitFor("!__K.k.running", 180000);
await sleep(6000);
await ev("(()=>{__K.k.noFreezeM=true;return 1})()");
await sleep(1000);
await ev("(()=>{__K.k.noFreezeM=false;return 1})()");
await waitFor("__K.k.fzM && __K.k.fzM.mergeT<=0", 30000);
await sleep(3000);
log("guscio a giostra ferma", await st());
// pezzi specchiati: matrice nel mondo negativa (per quelli uniti, staccati, quella dell'ultimo momento in scena)
const spec = JSON.parse(
  await ev(`(()=>{const T=window.GS.core.THREE,W=__K.k.wrap,F=__K.k.fzM,out=[];
const tutti=new Set();W.traverse(o=>{if(o.isMesh)tutti.add(o)});for(const g of F.groups)for(const [o] of g.items)tutti.add(o);
for(const o of tutti){if(o.isInstancedMesh||o.matrixWorld.determinant()>=0)continue;
 const p=[];for(let q=o.parent||(o.userData.merged&&o.userData.merged.items.find(x=>x[0]===o)[1]);q&&q!==W;q=q.parent)p.push(q.name||q.type);
 o.geometry.computeBoundingSphere();const c=o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld),r=o.geometry.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis();
 out.push({nome:(o.name||'mesh')+' <'+p.slice(0,4).join('<'),mat:o.material.name||o.material.type,lato:o.material.side===2?'doppia':o.material.side===1?'dietro':'davanti',
  unito:!!o.userData.merged,conChi:o.userData.merged?o.userData.merged.items.length:0,c:[c.x,c.y,c.z].map(v=>+v.toFixed(2)),r:+r.toFixed(2)})}
window.__spec=out;return JSON.stringify(out)})()`),
);
log("specchiati", spec.length, "uniti", spec.filter((x) => x.unito).length);
for (const x of spec) log("  ", x.unito ? "UNITO (con " + x.conChi + ")" : "a se'", x.nome, "|", x.mat, x.lato, "r", x.r);
// telecamera fissa e una foto per pezzo
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R);window.__fix=null;
R.render=function(s,c){const F=window.__fix;if(F&&c&&c.isPerspectiveCamera&&s===__cds.scene){c.position.set(...F.p);c.up.set(0,1,0);c.lookAt(...F.t);c.updateMatrixWorld(true)}return o(s,c)};return 1})()`);
const viste = spec.map((x) => {
  const d = Math.max(1.5, x.r * 3);
  return { p: [x.c[0] + d * 0.7, x.c[1] + d * 0.55, x.c[2] + d * 0.7], t: x.c };
});
const foto = async (stato) => {
  for (let i = 0; i < viste.length; i++) {
    await ev(`(()=>{window.__fix=${JSON.stringify(viste[i])};return 1})()`);
    await sleep(600);
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(DIR, `${RIDE}_comp${TAG ? "-" + TAG : ""}_${stato}_${String(i).padStart(2, "0")}.png`), Buffer.from(r.result.data, "base64"));
  }
};
await foto("unito");
await ev("(()=>{__K.k.noFreezeM=true;return 1})()");
await sleep(1500);
log("guscio sciolto", await ev("JSON.stringify({fzM:!!__K.k.fzM,unioni:(()=>{let n=0;__K.k.wrap.traverse(o=>{if(o.name==='unione')n++});return n})()})"));
await foto("sciolto");
// dove sono: gli stessi pezzi (ora sciolti, in scena) dipinti di rosso per la sola foto, poi il materiale torna il suo
await ev(`(()=>{const T=window.GS.core.THREE,W=__K.k.wrap,red=new T.MeshBasicMaterial({color:0xff0000});window.__red=[];
W.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.matrixWorld.determinant()<0){__red.push([o,o.material]);o.material=red}});return __red.length})()`);
await foto("evidenziati");
await ev("(()=>{for(const [o,m] of __red)o.material=m;return 1})()");
log("foto", viste.length, "x 2 in", DIR);
log("canvas", await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height"), "errori", await ev("__cds.log()"));
console.log("RIS", JSON.stringify(R));
await close();
process.exit(0);
