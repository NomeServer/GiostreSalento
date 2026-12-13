// Verifica del piazzale (tappa 1 del sistema piazza): il gioco fa ancora tutto senza viaggio e senza BMW.
// Menu senza viaggio, montaggio completo, apertura, giro dal quadro, pochette (versamento alla posa o cassaforte),
// smontaggio completo, profilo dopo un ricaricamento, nessun errore. Ogni passo aspetta la sua condizione, non un tempo.
// Prima: node build.mjs. Uso: node tools/piazza/verif.mjs <crazy|freestyle|kamikaze|frysbee> [porta] [piazzale|piazza]
import { open } from "../touch/cdp.mjs";
const ride = process.argv[2] || "crazy",
  port = +(process.argv[3] || 9801),
  MODO = process.argv[4] || "piazzale", // piazzale (la mia giostra da sola) o piazza (con i compagni)
  FS = ride !== "crazy", // base Free Style (cassa, operai, START)
  SAFE = ride === "freestyle"; // solo il Free Style ha la cassaforte sul rimorchio
const W = 30000;
const R = [];
const ok = (cond, what, info = "") => {
  R.push(!!cond);
  console.log(`${cond ? "OK" : "NO"}  [${ride}] ${what}  ${typeof info === "string" ? info : JSON.stringify(info)}`);
};
const { ev, send, waitFor, close } = await open({ ride, t: "giorno", port, size: "1280,800", extra: "&modo=" + MODO });
if (MODO === "piazza")
  ok(
    await waitFor("__cds.PIAZZA && __cds.PZ && Object.keys(__cds.PZ.kits).length>0", 60000),
    "piazza: compagni gia' montati nelle piazzole",
    await ev("__cds.PZ?JSON.stringify({kits:Object.values(__cds.PZ.kits).map(k=>k.kind+':'+k.st),fuori:__cds.PZ.fuori}):'nessuna piazza'"),
  );
// n fotogrammi del gioco (per i controlli "non compare": si lascia girare il ciclo, non un tempo)
const frames = (n) => ev(`new Promise(r=>{let k=${n};(function f(){if(--k<=0)r(1);else requestAnimationFrame(f)})()})`);
// salta le fasi col tasto B (come gli strumenti di misura) finche' vale la condizione
const salta = (fine) =>
  ev(`(async()=>{const A=__cds.asm;A.career=false;window.__skipFree=1;const T=()=>[...document.querySelectorAll("#toast,.toast")].map(e=>e.textContent).join(" / ");let n=0;
while(!(${fine})&&n<400){A.key("KeyB",true);n++;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await new Promise(r=>setTimeout(r,300))}
return JSON.stringify({on:A.on,ph:A.ph,n,t:T()})})()`);
await ev("document.querySelector('[data-tc=no]').click()");

// 1) menu: niente viaggio
const m = JSON.parse(
  await ev(`JSON.stringify({gotr:!!document.querySelector('#gotr'),gotrr:!!document.querySelector('#gotrr'),intro:document.querySelector('#menu p').textContent,f1:[...document.querySelectorAll('td')].some(t=>/nel viaggio/.test(t.textContent)),J:!!__cds.J})`),
);
ok(!m.gotr && !m.gotrr, "menu senza 'Nuovo viaggio' e 'Riprendi il viaggio'");
ok(!/convoglio|deposito/i.test(m.intro), "introduzione senza deposito e convoglio", m.intro);
ok(!m.f1 && !m.J, "nessuna riga d'aiuto del viaggio, viaggio non caricato");
await frames(120);
ok(!(await ev("!!(window.GS&&window.GS.viaggio)")), "pacchetto del viaggio mai caricato dal menu (niente controllo anticipato)");

// 2) montaggio completo
await ev("document.querySelector('#goasm').click()");
ok(await waitFor("__cds.asm.on && __cds.asm.mode==='monta'", W), "montaggio partito dal menu");
const ph = await salta("!A.on");
ok(!JSON.parse(ph).on, "montaggio arrivato in fondo", ph);
await frames(120);
const bmw = await ev(`(()=>{let n=0;__cds.scene.traverse(o=>{const c=o.userData&&o.userData.ctl;if(c&&/BMW/.test(c.label||""))n++});return n})()`);
ok(bmw === 0, "nessuna BMW dietro la giostra montata (niente punto 'BMW: lascia i soldi')");

// 3) apertura (bottone Apri del menu) e giro dal quadro
await ev("__cds.menu(true)");
await ev("document.querySelector('#go').click()");
ok(await waitFor("!__cds.asm.on && !document.querySelector('#menu.show')", W), "aperta dal menu (Apri)", await ev("__cds.MODE"));
await ev("(__cds.goAuto(),1)");
if (!FS) {
  await ev("(__cds.setPot('potP',4),1)");
  const gira = await waitFor("Math.abs(__cds.st.wp||0)>0.05", 60000);
  ok(gira, "giro dal quadro: il piatto gira col potenziometro", { wp: await ev("+(__cds.st.wp||0).toFixed(3)") });
  await ev("(__cds.setPot('potP',0),1)");
} else {
  // la pedana su e corrente: poi, se i maniglioni sono aperti, li fanno chiudere gli operai ("vai chiudi")
  await waitFor("__cds.FF.deckU>0.99 && !/corrente|gruppo|emergenza/i.test(__cds.fsWhy()||'')", 60000);
  const before = await ev("JSON.stringify({why:__cds.fsWhy(),deck:+__cds.FF.deckU.toFixed(2)})");
  if (await ev("__cds.fsWhy()")) {
    await ev("(()=>{try{__cds.crowd.close()}catch(e){};1})()");
    await waitFor("!__cds.fsWhy()", 60000);
  }
  await ev("(__cds.fsStart(),1)");
  const parte = await waitFor("!!__cds.st.auto && Math.abs(__cds.FF.st.w||0)>0.01", 60000);
  ok(parte, "giro dal quadro: START, il programma parte", before + " -> " + (await ev("JSON.stringify({auto:!!__cds.st.auto,w:+(__cds.FF.st.w||0).toFixed(3)})")));
}

