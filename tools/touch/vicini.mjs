// Crazy (o altra giostra): centri dei comandi nel mini quadro su iPad Air orizzontale, vicini entro 50 pt,
// e con la prova del dito (σ 8 pt, 200 tocchi per comando) quale comando viene preso al posto di quale.
import { open, sleep } from "./cdp.mjs";
const ride = process.argv[2] || "crazy";
const { ev, send, close } = await open({ ride, port: +(process.argv[3] || 9611) });
await ev("document.querySelector('[data-tc=si]').click()");
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone')})()");
await sleep(1500);
await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 2, mobile: true });
await sleep(500);
await ev("(__cds.mini.open||document.querySelector('#tcmd').click(),1)");
await sleep(800);
await ev("__cds.mini.unpin()");
await sleep(500);
const sg = +(process.env.SIGMA || 8);
const out = JSON.parse(
  await ev(`(()=>{const m=__cds.mini,ids=m.ctls(),P={};for(const id of ids)P[id]=m.at(id);
  let s=777;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
  const conf={};for(const id of ids){const c={};for(let k=0;k<200;k++){const h=m.hitAt(P[id].x+g()*${sg},P[id].y+g()*${sg});const r=h?h.c.id:'(vuoto)';if(r!==id)c[r]=(c[r]||0)+1}conf[id]=c}
  const lab={};for(const o of __cds.booth.controls){const c=o.userData.ctl;if(c&&ids.includes(c.id))lab[c.id]=c.label||c.type}
  return JSON.stringify({P,conf,lab})})()`),
);
for (const [id, p] of Object.entries(out.P)) {
  const nb = Object.entries(out.P)
    .filter(([k]) => k !== id)
    .map(([k, q]) => [k, Math.hypot(q.x - p.x, q.y - p.y)])
    .filter(([, d]) => d < 50)
    .sort((a, b) => a[1] - b[1])
    .map(([k, d]) => `${k} ${d.toFixed(0)}`);
  const cf = Object.entries(out.conf[id]).map(([k, n]) => `${k} ${((n / 200) * 100).toFixed(1)}%`);
  console.log(`${id.padEnd(7)} (${p.x.toFixed(0)},${p.y.toFixed(0)}) ${JSON.stringify(out.lab[id])}\n   vicini (pt): ${nb.join(", ") || "-"}\n   dito σ${sg}: preso al posto: ${cf.join(", ") || "mai"}`);
}
await close();
