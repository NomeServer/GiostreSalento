// Prova rapida dei due modi (piazzale e piazza): si caricano, giostra montata (goAuto), nessun errore; nella piazza
// una foto dal drone al massimo dello zoom. Uso: node tools/piazza/modi_prova.mjs <giostra> <piazzale|piazza> [foto.png]
import fs from "fs";
import { open, sleep } from "../touch/cdp.mjs";
const [ride = "crazy", modo = "piazza", foto] = process.argv.slice(2);
const { send, ev, waitFor, close } = await open({ ride, port: 9791, extra: "&shot=1&modo=" + modo, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
const st = () => ev(`JSON.stringify({PIAZZA:__cds.PIAZZA,kits:__cds.PZ?Object.keys(__cds.PZ.kits):null,fuori:__cds.PZ?__cds.PZ.fuori:null,on:__cds.PZ?__cds.PZ.on:null,scelta:document.querySelector('#pzscelta i').textContent,inpz:document.querySelector('#menu').classList.contains('inpz')})`);
console.log("caricata", await st());
await ev("(__cds.goAuto(),1)");
await waitFor("!document.querySelector('#menu.show')", 30000);
await sleep(6000);
console.log("dopo goAuto", await st(), "draw", await ev("__cds.renderer.info.render.calls"));
if (foto) {
  await ev("(()=>{__cds.setCam('drone');return 1})()");
  await sleep(1500);
  await ev("(()=>{const C=__cds.CAM;C.dist=1e9;C.orbit=0.5;C.pitch=-0.6;C.dragging=true;return 1})()");
  await ev("(()=>{const e=new WheelEvent('wheel',{deltaY:100});document.querySelector('canvas').dispatchEvent(e);return 1})()");
  await sleep(3000);
  console.log("drone dist", await ev("__cds.CAM.dist"));
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(foto, Buffer.from(r.result.data, "base64"));
}
console.log("errori", JSON.stringify(await ev("__cds.log()")));
await close();
process.exit(0);
