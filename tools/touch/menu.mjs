// Drone e menu: vetrina all'avvio; dentro una partita apro il menu (Esc vero e bottone Menu) e torno in gioco.
import { open, sleep } from "./cdp.mjs";
const { ev, send, close } = await open({ ride: process.argv[2] || "crazy", port: +(process.argv[3] || 9641) });
const st = () => ev("JSON.stringify({menu:!!document.querySelector('#menu.show'),cam:__cds.CAM.mode,orbit:+__cds.CAM.orbit.toFixed(4)})");
const key = async (code, key) => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", code, key, windowsVirtualKeyCode: code === "Escape" ? 27 : 0 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", code, key, windowsVirtualKeyCode: code === "Escape" ? 27 : 0 });
};
const watch = async (tag, s) => {
  const a = JSON.parse(await st());
  await sleep(s * 1000);
  const b = JSON.parse(await st());
  console.log(`${tag}: menu ${b.menu}, visuale ${b.cam}, orbita ${a.orbit} -> ${b.orbit} in ${s} s: ${a.orbit !== b.orbit ? "GIRA" : "ferma"}`);
};
await watch("schermata iniziale (vetrina)", 5);
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone')})()");
await sleep(1500);
await watch("in gioco, drone", 10);
await key("Escape", "Escape");
await sleep(500);
await watch("menu aperto con Esc dal drone", 10);
await key("Escape", "Escape");
await sleep(500);
await watch("tornato in gioco (Esc)", 30);
// bottone Menu (quello dell'iPad), se visibile
const vis = await ev("(()=>{const b=document.querySelector('#ipmenu');return !!b&&b.offsetParent!==null})()");
await ev("document.querySelector('#ipmenu').click()");
await sleep(500);
await watch(`menu aperto col bottone Menu (bottone visibile: ${vis})`, 10);
await ev("document.querySelector('#ipmenu').click()");
await sleep(500);
await watch("tornato in gioco (bottone Menu)", 30);
console.log("errori:", JSON.stringify(await ev("__cds.log()")));
await close();
