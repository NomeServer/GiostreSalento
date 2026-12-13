# Misure e verifiche del sistema piazza

Gli script aprono Edge col gioco da file (`index.html?dev=1`, via `../touch/cdp.mjs`). Prima: `node build.mjs` nella radice.
Finestra 1280x800 (canvas 1256x708), grafica Alta, `?shot=1` (niente scala automatica), vsync spento.
I valori assoluti si confrontano solo fra misure con la stessa finestra.

| Script | Cosa fa |
|---|---|
| `mis.mjs` | helper: `misura(ev, sec)` = fps, p99, draw call e triangoli MEDI per fotogramma sommando tutte le passate (ombre, riflessi, post); `profilo(send, sec)` = funzioni piu' pesanti |
| `piaz.mjs` | piazzale, giostra montata, drone fermo: giorno e notte, con gli slot di luce accesi |
| `quattro.mjs` | quattro attrazioni montate nel viaggio (da `__cds.travel`), con e senza mondo e compagni |
| `verif.mjs` | il piazzale fa ancora tutto: menu senza viaggio, montaggio, apertura, giro dal quadro, pochette, smontaggio, profilo. Ogni passo aspetta una condizione, non un tempo |
| `quattro_piazzale.mjs` | (stati e/f: uniti, e col guscio d'ombra; DETTAGLIO=1 passate e CPU, RESTO=1 chi fa ancora ombra da se') tappa 2: quattro attrazioni nel PIAZZALE, stati a-d (sola / +3 montati / +3 visible=false / +3 staccati) con le matrici per fotogramma; i compagni li costruisce `kit_prova.js` (companion_kit vero, motore da `window.GS.mod`) |
| `kit_prova.js` | pacchetto solo per le misure, non entra nel gioco |
| `guscio.mjs` | UNA giostra compagna montata: gira? luci? quante parti si muovono, e stima dei disegni col guscio unito per materiale (niente viene unito davvero) |
| `kit_build.mjs` | helper: compila `kit_prova.js` col motore da `window.GS.mod` |
| `frysbee_guscio.mjs` | Frysbee compagno accanto al mio Crazy: solo mia / in montaggio / montato com'e' oggi / congelato + guscio unito; prove del cane da guardia; foto prima/dopo in `foto/` (non nel repo) |
| `specchiati.mjs` | pezzi specchiati (scala negativa propria, genitore, istanze) e foto ferme con telecamera fissata: unione e senza unione |
| `passate.mjs` | draw call e triangoli PER PASSATA (telecamera -> schermo / ombra di quale luce / texture) con ridisegni al secondo: `frysbee` prima/dopo il guscio, `mini` quadro chiuso/aperto |
| `guscio_compagno.mjs` | un compagno (freestyle/kamikaze/frysbee) prima/dopo il guscio, poi a giostra ferma i pezzi specchiati: foto guscio acceso/sciolto/evidenziati |
| `pngdiff.mjs` | confronto pixel per pixel di due foto PNG, senza librerie (media, pixel diversi, foto della differenza) |
| `ombre_foto.mjs` | tre compagni fermi: foto delle ombre col guscio d'ombra sciolto/acceso, controprova senza ombra (faretto del Crazy prestato), cane da guardia sul guscio d'ombra |
| `faretti.mjs` | quali faretti hanno il posto d'ombra e di chi sono, coi tre compagni montati |
| `ombre_portata.mjs` | portata utile delle ombre dei faretti: per vista, disegni nello stesso istante a portata intera e per soglia, confronto pixel per pixel |
| `ritaglio.mjs` | ritaglio affiancato e ingrandito di piu' foto PNG |
| `piazzale_dim.mjs` | quanto deve essere grande il piazzale: impronte di rides.js + disposizione della riunione su terreno senza bordi, per ognuna delle quattro come "mia" (`stretta`: anelli di 1 m) |
