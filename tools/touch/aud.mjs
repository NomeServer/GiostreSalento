// controllo all'avvio: errori in console del mini quadro; poi un comando spostato apposta fuori -> errore col nome
import { open, sleep } from "./cdp.mjs";
const ride = process.argv[2] || "crazy";
const pre = "window.__errs=[];const __e=console.error;console.error=(...a)=>{__errs.push(a.join(' '));__e(...a)}";
const { ev, close } = await open({ ride, port: +(process.argv[3] || 9501), pre });
await sleep(3000);
const mine = (await ev("JSON.stringify(__errs.filter(s=>s.includes('[mini quadro]')))")) || "[]";
console.log(ride, "errori all'avvio:", mine, " controllo fatto all'avvio:", await ev("__cds.mini.audited"));
// prova dell'allarme: un comando del quadro spostato 3 m in alto, controllo rifatto
const id = "gen";
await ev(`(()=>{window.__mv=__cds.booth.controls.filter(o=>o.userData.ctl&&o.userData.ctl.id==='${id}');for(const o of __mv){o.position.y+=3;o.updateMatrixWorld(true)};__errs.length=0;return 1})()`);
console.log("  spostato", id, "-> audit:", await ev("JSON.stringify(__cds.mini.audit())"), "console:", await ev("JSON.stringify(__errs)"));
await ev(`(()=>{for(const o of __mv){o.position.y-=3;o.updateMatrixWorld(true)};return 1})()`);
console.log("  rimesso -> audit:", await ev("JSON.stringify(__cds.mini.audit())"));
await close();

