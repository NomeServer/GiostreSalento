// Draw call e triangoli PER PASSATA (telecamera -> bersaglio: schermo, ombra di quale luce, texture), per chiudere due
// numeri non spiegati:
//   frysbee: i ~90.000 triangoli in meno dopo il guscio unito (frysbee_guscio.mjs) -> stesso Frysbee prima/dopo
//   mini:    i ~127 draw call in piu' col mini quadro touch aperto (Crazy) -> mini chiuso/aperto, ridisegnato a ogni fotogramma
// Uso: node tools/piazza/passate.mjs <frysbee|mini> [porta] [secondi]
import { open, sleep } from "../touch/cdp.mjs";
import { passate } from "./mis.mjs";
import { kitProva } from "./kit_build.mjs";
const MODO = process.argv[2] || "frysbee",
  port = +(process.argv[3] || 9941),
  SEC = +(process.argv[4] || 10);
const log = (...a) => console.log(new Date().toLocaleTimeString(), MODO, ...a);
const tab = (nome, P) => {
  const tc = P.reduce((a, x) => a + x.calls, 0),
    tt = P.reduce((a, x) => a + x.tri, 0);
  console.log(`\n${nome}: totale ${tc} draw call, ${tt} triangoli per fotogramma`);
  console.log(`  (fps ${P[0] ? P[0].fps : "?"}; solo passate con almeno 1 draw call per fotogramma)`);
  for (const x of P.filter((q) => q.calls > 0))
    console.log(
      `  ${String(x.calls).padStart(5)} dc ${String(x.tri).padStart(9)} tri  (Frysbee/sotto ${String(x.callsSotto).padStart(5)} dc ${String(x.triSotto).padStart(8)} tri)  ridisegni/s ${String(x.alSecondo).padStart(6)}  tri per ridisegno ${String(x.triPerVolta).padStart(8)} (fuori dal Frysbee ${String(x.triFuoriPerVolta).padStart(8)})  ${x.k}`,
    );
};

const { ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev(`document.querySelector('[data-tc=${MODO === "mini" ? "si" : "no"}]').click()`);
await ev("document.querySelector('[data-q=alta]').click()");
if (MODO === "frysbee") log("pacchetto", await ev("window.GS.mod['ridedef.js'].loadRides(['frysbee']).then(()=>'ok',e=>'ERRORE '+e.message)"));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(12000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(3000);

if (MODO === "mini") {
  tab("mini quadro CHIUSO", await passate(ev, SEC));
  log("apro", await ev("(()=>{const M=__cds.mini;if(!M)return 'niente mini';M.q=[1,0.5];M.setOpen(true);return 'aperto '+M.open})()"));
  await sleep(3000);
  tab("mini quadro APERTO (ridisegnato a ogni fotogramma)", await passate(ev, SEC));
  await ev("(()=>{__cds.mini.q=null;return 1})()"); // cadenza vera del preset (Alta: un fotogramma su 3)
  await sleep(2000);
  tab("mini quadro APERTO (cadenza del preset Alta)", await passate(ev, SEC));
} else {
  const code = await kitProva();
  const r = await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,k:'crazy',...fp('crazy')},{x:0,z:0,th:0,k:'frysbee',...fp('frysbee')}];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
const it=items[1],k=P.buildCompanionKit('frysbee',C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;k.noFreezeM=true;
const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
k.attach(g);k.setProg(0);k.update(0.016,0,false,false);k.setProg(1);
const S=window.__K={k,g,open:false};let last=performance.now();
(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;k.update(dt,t/1000,C.env.night>0.5,S.open);requestAnimationFrame(f)})(last);
return 'ok'}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`);
  if (r !== "ok") {
    log(r);
    await close();
    process.exit(1);
  }
  await waitFor("__K.k.st==='mounted'", 180000);
  await sleep(8000); // piazza chiusa: Frysbee fermo, stessa posa prima e dopo
  const SOTTO = "(o)=>{for(let p=o;p;p=p.parent)if(p===__K.k.wrap)return true;return false}";
  tab("PRIMA (Frysbee montato, fermo, senza guscio)", await passate(ev, SEC, SOTTO));
  await ev("(()=>{__K.k.noFreezeM=false;return 1})()");
  await waitFor("__K.k.fzM && __K.k.fzM.mergeT<=0", 30000);
  await sleep(3000);
  tab("DOPO (congelato + guscio unito, fermo)", await passate(ev, SEC, SOTTO));
}
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
