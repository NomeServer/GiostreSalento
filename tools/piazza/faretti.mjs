// Tappa 2: quali faretti hanno il posto d'ombra (budget) e di chi sono, con i tre compagni montati e fermi; poi con la
// telecamera vicina a ogni compagno. Uso: node tools/piazza/faretti.mjs [giorno|notte]
import { open, sleep } from "../touch/cdp.mjs";
import { kitProva } from "./kit_build.mjs";
const code = await kitProva();
const { ev, waitFor, close } = await open({ ride: "crazy", t: process.argv[2]||"notte", extra: "&shot=1", port: 9964, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
await ev("window.GS.mod['ridedef.js'].loadRides(['freestyle','kamikaze','frysbee']).then(()=>'ok')");
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
await sleep(8000);
await ev("(()=>{__cds.setCam('drone');return 1})()");
await sleep(2000);
await ev(`(async()=>{${code}
const P=window.__kitProva,C=window.__cds,T=window.GS.core.THREE;
const fp=(id)=>{const r=P.RIDES.find(q=>q.id===id);return r&&r.FP?{hw:r.FP.hw,hd:r.FP.hd}:{hw:8,hd:8}};
const items=[{x:0,z:0,th:0,me:true,k:'crazy',...fp('crazy')},...['freestyle','kamikaze','frysbee'].map(id=>({x:0,z:0,th:0,k:id,...fp(id)}))];
P.layout(items,{a0:Math.PI/2},{ok:(o)=>Math.abs(o.x)<90&&Math.abs(o.z)<90});
window.__kits=[];
for(const it of items.slice(1)){const k=P.buildCompanionKit(it.k,C.scene,C.env);k.camera=C.camera;k.libOK=()=>false;
  const g=new T.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.th;C.scene.add(g);k.attach(g);k.setProg(0);k.update(0.016,0,false,true);k.setProg(1);k.update(0.016,0,false,true);__kits.push({k,g,it})}
let last=performance.now();(function f(t){const dt=Math.min(0.1,(t-last)/1000);last=t;for(const q of __kits)q.k.update(dt,t/1000,C.env.night>0.5,false);requestAnimationFrame(f)})(last);return 1})()`);
await waitFor("__kits.every(q=>q.k.st==='mounted')", 120000);
await sleep(5000);
const info = () => ev(`(()=>{const out=[],own=o=>{for(let p=o;p;p=p.parent){for(const q of __kits)if(p===q.k.wrap)return q.k.kind}return 'mia/piazza'};
const all=[];__cds.scene.traverse(l=>{if(l.isSpotLight)all.push(l)});
out.push('faretti in scena '+all.length+': '+JSON.stringify(Object.entries(all.reduce((a,l)=>{const k=own(l)+(l.castShadow?'+ombra':'');a[k]=(a[k]||0)+1;return a},{}))));
for(const l of all)if(l.castShadow&&l.visible){const p=l.getWorldPosition(new window.GS.core.THREE.Vector3());out.push([l.id,own(l),p.toArray().map(v=>+v.toFixed(1)),'dist',l.distance,'ang',+l.angle.toFixed(2),'int',+l.intensity.toFixed(1),'d_cam',+Math.sqrt(l.userData._d||0).toFixed(1)].join(' '))}
return out.join('\\n')})()`);
console.log(await info());
for (const q of [0,1,2]) {
  await ev(`(()=>{const T=window.GS.core.THREE,b=new T.Box3().setFromObject(__kits[${q}].k.wrap),c=b.getCenter(new T.Vector3());const C=__cds.camera;
  const R=__cds.renderer;if(!R.__o){R.__o=R.render.bind(R);R.render=function(s,c2){if(window.__fix&&c2===__cds.camera){c2.position.set(...__fix.p);c2.lookAt(...__fix.t);c2.updateMatrixWorld(true)}return R.__o(s,c2)}}
  window.__fix={p:[c.x+6,8,c.z+6],t:[c.x,1,c.z]};return 1})()`);
  await sleep(1500);
  console.log("--- camera vicino a", await ev(`__kits[${q}].k.kind`)); console.log(await info());
}
await close(); process.exit(0);