// 4) pochette: incasso, prelievo che lascia il fondo, posa
await ev(`(()=>{const T=__cds.till;T.quick({m:[1,2,3,4,5,6,7,8],paid:false});T.quick({m:[1,2,3,4,5,6],paid:false});return 1})()`);
await ev("__cds.till.openDrawer(__cds.crowd)");
await waitFor("!!document.querySelector('#t4')", W);
const D0 = JSON.parse(await ev("JSON.stringify(__cds.till.data)"));
await ev("document.querySelector('#t4').click()"); // incasso nella pochette (lascia il fondo)
await ev("document.querySelector('#t6').click()"); // prendi
await waitFor("__cds.till.pouchHeld", W);
const lab1 = await ev("document.querySelector('#t6').textContent");
const p1 = await ev("__cds.till.data.pouch");
if (!SAFE) {
  ok(/^Posa la pochette: .* a casa/.test(lab1) && lab1.includes((+p1).toFixed(2).replace(".", ",")), "etichetta della posa: importo e destinazione", lab1);
  ok(/operai[o]? da pagare/.test(lab1), "etichetta: operai non ancora pagati", lab1);
  ok(!/cassetto/.test(lab1), "etichetta: nessun avviso sul cassetto se resta il fondo", lab1);
  await ev("document.querySelector('#t6').click()"); // posa
  await waitFor("!__cds.till.pouchHeld", W);
  const D1 = JSON.parse(await ev("JSON.stringify(__cds.till.data)"));
  ok(Math.abs(D1.home - D0.home - p1) < 0.01 && D1.pouch === 0, "posa: la pochette va in 'portati a casa'", { prima: D0.home, versati: p1, dopo: D1.home });
  ok(await ev("[...document.querySelectorAll('#till td')].some(t=>t.textContent==='Portati a casa')"), "cassonetto: riga 'Portati a casa'");
  // tutto nella pochette: cassetto vuoto -> avviso
  await ev("__cds.till.quick({m:[1,2,3],paid:false})");
  await ev("__cds.till.openDrawer(__cds.crowd)");
  await ev("document.querySelector('#t5').click()");
  await ev("document.querySelector('#t6').click()");
  await waitFor("__cds.till.pouchHeld", W);
  const lab2 = await ev("document.querySelector('#t6').textContent");
  ok(/cassetto vuoto, domani non potrai dare il resto/.test(lab2), "etichetta: avviso cassetto vuoto", lab2);
  await ev("document.querySelector('#t6').click()");
  ok(await waitFor("!__cds.till.pouchHeld && __cds.till.data.pouch===0", W), "posa anche col cassetto vuoto (informa, non blocca)");
} else {
  ok(lab1 === "Posa la pochette", "Free Style: posa senza versamento (resta la cassaforte)", lab1);
  await ev("document.querySelector('#t6').click()");
  await waitFor("!__cds.till.pouchHeld", W);
  const D1 = JSON.parse(await ev("JSON.stringify(__cds.till.data)"));
  ok(D1.home === D0.home && Math.abs(D1.pouch - p1) < 0.01, "Free Style: posata la pochette, i soldi restano nella pochette", { home: D1.home, pouch: D1.pouch });
}
await ev("__cds.till.close()");

// 5) smontaggio completo (finisce con l'avviso; asm.on resta acceso finche' il camion se ne va: e' cosi' anche prima)
await ev("__cds.menu(true)");
await ev("document.querySelector('#godis').click()");
ok(await waitFor("__cds.asm.on && __cds.asm.mode==='smonta'", W), "smontaggio partito dal menu");
const ph2 = await salta("!A.on || /Smontaggio finito/.test(T())");
ok(/Smontaggio finito/.test(JSON.parse(ph2).t), "smontaggio arrivato in fondo (avviso 'Smontaggio finito')", ph2);

// 6) profilo: impostazioni e cassa dopo un ricaricamento
const home = await ev("__cds.till.data.home");
await ev("document.querySelector('[data-q=media]').click()");
await send("Page.reload");
await waitFor("!!(window.__cds && document.querySelector('#go'))", W);
const pr = JSON.parse(await ev("JSON.stringify({q:[...document.querySelectorAll('[data-q].on')].map(b=>b.dataset.q),home:__cds.till.data.home})"));
ok(pr.q.includes("media") && Math.abs(pr.home - home) < 0.01, "profilo: grafica e 'portati a casa' restano dopo il ricaricamento", pr);
await ev("document.querySelector('[data-q=auto]').click()");

const err = await ev("__cds.log()");
ok(!err, "nessun errore registrato in pagina", (err || "").slice(0, 600));
console.log(`FINE [${ride}] ${R.filter(Boolean).length} ok, ${R.filter((r) => !r).length} no`);
await close();
process.exit(R.every(Boolean) ? 0 : 1);
