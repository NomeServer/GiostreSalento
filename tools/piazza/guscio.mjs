// Tappa 2: UNA giostra compagna montata nel piazzale (accanto al mio Crazy Dance), piazza aperta. Risponde a:
//  - gira o sta ferma? le luci fanno i programmi?  (osservazione per N secondi, un campione ogni 4 fotogrammi)
//  - quante parti si muovono davvero (nodi con posizione/rotazione/scala che cambiano; nodi che si accendono/spengono)
//  - quanti draw call resta se se ne unisce il guscio statico per materiale (STIMA, niente viene unito davvero)
// Stima: ogni mesh disegnata appartiene al "corpo" del primo antenato (o se stessa) che si muove o si accende/spegne;
// la scena unita avrebbe un disegno per (corpo, materiale, tipo, ombre). Non si uniscono: InstancedMesh, mesh la cui
// geometria viene riscritta (attributi aggiornati). Draw call stimati = disegni dopo x (draw call misurati / disegni ora),
// cioe' con le stesse passate (ombre, riflessi) di adesso.
// Prima: node build.mjs. Uso: node tools/piazza/guscio.mjs <freestyle|kamikaze|frysbee> [porta] [secondi di osservazione]
import { open, sleep } from "../touch/cdp.mjs";
import { misura } from "./mis.mjs";
import { kitProva } from "./kit_build.mjs";
const RIDE = process.argv[2] || "frysbee",
  port = +(process.argv[3] || 9891),
  OSS = +(process.argv[4] || 90);
const log = (...a) => console.log(new Date().toLocaleTimeString(), RIDE, ...a);
const code = await kitProva();

const { ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
log("pacchetto", await ev(`window.GS.mod['ridedef.js'].loadRides(['${RIDE}']).then(()=>'ok',e=>'ERRORE '+e.message)`));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(12000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(3000);
const a = await misura(ev, 15);
log("solo la mia", JSON.stringify(a));

const fatto = await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,k:'crazy',...fp('crazy')},{x:0,z:0,th:0,k:'${RIDE}',...fp('${RIDE}')}];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
const it=items[1],k=P.buildCompanionKit(it.k,C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;
const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
k.attach(g);k.setProg(0);k.update(0.016,performance.now()/1000,false,true);k.setProg(1);k.update(0.016,performance.now()/1000,false,true);
window.__k={k,g};window.__kOn=1;
(function f(t){if(window.__kOn)k.update(0.016,t/1000,C.env.night>0.5,true);requestAnimationFrame(f)})(performance.now());
return 'ok'}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`);
if (fatto !== "ok") {
  log(fatto);
  await close();
  process.exit(1);
}
await waitFor("__k.k.st==='mounted'", 120000);
await sleep(8000);

// osservazione: chi si muove, chi si accende/spegne, quali materiali cambiano, se gira
await ev(`(()=>{const W=__k.k.wrap,T=window.GS.core.THREE;
const objs=[];W.traverse(o=>objs.push(o));
const P0=objs.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.visible]);
const mv=new Uint8Array(objs.length),tg=new Uint8Array(objs.length),seen=new Uint8Array(objs.length),attr=new Uint8Array(objs.length);
const av=objs.map(o=>{const G=o.geometry;if(!G)return 0;let s=0;for(const k in G.attributes)s+=G.attributes[k].version;if(o.isInstancedMesh){s+=o.instanceMatrix.version+(o.instanceColor?o.instanceColor.version:0)}return s});
const mats=new Map();const mh=m=>[m.color?m.color.getHex():'',m.emissive?m.emissive.getHex():'',m.emissiveIntensity,m.opacity,m.visible,m.map?m.map.uuid:''].join('|');
const OS={objs,mv,tg,seen,attr,mats,n:0,run:0,wMax:0,matSwap:0,m0:objs.map(o=>o.material)};window.__OS=OS;
const wv=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===W)return true}return true};
let fr=0;
(function f(){if(OS.stop)return;requestAnimationFrame(f);if(++fr%4)return;OS.n++;
const k=__k.k;if(k.running)OS.run++;const F=k.K.F;if(F&&F.st)OS.wMax=Math.max(OS.wMax,Math.abs(F.st.w||0));
for(let i=0;i<objs.length;i++){const o=objs[i],p=P0[i];
 if(!mv[i]&&(o.position.distanceToSquared(p[0])>1e-10||Math.abs(o.quaternion.dot(p[1]))<1-1e-9||o.scale.distanceToSquared(p[2])>1e-10))mv[i]=1;
 if(o.visible!==p[3])tg[i]=1;
 if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&wv(o)){seen[i]=1;
  if(o.material!==OS.m0[i])OS.matSwap++;
  const G=o.geometry;if(G&&!attr[i]){let s=0;for(const q in G.attributes)s+=G.attributes[q].version;if(o.isInstancedMesh){s+=o.instanceMatrix.version+(o.instanceColor?o.instanceColor.version:0)}if(s!==av[i])attr[i]=1}
  for(const m of Array.isArray(o.material)?o.material:[o.material]){const h=mh(m);let e=mats.get(m);if(!e)mats.set(m,e={h0:h,ch:0,v:new Set([h])});else if(h!==e.h0){e.ch=1;if(e.v.size<50)e.v.add(h)}}}}
})();return 1})()`);
await sleep(OSS * 1000);

// disegni ora (mesh visibili in questo momento, un disegno per gruppo di materiale) e draw call misurati con la giostra
const b = await misura(ev, 15);
log("con la giostra", JSON.stringify(b));
const r = JSON.parse(
  await ev(`(()=>{const OS=__OS;OS.stop=1;const W=__k.k.wrap,{objs,mv,tg,seen,attr,mats}=OS;
const idx=new Map(objs.map((o,i)=>[o,i]));
const wv=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===W)return true}return true};
const ndraw=o=>Array.isArray(o.material)?Math.max(1,(o.geometry.groups||[]).length):1;
let ora=0;for(const o of objs)if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&wv(o))ora+=ndraw(o);
// corpo = primo antenato (o se stesso) che si muove o si accende/spegne
const body=o=>{for(let p=o;p&&p!==W;p=p.parent){const i=idx.get(p);if(mv[i]||tg[i])return i}return -1};
const keys=new Set(),bodies=new Set(),movingMesh=new Set();let inst=0,riscritte=0,mesh=0,statiche=0,keysStat=new Set();
for(let i=0;i<objs.length;i++){if(!seen[i])continue;const o=objs[i];mesh++;
 const bd=body(o);if(bd>=0){bodies.add(bd);movingMesh.add(i)}else statiche++;
 const ms=Array.isArray(o.material)?o.material:[o.material];
 if(o.isInstancedMesh){inst++;keys.add('I'+i);continue}
 if(attr[i]){riscritte++;for(let g=0;g<ndraw(o);g++)keys.add('A'+i+'.'+g);continue}
 const tipo=o.isMesh?'M':o.isLine?'L':o.isPoints?'P':'S';
 for(const m of ms){const k=[bd,m.uuid,tipo,o.castShadow,o.receiveShadow,o.renderOrder].join('|');keys.add(k);if(bd<0)keysStat.add(k)}}
