/* ===== ELENCO DELLE GIOSTRE =====
   Per aggiungerne una nuova: un'altra voce qui (pronta: true) e un modulo con le stesse funzioni usate dal viaggio:
   - fleet()   mezzi del convoglio: { T (trattore della giostra), T2 (secondo trattore), W (secondo rimorchio), rig (posa del rimorchio), PARK, rigPose, legs, movePark, sync }
   - pack()    giostra chiusa sul camion   · unpack()  giostra montata e pronta
   - start(riprendi, 'monta' | 'smonta', opzioni)   · finishedJ(modo)  chiamata a lavoro finito
   FP = mezza larghezza e mezza profondita' (metri) del posto che serve nel lunapark, col pubblico dalla parte di +z. */
export const RIDES = [
  {
    id: "crazy",
    name: "Crazy Dance",
    ditta: "F.lli Marsico",
    desc: "Piatto inclinato con 4 croci e 16 gondole. Convoglio: Scania blu a 3 assi col rimorchio della giostra e Scania rosso a 2 assi col rimorchio bianco.",
    FP: { hw: 12.8, hd: 15 },
    pronta: true,
    save: "giostreSalento",
  },
  {
    id: "freestyle",
    name: "Free Style",
    ditta: "F.lli Marsico",
    desc: "Braccio a 360 gradi con 4 gondole da 4 posti, 27 metri a testa in giù. Convoglio: Scania nero col rimorchio della giostra, la cassa a carrello attaccata dietro, pedane e scale sotto alle ante.",
    FP: { hw: 12.8, hd: 12.6 },
    pronta: true,
    save: "giostreSalentoFS",
  },
  {
    id: "kamikaze",
    name: "Kamikaze",
    ditta: "F.lli Marsico",
    desc: "Due bracci a pendolo che girano in senso opposto, una gondola da 10 posti per braccio, 23 metri a testa in giù. Rimorchio con la cassa davanti all'attacco, pedane davanti e dietro.",
    FP: { hw: 13.5, hd: 10.5 },
    pronta: true,
    save: "giostreSalentoKZ",
  },
  {
    id: "frysbee",
    name: "Frysbee",
    ditta: "F.lli Marsico",
    desc: "Pendolo con 4 bracci a cavalletto e piatto da 32 posti che gira, dondolio fino a 90 gradi per lato. Rimorchio con stabilizzatori, secondo rimorchio col gruppo elettrogeno, cassa e pedana con la scalinata.",
    FP: { hw: 16, hd: 18 },
    pronta: true,
    save: "giostreSalentoFR",
  },
];
