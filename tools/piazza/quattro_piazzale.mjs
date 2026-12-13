// Tappa 2, primo passo: quattro attrazioni nel PIAZZALE (non nel viaggio). Il gioco non sa ancora mettere i compagni nel
// piazzale: li costruisce questo script con kit_prova.js (companion_kit.js vero, motore da window.GS.mod), senza toccare
// il gioco. Io = Crazy Dance montato (goAuto); compagni Free Style, Kamikaze, Frysbee disposti con riunione.layout.
// Quattro stati nella STESSA sessione, drone fermo nello stesso punto:
//   a) solo la mia giostra (compagni non ancora costruiti)
//   b) + i tre compagni montati, aggiornati ogni fotogramma (kit.update, piazza aperta)
//   c) + i tre compagni con wrap.visible = false, senza kit.update (come fa gia' il kit da nascosto: C.update esce)
//   d) + i tre compagni coi sottoalberi staccati dalla scena, senza kit.update
//   e) (misurato dopo b) + i tre compagni montati, congelati e col guscio unito (freeze.js), aggiornati ogni fotogramma
//   f) come e) + il guscio d'OMBRA per corpo rigido (freeze.js shadowShells), portata intera delle ombre
//   g, h) come f) + la portata utile delle ombre dei faretti (main.js SH_EMIN 0,15 e 0,3)
// Per ogni stato: draw call e triangoli medi per fotogramma (tutte le passate), fps, p99, e le matrici:
//   nodi = oggetti visitati da updateMatrixWorld per fotogramma (anche gli invisibili ci passano)
//   loc  = matrici locali ricomposte (Object3D.updateMatrix) per fotogramma
//   mondo = matrici mondo ricalcolate (multiplyMatrices dentro updateMatrixWorld) per fotogramma
// Prima: node build.mjs. Uso: node tools/piazza/quattro_piazzale.mjs [porta] [secondi]
import { open, sleep } from "../touch/cdp.mjs";
import { misura, passate, profilo } from "./mis.mjs";
import { kitProva } from "./kit_build.mjs";
const port = +(process.argv[2] || 9881),
  SEC = +(process.argv[3] || 20);
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

const code = await kitProva(); // pacchetto di prova: three e i file del motore da window.GS.mod (stessa istanza del gioco)

