// Tappa 2: PORTATA UTILE delle ombre dei faretti (main.js SH_EMIN). Di notte, mio Crazy acceso, tre compagni montati,
// uniti e CHIUSI (luci spente: notte piu' buia, le ombre del Crazy si vedono di piu', caso severo). Viste fisse attorno
// al Crazy (la fascia dove la portata taglia) e sui compagni. Per ogni vista l'immagine si disegna piu' volte NELLO STESSO
// ISTANTE (nessun fotogramma in mezzo, orologio della pagina fermo: rumore zero), una a portata intera (SH_EMIN=0) e una per
// soglia, con le mappe d'ombra ridisegnate prima di ognuna; disegno in una texture (senza il post-processo), letto e
// confrontato pixel per pixel. Fuori dal confronto (solo in quei disegni) i bagliori dei fari (sprite, punti, materiali
// additivi o trasparenti senza luce): non ricevono ombra e si accendono un po' a ogni disegno. Controllo: due disegni a portata intera devono dare 0 pixel diversi. Stampa anche la
// portata che ne viene per i faretti d'ombra del Crazy. Foto in tools/piazza/foto/portata/
// Prima: node build.mjs. Uso: node tools/piazza/ombre_portata.mjs [porta] [soglie, es. 0.6,0.3,0.15,0.07]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
import { kitProva } from "./kit_build.mjs";
import { confronta, scrivi } from "./pngdiff.mjs";
const T_ = "notte",
  port = +(process.argv[2] || 9971),
  SOGLIE = (process.argv[3] || "0.6,0.3,0.15,0.07").split(",").map(Number);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto", "portata");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), T_, ...a);
const code = await kitProva();

const { send, ev, waitFor, close } = await open({ ride: "crazy", t: T_, extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
log("pacchetti", await ev("window.GS.mod['ridedef.js'].loadRides(['freestyle','kamikaze','frysbee']).then(()=>'ok',e=>'ERRORE '+e.message)"));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(8000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2000);
log(
  "compagni",
  await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,me:true,k:'crazy',...fp('crazy')},...['freestyle','kamikaze','frysbee'].map(id=>({x:0,z:0,th:0,k:id,...fp(id)}))];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
window.__kits=[];window.__open=true;
for(const it of items.slice(1)){
  const k=P.buildCompanionKit(it.k,C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;
  const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
  k.attach(g);k.setProg(0);k.update(0.016,performance.now()/1000,false,true);
  k.setProg(1);k.update(0.016,performance.now()/1000,false,true);
  window.__kits.push({k,g,it});
}
let last=performance.now();
(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;for(const q of __kits)q.k.update(dt,t/1000,C.env.night>0.5,window.__open);requestAnimationFrame(f)})(last);
return JSON.stringify(__kits.map(q=>[q.k.kind,+q.it.x.toFixed(1),+q.it.z.toFixed(1)]))}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`),
);
await waitFor("__kits.every(q=>q.k.st==='mounted')", 120000);
// piazza chiusa: le giostre si fermano; poi il guscio (congelamento 2 s, unione 3 s dopo)
await ev("(()=>{__open=false;return 1})()");
await waitFor("__kits.every(q=>!q.k.running)", 180000);
await waitFor("__kits.every(q=>q.k.fzM&&q.k.fzM.mergeT<=0)", 60000);
await sleep(6000);
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R);window.__fix=null;
R.render=function(s,c){const F=window.__fix;if(F&&c&&c.isPerspectiveCamera&&s===__cds.scene){c.position.set(...F.p);c.up.set(0,1,0);c.lookAt(...F.t);c.updateMatrixWorld(true)}return o(s,c)};return 1})()`);
const emin = (v) => ev(`(()=>{__cds.renderer.shEmin.v=${v};__cds.scene.traverse(l=>{if(l.isSpotLight&&l.castShadow)l.shadow.needsUpdate=true});return 1})()`);
const portate = () =>
  ev(`(()=>{const a=[];__cds.scene.traverse(l=>{if(l.isSpotLight&&l.castShadow&&l.visible&&l.intensity>0)a.push(l.id+':'+l.shadow.camera.far.toFixed(1)+'m (I max '+(l.userData._shI||0).toFixed(0)+')')});return a.join(' ')})()`);
