// I pezzi SPECCHIATI (scala negativa) della mia giostra montata e le loro foto, per controllare a occhio l'unione di
// merge.js (un pezzo specchiato unito senza rigirare le facce si vede al rovescio; nessuna prova funzionale se ne accorge).
// Giostra montata e FERMA, telecamera fissata a mano (posizione e mira scelte qui, uguali in ogni sessione).
// Uso: node tools/piazza/specchiati.mjs <etichetta> [porta] [giostra]
//   etichetta = nome delle foto (es. "nuovo", "vecchio"); in ogni sessione si fotografa anche "senza unione" (merger.on=false)
// Foto in tools/piazza/foto/specchiati/<giostra>_<etichetta>_<n>.png; elenco in .../<giostra>_<etichetta>.json
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { open, sleep } from "../touch/cdp.mjs";
const TAG = process.argv[2] || "nuovo",
  port = +(process.argv[3] || 9921),
  RIDE = process.argv[4] || "crazy";
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "foto", "specchiati");
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString(), TAG, ...a);

const { send, ev, waitFor, close } = await open({ ride: RIDE, t: "giorno", extra: "&shot=1", port, size: "1280,800" });
await ev("document.querySelector('[data-tc=no]').click()");
await ev("document.querySelector('[data-q=alta]').click()");
await ev("(__cds.goAuto(),1)");
await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", 60000);
// l'unione si stabilizza (si uniscono i pezzi fermi da 3 s): numero di gruppi uguale per 4 s di fila
let g0 = -1,
  stabile = 0;
while (stabile < 4) {
  await sleep(1000);
  const g = await ev("__cds.merger.groups");
  stabile = g === g0 ? stabile + 1 : 0;
  g0 = g;
}
log("gruppi uniti", g0);

// pezzi specchiati: determinante della matrice propria < 0 (e' quella che merge.js mette nella geometria unita)
const lista = JSON.parse(
  await ev(`(()=>{const T=window.GS.core.THREE,out=[];const nome=o=>{const p=[];for(let q=o;q&&q.type!=='Scene';q=q.parent)p.push(q.name||q.type);return p.slice(0,5).join('<')};
__cds.scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;o.updateMatrix();if(o.matrix.determinant()>=0)return;
const m=o.material,g=o.userData.merged;
const tri=o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3;
const c=new T.Vector3();new T.Box3().setFromObject(o).getCenter(c);const s=new T.Box3().setFromObject(o).getSize(new T.Vector3()).length();
out.push({nome:nome(o),mat:(m.name||m.type),lato:m.side===2?'doppia':m.side===1?'dietro':'davanti',
 mappa:!!m.map,macro:!!m.userData.macro,shader:(m.customProgramCacheKey&&m.customProgramCacheKey()||'').slice(0,80),
 unito:!!g,conChi:g?g.items.length:0,tri:Math.round(tri),scala:[o.scale.x,o.scale.y,o.scale.z].map(v=>+v.toFixed(3)),
 c:[c.x,c.y,c.z].map(v=>+v.toFixed(2)),r:+s.toFixed(2)})});
return JSON.stringify(out)})()`),
);
fs.writeFileSync(path.join(DIR, `${RIDE}_${TAG}.json`), JSON.stringify(lista, null, 1));
log("specchiati", lista.length, "di cui uniti", lista.filter((x) => x.unito).length);
for (const x of lista) log(" ", x.unito ? "UNITO" : "a se'", x.nome, "|", x.mat, x.lato, "tri", x.tri, "scala", x.scala.join(","), "c", x.c.join(","));

