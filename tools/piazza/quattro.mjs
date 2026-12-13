// Quattro attrazioni montate sullo stesso spiazzo, NEL VIAGGIO (io Crazy Dance + compagni Free Style, Kamikaze, Frysbee).
// E' la misura del 2026-12-12 prima di scollegare il viaggio (NOTE_PIAZZA.md). Il menu non ha piu' il viaggio: si parte
// da __cds.travel() (resta per il gioco in due). Serve viaggio.config.locale.js (cartella ..\Viaggio\).
// Viste: a piedi, drone, drone di notte, drone senza il mondo del Salento, drone senza mondo e senza i compagni.
// Prima: node build.mjs. Uso: node tools/piazza/quattro.mjs [porta]
import { misura } from "./mis.mjs";
import { open, sleep } from "../touch/cdp.mjs";
const port = +(process.argv[2] || 9471);
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const { ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
await ev("(__cds.travel(false,'deposito'),1)");
log("viaggio", await waitFor("!!(__cds.J&&__cds.J.on&&__cds.J.where)", 240000));
await waitFor("(()=>{try{return __cds.J.netFull().stato!==undefined}catch(e){return false}})()", 60000);
// la piazza piu' vicina oltre 400 m, poi riunione, poi si arriva subito
log(
  "piazza",
  await ev(`(async()=>{const C=__cds,J=C.J,W=C.W;const p=J.where();
const sp=W.spots.map(q=>[Math.hypot(q.x-p.x,q.z-p.z),q]).filter(a=>a[0]>400).sort((a,b)=>a[0]-b[0])[0][1];
const r0=Math.random;Math.random=()=>0.01;J.setPiazza(sp.x,sp.z,sp.name);await new Promise(r=>setTimeout(r,8000));Math.random=r0;
document.querySelector('#rgo')&&document.querySelector('#rgo').click();await new Promise(r=>setTimeout(r,3000));return JSON.stringify([sp.t,sp.n,J.netFull().comp])})()`),
);
await ev(`(async()=>{const J=__cds.J;J.enter('blu');await new Promise(r=>setTimeout(r,2000));await J.jump();return 1})()`);
await waitFor("(()=>{try{__cds.J.key('Enter',true,{code:'Enter',key:'Enter',preventDefault(){}})}catch(e){};return !!document.querySelector('#rx')})()", 120000);
await waitFor("!!document.querySelector('#rx') && !document.querySelector('#rx').disabled", 60000);
await ev("document.querySelector('#rx').click()");
await waitFor("__cds.asm.on", 60000);
log(
  "salto fasi",
  await ev(`(async()=>{const A=__cds.asm;A.career=false;window.__skipFree=1;let n=0;while(A.ph<13&&n<200){A.key("KeyB",true);n++;await new Promise(r=>setTimeout(r,700))}A.key('KeyB',true);return A.ph})()`),
);
log("montati", await waitFor("Object.values(__cds.J.kits).every(k=>k.st==='mounted')", 420000));
log("kits", await ev("JSON.stringify(Object.values(__cds.J.kits).map(k=>[k.kind,k.st,+(k.p||0).toFixed(3),!!k.fz]))"));
await ev("(()=>{try{__cds.menu(false)}catch(e){};1})()");
await sleep(3000); // assestamento prima di misurare
const R = {};
R.io = await misura(ev, 20);
log("a piedi", JSON.stringify(R.io));
await ev("__cds.setCam('drone')");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(4000);
R.drone = await misura(ev, 20);
log("drone", JSON.stringify(R.drone));
await ev("__cds.env.setMode('notte')");
await sleep(6000);
R.drone_notte = await misura(ev, 20);
log("drone notte", JSON.stringify(R.drone_notte));
await ev("__cds.env.setMode('giorno')");
// il viaggio rimette visible=true a ogni fotogramma: si blocca la proprieta' (mondo e compagni)
await ev(
  "(()=>{const lock=(o,v)=>Object.defineProperty(o,'visible',{configurable:true,get:()=>v(),set(){}});window.__wOff=1;window.__kOff=0;lock(__cds.W.group,()=>!window.__wOff);for(const k of Object.values(__cds.J.kits))lock(k.wrap,()=>!window.__kOff);return 1})()",
);
await sleep(5000);
R.senzaMondo = await misura(ev, 20);
log("senza mondo, 4 giostre", JSON.stringify(R.senzaMondo));
await ev("window.__kOff=1");
await sleep(4000);
R.soloMia = await misura(ev, 20);
log("senza mondo, solo la mia", JSON.stringify(R.soloMia));
log("canvas", await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height"), "errori", await ev("__cds.log()"));
console.log("RIS", JSON.stringify(R));
await close();
process.exit(0);
