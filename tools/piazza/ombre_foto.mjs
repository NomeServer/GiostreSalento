// Tappa 2: il guscio d'OMBRA per corpo rigido (freeze.js shadowShells) fa ombre giuste? Tre compagni montati e uniti
// nel piazzale (come quattro_piazzale.mjs), piazza CHIUSA (giostre ferme, stessa posa). Per ogni compagno due viste
// fisse dall'alto; per ogni vista una foto col guscio d'ombra SCIOLTO e una ACCESO, nella stessa sessione, poi il
// confronto pixel per pixel (pngdiff.mjs) e la foto della differenza. Controprova: le stesse viste coi compagni senza
// ombra (deve dare una differenza grande, se no la vista non vede le loro ombre).
// Foto in tools/piazza/foto/ombre/<ora>_<vista>_<sciolto|acceso|diff>.png
// I faretti con l'ombra sono solo i 3 del MIO Crazy (portata 34 m): i compagni ne stanno ai margini e le loro ombre
// li' quasi non si vedono (e a piazza chiusa i faretti dei compagni sono spenti). Per la prova (solo qui) uno dei
// faretti d'ombra del Crazy si PRESTA: a ogni disegno lo si mette sopra il compagno fotografato, puntato su di lui, con
// intensita' e colore fissi (niente programma luci): stesso numero di luci e di ombre, niente da ricompilare.
// Prima: node build.mjs. Uso: node tools/piazza/ombre_foto.mjs [giorno|sera|notte] [porta]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { kitProva } from "./kit_build.mjs";
import { confronta } from "./pngdiff.mjs";
const T_ = process.argv[2] || "giorno",
  port = +(process.argv[3] || 9961);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto", "ombre");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), T_, ...a);
const code = await kitProva();

const { send, ev, waitFor, close } = await open({ ride: "crazy", t: T_, extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
log("pacchetti", await ev("window.GS.mod['ridedef.js'].loadRides(['freestyle','kamikaze','frysbee']).then(()=>'ok',e=>'ERRORE '+e.message)"));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(8000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2000);
log(
  "compagni",
  await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,me:true,k:'crazy',...fp('crazy')},...['freestyle','kamikaze','frysbee'].map(id=>({x:0,z:0,th:0,k:id,...fp(id)}))];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
window.__kits=[];window.__open=true;
for(const it of items.slice(1)){
  const k=P.buildCompanionKit(it.k,C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;
  const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
  k.attach(g);k.setProg(0);k.update(0.016,performance.now()/1000,false,true);
  k.setProg(1);k.update(0.016,performance.now()/1000,false,true);
  window.__kits.push({k,g,it});
}
let last=performance.now();
(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;for(const q of __kits)q.k.update(dt,t/1000,C.env.night>0.5,window.__open);requestAnimationFrame(f)})(last);
return JSON.stringify(__kits.map(q=>[q.k.kind,+q.it.x.toFixed(1),+q.it.z.toFixed(1)]))}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`),
);
await waitFor("__kits.every(q=>q.k.st==='mounted')", 120000);
// piazza chiusa: le giostre si fermano; poi il guscio (congelamento 2 s, unione 3 s dopo)
await ev("(()=>{__open=false;return 1})()");
await waitFor("__kits.every(q=>!q.k.running)", 180000);
await waitFor("__kits.every(q=>q.k.fzM&&q.k.fzM.mergeT<=0)", 60000);
await sleep(6000);
const FZ = "window.GS.mod['freeze.js']";
const ombre = (on) => ev(`JSON.stringify(__kits.map(q=>[q.k.kind,${FZ}.shadowShells(q.k.fzM,${on})]))`);
log("gusci", await ev("JSON.stringify(__kits.map(q=>{const F=q.k.fzM;return [q.k.kind,F.groups.size,F.shadows.size,F.healed,F.touched]}))"));
log("faretto prestato", await ev(`(()=>{let L=null;__cds.scene.traverse(l=>{if(!L&&l.isSpotLight&&l.castShadow&&l.visible&&l.intensity>0)L=l});window.__L=L;return L?L.id:'nessuno'})()`));
// telecamera fissa
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R);window.__fix=null;
R.render=function(s,c){const F=window.__fix;if(F&&c&&c.isPerspectiveCamera&&s===__cds.scene){c.position.set(...F.p);c.up.set(0,1,0);c.lookAt(...F.t);c.updateMatrixWorld(true);
 const L=window.__L;if(L&&F.l){const P=L.parent;P.updateMatrixWorld(true);const T=window.GS.core.THREE,inv=new T.Matrix4().copy(P.matrixWorld).invert();
  L.position.fromArray(F.l).applyMatrix4(inv);L.updateMatrixWorld(true);L.target.position.fromArray(F.t);if(L.target.parent)L.target.position.applyMatrix4(new T.Matrix4().copy(L.target.parent.matrixWorld).invert());L.target.updateMatrixWorld(true);
  L.intensity=900;L.color.setRGB(1,1,1);L.distance=60;L.angle=0.75;L.penumbra=0.3;L.decay=2}}return o(s,c)};return 1})()`);
