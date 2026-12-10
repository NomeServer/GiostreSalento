/* ===== KAMIKAZE "CHALLENGER": TUTTE LE MISURE IN UN POSTO =====
   Non ci sono misure reali: sono stime dalle foto e dai disegni, da tarare. Unita' in metri (angoli in radianti).
   Sistema: x lungo il rimorchio (-x = lato cassa / collo d'oca, +x = coda / gruppo), z verso il pubblico (+z), y in alto.
   Origine = asse della torre a terra.
   BRACCI (disegno 66): due bracci separati, uno per lato del corpo centrale (a z = +-testa.armZ), ognuno gira nel suo piano
   lungo il rimorchio; in fondo un attacco a L porta la gondola di fianco al rimorchio (z = +-gondola.offZ). Girano a forbice.
   PEDANE (disegni 64, 65): pedana grande a livello del rimorchio; davanti la serpentina abbassata per tutta la lunghezza;
   davanti alla cassa la pedana dei biglietti (a meta' altezza) col piccolo gradino; la cassa sul suo gradino. */
export const KZ_CFG = {
  // livrea: "2025" lampadine a incandescenza (colonne di bulbi bianchi sui pali) | "2026" retrofit LED (tubi RGB, rosone LED, insegna a pixel)
  livrea: "2026",
  rim: {
    front: -9.0, // muso del collo d'oca (ralla): l'attacco e' lungo quanto serve per portarci sopra la cassa (3 m) in viaggio
    neckEnd: -5.6, // fine del collo d'oca: la parte bassa (-4..+4) e' centrata sul corpo centrale e sulle gondole
    tailS: 9.15, // fine del pianale rialzato: la coda resta dritta fino in fondo
    tail: 9.75, // coda del pianale: le gondole in volo arrivano a 9,65 m dall'asse, restano dentro il rimorchio; da montato si vede una ruota sola
    half: 1.25, // meta' larghezza (2,5 m)
    bedY: 1.0, // piano del pianale (= pedana grande)
    neckY: 1.9, // piano sopra il collo d'oca (rialzo dell'attacco, alto): alla stessa altezza la cassa e la pedana fra rimorchio e cassa
    // basso SOLO sotto il corpo centrale e le gondole: subito dopo le gondole il pianale risale (meta' del rialzo dell'attacco)
    // fino in coda, dove stanno i pezzi della pedana, il gruppo e i rosoni (foto 16, 17, 23, 25)
    riseX: 4.0, // inizio della salita (dopo le gondole e il passaggio in coda)
    riseL: 0.6, // lunghezza della salita
    riseY: 1.3, // piano rialzato in coda (un po' piu' basso)
    axles: [6.2, 7.45, 8.7], // 3 assi: i primi due sotto la pedana, da montato se ne vede uno
    wheelR: 0.45,
    spareX: 1.6, // ruota di scorta sotto il pianale
    jacks: [-8.4, -1.2, 4.0], // stabilizzatori piccoli: 6 martinetti a vite sotto il rimorchio (3 per lato)
    outX: [-4.4, 4.4], // stabilizzatori grandi (foto 31): 4 travi che escono dai lati del rimorchio fino al bordo della pedana
  },
  ped: {
    x0: -9.5, // pedana dalla testa (lato cassa, copre l'attacco lungo)...
    x1: 8.5, // ...fino a vicino al gruppo
    W: 7.2, // larga 7,2 m (z -3,6..+3,6): ai lati del rimorchio le gondole e i camminamenti
    y: 1.0, // pedana grande a livello del rimorchio (disegno 64)
    bayX: 2.5, // campate del telaio (lungo x)
    rowsZ: [1.32, 2.45, 3.57], // correnti longitudinali (per lato, distanza dall'asse; la prima accanto al rimorchio)
    jackR: 0.15, // piattello tondo del martinetto a vite
  },
  pass: {
    entW: 1.0, // serpentina: passerella d'entrata abbassata lungo tutto il davanti
    entY: 0.35,
    retW: 0, // sul retro niente passerella in piu' (disegno 65)
    gateX: 7.85, // in fondo alla serpentina si sale sulla pedana (vicino al gruppo, disegno 65)
    exitZ: -3.0, // scalini d'uscita dietro la cassa (lato retro, in testa)
    tickL: 4.5, // pedana dei biglietti davanti alla cassa (dalla testa della cassa fino alla pedana)
    tickY: 0.55, // disegno 64: a meta' altezza della pedana; davanti il piccolo gradino giu' sulla pedana abbassata (serpentina); si entra dal lato sinistro
    tickZ0: 1.3, // davanti della cassa: da qui lo scalino della cassa e la pedana prima dello scalino (disegno 67)
    frontL: 1.5, // pedana fra rimorchio e cassa, a livello della pedana del rimorchio, per tutta la larghezza
  },
  torre: {
    pivotY: 10.65, // asse dei bracci (gondola appesa: fondo ~15 cm sopra la pedana)
    baseX: 1.3, // sezione alla base (lungo x)
    baseZ: 0.66, // stretta fra le due gondole (che stanno meta' sul rimorchio)
    topX: 0.8, // sezione in cima
    topZ: 0.56,
    hingeX: 0.65, // cerniera alla base, lato gruppo: la torre si corica verso il gruppo, sul sostegno (disegno 65)
    hingeY: 3.35, // piedistallo (piu' alto: da coricata la torre passa sopra il gruppo sul pianale rialzato): da coricata la torre (e i bracci) passa sopra le gondole, il gruppo e il rosone legato in coda
    // niente tiranti da montato: la torre la tiene il pistone idraulico (uno solo, bianco, telescopico: foto 16, 35, 37)
    pistonX: 2.6, // piede del pistone sul pianale
    pistonY: 4.75, // attacco del pistone sulla torre (dalla cerniera): sopra il motore, sotto la scatola dei rinvii (foto 49, 50, 70)
    motorY: 8.0, // motore dei bracci in alto, sotto la testa (foto 35, 36)
    restX: 3.0, // sostegno del corpo centrale in trasporto (a meta' della torre coricata)
  },
  testa: {
    redZ: 0.25, // i due riduttori coassiali affiancati (meta' distanza)
    redR: 0.42,
    armZ: 0.8, // piano di rotazione dei bracci, uno per lato del corpo centrale, staccati dalla torre (foto 74)
    rosR: 1.05,
    gearR: 0.6, // ruota dentata grande sul mozzo di ogni braccio (corona)
    gearN: 50,
    pinR: 0.12, // pignone in cima all'albero che sale dal motore
    pinN: 10,
    gearZ: 0.27, // corona dal lato della torre (dal piano del braccio) // rosone (sul braccio davanti, lato pubblico) e ruota a raggi verde (braccio dietro)
  },
  braccio: {
    L: 7.5, // dal perno al giunto a L
    tail: 4.1, // coda sopra il perno fino all'insegna KAMIKAZE (foto 1, 2)
    wX: 0.62, // larghezza (si vede dal pubblico) alla radice
    wX1: 0.46, // in fondo
    tZ: 0.32, // spessore
  },
  gondola: {
    L: 7.0, // piu' lunga: fra una panchina e l'altra lo spazio per le gambe
    W: 1.5, // meno larga
    V: 0.17, // inclinazione di ogni semi-gondola (boomerang molto aperto)
    nose: 0.8, // muso a punta, lungo: sotto la grata fissa c'e' lo spazio del primo posto
    drop: 1.65, // dal giunto (in alto al centro) al fondo
    offZ: 1.45, // centro della gondola sul bordo del rimorchio: meta' sul rimorchio, meta' sulla pedana (attacco a L: vedi attachGondola)
    lDown: 0.35, // gamba verticale della L
    offX: 0, // spostamento lungo x (nessuno)
    rest: 0, // a riposo appese dritte
    seatX: [0.32, 1.1, 1.88, 2.66], // 4 panchine da 2 posti per semi-gondola, 78 cm fra una e l'altra (gambe)
  },
  rialzi: {
    L: 1.6, // 4 rialzi a cuneo bianco/riga rossa, 2 per gondola, sul camminamento di fuori
    W: 0.45,
    h0: 0.2, // altezza lato interno
    h1: 0.45, // altezza lato estremita'
    dx: 1.7, // distanza dal centro gondola lungo x
    z: 2.6, // distanza dall'asse (subito fuori dalla gondola)
  },
  cassa: { y: 1.96, z: 0 }, // in linea col rimorchio, all'altezza del rialzo dell'attacco: scivola sui binari della sua struttura
  gruppo: { x: 9.17, L: 1.1, W: 2.4, H: 1.45 }, // cassone grigliato sul rimorchio in coda, il lato corto verso il pubblico (le gondole li' passano piu' in alto)
  pali: {
    h: 4.5, // aste come al Crazy Dance: piu' basse, colonna LED larga verso il pubblico, fari verso la giostra
    // niente teste mobili: un faro Fun-Led fisso su ogni palo (4 davanti, 2 dietro); davanti anche la coppietta di fari LED bianchi
    front: [-9.2, -2.8, 2.8, 7.35], // 4 davanti
    rear: [-8.4, 7.35], // 2 dietro: palo coi fari, ma SENZA la colonna di LED (quella solo davanti, verso il pubblico)
  },
  recinto: { h: 1.1, step: 1.25 },
  // passi del montaggio (lo smontaggio li fa al contrario)
  steps: [
    "Stabilizzatori grandi: le 4 travi fuori dai lati del rimorchio, su tacchi e tavole",
    "Stabilizzatori piccoli: 6 martinetti a vite sotto il rimorchio, livella",
    "Cassa: prima la struttura di sostegno, poi la cassa ci scivola sopra",
    "Pedana a livello rimorchio: telaio numerato sui martinetti, fasce e pannelli",
    "Gondole: si spostano leggermente in fuori sui carrellini",
    "Code dei bracci con l'insegna KAMIKAZE e rosone",
    "Si alza il corpo centrale col pistone",
    "Gondole: rientrano sotto gli attacchi e si agganciano",
    "Serpentina, pedana dei biglietti, rialzi a cuneo, scalini d'uscita",
    "Pali luce nelle bussole, prese CEE, fari Fun-Led e fari LED",
    "Recinzione, varchi e cancelli",
    "Cavi sotto la pedana, gruppo e collaudo dalla cassa",
  ],
};
