// Testi del menu per il Frysbee F.lli Marsico
import { FR_STEPS } from "./fr_steps.js";
const tr = (l) => l.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("");
export const FRGUIDE = tr([
  ["1. Gruppo elettrogeno", "sul secondo rimorchio dietro all'attrazione (0 ti porta lì): pulsante verde AVVIA"],
  ["2. Consenso operatore", "selettore sul quadro in cassa (G). Gli strumenti in alto segnano L1 L2 L3, Hz e gli ampere"],
  [
    "3. Giro di prova",
    "C = programma automatico (lo stesso del collaudo): consenso, il dondolio cresce regolare fino a 90° per lato (180 in tutto), a metà giro cala e riprende fino a 180, poi si ferma man mano. A mano: la LEVETTA come al Free Style, avanti (↑) spinge a ogni ritorno, indietro (↓ o X) frena; DIREZIONE (N)",
  ],
  ["4. Biglietti", "la fila è sulla pedana dei biglietti allo sportello della cassa (si sale dai due gradini): F e ti siedi, prendi i soldi e dai i biglietti. I chiama un cassiere"],
  [
    "5. Microfono (E)",
    "«dai ragazzi si inizia»: col biglietto si sale dai gradini della pedana davanti, si va a sinistra fino in fondo, si torna sulla pedana di mezzo verso il centro e si aspetta; l'operaio apre il cancelletto in cima alla scalinata, prende i biglietti sul pianerottolo e si sale sul piatto",
  ],
  ["6. «Vai, chiudi»", "l'operaio chiude il cancelletto e i maniglioni dei gruppi di sedili, poi porta i biglietti alla cassa (sotto il finestrone)"],
  ["7. Spia MARCIA", "accesa = puoi partire. Cliccala per sapere cosa manca"],
  ["8. Fine giro", "piatto fermo con l'entrata davanti al pianerottolo; APERTURA MANIGLIONI (Z): la gente scende per la corsia destra della scalinata ed esce dietro la cassa"],
  ["Operatore e cassiere", "B chiama un operatore al quadro che fa i giri da solo, I chiama il cassiere"],
  ["Montaggio (menu)", "21 passi: " + FR_STEPS.map((s, i) => i + 1 + ". " + s.name).join(" · ") + ". Segno giallo = dove si lavora; F fai (alcuni lavori: tieni premuto F), N fanno gli operai, B salta il passo"],
  ["Smontaggio (menu)", "gli stessi passi al contrario"],
]);
export const FRHELP =
  "<h2>Comandi</h2><table>" +
  tr([
    ["W A S D, mouse", "cammina e guarda (Maiusc corri, Spazio salta, Q abbassati)"],
    ["F o clic", "usa quello che guardi, servi il cliente, chiudi o apri i maniglioni"],
    ["1 2 3 4", "cassa, quadro, schermi (Fun-Led / strumenti), console"],
    ["5 6 7 8 9 0", "a bordo, drone, pedana, sotto, pubblico, gruppo"],
    ["G", "consenso operatore"],
    ["↑ / ↓", "levetta avanti (spinge) / indietro (frena)"],
    ["N", "direzione"],
    ["X (tieni premuto)", "levetta indietro: freno"],
    ["C", "programma automatico"],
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
