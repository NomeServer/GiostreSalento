// Testi del menu per il Free Style
const tr = (l) => l.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("");
export const FSGUIDE = tr([
  [
    "1. Gruppo elettrogeno",
    "sul collo d’oca del secondo rimorchio: pulsante verde AVVIA (0 ti porta lì). Si accendono luci e quadro",
  ],
  ["2. Consenso operatore SA3", "selettore a destra sul quadro (G)"],
  ["3. Giro di prova", "a vuoto in automatico: START SB1 (C). Alla fine la giostra è aperta"],
  [
    "4. Biglietti",
    "la gente fa la fila davanti alla cassa: F e ti siedi, il vetro si alza, prendi i soldi e dai i biglietti. I chiama un cassiere",
  ],
  [
    "5. Microfono (E)",
    "«dai ragazzi si inizia», «ci sono altri giri»: quando sono tutti scesi l’operaio apre il cancelletto: la gente sale, dà il biglietto in cima alla scala e si siede",
  ],
  [
    "6. «Vai, chiudi»",
    "l’operaio chiude il cancelletto prima della scala, i due operai chiudono i maniglioni, poi uno scende e ti porge i biglietti dalla finestra della cassa",
  ],
  ["7. Spia MARCIA HL2", "accesa = puoi partire. Cliccala per sapere cosa manca"],
  [
    "8. START SB1 (C)",
    "maniglioni in forma, pedana giù, il braccio dondola e la girella gira con lui, 45° per 5 volte, 90° per 5 volte, 270° per 2 volte, 3 giri a 360°, poi dondola a 90° per 15 secondi con le gondole libere, rallenta da solo finché si ferma, la pedana risale e si aprono i maniglioni. X = STOP SB2",
  ],
  [
    "Manuale (M)",
    "sullo schermo MAN/AUTO: fai chiudere i maniglioni («vai chiudi»), poi START (C): i maniglioni prendono forma e scende la pedana; poi guidi tu con la levetta biella ↑ ↓ (o trascinala) e sganci / reinserisci le vetture col pulsante SGANCIO VETTURE (Y); per finire reinserisci le vetture, ferma il braccio in basso e U: la pedana sale e si aprono i maniglioni",
  ],
  [
    "Girella",
    "selettore DIREZIONE (N) e potenziometro VELOCITÀ (← →): gira solo durante il giro, mentre il braccio si muove, e si raddrizza da sola prima di fermarsi; a 0 non gira",
  ],
  [
    "Operatore e cassiere",
    "B chiama un operatore al quadro che fa i giri da solo, I chiama il cassiere (anche dal cassetto dei soldi)",
  ],
  [
    "Salire sulle ante",
    "F davanti alla scaletta sul telaio rosso: metti l’imbracatura e sali fino alla pedanina in cima. W sali, S scendi, F cambia verso",
  ],
  [
    "Schermo touch",
    "VETT.1-4 inserita/esclusa (chi gira quando si sganciano i freni), ROTAZIONE VETT. ON/OFF (V), RESET ALLARMI (R) dopo un’emergenza",
  ],
  [
    "Luci",
    "levetta FARI LED sotto allo schermo (K) per i 4 fari di ogni lato; schermetto Fun-Led accanto al quadro: programmi e colori (clicca per ingrandirlo, 3 per passare da uno schermo all’altro)",
  ],
  ["Soldi", "cassetto dei soldi: incasso nella pochette, poi paga gli operai (F davanti a loro o F2)"],
]);
export const FSHELP =
  "<h2>Comandi</h2><table>" +
  tr([
    ["W A S D, mouse", "cammina e guarda (Maiusc corri, Spazio salta, Q abbassati)"],
    ["F o clic", "usa quello che guardi, servi il cliente, chiudi o apri i maniglioni"],
    ["1 2 3 4", "cassa, quadro, schermi (Fun-Led / touch), console"],
    ["5 6 7 8 9 0", "a bordo, drone, passerella, sotto, pubblico, gruppo"],
    ["G", "consenso operatore"],
    ["C / X", "START SB1 / STOP SB2"],
    ["U / J", "salita / discesa pedana"],
    ["M", "manuale / automatico"],
    ["↑ ↓", "levetta biella (in manuale)"],
    ["Y", "sgancio / reinserimento vetture (in manuale)"],
    ["N, ← →", "girella: direzione, velocità"],
    ["Z", "apertura maniglioni"],
    ["K", "fari LED"],
    ["V", "rotazione vetture"],
    ["R", "reset allarmi"],
    ["Backspace", "emergenza"],
    ["E", "microfono (1-8 frasi)"],
    ["I / B", "cassiere / operatore al quadro"],
    ["F2", "operai"],
    ["P [ ]", "musica"],
    [", .", "programma luci"],
    ["T O H L", "orario, torcia, aiuto, pannelli"],
  ]) +
  "</table>";
