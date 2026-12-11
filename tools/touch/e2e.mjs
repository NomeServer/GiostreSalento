// Prova da capo a fondo con tocchi VERI (Input.dispatchTouchEvent): bottone, leva, manopola, fuori = chiude e mangia,
// interruttori ripristinati (anche con un errore), zero render a pannello chiuso, misure del riquadro sugli iPad.
import { open, sleep } from "./cdp.mjs";
const ride = process.argv[2] || "crazy";
const { ev, send, close } = await open({ ride, cds: { touch: "si", auto: false }, port: +(process.argv[3] || 9401) });
const log = (...a) => console.log(`[${ride}]`, ...a);
const tap = async (x, y) => {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
  await sleep(60);
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(250);
};
let lastDrag = false;
const drag = async (x, y, dy) => {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    await sleep(30);
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 10, id: 1 }] });
  }
  lastDrag = await ev("__cds.CAM.dragging");
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(250);
};
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');__cds.CAM.orbit=0.6;__cds.CAM.pitch=-0.4})()");
await sleep(1500);
// conta i render con la telecamera del mini quadro
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R);window.__mr=0;window.__throw=0;R.render=(s,c)=>{if(c===__cds.mini.cam){__mr++;if(__throw){__throw=0;throw new Error('prova errore')}}return o(s,c)}})()`);
const btn = JSON.parse(await ev("JSON.stringify(document.querySelector('#tcmd').getBoundingClientRect())"));
log("bottone comandi", `x ${btn.x.toFixed(0)} y ${btn.y.toFixed(0)} ${btn.width.toFixed(0)}x${btn.height.toFixed(0)}`, "(angolo in alto a destra della finestra", await ev("innerWidth"), ")");
await ev("__mr=0");
await sleep(1000);
log("chiuso: render del mini in 1 s =", await ev("__mr"), " texture:", await ev("!!document.querySelector('#mini.show')"));
await tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
log("tocco sul bottone -> aperto:", await ev("__cds.mini.open"));
await ev("__mr=0");
const f0 = await ev("new Promise(r=>{let n=0;const t=performance.now();(function f(){if(++n<120)requestAnimationFrame(f);else r(n)})()})");
log("aperto: render del mini su 120 fotogrammi =", await ev("__mr"), "(grafica", await ev("document.querySelector('[data-q].on')?.dataset.q"), ")");
// leva: tocco vero sul centro
const id = JSON.parse(await ev("JSON.stringify(__cds.mini.ctls())")).find((k) => ["luci", "led", "apri"].includes(k));
const p = JSON.parse(await ev(`JSON.stringify(__cds.mini.at('${id}'))`));
const before = await ev(`__cds.ctl['${id}'].on`);
await tap(p.x, p.y);
log(`tocco vero su ${id}: ${before} -> ${await ev(`__cds.ctl['${id}'].on`)}`);
await tap(p.x, p.y);
log(`di nuovo: -> ${await ev(`__cds.ctl['${id}'].on`)}`);
// manopola: trascinamento verso l'alto (come al quadro vero: dy negativo = su)
const pot = ride === "crazy" ? "potP" : ride === "freestyle" ? "velG" : null;
if (pot) {
  const q = JSON.parse(await ev(`JSON.stringify(__cds.mini.at('${pot}'))`));
  const v0 = await ev(`__cds.ctl['${pot}'].v`);
  await drag(q.x, q.y, -60);
  log(`manopola ${pot} trascinata su: ${v0} -> ${(await ev(`__cds.ctl['${pot}'].v`)).toFixed(2)}`);
}
// tocco nel riquadro ma su niente: non gira il drone
const R = JSON.parse(await ev("JSON.stringify(__cds.mini.rect())"));
const o0 = await ev("__cds.CAM.orbit");
await drag(R.x + 6, R.y + R.height - 6, -40);
log("trascino su un angolo vuoto del riquadro: il dito gira il drone?", lastDrag, " aperto:", await ev("__cds.mini.open"));
// fuori: chiude e mangia (anche il bottone Altro... sotto il dito non si apre)
const alt = JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('#ipadbar button')].find(b=>/Altro/.test(b.textContent)).getBoundingClientRect())"));
await tap(alt.x + alt.width / 2, alt.y + alt.height / 2);
log("tocco fuori, sul bottone Altro…: aperto", await ev("__cds.mini.open"), " pannello Altro aperto?", await ev("!!document.querySelector('#tc .tc-altro.show')"));
await tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
const o1 = await ev("__cds.CAM.orbit");
await drag(300, 500, -50);
log("tocco fuori nel mondo (trascinato): aperto", await ev("__cds.mini.open"), " il dito gira il drone?", lastDrag);
const o2 = await ev("__cds.CAM.orbit");
await drag(300, 500, -50);
log("tocco successivo nel mondo: il dito gira il drone?", lastDrag);
// interruttori: valori di partenza false devono restare false; un errore nel sotto-render non li lascia spenti
await tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
await ev("(()=>{const S=__cds.scene,R=__cds.renderer;window.__sv0=[S.matrixWorldAutoUpdate,R.shadowMap.autoUpdate];S.matrixWorldAutoUpdate=false;R.shadowMap.autoUpdate=false;__cds.mini.redraw()})()");
await sleep(300);
log("partiti da false: dopo i render del pannello", await ev("JSON.stringify([__cds.scene.matrixWorldAutoUpdate,__cds.renderer.shadowMap.autoUpdate])"));
await ev("(()=>{__cds.scene.matrixWorldAutoUpdate=__sv0[0];__cds.renderer.shadowMap.autoUpdate=__sv0[1]})()");
await ev("(__throw=1,__cds.mini.redraw())");
await sleep(400);
log("dopo un errore nel sotto-render:", await ev("JSON.stringify({matrici:__cds.scene.matrixWorldAutoUpdate,ombre:__cds.renderer.shadowMap.autoUpdate,target:__cds.renderer.getRenderTarget()===null,errore:__throw===0})"), " gioco vivo:", await ev("new Promise(r=>{const t=__cds.renderer.info.render.frame;setTimeout(()=>r(__cds.renderer.info.render.frame>t),300)})"));
// comandi bloccati: Free Style e simili senza consenso; Crazy col piatto bloccato
if (ride !== "crazy") {
  await ev("__cds.toggle('gen', false)");
  await ev("__cds.mini.redraw()");
  await sleep(500);
  log("consenso tolto -> striscia:", JSON.stringify(await ev("document.querySelector('#mini .why').textContent")), " cerchi:", await ev("[...document.querySelectorAll('#mini .blk')].filter(d=>d.style.display==='block').length"), " fsWhy:", JSON.stringify(await ev("__cds.fsWhy()")));
  await ev("__cds.toggle('gen', true)");
}
// visibilita': in cassa/quadro/schermo niente bottone
for (const m of ["cassa", "quadro", "schermo", "bordo", "drone"]) {
  await ev(`__cds.setCam('${m}')`);
  await sleep(500);
  log(`visuale ${m}: bottone`, (await ev("document.querySelector('#tcmd').classList.contains('vis')")) ? "SI" : "no", " pannello", await ev("__cds.mini.open"));
}
// dimensioni sull'iPad (landscape/portrait), con la giostra di questa prova
for (const [w, h, n] of [[1180, 820, "iPad Air/10a gen orizz."], [820, 1180, "iPad Air/10a gen vert."], [1080, 810, "iPad 9a gen orizz."], [1366, 1024, "iPad Pro 12,9 orizz."]]) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await sleep(500);
  await ev("(__cds.mini.open||document.querySelector('#tcmd').click(),__cds.mini.unpin())");
  await sleep(500);
  const r = JSON.parse(await ev("JSON.stringify(__cds.mini.rect())"));
  // passo fra due interruttori vicini, in punti dello schermo
  const a = JSON.parse(await ev(`JSON.stringify(__cds.mini.at('${ride === "crazy" ? "gen" : "emerg"}'))`)),
    b = JSON.parse(await ev(`JSON.stringify(__cds.mini.at('${ride === "crazy" ? "mot" : "gen"}'))`));
  log(`${n} ${w}x${h}: riquadro ${r.width}x${r.height} pt = ${((r.width / w) * 100).toFixed(0)}% largh. x ${((r.height / h) * 100).toFixed(0)}% alt.; passo fra due comandi vicini ${Math.hypot(a.x - b.x, a.y - b.y).toFixed(0)} pt`);
}
await send("Emulation.clearDeviceMetricsOverride");
log("errori registrati:", JSON.stringify(await ev("__cds.log()")));
await close();
