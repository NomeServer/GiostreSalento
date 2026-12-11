# Scartati

Cose tolte di proposito, con il perché. Prima di rimetterle, leggi qui.

## Drone che gira da solo (2026-12-11)

**Cosa faceva.** In `src/engine/main.js`, nel ramo della visuale drone dell'aggiornamento della telecamera, c'era:

```js
CAM.orbit += dt * (CAM.dragging ? 0 : 0.05);
```

Quando il giocatore non trascinava, la telecamera girava piano da sola attorno alla giostra (0,05 rad/s, un giro ogni ~2 minuti).

**Perché è uscita.** Su richiesta dell'utente il drone deve stare fermo. Gira solo quando il giocatore trascina col mouse o col dito (`pointermove`, `CAM.orbit -= dx * 0.005`). Una telecamera che si muove da sola sposta anche ciò che si sta guardando o toccando.

**Cosa è rimasto.** La stessa rotazione resta solo per la vetrina della schermata iniziale (`demo`, che usa la visuale drone):

```js
if (demo && !CAM.dragging) CAM.orbit += dt * 0.05;
```

Se tocchi le telecamere, non togliere quella condizione `demo` e non rimettere la rotazione per il giocatore.
