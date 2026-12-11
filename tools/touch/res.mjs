// La risoluzione della texture del mini quadro compra qualcosa? Stesso preset (Alta), render a OGNI fotogramma, cambia solo la risoluzione.
import { open, sleep, sample } from "./cdp.mjs";
const SEC = 20;
const { ev, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port: 9461 });
await ev("document.querySelector('[data-tc=si]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
await ev("(__cds.goAuto(),1)");
await sleep(15000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
console.log(`canvas ${await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height")}  dpr ${await ev("devicePixelRatio")}`);
await sleep(2000);
// dimensioni vere della texture nei preset (senza forzature)
await ev("document.querySelector('#tcmd').click()");
await sleep(1500);
for (const q of ["ultra", "alta", "media"]) {
  await ev(`document.querySelector('[data-q=${q}]').click()`);
  await ev("(()=>{try{__cds.menu(false)}catch(e){}})()");
  await sleep(800);
  console.log(`preset ${q}: riquadro ${JSON.stringify(await ev("(()=>{const r=__cds.mini.rect();return [r.width,r.height]})()"))} texture ${JSON.stringify(await ev("__cds.mini.rtSize"))}`);
}
await ev("document.querySelector('[data-q=alta]').click()");
await ev("(()=>{try{__cds.menu(false)}catch(e){}})()");
await sleep(1000);
// tempo di CPU per render del mini (senza aspettare la GPU) e con gl.finish (CPU + GPU)
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R),gl=R.getContext();window.__fin=0;window.__T=[];R.render=(s,c)=>{if(c!==__cds.mini.cam)return o(s,c);if(__fin)gl.finish();const t=performance.now();const x=o(s,c);if(__fin)gl.finish();__T.push(performance.now()-t);return x}})()`);
const med = async () => JSON.parse(await ev("(()=>{const a=__T.slice().sort((x,y)=>x-y);return JSON.stringify(+a[a.length>>1].toFixed(3))})()"));
const r = [];
const run = async (tag, q) => {
  if (q === null) {
    if (await ev("__cds.mini.open")) await ev("document.querySelector('#tcmd').click()");
  } else {
    if (!(await ev("__cds.mini.open"))) await ev("document.querySelector('#tcmd').click()");
    await ev(`__cds.mini.q=${JSON.stringify(q)}`);
  }
  await sleep(2000);
  await ev("__T.length=0;__fin=0");
  const s = await sample(ev, SEC);
  const cpu = q ? await med() : null;
  let full = null;
  if (q) {
    await ev("__T.length=0;__fin=1");
    await sleep(2000);
    full = await med();
    await ev("__fin=0");
  }
  const sz = await ev("JSON.stringify(__cds.mini.rtSize)");
  r.push({ tag, ...s, tex: sz, cpuMs: cpu, cpuGpuMs: full });
  console.log(tag.padEnd(22), JSON.stringify(r[r.length - 1]));
};
await run("chiuso", null);
await run("ogni fotogr. res 1", [1, 1]);
await run("ogni fotogr. res 0.5", [1, 0.5]);
await run("ogni fotogr. res 0.25", [1, 0.25]);
await run("ogni fotogr. res 0.75", [1, 0.75]);
await run("chiuso", null);
await run("ogni fotogr. res 1", [1, 1]);
await run("ogni fotogr. res 0.25", [1, 0.25]);
console.log("errori:", JSON.stringify(await ev("__cds.log()")));
await close();
