// Crazy: conferma al rilascio su Generale, Motori, Alza croci A/B. Tocchi veri:
// - i quattro: niente al tocco-giu', anello + nome, azione al rilascio; scorrere da uno all'altro; rilascio su altro = annullato
// - freni, velocita', luci, emergenza: scattano al tocco-giu' (stato cambiato PRIMA del rilascio)
// Poi la prova del dito (σ, iPad Air orizzontale): comando sbagliato sui quattro con e senza conferma.
import { open, sleep } from "./cdp.mjs";
const { ev, send, close } = await open({ ride: "crazy", port: +(process.argv[2] || 9621) });
const log = (...a) => console.log(...a);
const T = (type, x, y) => send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await ev("document.querySelector('[data-tc=si]').click()");
await ev("(__cds.goAuto(),1)");
await sleep(12000);
await ev("(()=>{try{__cds.menu(false)}catch(e){};__cds.setCam('drone')})()");
await sleep(1500);
await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 2, mobile: true });
await sleep(500);
const btn = JSON.parse(await ev("JSON.stringify(document.querySelector('#tcmd').getBoundingClientRect())"));
await T("touchStart", btn.x + 20, btn.y + 20);
await T("touchEnd");
await sleep(800);
log("aperto:", await ev("__cds.mini.open"), " con conferma:", await ev("JSON.stringify(__cds.mini.conf())"));
const at = async (id) => JSON.parse(await ev(`JSON.stringify(__cds.mini.at('${id}'))`));
const val = (id) => ev(`(()=>{const c=__cds.ctl['${id}'];return c.type==='pot'?+c.v.toFixed(2):c.on})()`);
const ring = () => ev("(()=>{const d=document.querySelector('#mini .cfr');return d.style.display==='block'})()");
// i quattro: tocco-giu' fermo, rilascio aziona
for (const id of ["gen", "mot", "crociA", "crociB"]) {
  const p = await at(id), v0 = await val(id);
  await T("touchStart", p.x, p.y);
  await sleep(150);
  const vd = await val(id), txt = await ev("__cds.mini.cfText()"), rg = await ring();
  await T("touchEnd");
  await sleep(150);
  const vu = await val(id);
  log(`${id.padEnd(6)} prima ${v0} | tocco-giu' ${vd} (anello ${rg}, "${txt}") | rilascio ${vu}  -> ${vd === v0 && vu !== v0 && rg ? "OK" : "NO"}`);
  await T("touchStart", p.x, p.y), await T("touchEnd"), await sleep(150); // rimesso com'era
}
// scorrere: giu' su Alza croci A, scivolo su Alza croci B, rilascio
{
  const a = await at("crociA"), b = await at("crociB");
  const A0 = await val("crociA"), B0 = await val("crociB");
  await T("touchStart", a.x, a.y);
  await sleep(100);
  const h1 = await ev("__cds.mini.hold");
  for (let i = 1; i <= 8; i++) await T("touchMove", a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8), await sleep(30);
  const h2 = await ev("__cds.mini.hold"), txt = await ev("__cds.mini.cfText()");
  await T("touchEnd");
  await sleep(150);
  log(`scorro crociA -> crociB: sotto il dito ${h1} -> ${h2} ("${txt}"); al rilascio crociA ${A0}->${await val("crociA")}, crociB ${B0}->${await val("crociB")}`);
  await T("touchStart", b.x, b.y), await T("touchEnd"), await sleep(150);
}
// giu' su Generale, scivolo su Freno Stelle (senza conferma) e rilascio: annullato, niente scatta
{
  const g = await at("gen"), f = await at("frenoS");
  const G0 = await val("gen"), F0 = await val("frenoS");
  await T("touchStart", g.x, g.y);
  for (let i = 1; i <= 6; i++) await T("touchMove", g.x + ((f.x - g.x) * i) / 6, g.y), await sleep(30);
  const txt = await ev("__cds.mini.cfText()");
  await T("touchEnd");
  await sleep(150);
  log(`giu' su gen, scorro su frenoS, rilascio: "${txt}"; gen ${G0}->${await val("gen")}, frenoS ${F0}->${await val("frenoS")}`);
}
// giu' su Motori, esco dal riquadro e rilascio: annullato, riquadro ancora aperto
{
  const m = await at("mot"), R = JSON.parse(await ev("JSON.stringify(__cds.mini.rect())"));
  const M0 = await val("mot");
  await T("touchStart", m.x, m.y);
  for (let i = 1; i <= 6; i++) await T("touchMove", m.x, m.y + ((R.bottom + 40 - m.y) * i) / 6), await sleep(30);
  await T("touchEnd");
  await sleep(150);
  log(`giu' su mot, rilascio fuori: mot ${M0}->${await val("mot")}, riquadro aperto ${await ev("__cds.mini.open")}`);
}
// senza conferma: lo stato cambia al tocco-giu' (prima del rilascio). Manopole: al primo spostamento, dito ancora giu'.
for (const id of ["frenoP", "frenoS", "dir", "luci", "led", "emerg", "potP", "potS"]) {
  const p = await at(id), v0 = await val(id);
  const t0 = Date.now();
  await T("touchStart", p.x, p.y);
  let vd;
  if (id.startsWith("pot")) {
    await T("touchMove", p.x, p.y - 20);
    vd = await val(id);
  } else vd = await val(id);
  const ms = Date.now() - t0;
  const hl = await ev("__cds.mini.hold");
  await T("touchEnd");
  await sleep(150);
  log(`${id.padEnd(6)} prima ${v0} | dito ancora giu' ${vd} (${ms} ms dal tocco, conferma ${hl == null ? "no" : "SI"}) -> ${vd !== v0 && hl == null ? "scatta al tocco-giu'" : "NO"}`);
  if (!id.startsWith("pot")) await T("touchStart", p.x, p.y), await T("touchEnd"), await sleep(150);
  else {
    await T("touchStart", p.x, p.y), await T("touchMove", p.x, p.y + 20), await T("touchEnd"), await sleep(150);
  }
}
// prova del dito: dove atterra il dito (gaussiana intorno al centro), cosa scatta
for (const sg of [8]) {
  const r = JSON.parse(
    await ev(`(()=>{const m=__cds.mini,C=new Set(m.conf()),out={};let s=4242;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
    for(const id of ['gen','mot','crociA','crociB']){const p=m.at(id);let senza=0,con=0,vuoto=0;const quali={};
     for(let k=0;k<400;k++){const h=m.hitAt(p.x+g()*${sg},p.y+g()*${sg});if(!h){vuoto++;continue}if(h.c.id===id)continue;senza++;
      if(!C.has(h.c.id)){con++;quali[h.c.id]=(quali[h.c.id]||0)+1}}
     out[id]={senza,con,vuoto,quali}}return JSON.stringify(out)})()`),
  );
  let S = 0, C = 0;
  for (const [id, q] of Object.entries(r)) {
    S += q.senza;
    C += q.con;
    log(`dito σ${sg} ${id.padEnd(6)}: sbagliato senza conferma ${((q.senza / 400) * 100).toFixed(1)}%  con conferma ${((q.con / 400) * 100).toFixed(1)}% ${q.con ? JSON.stringify(q.quali) : ""}  (a vuoto ${((q.vuoto / 400) * 100).toFixed(1)}%)`);
  }
  log(`dito σ${sg} i quattro insieme: senza ${((S / 1600) * 100).toFixed(1)}%  con ${((C / 1600) * 100).toFixed(1)}%`);
}
log("errori:", JSON.stringify(await ev("__cds.log()")));
await close();

