// Verifica del mini quadro: per ogni comando, in 4 riquadri diversi:
// 1) tocco sul centro proiettato -> il raycast del riquadro deve dare quel comando
// 2) il pixel disegnato in quel punto deve essere di quel comando (comando tinto magenta per un fotogramma, confronto
//    con lo screenshot senza tinta: conta solo cio' che DIVENTA magenta, dopo la curva di tono, con tolleranza)
// 3) 30 pixel interni (a 2+ px dal bordo) della parte visibile del comando: toccandoli si deve colpire quel comando
import { open, sleep } from "./cdp.mjs";
const ride = process.argv[2] || "crazy";
const { ev, send, close } = await open({ ride, cds: { touch: "si", auto: false, ...(process.env.Q ? { quality: process.env.Q, qAuto: false } : {}) }, port: +(process.argv[3] || 9342) });
const WIDE = process.env.WIDE !== "0";
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone');__cds.CAM.orbit=0.6;__cds.CAM.pitch=-0.4})()");
await sleep(1500);
await ev("document.querySelector('#tcmd').click()");
await ev("__cds.mini.wide=" + WIDE);
await sleep(1200);
const asp = await ev("__cds.mini.cam.aspect");
const ids = JSON.parse(await ev("JSON.stringify(__cds.mini.ctls())"));
console.log(ride, "comandi nel riquadro:", ids.join(","), " grafica", await ev("document.querySelector('[data-q].on')?.dataset.q"));
const cw = Math.round(Math.min(1000, 620 * asp));
const V = [
  ["A predefinito", null],
  ["B piccolo in alto a sx", [30, 150, 380, Math.round(380 / asp)]],
  ["C grande al centro", [100, 40, cw, Math.round(cw / asp)]],
  ["D quadrato in basso a dx (aspetto diverso)", [800, 290, 400, 400]],
];
await ev(`window.__dec=(b64,w,h)=>new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(im,0,0,w,h);res(g.getImageData(0,0,w,h).data)};im.src='data:image/png;base64,'+b64})`);
await ev(`window.__mag=async(b64,w,h,px,py)=>{const d=await __dec(b64,w,h),B=window.__base;
 const mg=(r,G,b)=>r>130&&b>130&&G<Math.min(r,b)*0.55;const m=(i)=>mg(d[i],d[i+1],d[i+2])&&!mg(B[i],B[i+1],B[i+2]);
 let n=0;for(let i=0;i<w*h;i++)if(m(i*4))n++;
 const inn=(x,y)=>{for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=w||Y>=h||!m((Y*w+X)*4))return false}return true};
 const P=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m((y*w+x)*4)&&inn(x,y))P.push([x+.5,y+.5]);
 const st=Math.max(1,Math.floor(P.length/30)),sm=P.filter((_,i)=>i%st===0).slice(0,30);
 const pi=(Math.round(py)*w+Math.round(px))*4;return JSON.stringify({n,at:m(pi),px:[d[pi],d[pi+1],d[pi+2]],sm})}`);
await ev(`window.__T=Object.values(GS.mod).find(m=>m&&m.MeshBasicMaterial)`);
const shot = async (R) => (await send("Page.captureScreenshot", { format: "png", clip: { x: R.x, y: R.y, width: R.width, height: R.height, scale: 1 } })).result.data;
let fails = 0, tot = 0;
for (const [name, pl] of V) {
  await ev(pl ? `__cds.mini.place(${pl.join(",")})` : "__cds.mini.unpin()");
  await sleep(600);
  const R = JSON.parse(await ev("JSON.stringify(__cds.mini.rect())"));
  const W = Math.round(R.width), H = Math.round(R.height);
  await ev(`(async()=>{window.__base=await __dec(${JSON.stringify(await shot(R))},${W},${H});return 1})()`);
  console.log(`\n== ${name}: x ${R.x} y ${R.y} ${R.width}x${R.height}`);
  for (const id of ids) {
    tot++;
    const pt = JSON.parse(await ev(`JSON.stringify(__cds.mini.at(${JSON.stringify(id)}))`));
    const hit = await ev(`(()=>{const h=__cds.mini.hitAt(${pt.x},${pt.y});return h?h.c.id:null})()`);
    await ev(`(()=>{window.__sv=__cds.mini.meshes(${JSON.stringify(id)}).map(o=>[o,o.material]);const M=new __T.MeshBasicMaterial({color:0xff00ff,fog:false});__sv.forEach(([o])=>{o.material=M});__cds.mini.redraw()})()`);
    await sleep(120);
    const s = await shot(R);
    await ev(`(()=>{__sv.forEach(([o,m])=>{o.material=m});__cds.mini.redraw()})()`);
    await sleep(80);
    const m = JSON.parse(await ev(`__mag(${JSON.stringify(s)},${W},${H},${pt.x - R.x},${pt.y - R.y})`));
    const smp = JSON.parse(await ev(`JSON.stringify(${JSON.stringify(m.sm)}.map(([x,y])=>{const h=__cds.mini.hitAt(${R.x}+x,${R.y}+y);return h?h.c.id:null}))`));
    const good = smp.filter((q) => q === id).length, other = [...new Set(smp.filter((q) => q !== id).map((q) => q || "niente"))];
    const ok = hit === id && m.at && smp.length > 0 && good === smp.length;
    if (!ok) fails++;
    console.log(`${ok ? "ok " : "NO "} ${id.padEnd(7)} centro(${pt.x.toFixed(0)},${pt.y.toFixed(0)}) raycast->${hit}  pixel al centro ${m.at ? "suo" : "NON suo " + m.px}  pixel interni toccati ${good}/${smp.length} suoi${other.length ? " (altri: " + other.join(",") + ")" : ""}  [${m.n} px visibili]`);
  }
}
console.log(`\n${ride} aree allargate ${WIDE}: ${tot - fails}/${tot} ok, fallimenti: ${fails}`);
// (b) dito: iPad Air orizzontale, riquadro predefinito, 30 tocchi per comando sparsi intorno al centro (gaussiana, seme fisso)
await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 2, mobile: true });
await ev("__cds.mini.unpin()");
await sleep(800);
for (const sg of [4, 6, 8, 10]) {
  const res = JSON.parse(await ev(`(()=>{let s=12345;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());const ids=__cds.mini.ctls(),o={};let bad=0,none=0,n=0;for(const id of ids){const p=__cds.mini.at(id);let b=0;for(let k=0;k<30;k++){const h=__cds.mini.hitAt(p.x+g()*${sg},p.y+g()*${sg});n++;if(!h){none++;b++}else if(h.c.id!==id){bad++;b++}}o[id]=b}return JSON.stringify({n,bad,none,per:o})})()`));
  console.log(`dito sigma ${sg} pt: sbagliati ${res.bad}/${res.n} (${((res.bad / res.n) * 100).toFixed(1)}%), a vuoto ${res.none} (${((res.none / res.n) * 100).toFixed(1)}%)  per comando: ${JSON.stringify(res.per)}`);
}
await close();

