// Testi del menu per il Kamikaze
import { KZ_CFG } from "./km_config.js";
const tr = (l) => l.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("");
export const KMGUIDE = tr([
  ["1. Gruppo elettrogeno", "nel cassone grigliato in coda, oltre la fine della pedana (0 ti porta lì): pulsante verde AVVIA"],
  ["2. Consenso operatore", "selettore sul quadro in cassa (G). Gli strumenti in alto segnano L1 L2 L3, Hz e gli ampere"],
  [
    "3. Giro di prova",
    "a vuoto: due bottoni rossi, SPINTA A SINISTRA (←) e SPINTA A DESTRA (→), da tenere premuti: spingi da una parte, poi dall'altra ogni volta che il braccio torna indietro, e il pendolo prende slancio finché passa sopra e fa i giri a 360°. Per fermarlo spingi contro il verso in cui va, finché si ferma in basso. Oppure C: il giro lo fa il programma da solo",
  ],
  ["4. Biglietti", "la fila è sulla pedana dei biglietti davanti alla cassa (si sale dal piccolo gradino), allo sportello: F e ti siedi, prendi i soldi e dai i biglietti. I chiama un cassiere"],
  [
    "5. Microfono (E)",
    "«dai ragazzi si inizia»: col biglietto si scende nella serpentina (la passerella abbassata lungo il davanti) e si aspetta; l’operaio apre il cancello in fondo, vicino al gruppo: si sale sulla pedana, chi va davanti torna indietro lungo il davanti, chi va dietro gira in coda",
  ],
  ["6. «Vai, chiudi»", "l’operaio chiude il cancelletto, gli operai chiudono i maniglioni e portano i biglietti alla cassa"],
  ["7. Spia MARCIA", "accesa = puoi partire. Cliccala per sapere cosa manca"],
  ["8. Fine giro", "bracci fermi in basso (spingendo contro); APERTURA MANIGLIONI (Z): la gente scende, va verso la testa (chi è davanti attraversa fra cassa e rialzo dell’attacco) ed esce dagli scalini dietro la cassa, dal cancelletto"],
  ["Operatore e cassiere", "B chiama un operatore al quadro che fa i giri da solo, I chiama il cassiere"],
  ["Montaggio (menu)", "12 passi: " + KZ_CFG.steps.map((t, i) => i + 1 + ". " + t).join(" · ") + ". Segno giallo = dove si lavora; F fai (alcuni lavori: tieni premuto F), N fanno gli operai, B salta il passo"],
  ["Smontaggio (menu)", "gli stessi passi al contrario: alla fine torre coricata, rosone in coda, pannelli nelle rastrelliere, martinetti sdraiati, tacchi nel cassone e nelle gondole"],
]);
export const KMHELP =
  "<h2>Comandi</h2><table>" +
  tr([
    ["W A S D, mouse", "cammina e guarda (Maiusc corri, Spazio salta, Q abbassati)"],
    ["F o clic", "usa quello che guardi, servi il cliente, chiudi o apri i maniglioni"],
    ["1 2 3 4", "cassa, quadro, schermi (Fun-Led / strumenti), console"],
    ["5 6 7 8 9 0", "a bordo, drone, pedana, sotto, pubblico, gruppo"],
    ["G", "consenso operatore"],
    ["← / → (tieni premuto)", "spinta a sinistra / a destra"],
    ["N", "direzione"],
    ["C", "giro automatico (programma)"],
    ["Z", "apertura maniglioni"],
    ["K", "fari LED"],
    ["Backspace", "emergenza"],
    ["E", "microfono (1-8 frasi)"],
    ["I / B", "cassiere / operatore al quadro"],
    ["F2", "operai"],
    ["P [ ]", "musica"],
    [", .", "programma luci"],
    ["T O H L", "orario, torcia, aiuto, pannelli"],
  ]) +
  "</table>";
