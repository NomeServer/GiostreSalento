// I miei brani (menu -> Musica): selettore di file, IndexedDB, spazio, cancellazione, "da ricaricare", play al tocco.
// Prende 2 mp3 e 1 m4a dalla cartella musica/ (locale, fuori da git) e crea file finti per gli scarti.
// Modo "sito": nasconde musica/elenco.js (come sul sito pubblicato) e fa rifiutare play() fuori da un tocco vero, come iOS.
// Modo "pc": musica/ visibile, controlla che la lista sia l'unione delle due fonti.
// uso: node tools/touch/brani.mjs
import { open } from "./cdp.mjs";
import fs from "fs";
import path from "path";
import { tmpdir } from "os";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MUS = path.join(ROOT, "musica");
const all = fs.readdirSync(MUS);
const mp3 = all.filter((f) => /\.mp3$/i.test(f)).slice(0, 2).map((f) => path.join(MUS, f));
const m4a = all.filter((f) => /\.m4a$/i.test(f)).slice(0, 1).map((f) => path.join(MUS, f));
const T = fs.mkdtempSync(path.join(tmpdir(), "cds-brani-"));
const fake = (n, size) => {
  const p = path.join(T, n);
  fs.writeFileSync(p, Buffer.alloc(size, 7));
  return p;
};
const flac = fake("prova.flac", 1000),
  wav = fake("prova.wav", 1000),
  big = fake("grosso.mp3", 41 * 1024 * 1024);
const files = [...mp3, ...m4a, flac, wav, big];

const IOS = `
  window.__err=[];addEventListener('error',e=>__err.push(String(e.message)));addEventListener('unhandledrejection',e=>__err.push('rej '+(e.reason&&e.reason.name||e.reason)));
  const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){ if(!(navigator.userActivation&&navigator.userActivation.isActive)) return Promise.reject(new DOMException('tocco','NotAllowedError')); return P.call(this)};
  window.confirm=()=>true;`;
const NOLIB = `Object.defineProperty(window,'MUSICA',{get(){},set(){}});`;

let ok = 0,
  ko = 0;
// niente attese a tempo: ogni controllo aspetta la sua condizione (fino a W ms) e poi la verifica
const W = 20000;
const PRONTI = "!!(window.__cds && __cds.audio && __cds.audio.braniPronti && document.querySelector('#go'))";
const chk = (c, s, v) => (c ? ok++ : ko++, console.log((c ? "OK  " : "NO  ") + s + (v !== undefined ? "  " + JSON.stringify(v) : "")));

