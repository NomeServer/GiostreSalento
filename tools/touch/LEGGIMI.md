# Impianto di verifica del touch (mini quadro, drone)

Tracciato in git (di `tools/` è ignorato solo `importa-musica.mjs`). Ogni script apre Edge col gioco da file (`index.html`, con CDP) e lo pilota.
Prima di lanciarli: `node build.mjs` nella radice (gli script provano `game.js`, non `src/`).
Lancio: `node tools/touch/<script> [giostra] [porta]`. Giostre: crazy, freestyle, kamikaze, frysbee.
Per lanciarne più insieme, usa porte diverse.

| Script | Cosa prova |
|---|---|
| `cdp.mjs` | helper comune: apre Edge (vsync spento, file://), `ev`, `send`, `sample` (fps e p99) |
| `aud.mjs` | controllo all'avvio: nessun errore `[mini quadro]`; un comando spostato fuori fa uscire l'errore col nome |
| `hold.mjs` | Crazy: blocco del piatto (sicure aperte), striscia e cerchi, manopola dal mini col messaggio del quadro vero |
| `v4.mjs` | tocco: 30 pixel interni per comando in 4 riquadri + prova del dito (iPad Air, σ 4–10 pt). `WIDE=0` = senza aree allargate |
| `res.mjs` | costo di un render del mini a ogni fotogramma con risoluzioni diverse (stesso preset) |
| `e2e.mjs` | tocchi veri: bottone, leva, manopola, fuori = chiude e mangia, interruttori ripristinati, visuali, misure iPad |
| `perf2.mjs` | fps/p99 chiuso, aperto, chiuso (`?shot=1` spegne la scala automatica) |
| `drone.mjs` | drone fermo 60 s, vetrina iniziale che gira, visuali fisse invariate, trascinamento mouse e dito |
| `menu.mjs` | drone e menu: vetrina all'avvio, menu aperto e chiuso durante una partita (Esc e bottone Menu) |
| `vicini.mjs` | comandi vicini nel mini quadro (iPad Air) e quale viene preso al posto di quale col dito |
| `conferma.mjs` | Crazy: conferma al rilascio sui quattro (Generale, Motori, Alza croci), scorrere, annullare; gli altri scattano al tocco-giù; prova del dito con e senza conferma |
| `sincrono.mjs` | senza ritardo aggiunto: lo stato cambia dentro lo stesso evento pointerdown (i quattro solo al rilascio) |
| `brani.mjs` | I miei brani (menu → Musica): selettore di file, IndexedDB, scarti, play solo al tocco (come iOS), ricarica, file svuotati = "da ricaricare", cancellazione; su PC unione con musica/. Usa 3 file della cartella musica/ locale |

Gli script aprono il gioco con `?dev=1`: senza quel parametro gli agganci `window.__cds` non esistono (sito pubblico).
Le impostazioni del gioco stanno nel profilo, non in `localStorage`: gli script cliccano i bottoni `[data-q]` e `[data-tc]`.

