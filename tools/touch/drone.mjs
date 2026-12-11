// drone fermo (60 s), vetrina iniziale che gira, visuali fisse invariate, trascinamento mouse e dito
import { open, sleep } from "./cdp.mjs";
const { ev, send, close } = await open({ ride: process.argv[2] || "crazy", port: +(process.argv[3] || 9481) });
const pose = () => ev("JSON.stringify([...__cds.camera.position.toArray(),...__cds.camera.quaternion.toArray()].map(x=>+x.toFixed(4)))");
// schermata iniziale: la vetrina
const m0 = await ev("__cds.CAM.mode"), a0 = await ev("__cds.CAM.orbit");
await sleep(5000);
const a1 = await ev("__cds.CAM.orbit");
console.log(`schermata iniziale: visuale ${m0}, orbita ${a0.toFixed(3)} -> ${a1.toFixed(3)} in 5 s: ${a1 !== a0 ? "la vetrina GIRA" : "ferma"}`);
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone')})()");
await sleep(3000);
const o0 = await ev("__cds.CAM.orbit"), p0 = await pose();
await sleep(60000);
const o1 = await ev("__cds.CAM.orbit"), p1 = await pose();
console.log(`drone fermo 60 s: orbita ${o0} -> ${o1}, telecamera ${p0 === p1 ? "identica" : "CAMBIATA " + p0 + " " + p1}`);
for (const m of ["cassa", "quadro", "schermo"]) {
  await ev(`__cds.setCam('${m}')`);
  await sleep(3000);
  const q0 = await pose();
  await sleep(10000);
  const q1 = await pose();
  console.log(`visuale ${m}: telecamera in 10 s ${q0 === q1 ? "identica" : "CAMBIATA " + q0 + " " + q1}`);
}
await ev("__cds.setCam('drone')");
await sleep(2000);
const d0 = await ev("__cds.CAM.orbit");
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 450, button: "left", clickCount: 1 });
for (let i = 1; i <= 10; i++) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 400 + i * 15, y: 450, button: "left", buttons: 1 }), await sleep(20);
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 550, y: 450, button: "left", clickCount: 1 });
const d1 = await ev("__cds.CAM.orbit");
await sleep(3000);
console.log(`mouse: ${d0} -> ${d1}, dopo 3 s ${(await ev("__cds.CAM.orbit")) === d1 ? "fermo" : "GIRA"}`);
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 400, y: 450, id: 1 }] });
for (let i = 1; i <= 10; i++) await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 400 - i * 15, y: 450, id: 1 }] }), await sleep(20);
await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
const d2 = await ev("__cds.CAM.orbit");
await sleep(3000);
console.log(`dito: ${d1} -> ${d2}, dopo 3 s ${(await ev("__cds.CAM.orbit")) === d2 ? "fermo" : "GIRA"}`);
console.log("errori:", JSON.stringify(await ev("__cds.log()")));
await close();
