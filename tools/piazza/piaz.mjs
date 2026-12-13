// misura del piazzale: giostra montata (goAuto), drone fermo nello stesso punto, ?shot=1 (niente scala automatica)
// draw call e triangoli = media per fotogramma su tutte le passate (mis.mjs); slot di luce accesi (NL, NF) a fine misura.
// Prima: node build.mjs. Uso: node tools/piazza/piaz.mjs <etichetta> [giostra] [porta]
import { misura } from "./mis.mjs";
import { open, sleep } from "../touch/cdp.mjs";
const tag = process.argv[2] || "x",
  ride = process.argv[3] || "crazy",
  port = +(process.argv[4] || 9461);
const out = { tag, ride };
for (const t of ["giorno", "notte"]) {
  const { ev, close } = await open({ ride, t, extra: "&shot=1", port, size: "1280,800" });
  await ev("document.querySelector('[data-tc=no]').click()");
  await ev("document.querySelector('[data-q=alta]').click()");
  await ev("(__cds.goAuto(),1)");
  await sleep(15000);
  await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');})()");
  await sleep(2500);
  await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
  await sleep(4000);
  const canvas = await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height");
  const s = await misura(ev, 20);
  const L = JSON.parse(
    await ev(
      "(()=>{const L=__cds.L,nz=a=>a.map((v,i)=>v.x+v.y+v.z>0.004?i:-1).filter(i=>i>=0);return JSON.stringify({NL:nz(L.uLC.value),NF:nz(L.uFC.value)})})()",
    ),
  );
  const err = await ev("__cds.log()");
  out[t] = { canvas, mode: await ev("__cds.env.mode"), ...s, slots: L, err: err ? err.slice(0, 400) : "" };
  console.log(t, JSON.stringify(out[t]));
  await close();
}
console.log("RIS", JSON.stringify(out));