const { send, ev, waitFor, close } = await open({ ride: "crazy", t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
// i pacchetti delle altre giostre (come fa travel() prima del viaggio): caricati PRIMA della misura a)
log("pacchetti", await ev("window.GS.mod['ridedef.js'].loadRides(['freestyle','kamikaze','frysbee']).then(()=>'ok',e=>'ERRORE '+e.message)"));
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(12000); // la giostra si accende (quickStart) e la gente arriva
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2500);
await ev("(()=>{const C=__cds.CAM;C.orbit=0.6;C.pitch=-0.35;C.dragging=true})()");
await sleep(3000);

// contatori delle matrici (solo in questa pagina)
await ev(`(()=>{const T=window.GS.core.THREE,O=T.Object3D.prototype,M=T.Matrix4.prototype;
const K=window.__mx={nodi:0,loc:0,mondo:0,dep:0};
const umw=O.updateMatrixWorld,um=O.updateMatrix,mm=M.multiplyMatrices;
O.updateMatrixWorld=function(f){K.nodi++;K.dep++;try{return umw.call(this,f)}finally{K.dep--}};
O.updateMatrix=function(){K.loc++;return um.call(this)};
M.multiplyMatrices=function(a,b){if(K.dep)K.mondo++;return mm.call(this,a,b)};
const S={n:[],l:[],w:[]};window.__mxS=S;
(function f(){S.n.push(K.nodi);S.l.push(K.loc);S.w.push(K.mondo);K.nodi=K.loc=K.mondo=0;if(S.n.length>100000){S.n.length=S.l.length=S.w.length=0}requestAnimationFrame(f)})();
return 1})()`);
const mat = async (sec) => {
  await ev("(()=>{const S=__mxS;S.n.length=S.l.length=S.w.length=0;return 1})()");
  const m = await misura(ev, sec);
  const x = JSON.parse(await ev("(()=>{const S=__mxS,a=v=>Math.round(v.slice(2).reduce((x,y)=>x+y,0)/Math.max(1,v.length-2));return JSON.stringify({nodi:a(S.n),loc:a(S.l),mondo:a(S.w)})})()"));
  const scena = await ev("(()=>{let n=0,v=0;__cds.scene.traverse(o=>{n++});__cds.scene.traverseVisible(o=>{v++});return n+'/'+v})()");
  return { ...m, ...x, oggetti: scena };
};
const R = {};
R.a = await mat(SEC);
log("a) solo la mia", JSON.stringify(R.a));

// costruzione dei tre compagni, disposti attorno alla mia giostra con la geometria della riunione
log(
  "compagni",
  await ev(`(async()=>{try{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,me:true,k:'crazy',...fp('crazy')},...['freestyle','kamikaze','frysbee'].map(id=>({x:0,z:0,th:0,k:id,...fp(id)}))];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
window.__kits=[];
for(const it of items.slice(1)){
  const k=P.buildCompanionKit(it.k,C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;k.noFreezeM=true;
  const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);
  k.attach(g);k.setProg(0);k.update(0.016,performance.now()/1000,false,true);
  k.setProg(1);k.update(0.016,performance.now()/1000,false,true);
  window.__kits.push({k,g,it});
}
window.__kOn=1;
(function f(t){if(window.__kOn)for(const q of __kits)q.k.update(0.016,t/1000,C.env.night>0.5,true);requestAnimationFrame(f)})(performance.now());
return JSON.stringify(__kits.map(q=>[q.k.kind,q.k.st,+q.it.x.toFixed(1),+q.it.z.toFixed(1),+q.it.th.toFixed(2),q.it.hw,q.it.hd]))}catch(e){return 'ERRORE '+(e&&e.stack||e)}})()`),
);
if (!(await ev("!!(window.__kits&&__kits.length===3)"))) {
  log("compagni non costruiti: mi fermo");
  await close();
  process.exit(1);
}
await waitFor("__kits.every(q=>q.k.st==='mounted')", 120000);
await sleep(8000); // assestamento (operai, gente, luci)
log("stato", await ev("JSON.stringify(__kits.map(q=>[q.k.kind,q.k.st,!!q.k.fz]))"), "errori", await ev("__cds.log()"));
R.b = await mat(SEC);
log("b) + 3 compagni montati", JSON.stringify(R.b));

// e) i tre compagni congelati e col guscio unito (freeze.js), stessa sessione
await ev("(()=>{for(const q of __kits)q.k.noFreezeM=false;return 1})()");
await waitFor("__kits.every(q=>q.k.fzM&&q.k.fzM.mergeT<=0)", 30000);
await sleep(5000);
log("gusci", await ev("JSON.stringify(__kits.map(q=>{const F=q.k.fzM;let n=0;for(const g of F.groups)n+=g.items.length;return [q.k.kind,F.groups.size,n,F.healed,F.touched]}))"));
const FZ = "window.GS.mod['freeze.js']";
const ombre = async (on) => log("gusci d'ombra", on ? "ACCESI" : "spenti", await ev(`JSON.stringify(__kits.map(q=>{const F=q.k.fzM;${FZ}.shadowShells(F,${on});let n=0;for(const g of F.shadows)n+=g.items.length;return [q.k.kind,F.shadows.size,n]}))`));
const dettaglio = async () => {
  if (!process.env.DETTAGLIO) return;
  // dove va il tempo coi tre uniti: per passata (con ridisegni/s), frametime ordinati, profilo CPU
  const SOTTO = "(o)=>{for(let p=o;p;p=p.parent)for(const q of __kits)if(p===q.k.wrap)return true;return false}";
  for (const x of (await passate(ev, 8, SOTTO)).filter((q) => q.calls > 0))
    log("  passata", String(x.calls).padStart(5), "dc", String(x.tri).padStart(8), "tri | compagni", String(x.callsSotto).padStart(4), "dc", String(x.triSotto).padStart(8), "tri | ridisegni/s", x.alSecondo, "|", x.k);
  // tempo di CPU per fotogramma: dentro renderer.render (preparazione e invio dei disegni) e tutto il lavoro del fotogramma
  // (dal primo rAF alla fine dell'ultimo render); se e' molto sotto il tempo del fotogramma, aspetta la scheda video
  log(
    "  cpu per fotogramma",
    await ev(`(async()=>{const R=__cds.renderer,r0=R.render;let inR=0,t0=0,last=0;const A=[],B=[],F=[];
R.render=function(s,c){const t=performance.now();try{return r0.call(this,s,c)}finally{const e=performance.now();inR+=e-t;last=e}};
await new Promise(res=>{let p=performance.now();(function f(t){if(t0){A.push(inR);B.push(last-t0);F.push(t-p)}p=t;inR=0;t0=performance.now();if(A.length<400)requestAnimationFrame(f);else res()})(p)});
R.render=r0;const m=v=>{const s=v.slice().sort((x,y)=>x-y);return [+s[s.length>>1].toFixed(1),+s[Math.floor(s.length*.9)].toFixed(1)]};
return JSON.stringify({renderMs_mediana_p90:m(A),lavoroFotogrammaMs:m(B),fotogrammaMs:m(F)})})()`),
  );
  for (const r of await profilo(send, 6)) log("  cpu", r);
  log("  fotogrammi lenti", await ev(`(async()=>{const a=[];let p=performance.now();await new Promise(r=>{(function f(t){a.push(t-p);p=t;if(a.length<600)requestAnimationFrame(f);else r()})(p)});a.shift();const s=a.slice().sort((x,y)=>x-y);
const lenti=a.map((v,i)=>[i,v]).filter(x=>x[1]>25);return JSON.stringify({mediana:+s[s.length>>1].toFixed(1),p90:+s[Math.floor(s.length*.9)].toFixed(1),p99:+s[Math.floor(s.length*.99)].toFixed(1),oltre25ms:lenti.length,distanze:lenti.slice(1).map((x,i)=>x[0]-lenti[i][0]).slice(0,20)})})()`));
};
// e) guscio per materiale, ombre come prima (gusci d'ombra spenti)
await ombre(false);
await sleep(3000);
R.e = await mat(SEC);
log("e) + 3 compagni UNITI", JSON.stringify(R.e));
await dettaglio();
// f) in piu' il guscio d'ombra per corpo rigido (portata intera delle ombre dei faretti, come prima)
await ev("(()=>{__cds.renderer.shEmin.v=0;return 1})()");
await ombre(true);
await sleep(3000);
R.f = await mat(SEC);
log("f) + 3 compagni UNITI + guscio d'ombra", JSON.stringify(R.f));
await dettaglio();
if (process.env.RESTO) {
  // chi fa ancora ombra da se' (strato 0, castShadow, visibile): per motivo, con triangoli. Statico, senza ritaglio del cono
  log("resto ombre", await ev(`(()=>{const out={};const SK=o=>!!(o.userData.ctl||o.userData.remote||o.userData.mergeSkip||(o.parent&&o.parent.userData.pedBake));
for(const q of __kits){const F=q.k.fzM,W=q.k.wrap,r={};const vis=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===W)return true}return false};
 W.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints)||!o.castShadow||!(o.layers.mask&1)||!vis(o))return;const m=o.material;
  const t=o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3;
  const k=o.isInstancedMesh?'istanze':o.isSkinnedMesh?'scheletro':!o.isMesh?'linea/punti':o.userData.isMerge?'unione (non nel guscio d ombra)':o.matrixAutoUpdate?'pezzo che si muove':SK(o)?'comando/skip':Array.isArray(m)?'multimateriale':(m.alphaTest>0&&(m.map||m.alphaMap))?'ritaglio alfa':o.customDepthMaterial?'ombra propria':'pezzo fermo fuori guscio';
  const e=r[k]||(r[k]=[0,0]);e[0]++;e[1]+=Math.round(t)});out[q.k.kind]=r}return JSON.stringify(out)})()`));
}
if (process.env.RESTO) log("unioni fuori", await ev(`(()=>{const o2=[];for(const q of __kits){const F=q.k.fzM;for(const g of F.groups){const m=g.mesh;if(!m.castShadow||!m.parent)continue;const b=m.parent,M=m.material;
 o2.push([q.k.kind,b.name||b.type,b.isMesh,b.matrixAutoUpdate,b===q.k.wrap,M.type,M.side,M.shadowSide,M.alphaTest,!!M.map,!!M.displacementMap,M.wireframe,M.visible,m.visible,b.visible,(m.layers.mask)])}}return JSON.stringify(o2.slice(0,30))})()`));
// g, h) in piu' la portata utile delle ombre dei faretti (main.js SH_EMIN): 0,15 (quella del gioco) e 0,3
for (const [k, v] of [["g", 0.15], ["h", 0.3]]) {
  await ev(`(()=>{__cds.renderer.shEmin.v=${v};__cds.scene.traverse(l=>{if(l.isSpotLight&&l.castShadow)l.shadow.needsUpdate=true});return 1})()`);
  await sleep(3000);
  R[k] = await mat(SEC);
  log(`${k}) f + portata utile ${v}`, JSON.stringify(R[k]));
  await dettaglio();
}
await ev("(()=>{__cds.renderer.shEmin.v=0.15;return 1})()");
log("gusci dopo f", await ev("JSON.stringify(__kits.map(q=>{const F=q.k.fzM;return [q.k.kind,F.groups.size,F.shadows.size,F.healed,F.touched]}))"));

await ev("(()=>{window.__kOn=0;for(const q of __kits)q.k.wrap.visible=false;return 1})()");
await sleep(3000);
R.c = await mat(SEC);
log("c) + 3 compagni visible=false", JSON.stringify(R.c));

await ev("(()=>{for(const q of __kits){q.k.wrap.visible=true;q.g.parent.remove(q.g)}return 1})()");
await sleep(3000);
R.d = await mat(SEC);
log("d) + 3 compagni staccati dalla scena", JSON.stringify(R.d));

log("canvas", await ev("__cds.renderer.domElement.width+'x'+__cds.renderer.domElement.height"), "errori", await ev("__cds.log()"));
console.log("RIS", JSON.stringify(R));
await close();
process.exit(0);
