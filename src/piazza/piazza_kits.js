/* ===== I COMPAGNI NELLA PIAZZA DEL GIOCO =====
   La piantina (piazzale.js disponi) assegna le piazzole a tutte e quattro: la mia sta all'origine, i compagni
   (company.js setComp, tetto MAX_COMP) compaiono GIA' MONTATI nella loro piazzola, senza animazione degli operai, e
   girano da soli con luci, gente (complife.js) e musica. Solo la mia giostra si monta davvero.
   Il kit di un compagno e' quello vero (companion_kit.js, lo stesso del viaggio: il suo codice di montaggio non si tocca).
   Solo in partita da solo: in partita a due niente compagni (decisione: la giostra dell'altro occupa una piazzola);
   e nel viaggio i compagni sono quelli del viaggio. Nascosti = staccati dalla scena, mai visible = false. */
import * as THREE from "three";
import { COMP, setComp } from "./company.js";
import { disponi, okGuida, LOTTO, CORSIA, registraGente } from "./piazzale.js";
import { buildCompanionKit } from "./companion_kit.js";
import { loadRides, rideDef } from "../engine/ridedef.js";
import { RIDES } from "../engine/rides.js";
import { buildLife } from "../engine/complife.js";

export async function buildPiazza({ myId, scene, env, camera, log = () => {} }) {
  const PZ = { kits: {}, items: [], fuori: [], on: false, life: null, root: new THREE.Group(), gruppi: {}, FP: null, fase: "chiusa", apre: [] };
  PZ.root.name = "compagni";
  setComp(myId);
  // i quadratini delle giostre sono le impronte FP di rides.js, come nella piantina del viaggio; cantiere e folla
  // misurati si aggiungono dove ci sono (piazzale_dati.js), se mancano vale solo il quadratino
  const ids = COMP.map((c) => c.id.slice(2));
  const FP = Object.fromEntries(RIDES.filter((r) => r.FP).map((r) => [r.id, { hw: r.FP.hw, hd: r.FP.hd }]));
  PZ.FP = FP;
  // dove cammina la gente di ogni giostra degli altri (per il "c'e' posto?": non deve passare sotto le altre giostre)
  await loadRides(ids);
  for (const id of ids) {
    const def = rideDef(id);
    if (def && def.life) registraGente(id, def.life());
  }
  const d = disponi(myId, ids, FP);
  PZ.items = d.items;
  PZ.fuori = d.fuori;
  if (d.fuori.length) log("piazzale: non ci stanno " + d.fuori.join(", "));
  PZ.okGuida = okGuida(d.items);
  PZ.okLotto = okGuida([]); // partita a due: solo i bordi del piazzale
  PZ.piazzale = { lotto: LOTTO, corsia: CORSIA };
  const dentro = d.items.slice(1).filter((o) => !d.fuori.includes(o.k));
  await loadRides(dentro.map((o) => o.k));
  const prima = new Set(scene.children);
  for (const o of dentro) {
    const c = COMP.find((q) => q.id === "c_" + o.k);
    const k = buildCompanionKit(o.k, scene, env);
    k.id = c.id;
    k.camera = camera;
    k.libOK = () => false;
    const g = (PZ.gruppi[o.k] = new THREE.Group());
    g.name = "piazzola " + o.k;
    g.position.set(o.x, 0, o.z);
    g.rotation.y = -o.th; // convenzione della riunione: davanti = (-sin th, cos th)
    PZ.root.add(g);
    k.attach(g);
    // gia' montata: come chi e' arrivato prima di me (niente operai che montano)
    k.setProg(0);
    k.update(0.016, 0, false, true);
    k.setProg(1);
    k.update(0.016, 0, false, true);
    k.kind0 = o.k;
    k.aperta = false; // si apre la sera, una alla volta (PZ.apri)
    PZ.kits[k.id] = k;
  }
  // tutto quello che i kit hanno messo direttamente nella scena (luci, effetti...) passa sotto la radice dei compagni:
  // cosi' staccarli e' staccare una cosa sola
  for (const o of [...scene.children]) if (!prima.has(o) && o !== PZ.root) PZ.root.add(o);
  PZ.life = buildLife(PZ.root); // la loro gente: anche lei sotto la radice
  const me = new THREE.Vector3();
  // vis: true = in scena (partita da solo, niente viaggio); false = staccati dalla scena
  PZ.show = (v) => {
    if (v === PZ.on) return;
    PZ.on = v;
    if (v) scene.add(PZ.root);
    else scene.remove(PZ.root);
  };
  /* La giornata della piazza (main.js):
     - di mattina la RIUNIONE (riunione_ui.js) decide i posti: PZ.metti(items) sposta le piazzole;
     - PZ.monta(): i compagni tornano chiusi sul rimorchio e montano coi loro operai insieme a me (PZ.update con il mio
       avanzamento: finiscono un poco prima di me);
     - finito il mio montaggio si fa sera e PZ.apri() apre le giostre UNA ALLA VOLTA (una ogni "passo" secondi), cosi'
       luci, gente e musica non arrivano tutte nello stesso fotogramma (scatti). */
  PZ.metti = (items) => {
    PZ.items = items;
    for (const o of items.slice(1)) {
      const g = PZ.gruppi[o.k];
      if (!g) continue;
      g.position.set(o.x, 0, o.z);
      g.rotation.y = -o.th;
      g.updateMatrixWorld(true);
    }
    PZ.okGuida = okGuida(items);
  };
  PZ.monta = () => {
    PZ.fase = "monta";
    PZ.apre = [];
    for (const k of Object.values(PZ.kits)) {
      k.aperta = false;
      k.setProg(0);
      k.pr = 0;
    }
  };
  PZ.montate = () => {
    // si torna indietro dalla riunione (annullata) o si salta il montaggio: tutte montate, chiuse
    PZ.fase = "chiusa";
    for (const k of Object.values(PZ.kits)) k.setProg(1);
  };
  PZ.apri = (passo = 20) => {
    PZ.fase = "sera";
    for (const k of Object.values(PZ.kits)) k.setProg(1);
    const chiuse = Object.values(PZ.kits).filter((k) => !k.aperta);
    PZ.apre = chiuse.map((k, i) => ({ k, t: 4 + i * passo }));
  };
  PZ.chiudi = () => {
    PZ.fase = "chiusa";
    PZ.apre = [];
    for (const k of Object.values(PZ.kits)) k.aperta = false;
  };
  PZ.update = (dt, time, night, mePos, mioProg = null) => {
    if (!PZ.on) return;
    const ks = Object.values(PZ.kits);
    if (PZ.fase === "monta" && mioProg !== null) {
      const p = Math.min(1, mioProg * 1.12);
      for (const k of ks) if (p > k.pr + 0.004 || p >= 1) k.setProg((k.pr = p));
    }
    for (const q of PZ.apre) if (!q.k.aperta && (q.t -= dt) <= 0) q.k.aperta = true;
    PZ.apre = PZ.apre.filter((q) => !q.k.aperta);
    for (const k of ks) k.update(dt, time, night, k.aperta);
    if (mePos) me.copy(mePos);
    const montate = ks.filter((k) => k.st === "mounted"),
      lavoro = ks.filter((k) => k.st === "monta" || k.st === "smonta");
    PZ.life.update(dt, time, montate, { open: true, night, flow: 1, me: mePos ? me : null, shut: (k) => !k.aperta }, lavoro);
  };
  return PZ;
}