// altre specchiature (non toccate da merge.js, che usa solo la matrice propria): genitore specchiato (matrice nel mondo
// negativa) e istanze specchiate dentro le InstancedMesh (dove stanno le livree: aerografo e croci)
const altre = JSON.parse(
  await ev(`(()=>{const T=window.GS.core.THREE,m=new T.Matrix4();let mondo=0,mesh=0;const ist=[];
__cds.scene.updateMatrixWorld(true);
__cds.scene.traverse(o=>{if(!o.isMesh)return;mesh++;if(o.matrixWorld.determinant()<0)mondo++;
 if(o.isInstancedMesh){let neg=0;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);if(m.determinant()<0)neg++}
  const mm=o.material,c=new T.Vector3();o.getMatrixAt(0,m);c.setFromMatrixPosition(m.premultiply(o.matrixWorld));
  ist.push({n:o.count,neg,mat:mm.name||mm.type,mappa:!!mm.map,cc:mm.clearcoat||0,c:[c.x,c.y,c.z].map(v=>+v.toFixed(2)),r:o.geometry.boundingSphere?(o.geometry.computeBoundingSphere(),+o.geometry.boundingSphere.radius.toFixed(2)):1})}});
return JSON.stringify({mesh,mondoNegativo:mondo,instanced:ist})})()`),
);
log("mesh", altre.mesh, "con matrice nel mondo negativa", altre.mondoNegativo, "InstancedMesh", altre.instanced.length, "di cui con istanze specchiate", altre.instanced.filter((x) => x.neg).length);
fs.writeFileSync(path.join(DIR, `${RIDE}_${TAG}_altre.json`), JSON.stringify(altre, null, 1));
// telecamera fissa: si impone posizione e mira subito prima di ogni disegno della telecamera principale
await ev(`(()=>{const R=__cds.renderer,o=R.render.bind(R);window.__fix=null;
R.render=function(s,c){const F=window.__fix;if(F&&c&&c.isPerspectiveCamera&&s===__cds.scene){c.position.set(...F.p);c.up.set(0,1,0);c.lookAt(...F.t);c.updateMatrixWorld(true)}return o(s,c)};return 1})()`);
// inquadrature: una d'insieme della giostra, poi una per ogni gruppo di specchiati vicini (centri entro 1,5 m)
const viste = [];
{
  const all = lista.map((x) => x.c);
  const cx = all.reduce((a, c) => a + c[0], 0) / Math.max(1, all.length),
    cz = all.reduce((a, c) => a + c[2], 0) / Math.max(1, all.length);
  viste.push({ nome: "insieme", p: [cx + 14, 9, cz + 14], t: [cx, 2, cz] });
  // livree (Crazy): le InstancedMesh da 16 (gondole: scafo, cofano, schienale, aerografo) e quelle col clearcoat delle croci
  for (const x of altre.instanced.filter((q) => q.mappa && (q.n === 16 || q.n === 8 || q.n === 4 || q.n === 2)).slice(0, 6)) {
    const d = Math.max(2.2, x.r * 2.4);
    viste.push({ nome: "livrea n" + x.n + " " + x.mat, p: [x.c[0] + d * 0.8, x.c[1] + d * 0.6, x.c[2] + d * 0.8], t: x.c });
  }
  const fatti = [];
  for (const x of lista) {
    if (fatti.some((c) => Math.hypot(c[0] - x.c[0], c[1] - x.c[1], c[2] - x.c[2]) < 1.5)) continue;
    fatti.push(x.c);
    const d = Math.max(1.2, x.r * 1.6);
    viste.push({ nome: x.nome.split("<")[0] || "pezzo", p: [x.c[0] + d * 0.8, x.c[1] + d * 0.5, x.c[2] + d * 0.8], t: x.c });
  }
}
const foto = async (stato) => {
  for (let i = 0; i < viste.length; i++) {
    const v = viste[i];
    await ev(`(()=>{window.__fix={p:${JSON.stringify(v.p)},t:${JSON.stringify(v.t)}};return 1})()`);
    await sleep(700);
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(DIR, `${RIDE}_${stato}_${String(i).padStart(2, "0")}.png`), Buffer.from(r.result.data, "base64"));
  }
};
await foto(TAG);
log("foto", viste.length, viste.map((v) => v.nome).join(" | "));
// riferimento: senza unione (i pezzi originali, ognuno col suo verso)
await ev("(()=>{__cds.merger.on=false;return 1})()");
await sleep(1500);
log("gruppi senza unione", await ev("__cds.merger.groups"));
await foto(TAG + "-senza");
log("errori", await ev("__cds.log()"));
await close();
process.exit(0);
