// CONFIGURAZIONE LOCALE, viaggio e multigiocatore (non si pubblica: e' in .gitignore, fuori dallo zip, e index.html la carica solo in locale).
// Per ricrearla: copia viaggio.config.locale.esempio.js in viaggio.config.locale.js.
// Sovrascrive l'origine di viaggio.config.js con la cartella esterna Viaggio\ (accanto a SalentoSimulator\):
//  - aperto da file (AVVIA GIOSTRE SALENTO.bat): la cartella direttamente;
//  - da server.mjs (anche l'iPad sulla rete di casa): server.mjs la serve sotto /viaggio/.
window.VIAGGIO.origine = location.protocol === "file:" ? "../Viaggio/" : "/viaggio/";
// Multigiocatore aperto da file: la stanza e' quella di server.mjs su localhost (npm run dev).
// (Quando il gioco arriva da server.mjs e' il server stesso a dichiarare MULTI.server = "auto".)
if (location.protocol === "file:") window.MULTI.server = "auto";