const mvN=[...mv].filter(Boolean).length,tgN=[...tg].filter(Boolean).length;
const matCh=[...mats.values()].filter(e=>e.ch),colori=matCh.reduce((s,e)=>s+e.v.size,0);
// nomi dei nodi che si muovono (i piu' alti: quelli il cui antenato non si muove gia')
const top=[];for(let i=0;i<objs.length;i++){if(!mv[i])continue;let p=objs[i].parent,su=false;for(;p&&p!==W;p=p.parent)if(mv[idx.get(p)]){su=true;break}if(!su){const o=objs[i];let nm=o.name,q=o.parent;while(!nm&&q&&q!==W){nm=q.name&&('in '+q.name);q=q.parent}let nM=0;o.traverse(x=>{if(x.isMesh)nM++});top.push((nm||o.type)+' ('+nM+' mesh)')}}
return JSON.stringify({campioni:OS.n,girando:+(OS.run/OS.n).toFixed(2),wMax:+OS.wMax.toFixed(2),nodi:objs.length,
 nodiMossi:mvN,nodiMossiAlti:top.length,nomiAlti:top.slice(0,30),nodiAccesiSpenti:tgN,
 meshDisegnate:mesh,meshFerme:statiche,meshSuCorpiMobili:movingMesh.size,corpiMobili:bodies.size,instanced:inst,geometriaRiscritta:riscritte,
 materialiVisti:mats.size,materialiCheCambiano:matCh.length,statiColoreVisti:colori,cambiMateriale:OS.matSwap,
 disegniOra:ora,disegniDopo:keys.size,disegniGuscioFermo:keysStat.size})})()`),
);
const dcGiostra = b.calls - a.calls,
  passate = dcGiostra / r.disegniOra;
r.drawCallGiostra = dcGiostra;
r.passatePerDisegno = +passate.toFixed(2);
r.drawCallStimatiDopo = Math.round(r.disegniDopo * passate);
log("RISPOSTA", JSON.stringify(r, null, 1));
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