const kits = JSON.parse(await ev("JSON.stringify(__kits.map(q=>{const b=new window.GS.core.THREE.Box3().setFromObject(q.k.wrap),c=b.getCenter(new window.GS.core.THREE.Vector3()),s=b.getSize(new window.GS.core.THREE.Vector3());return {k:q.k.kind,c:[c.x,c.y,c.z],r:Math.max(s.x,s.z)/2}}))"));
const viste = [];
for (const q of kits)
  for (const [a, h] of [
    [0.8, 1.1],
    [3.9, 0.8],
  ]) {
    const d = q.r * 1.3;
    // faretto in alto, girato di 100 gradi rispetto alla telecamera: le ombre cadono di lato, nella foto
    const la = a + 1.75;
    viste.push({ nome: `${q.k}_${a}`, p: [q.c[0] + Math.cos(a) * d, d * h, q.c[2] + Math.sin(a) * d], t: [q.c[0], 0.5, q.c[2]], l: [q.c[0] + Math.cos(la) * q.r * 0.9, 16, q.c[2] + Math.sin(la) * q.r * 0.9] });
  }
const scatta = async (nome) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  const f = path.join(DIR, `${T_}_${nome}.png`);
  fs.writeFileSync(f, Buffer.from(r.result.data, "base64"));
  return f;
};
for (const v of viste) {
  await ev(`(()=>{window.__fix=${JSON.stringify({ p: v.p, t: v.t, l: v.l })};return 1})()`);
  await ombre(false);
  await sleep(2500); // le mappe d'ombra si ridisegnano (cadenza per distanza: al piu' 250 ms)
  const a = await scatta(v.nome + "_sciolto");
  log("acceso", await ombre(true));
  await sleep(2500);
  const b = await scatta(v.nome + "_acceso");
  // controprova del rumore: di nuovo sciolto, stessa vista (gente, bandiere, luci che si muovono comunque)
  await ombre(false);
  await sleep(2500);
  const c = await scatta(v.nome + "_sciolto2");
  // controprova: i compagni SENZA ombra (castShadow spento su tutto, poi rimesso): il confronto deve vederla
  await ev("(()=>{window.__noSh=[];for(const q of __kits)q.k.wrap.traverse(o=>{if(o.castShadow){o.castShadow=false;__noSh.push(o)}});return __noSh.length})()");
  await sleep(2500);
  const d = await scatta(v.nome + "_senzaombra");
  await ev("(()=>{for(const o of __noSh)o.castShadow=true;return 1})()");
  log(v.nome, "controprova sciolto/SENZA OMBRA", JSON.stringify(confronta(a, d, 24, path.join(DIR, `${T_}_${v.nome}_diff_senzaombra.png`))));
  log(v.nome, "faretto prestato ha l'ombra", await ev("!!(__L.castShadow&&__L.visible)"), "faretti con ombra", await ev(`(()=>{const a=[];__cds.scene.traverse(l=>{if(l.isSpotLight&&l.castShadow&&l.visible&&l.intensity>0){let k='mia';for(let p=l;p;p=p.parent)for(const q of __kits)if(p===q.k.wrap)k=q.k.kind;a.push(k)}});return a.join(',')})()`));
  log(v.nome, "sciolto/acceso", JSON.stringify(confronta(a, b, 24, path.join(DIR, `${T_}_${v.nome}_diff.png`))), "| rumore sciolto/sciolto", JSON.stringify(confronta(a, c, 24)));
}
await ombre(true);
// cane da guardia sul guscio d'ombra: un pezzo a se' dentro un guscio d'ombra si sposta (deve riprendersi l'ombra da
// se', il guscio rifatto senza di lui); un pezzo unito si nasconde (guscio per materiale e d'ombra rifatti)
log("cane da guardia", await ev(`(async()=>{const q=__kits[0],F=q.k.fzM,out={};const wt=ms=>new Promise(r=>setTimeout(r,ms));
let g0=null,o=null;for(const g of F.shadows){o=g.items.find(x=>!x.userData.isMerge&&x!==g.body);if(o){g0=g;break}}
if(!o)return 'nessun pezzo a se nei gusci d ombra';
out.spostato={prima:{ombraDaSe:o.castShadow,gusci:F.shadows.size}};o.position.y+=0.5;await wt(1500);
let dentro=false;for(const g of F.shadows)if(g.items.includes(o))dentro=true;
out.spostato.dopo={ombraDaSe:o.castShadow,inUnGuscio:dentro,vecchioGuscio:F.shadows.has(g0),gusci:F.shadows.size};o.position.y-=0.5;
let p=null,gm=null;for(const g of F.groups){p=g.items[0][0];gm=g;break}
let sg=null;for(const g of F.shadows)if(g.items.includes(gm.mesh))sg=g;
out.nascosto={prima:{inGuscioOmbra:!!sg,gusci:F.shadows.size}};p.visible=false;await wt(1500);
out.nascosto.dopo={unioneSciolta:!F.groups.has(gm),vecchioGuscioOmbra:sg?F.shadows.has(sg):null,gusci:F.shadows.size,pezzoInScena:!!p.parent,ombraDaSe:p.castShadow};
p.visible=true;await wt(1500);out.rimesso={gusci:F.shadows.size,unioni:F.groups.size,toccati:F.touched};return JSON.stringify(out)})()`));
log("gusci alla fine", await ev("JSON.stringify(__kits.map(q=>{const F=q.k.fzM;return [q.k.kind,F.groups.size,F.shadows.size,F.healed,F.touched]}))"), "errori", await ev("__cds.log()"));
await close();
process.exit(0);
