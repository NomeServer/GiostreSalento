// fps e p99: stesso punto (drone fermo), stessa ora (?t=giorno), scala automatica della risoluzione SPENTA (?shot)
import { open, sleep, sample } from "./cdp.mjs";
const q = process.argv[2] || ""; // "" = grafica scelta in automatico dal gioco
const SEC = 30;
const { ev, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port: 9451 });
await ev("document.querySelector('[data-tc=si]').click()");
await ev(q ? `document.querySelector('[data-q=${q}]').click()` : "document.querySelector('[data-q=auto]').click()");
await ev("(__cds.goAuto(),1)");
await sleep(15000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
const g = await ev("[...document.querySelectorAll('[data-q].on')].map(b=>b.dataset.q).join('+')");
console.log(`grafica ${g}  canvas ${await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height")}  ora ${await ev("__cds.env.mode")}  touch ${await ev("document.body.classList.contains('touch')")}`);
await sleep(3000);
const r = {};
r.chiuso = await sample(ev, SEC);
await ev("document.querySelector('#tcmd').click()");
await sleep(3000);
r.aperto = await sample(ev, SEC);
await ev("document.querySelector('#tcmd').click()");
await sleep(3000);
r.chiuso2 = await sample(ev, SEC);
for (const k in r) console.log(k.padEnd(8), JSON.stringify(r[k]));
console.log("errori:", JSON.stringify(await ev("__cds.log()")));
await close();
