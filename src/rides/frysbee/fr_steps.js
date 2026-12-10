/* ===== I 21 PASSI DEL MONTAGGIO DEL FRYSBEE (detti dal giostraio) =====
   Ogni passo: nome, lavori [testo, x, z, durata, opzioni] (dove si va col segno giallo, coordinate della giostra) e lo
   stato del modellino a passo finito (le stesse viste M01..M21 dei disegni in Frysbee/ARimorchio).
   frState(K): con K[i] da 0 a 1 per ogni passo, lo stato del modellino da mostrare (null = montato finito). */
const LEG = [
  [-13.05, 6.66],
  [-13.05, -6.66],
  [14.09, 7.14],
  [14.09, -7.14],
];
const FARI = [-8.3, -5.0, -1.7, 1.6, 4.8];
const base = { sx: null, dx: null, ext: 1, tempX: false, disc: false, bolted: true, headOn: true, armRel: 0, discSt: "chiuso", cugni: true, pedana: false, fari: false, gruppo: false, t2: "vicino", cassaAt: "terra", mot: null, signFold: false, headK: 1 };
const M = (o) => ({ s: "montato", asm: { ...base, ...o } });
export const FR_STEPS = [
  {
    // il rimorchio arriva con la motrice attaccata: si stacca la motrice, poi si stabilizza il rimorchio coi piedini
    name: "Si stacca la motrice e si stabilizza il rimorchio",
    mid: { s: "smontato", smo: { mot: "via", t2: "davanti", noCassa: true } },
    st: { s: "smontato", smo: { mot: "via", t2: "davanti", noCassa: true, jacks: true } },
    jobs: [
      ["Stacca la motrice: tubi dell'aria e spina, poi la motrice va via", -9.5, 2.4, 4],
      ["Stabilizza il rimorchio: abbassa i piedini e cugnali (tieni premuto F)", -2.0, 2.4, 4, { hold: true }],
    ],
  },
  { name: "Si scarica la cassa", st: { s: "smontato", smo: { mot: "via", t2: "davanti", noCassa: true, jacks: true } }, jobs: [["Scarica la cassa dal secondo rimorchio, davanti all'attrazione", 7.5, 15.8, 5, { hold: true }]] },
  {
    // prima il lato dx poi il lato sx: si aprono i due stabilizzatori e insieme si allargano i bracci e gli attacchi;
    // poi si abbassano e si cugnano i pali; alla fine si mette a livello
    name: "Stabilizzatori aperti e cugnati",
    st: M({ sx: 2.2, dx: 0, bolted: false, headOn: false, headK: 0, cugni: false, t2: "davanti" }),
    stab: true,
    jobs: [
      ["Lato dx: apri i due stabilizzatori, si allargano coi bracci e gli attacchi (tieni premuto F)", 8.6, 6.4, 7, { hold: true }],
      ["Lato dx: abbassa i pali e cugnali coi legni (tieni premuto F)", 7.6, 5.6, 4, { hold: true }],
      ["Lato sx: apri i due stabilizzatori, si allargano coi bracci e gli attacchi (tieni premuto F)", -8.6, 6.4, 7, { hold: true }],
      ["Lato sx: abbassa i pali e cugnali coi legni (tieni premuto F)", -7.6, 5.6, 4, { hold: true }],
      ["Metti a livello coi cugni (frecce)", 0, 6.2, 3, { level: true }],
    ],
  },
  { name: "Si avvicina il secondo rimorchio", st: M({ sx: 2.2, dx: 0, bolted: false, headOn: false, headK: 0, cugni: false }), jobs: [["Avvicina il secondo rimorchio coi sedili e la pedana", -1.5, 16.2, 4]] },
  {
    // prima di alzare il lato sx il motore si attacca e si bullona ai due bracci sx
    name: "Motore bullonato ai bracci sx",
    st: M({ sx: 2.2, dx: 0, bolted: false, cugni: false, signFold: true }),
    jobs: [
      ["Attacca il corpo motore coi rosoni e la scritta FRYSBEE ai bracci sx", 8.4, 2.2, 5, { hold: true }],
      ["Bullona il motore al braccio sx davanti", 6.3, 2.0, 4, { hold: true }],
      ["Bullona il motore al braccio sx dietro", 6.3, -2.0, 4, { hold: true }],
    ],
  },
  { name: "X di montaggio sui bracci dx", st: M({ sx: 2.2, dx: 0, tempX: true, bolted: false, cugni: false, signFold: true }), jobs: [["Fai la X di montaggio alle cime dei bracci dx", 11.5, 3.2, 4]] },
  { name: "Bracci dx su a 85 gradi", st: M({ sx: 2.2, dx: 85, tempX: true, bolted: false, cugni: false, signFold: true }), jobs: [["Alza i bracci dx coi pistoni fino a 85 gradi", 11.5, 3.2, 6, { hold: true }]] },
  { name: "Lato sx in posizione", st: M({ dx: 85, tempX: true, bolted: false, cugni: false, signFold: true }), jobs: [["Alza il lato sx fino in posizione", -10.5, 3.2, 6, { hold: true }]] },
  { name: "Lato dx in posizione", st: M({ tempX: true, bolted: false, cugni: false, signFold: true }), jobs: [["Abbassa il lato dx fino al corpo motore", 11.5, 3.2, 5, { hold: true }]] },
  {
    // si sale coi piedi sulle scale dei bracci dx fino in cima e si bullona il motore al lato dx
    name: "Bullonatura del motore al lato dx",
    st: M({ tempX: true, cugni: false }),
    jobs: [
      ["Sali sulla scala del braccio dx davanti e bullona il motore", 3.8, 2.4, 6, { hold: true, y: 12 }],
      ["Sali sulla scala del braccio dx dietro e bullona il motore", 3.8, -2.4, 6, { hold: true, y: 12 }],
    ],
  },
  { name: "Si smonta la X dx", st: M({ cugni: false }), jobs: [["Smonta la X di montaggio dai bracci dx", 11.5, 3.2, 4]] },
  { name: "Bracci cugnati a terra", st: M({}), jobs: LEG.map(([x, z]) => ["Cugna il piede del braccio a terra", x + (x > 0 ? 1.2 : -1.2), z, 3]) },
  { name: "Braccio centrale in posizione", st: M({ armRel: 1 }), jobs: [["Con la carrucola sulla X sx accompagna giù il braccio centrale fino a piombo (tieni premuto F)", -6.6, 2.0, 8, { hold: true }]] },
  { name: "Si allarga la gondola", st: M({ armRel: 1, discSt: "aperto" }), jobs: [["Allarga la struttura della gondola sui sostegni", 0, 5.4, 6, { hold: true }]] },
  { name: "Primi 4 gruppi di sedili", st: M({ armRel: 1, discSt: "sedili4" }), jobs: [["Monta i primi 4 gruppi di sedili", 0, 5.4, 5], ["Monta gli altri 4 gruppi di sedili", 0, 5.4, 5]] },
  { name: "Si attacca la gondola", st: M({ disc: true, armRel: null, discSt: null }), jobs: [["Attacca il braccio alla gondola (quadrato bullonato dietro il vano motore)", 0, 5.4, 6, { hold: true }]] },
  {
    name: "Si monta la pedana",
    st: M({ disc: true, armRel: null, discSt: null, pedana: true }),
    jobs: [
      ["Pianerottolo e scalinata al piatto", 0, 11.0, 5],
      ["Pedana di mezzo: entrata a sinistra, uscita fino dietro la cassa", -4.0, 11.6, 5],
      ["Pedana davanti coi gradini dell'entrata", 4.0, 11.6, 5],
    ],
  },
  { name: "Cassa in posizione", st: M({ disc: true, armRel: null, discSt: null, pedana: true, t2: "retro", cassaAt: "finale" }), jobs: [["Porta la cassa al suo posto, dietro la pedana d'uscita, con la sua scala", 9.0, 14.6, 5, { hold: true }]] },
  { name: "Si montano i fari", st: M({ disc: true, armRel: null, discSt: null, pedana: true, t2: "retro", cassaAt: "finale", fari: true }), jobs: [...FARI.map((x) => ["Monta l'asta coi 2 fari LED e il faro FunLED", x, 11.7, 2.5])] },
  {
    name: "Gruppo a terra e filo al PLC",
    st: M({ disc: true, armRel: null, discSt: null, pedana: true, t2: "retro", cassaAt: "finale", fari: true, gruppo: true }),
    jobs: [
      ["Pianta la puntazza della messa a terra del gruppo", 8.6, -14.6, 4, { hold: true }],
      ["Stendi il filo dal gruppo al quadro PLC in coda", 10.6, -8.5, 4],
    ],
  },
  { name: "Collaudo", st: null, jobs: [["Collaudo: tutto chiuso, si prova dalla cassa col programma automatico", 13.2, 9.2, 3]] },
];
const PACKED = { s: "smontato", smo: { mot: "attaccata", t2: null, noCassa: true } };
// le alzate (gradi) fra un numero e la posizione finale (null) si passano come {a, b, k}: il modello le mescola
const lerpState = (a, b, k, n = 1) => {
  if (!b) b = { s: "montato", asm: {} }; // finale
  if (a.s !== b.s) {
    if (k < 0.5) return a;
    const kk = (k - 0.5) * 2;
    return { s: b.s, asm: { ...b.asm, stab: kk, xo: kk } };
  }
  if (a.s === "smontato") return k < 0.5 ? a : b;
  const out = {},
    keys = new Set([...Object.keys(a.asm), ...Object.keys(b.asm)]);
  for (const q of keys) {
    const p = a.asm[q],
      c = b.asm[q];
    if (typeof p === "number" && typeof c === "number") out[q] = p + (c - p) * k;
    else if ((q === "sx" || q === "dx") && (typeof p === "number" || typeof c === "number")) out[q] = { a: p ?? null, b: c ?? null, k };
    else out[q] = k >= (n > 1 ? 1 / n : 0.5) ? c : p; // cio' che si monta compare finito il primo lavoro del passo
  }
  return { s: "montato", asm: out };
};
// stato del modellino per i passi K (quantizzato: il modellino si ricostruisce solo a scatti di un terzo)
export function frState(K) {
  if (!K) return null;
  const i = K.findIndex((v) => v < 0.999);
  if (i < 0) return null;
  const prev = i === 0 ? PACKED : FR_STEPS[i - 1].st,
    cur = FR_STEPS[i].st,
    S = FR_STEPS[i];
  if (S.mid) return K[i] >= 0.5 - 1e-6 ? S.mid : prev;
  if (FR_STEPS[i].stab) {
    // stabilizzatori: prima i due dx (indici 1 e 3 nell'ordine dei bracci), poi i due sx (0 e 2); fluido, senza scatti
    const n = S.jobs.length,
      v = clamp01(K[i]) * n;
    if (v <= 0) return prev;
    const dO = clamp01(v),
      dP = clamp01(v - 1),
      sO = clamp01(v - 2),
      sP = clamp01(v - 3);
    return { s: "montato", asm: { ...cur.asm, stab: [sO, dO, sO, dO], posts: [sP, dP, sP, dP] } };
  }
  const k = clamp01(K[i]);
  if (k <= 0) return prev;
  return lerpState(prev, cur, k, S.jobs.length);
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