// click vero sul centro dell'elemento, ma solo quando in quel punto c'e' davvero lui (pagina assestata dopo lo scorrimento
// e dopo che l'elenco si e' ridisegnato): si riprova finche' elementFromPoint lo conferma, mai a tempo
async function clickEl(send, ev, sel) {
  let r = null;
  for (let i = 0; i < 200 && !r; i++)
    r = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:"center"});const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,h=document.elementFromPoint(x,y);return h&&(h===e||e.contains(h))?[x,y]:null})()`);
  if (!r) throw new Error("non riesco a cliccare " + sel);
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: r[0], y: r[1], button: "left", clickCount: 1 });
}
async function pick(send, ev, list) {
  const d = await send("DOM.getDocument");
  const q = await send("DOM.querySelector", { nodeId: d.result.root.nodeId, selector: "#mfile" });
  await send("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: list });
}
const stato = (ev) =>
  ev(`(()=>{const B=__cds.brani.lista();return {mine:__cds.audio.mineN(),user:__cds.audio.user.length,lista:B.map(b=>(b.miss?'[da ricaricare] ':'')+(b.a?b.a+' – ':'')+b.n),mb:Math.round(__cds.brani.usato()/1048576),mplay:!document.querySelector('#mplay').hidden,err:__err}})()`);

/* ---------- modo sito (come l'iPad) ---------- */
{
  const { send, ev, waitFor, close } = await open({ pre: IOS + NOLIB, port: 9351 });
  await send("DOM.enable");
  // profilo pulito
  await ev(`new Promise(r=>{localStorage.removeItem('cds_brani');const q=indexedDB.deleteDatabase('cds_brani');q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  await send("Page.reload");
  await waitFor(PRONTI, W);
  let s = await stato(ev);
  chk(s.user === 0 && !s.mplay, "sito senza musica/: nessun brano, niente play", s);
  chk(await ev(`!!document.querySelector('#menu.show #mfile') && getComputedStyle(document.querySelector('#mfile').parentElement).display!=='none'`), "bottone Aggiungi musica nel menu");

  await pick(send, ev, files);
  await waitFor(
    `__cds.audio.mineN()===${mp3.length + m4a.length} && /grosso\\.mp3/.test(document.querySelector('#mbscarti').innerText) && !document.querySelector('#mplay').hidden`,
    W,
  );
  s = await stato(ev);
  chk(s.mine === mp3.length + m4a.length, "aggiunti mp3 e m4a", s.lista);
  const sc = await ev(`document.querySelector('#mbscarti').innerText`);
  chk(/prova\.flac.*\.flac non è supportato/.test(sc) && /prova\.wav.*\.wav/.test(sc) && /grosso\.mp3.*oltre il massimo/.test(sc), "scarti con nome e motivo", sc);
  chk(s.mplay, "play fuori dal tocco rifiutato -> bottone Musica visibile", s.mplay);
  await clickEl(send, ev, "#mplay");
  await waitFor("(()=>{const e=__cds.audio.elState();return !!(e&&!e.paused&&e.t>0.3&&document.querySelector('#mplay').hidden)})()", W);
  let e = await ev(`__cds.audio.elState()`);
  s = await stato(ev);
  chk(e && !e.paused && e.t > 0.3 && !s.mplay, "tocco su Musica: suona, bottone sparito", e);
  chk(await ev(`document.querySelector('#mblist').textContent`).then((t) => /I miei brani \(3 · \d+ MB\)/.test(t)), "contatore nel menu", await ev(`document.querySelector('#mblist').textContent`));
  await ev(`(document.querySelector("#brani").hidden=false,__cds.brani.disegna(),1)`);
  await waitFor("/di 500 MB/.test(document.querySelector('#mbspazio').textContent)", W);
  const spazio = await ev(`document.querySelector('#mbspazio').textContent`);
  chk(/di 500 MB/.test(spazio), "schermata spazio", spazio);

  // ricarica: i brani restano
  await send("Page.reload");
  await waitFor(PRONTI, W);
  s = await stato(ev);
  chk(s.mine === 3 && s.mplay && !s.lista.some((x) => /ricaricare/.test(x)), "dopo il ricaricamento: 3 brani, play da premere di nuovo", s);

  // il browser svuota i file (IndexedDB) ma l'elenco resta
  await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('cds_brani');q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  await send("Page.reload");
  await waitFor(PRONTI, W);
  s = await stato(ev);
  chk(s.lista.length === 3 && s.lista.every((x) => /da ricaricare/.test(x)) && s.mine === 0 && !s.err.length, "file svuotati: elenco intero, segnati da ricaricare, nessun errore", s);
  await ev(`(document.querySelector("#brani").hidden=false,__cds.brani.disegna(),1)`);
  await waitFor("document.querySelectorAll('#mbol li.miss').length===3", W);
  chk(await ev(`document.querySelectorAll('#mbol li.miss').length`).then((n) => n === 3), "schermata: 3 righe da ricaricare");
  await pick(send, ev, [mp3[0]]);
  await waitFor("__cds.audio.mineN()===1", W);
  s = await stato(ev);
  chk(s.mine === 1 && s.lista.filter((x) => /ricaricare/.test(x)).length === 2, "ricaricato uno: torna buono", s.lista);

  // cancella uno e tutti
  await pick(send, ev, [mp3[1], m4a[0]]);
  await waitFor("__cds.audio.mineN()===3", W);
  await ev(`(document.querySelector("#brani").hidden=false,__cds.brani.disegna(),1)`);
  await waitFor("document.querySelectorAll('#mbol li').length===3", W);
  await clickEl(send, ev, "#mbol li:first-child .mbx");
  // la lista si ridisegna solo dopo la scrittura su IndexedDB (togli e' asincrono): si aspetta il disegno, non lo stato
  await waitFor("__cds.brani.lista().length===2 && __cds.audio.mineN()===2 && document.querySelectorAll('#mbol li').length===2", W);
  s = await stato(ev);
  chk(s.lista.length === 2 && s.mine === 2, "cancellato uno", s.lista);
  await clickEl(send, ev, "#mball");
  await waitFor("__cds.brani.lista().length===0 && __cds.audio.mineN()===0 && document.querySelector('#mplay').hidden", W);
  s = await stato(ev);
  const n = await ev(`new Promise(r=>{const q=indexedDB.open('cds_brani');q.onsuccess=()=>{const t=q.result.transaction('file').objectStore('file').count();t.onsuccess=()=>r(t.result)}})`);
  chk(s.lista.length === 0 && s.mine === 0 && n === 0 && s.mb === 0 && !s.mplay, "cancellati tutti (elenco e IndexedDB)", { ...s, idb: n });
  chk(!s.err.length, "nessun errore in pagina", s.err);
  await close();
}

/* ---------- modo pc: musica/ + i miei, uniti ---------- */
{
  const { send, ev, waitFor, close } = await open({ pre: `window.__err=[];addEventListener('error',e=>__err.push(String(e.message)));`, port: 9352 });
  await send("DOM.enable");
  await waitFor(PRONTI + " && __cds.audio.user.length>0", W);
  const lib = await ev(`__cds.audio.user.length`);
  await pick(send, ev, [m4a[0]]);
  await waitFor(`__cds.audio.mineN()===1 && __cds.audio.user.length===${lib + 1} && (()=>{const e=__cds.audio.elState();return !!(e&&!e.paused)})()`, W);
  const s = await stato(ev);
  chk(lib > 0 && s.user === lib + 1 && s.mine === 1, "PC: cartella musica/ + brano scelto, uniti", { lib, user: s.user, mine: s.mine });
  const e = await ev(`__cds.audio.elState()`);
  chk(e && !e.paused, "PC: il brano scelto suona", e);
  await ev(`(__cds.brani.togliTutti(),1)`);
  await waitFor(`__cds.audio.user.length===${lib}`, W);
  chk((await ev(`__cds.audio.user.length`)) === lib, "PC: cancellare i miei non tocca musica/");
  await close();
}
fs.rmSync(T, { recursive: true, force: true });
console.log(`\n${ok} ok, ${ko} no`);
process.exit(ko ? 1 : 0);
