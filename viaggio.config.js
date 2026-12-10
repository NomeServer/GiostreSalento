// CONFIGURAZIONE DA PUBBLICARE (questa va online e nello zip).
// Da dove arrivano il codice del viaggio (origine + "viaggio.js") e le mappe (origine + "dati/").
// "" = nessuna origine: il viaggio risulta "non disponibile" gia' dal menu, il piazzale funziona normalmente.
// Per pubblicare anche il viaggio: origine: "https://esempio.github.io/salento-viaggio/" (con la / finale).
// consentite: origini che si possono scegliere anche con ?viaggio=URL sul sito pubblico (in locale va sempre bene).
// La configurazione per giocare in locale NON si scrive qui: sta in viaggio.config.locale.js (vedi l'esempio).
window.VIAGGIO = {
  origine: "",
  consentite: [],
};
