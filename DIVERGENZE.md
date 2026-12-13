# Divergenze volute fra le giostre

Comportamenti che NON sono uguali su tutte e quattro le giostre, di proposito. Prima di "uniformarli", leggere il motivo.

## La pochette (dal 2026-12-12, tappa 1 del sistema piazza)
- **Crazy Dance, Kamikaze, Frysbee**: la pochette si prende dal cassetto (prelievo che lascia il fondo, 195 €), con lei si
  pagano gli operai, e quello che resta va in "Portati a casa" (`till.toHome()`, `D.home`) **quando la posi in cassa**.
  Il bottone lo dice prima: "Posa la pochette: 12,50 € a casa", piu' "cassetto vuoto, domani non potrai dare il resto"
  (o quanto manca al fondo) e "N operai da pagare" (operai senza niente di pagato in questa partita). Informa, non blocca.
- **Free Style**: la pochette si porta alla **cassaforte sul rimorchio** (`F.safe`, freestyle.js; punto "van" in fs_kit.js).
  Posarla in cassa la rimette solo in cassa coi soldi dentro.

Motivo: la BMW, dove le tre giostre portavano la pochette, e' stata tolta col viaggio; non si costruisce un posto nuovo.
Il Free Style ha la cassaforte nel suo modello e portarla li' non e' un passaggio in cui si guida, quindi resta.
(Prima, Kamikaze e Frysbee dicevano "portala alla cassaforte sul rimorchio" ma una cassaforte non l'hanno: andavano alla BMW.)
Codice: main.js `SAFE`/`holdPouch`/`till.posaInfo`, till.js `posaLabel`.