const kits = JSON.parse(await ev("JSON.stringify(__kits.map(q=>{const T=window.GS.core.THREE,b=new T.Box3().setFromObject(q.k.wrap),c=b.getCenter(new T.Vector3());return {k:q.k.kind,c:[c.x,c.y,c.z]}}))"));
const viste = [];
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  viste.push({ nome: "anello_" + i, p: [Math.cos(a) * 10, 9, Math.sin(a) * 10], t: [Math.cos(a) * 24, 0, Math.sin(a) * 24] });
}
viste.push({ nome: "drone", p: [22, 18, 22], t: [0, 1, 0] });
for (const q of kits) {
  const d = Math.hypot(q.c[0], q.c[2]),
    ux = q.c[0] / d,
    uz = q.c[2] / d;
  viste.push({ nome: "verso_" + q.k, p: [ux * 6, 10, uz * 6], t: [q.c[0], 0, q.c[2]] });
}
// disegni nello stesso istante: [soglia, ...] -> immagini RGBA (dall'alto in basso)
const disegni = async (lista) => {
  const r = JSON.parse(
    await ev(`(()=>{const T=window.GS.core.THREE,R=__cds.renderer,S=__cds.scene,C=__cds.camera,w=R.domElement.width,h=R.domElement.height;
let rt=window.__rt;if(!rt||rt.width!==w){rt=window.__rt=new T.WebGLRenderTarget(w,h,{samples:0});rt.texture.colorSpace=T.SRGBColorSpace}
const out=[],buf=new Uint8Array(w*h*4);const pn=performance.now,dn=Date.now,t0=pn.call(performance),d0=dn();performance.now=()=>t0;Date.now=()=>d0;
const via=[];S.traverse(o=>{const m=o.material;if(o.visible&&(o.isSprite||o.isPoints||(m&&!Array.isArray(m)&&(m.blending===T.AdditiveBlending||(m.isMeshBasicMaterial&&m.transparent))))){via.push(o);o.visible=false}});try{
for(const v of ${JSON.stringify(lista)}){R.shEmin.v=v;S.traverse(l=>{if(l.isSpotLight&&l.castShadow)l.shadow.needsUpdate=true});
 R.setRenderTarget(rt);R.render(S,C);R.readRenderTargetPixels(rt,0,0,w,h,buf);R.setRenderTarget(null);
 const fl=new Uint8Array(w*h*3);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=((h-1-y)*w+x)*4,b=(y*w+x)*3;fl[b]=buf[a];fl[b+1]=buf[a+1];fl[b+2]=buf[a+2]}
 let s='';for(let i=0;i<fl.length;i+=32768)s+=String.fromCharCode.apply(null,fl.subarray(i,i+32768));out.push(btoa(s))}
}finally{performance.now=pn;Date.now=dn;for(const o of via)o.visible=true}R.shEmin.v=0;return JSON.stringify({w,h,img:out})})()`),
  );
  return r.img.map((b) => ({ w: r.w, h: r.h, px: Buffer.from(b, "base64") }));
};
const salva = (nome, im) => {
  const f = path.join(DIR, nome + ".png");
  scrivi(f, im.w, im.h, im.px);
  return f;
};
const peggio = {};
for (const v of viste) {
  await ev(`(()=>{window.__fix=${JSON.stringify({ p: v.p, t: v.t })};return 1})()`);
  await sleep(1500);
  const ims = await disegni([0, 0, ...SOGLIE]);
  const a = salva(v.nome + "_intera", ims[0]),
    a2 = salva(v.nome + "_intera2", ims[1]);
  const riga = [`controllo intera/intera ${confronta(a, a2, 8).pixelDiversi}`];
  SOGLIE.forEach((s, k) => {
    const b = salva(`${v.nome}_${s}`, ims[2 + k]);
    const c = confronta(a, b, 8, path.join(DIR, `${v.nome}_${s}_diff.png`));
    riga.push(`${s}: ${c.pixelDiversi}`);
    peggio[s] = Math.max(peggio[s] || 0, c.pixelDiversi);
  });
  if (v.nome === "drone") for (const s of SOGLIE) {
    await ev(`(()=>{__cds.renderer.shEmin.v=${s};__cds.scene.traverse(l=>{if(l.isSpotLight&&l.castShadow)l.shadow.needsUpdate=true});return 1})()`);
    await sleep(300);
    log("portate con", s, await portate());
  }
  await ev("(()=>{__cds.renderer.shEmin.v=0;return 1})()");
  log(v.nome.padEnd(16), riga.join(" | "));
}
log("pixel diversi, il peggiore per soglia (soglia colore 8)", JSON.stringify(peggio));
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
