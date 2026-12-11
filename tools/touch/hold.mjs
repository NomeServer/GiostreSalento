// Crazy: blocco del piatto (st.hold / holdWhy) nel mini quadro. st.hold lo ricalcola apply() a ogni fotogramma da holdWhy(),
// quindi si forza la CONDIZIONE (sicure aperte), non il flag: passa dallo stesso codice del gioco.
import { open, sleep } from "./cdp.mjs";
const { ev, send, close } = await open({ ride: "crazy", cds: { touch: "si", auto: false }, port: +(process.argv[2] || 9531) });
const log = (...a) => console.log("[crazy hold]", ...a);
const tap = async (x, y) => {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
  await sleep(60);
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(250);
};
const drag = async (x, y, dy) => {
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    await sleep(30);
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 10, id: 1 }] });
  }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(250);
};
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');__cds.CAM.dragging=true;__cds.CAM.orbit=0.6;__cds.CAM.pitch=-0.4})()");
await sleep(1500);
const btn = JSON.parse(await ev("JSON.stringify(document.querySelector('#tcmd').getBoundingClientRect())"));
await tap(btn.x + btn.width / 2, btn.y + btn.height / 2);
await sleep(400);
const state = async () =>
  JSON.parse(
    await ev(`JSON.stringify({hold:__cds.st.hold, why:document.querySelector('#mini .why').textContent, striscia:document.querySelector('#mini .why').classList.contains('show'),
  cerchi:[...document.querySelectorAll('#mini .blk')].filter(d=>d.style.display==='block').map(d=>{const r=d.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]}),
  potP:__cds.mini.at('potP'), potS:__cds.mini.at('potS')})`),
  );
log("aperto:", await ev("__cds.mini.open"), " piatto fermo:", await ev("JSON.stringify([+__cds.st.wp.toFixed(3),+__cds.st.ws.toFixed(3)])"));
log("senza blocco:", JSON.stringify(await state()));
// sicure aperte con gente seduta (condizione vera di holdWhy)
await ev("(()=>{const c=__cds.crowd;window.__cr=[c.seatedOrBoarding,c.allClosed];c.seatedOrBoarding=()=>true;c.allClosed=()=>false;return 1})()");
await sleep(600);
const s = await state();
log("con blocco:", JSON.stringify(s));
const near = (c, p) => p && Math.hypot(c[0] - p.x, c[1] - p.y) < 3;
log("cerchi su potP/potS:", s.cerchi.length === 2 && s.cerchi.some((c) => near(c, s.potP)) && s.cerchi.some((c) => near(c, s.potS)));
const r = JSON.parse(await ev("JSON.stringify(__cds.mini.rect())"));
const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: r.x - 4, y: r.y - 4, width: r.width + 8, height: r.height + 8, scale: 1 } });
(await import("fs")).writeFileSync("hold_crazy.png", Buffer.from(shot.result.data, "base64"));
// tocco vero: alzo la manopola del piatto dal mini quadro -> stesso messaggio del quadro vero, il piatto non parte
await ev("document.querySelector('#toast').textContent=''");
const v0 = await ev("__cds.ctl.potP.v");
await drag(s.potP.x, s.potP.y, -60);
await sleep(300);
log(`manopola piatto alzata dal mini: ${v0} -> ${(await ev("__cds.ctl.potP.v")).toFixed(2)}; messaggio: ${JSON.stringify(await ev("document.querySelector('#toast').textContent"))}; refP ${await ev("__cds.st.refP")}`);
await sleep(2000);
log("dopo 2 s, piatto:", await ev("__cds.st.wp.toFixed(3)"));
await drag(s.potP.x, s.potP.y - 60, 80);
// tolto il blocco: striscia e cerchi spariscono
await ev("(()=>{const c=__cds.crowd;[c.seatedOrBoarding,c.allClosed]=__cr;return 1})()");
await sleep(600);
log("blocco tolto:", JSON.stringify(await state()));
log("errori registrati:", JSON.stringify(await ev("__cds.log()")));
await close();
