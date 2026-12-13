// misura comune: per ogni fotogramma somma draw call e triangoli di TUTTE le passate (ombre, specchietti, post),
// poi media; fps e p99 sugli stessi fotogrammi.
import { sleep } from "../touch/cdp.mjs";
export async function misura(ev, sec = 20) {
  await ev(`(()=>{const R=__cds.renderer,I=R.info;I.autoReset=false;I.reset();
const S={fm:[],c:[],t:[],t0:performance.now()};let prev=0;
function f(now){if(prev){S.fm.push(now-prev);S.c.push(I.render.calls);S.t.push(I.render.triangles)}I.reset();prev=now;
if(now-S.t0<${sec * 1000})requestAnimationFrame(f);else{S.done=1;I.autoReset=true}}
requestAnimationFrame(f);window.__S=S;return 1})()`);
  await sleep(sec * 1000 + 500);
  return JSON.parse(
    await ev(`(()=>{const S=__S,a=S.fm,b=a.slice().sort((x,y)=>x-y),tot=a.reduce((x,y)=>x+y,0),avg=v=>Math.round(v.reduce((x,y)=>x+y,0)/v.length);
return JSON.stringify({n:a.length,fps:+(a.length*1000/tot).toFixed(1),p99:+b[Math.floor(b.length*.99)].toFixed(1),max:+b[b.length-1].toFixed(1),calls:avg(S.c),tri:avg(S.t)})})()`),
  );
}
// profilo CPU breve: le 15 funzioni col tempo proprio piu' alto
export async function profilo(send, sec = 6) {
  await send("Profiler.enable");
  await send("Profiler.setSamplingInterval", { interval: 500 });
  await send("Profiler.start");
  await sleep(sec * 1000);
  const p = (await send("Profiler.stop")).result.profile;
  const dt = (p.endTime - p.startTime) / 1000 / (p.samples.length || 1),
    hit = new Map();
  for (const n of p.nodes) {
    const k = `${n.callFrame.functionName || "(anon)"} ${(n.callFrame.url || "").split("/").pop()}:${n.callFrame.lineNumber}`;
    hit.set(k, (hit.get(k) || 0) + (n.hitCount || 0));
  }
  const tot = p.samples.length;
  return [...hit]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k, v]) => `${((100 * v) / tot).toFixed(1)}% ${k}`);
}
// draw call e triangoli PER PASSATA, medi per fotogramma: chiave = telecamera della chiamata renderer.render (con il suo
// numero d'ordine nel fotogramma) -> bersaglio (schermo, mappa d'ombra di quale luce, altra texture). Le ombre si
// ridisegnano dentro OGNI renderer.render (shadowMap.autoUpdate): qui si vede quante volte e per quali luci.
// sotto(o) opzionale (testo di una funzione): conta a parte i disegni degli oggetti per cui e' vera.
export async function passate(ev, sec = 10, sotto = "null") {
  await ev(`(()=>{const R=__cds.renderer;if(!R.__pas){const r0=R.render.bind(R),b0=R.renderBufferDirect.bind(R);
const P=R.__pas={k:0,cur:'',acc:new Map(),fr:0,tmap:new Map(),sotto:null,t0:0};
const lab=(t)=>{if(!t)return 'schermo';let l=P.tmap.get(t);if(l)return l;
 __cds.scene.traverse(o=>{if(o.isLight&&o.shadow&&o.shadow.map===t)l='ombra '+o.type+(o.name?' '+o.name:'')+'#'+o.id});
 l=l||('texture '+t.width+'x'+t.height);P.tmap.set(t,l);return l};
R.render=function(s,c){P.k++;P.g=(P.g||0)+1;const prev=P.cur;P.cur=(c.name||c.type)+'#'+c.id+(s===__cds.scene?'':' (altra scena)');try{return r0(s,c)}finally{P.cur=prev}};
R.renderBufferDirect=function(c,s,g,m,o,gr){const I=R.info.render,c0=I.calls,t0=I.triangles;const x=b0(c,s,g,m,o,gr);
 const k=P.cur+' -> '+lab(R.getRenderTarget());let a=P.acc.get(k);if(!a)P.acc.set(k,a={c:0,t:0,cs:0,ts:0,n:0,last:-1});if(a.last!==P.g){a.last=P.g;a.n++}
 const dc=I.calls-c0,dt=I.triangles-t0;a.c+=dc;a.t+=dt;if(P.sotto&&P.sotto(o)){a.cs+=dc;a.ts+=dt}return x};
(function f(){P.k=0;P.fr++;requestAnimationFrame(f)})();}
const P=R.__pas;P.acc=new Map();P.fr=0;P.t0=performance.now();P.sotto=${sotto};return 1})()`);
  await sleep(sec * 1000);
  return JSON.parse(
    await ev(`(()=>{const P=__cds.renderer.__pas,n=Math.max(1,P.fr),o=[];for(const [k,a] of P.acc)o.push({k,calls:Math.round(a.c/n),tri:Math.round(a.t/n),callsSotto:Math.round(a.cs/n),triSotto:Math.round(a.ts/n),volte:a.n,alSecondo:+(a.n*1000/(performance.now()-P.t0)).toFixed(1),triPerVolta:Math.round(a.t/Math.max(1,a.n)),triFuoriPerVolta:Math.round((a.t-a.ts)/Math.max(1,a.n)),fps:+(n*1000/(performance.now()-P.t0)).toFixed(1)});
o.sort((a,b)=>b.calls-a.calls);return JSON.stringify(o)})()`),
  );
}
