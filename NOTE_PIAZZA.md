# Sistema piazza — note

## Tappa 1 (2026-12-12): moduli salvati, viaggio scollegato

### Cosa e' stato spostato (in `src/piazza/`)
Copie da `Viaggio/src/`: cambiati SOLO gli import (`"motore/x.js"` -> `"../engine/x.js"`). Gli originali in Viaggio\ restano
dove sono, intatti (repo Viaggio senza modifiche). Per ora nessun file del gioco li importa: si collegano nella tappa 2.
Compilano da soli (esbuild, controllato).

| File | Cosa fa davvero |
|---|---|
| `companion_kit.js` | le giostre dei compagni vere sullo spiazzo: stesso modello e stesso montaggio/smontaggio della giostra giocabile (operai automatici), giri da sole con luci, gente e musica. **Congela gia' i camion parcheggiati con freeze.js** (`freezePacked(wrap, [T, T2, W, rig2])`, `watchPacked`, `meltPacked`): e' il meccanismo che servira' ai carri parcheggiati della tappa 2. |
| `kitcassa.js` | la cassa delle giostre dei compagni usabile: quadro (al primo comando passa a mano, torna in automatico dopo 25 s fuori), console con la sua musica, schermi touch, multimetro, prezzo. Non tocca soldi e biglietti dell'altro. |
| `company.js` | la compagnia: chi sono i compagni (fratello, cugino, zio, colori, voce), `setComp` (chi viene con te), le battute della riunione, `buildCompTruck` (camion col furgone del convoglio). NON c'e' nessun "livello aziendale", in nessun file. |
| `riunione.js` | NUOVO, estratto da `Viaggio/src/mapui.js` (righe 653-733): solo la geometria della riunione dei giostrai (sovrapposizione, distanze, spazio davanti, proposta di partenza). Il controllo "qui c'e' posto?" lo passa chi chiama (`spazio.ok(o, largo)`): niente world.js, niente tasselli. Provato contro l'originale su 15.000 disposizioni casuali: risultati identici bit per bit. `findSlots`, la mappa e il pannello restano nel viaggio. |

**Non spostato: il contenitore di `fair.js`** (deciso: non si sposta e non si adatta; nella piazza le giostre sono
tutte vere e il lavoro lo fa `companion_kit.js`; se nella tappa 2 manca qualcosa, si dice allora). La sua interfaccia
presuppone le finte giostre:
- `F.add`: se la giostra non ha un kit costruisce la finta (`K[k].mk`); ha anche due vie vecchie, `F.compFS` (Free Style del
  fratello, `rideDef("freestyle").api.buildCompanionFS`) e `F.compCD` (non assegnato da nessuno: morto);
- `F.build`: per le finte fa comparire i figli uno alla volta (animazione di montaggio finta);
- `F.update`: chiama l'animazione delle finte (`i.up`) e fa lampeggiare le loro lampadine (`bulbs`);
- `F.clear`: libera geometrie e materiali delle finte (`disposeRoots`).
La parte che serve alle giostre vere e' piccola (aggancio al gruppo, `setProg`, `update` con aperto/chiuso per giostra, `detach`).

### Distanze della riunione: DA RIFARE nella tappa 2
In `riunione.js` le distanze sono DATI copiati dal viaggio, non riviste: 1 m per parte fra due attrazioni, 3 m per parte
per il Tagada' (il commento originale diceva "4 m (lato cassa)", il codice 3 per parte), spazio davanti 18 x 16 m a 24 m.
**Quel commento non corrisponde al codice**: quando si rifa' la tabella delle distanze per le quattro giostre vere,
ricavarla dai modelli e dalle misure, NON dai commenti di quel modulo. Il Tagada' qui non esiste. Serve la tabella per le quattro giostre vere: impronta di **Crazy Dance, Free Style, Frysbee e
Kamikaze ricavata dai modelli** (oggi `rides.js` ha solo `FP.hw/hd`, da verificare sui modelli) e le distanze di ognuna.

### freeze.js NON e' codice del viaggio
Il congelamento delle matrici e' nato per il convoglio, ma quattro attrazioni parcheggiate e poi montate sullo stesso
spiazzo sono lo stesso problema di conteggio oggetti che freeze.js risolve. Resta nel motore (`src/engine/freeze.js`),
istanza UNICA: `companion_kit.js` ora lo importa direttamente dal motore (prima `viaggio_pkg.js` doveva controllare che il
pacchetto non ne avesse una copia). Nella tappa 2 va applicato ai carri parcheggiati.

### Cosa e' stato scollegato
- Menu: tolti "Nuovo viaggio dal deposito" e "Riprendi il viaggio", la frase sul convoglio nell'introduzione e la riga F1
  dell'aiuto; niente piu' controllo anticipato delle mappe all'apertura del menu.
- `travel()` resta raggiungibile SOLO dai percorsi del gioco in due (main.js: `ownStart`, `follow("viaggio")`, `swapGo`,
  "Cambia attrazione (viaggio)"). multi.js non toccato: il multigiocatore e' fuori da questa tappa. **Da decidere**: oggi
  il gioco in due con la propria giostra passa ancora dal viaggio (deposito, convoglio, BMW).
- `viaggio_load.js`, il parametro `?viaggio=` e la sua lista bianca: non toccati.
- `build.mjs` compila ancora `../Viaggio/viaggio.js` (serve al gioco in due finche' non si decide).
- BMW: tolta quella parcheggiata dietro alla giostra (main.js `myCarStep`). La pochette su Crazy Dance, Kamikaze e Frysbee
  va in "portati a casa" quando la posi (vedi DIVERGENZE.md). `companion_kit.js` parcheggia ancora una BMW per ogni
  compagno (`buildParkedCar`): da togliere quando si collega nella tappa 2.
- Piazzale: tolti i pannelli AUTOSCONTRO, TIRO A SEGNO, ZUCCHERO FILATO, PESCA e tre blocchi neri. Resta LUNA PARK col suo
  blocco dietro (e' il supporto dell'insegna). Ruota, catenarie e lampioni erano gia' stati tolti prima.
- Rinomina "piazza": nessun testo da rinominare: i testi visibili del viaggio sono stati tolti col menu. Restano, solo nei
  percorsi del viaggio/gioco in due: i toast "Nel viaggio il montaggio si fa tutto..." (asm delle 4 giostre), i testi di
  multi.js, e le descrizioni in `rides.js` ("Convoglio: Scania blu..."), che si vedono nel menu.

### Orfani (non toccati, si decide dopo)
- `vehicles.js`: `buildTractor`, `WB` — orfani gia' prima di questa tappa. Il resto (drive, follow, pose, trailerAt,
  rimorchio bianco) serve al montaggio.
- `fleet.js`: `buildCab`, `carGeo` — senza utenti nel gioco (li usa solo il codice in Viaggio\).

### Misure (Edge, finestra 1280x800, canvas 1256x708, grafica Alta, ?shot=1, vsync spento; media per fotogramma di
draw call e triangoli su TUTTE le passate: ombre, riflessi, post)
Piazzale, Crazy Dance montato, drone fermo nello stesso punto, 20 s:

| | draw call | triangoli | fps | p99 ms |
|---|---|---|---|---|
| prima, giorno | 909 | 2.839.772 | 141,6 | 10,1 |
| dopo, giorno | 813 | 2.825.211 | 151,2 | 9,6 |
| prima, notte | 909 | 2.836.730 | 141,3 | 10,2 |
| dopo, notte | 813 | 2.827.032 | 151,1 | 9,6 |

fps prima/dopo vengono da due sessioni diverse del browser: la differenza di fps va presa con cautela, quella dei draw
call no (stessa vista, numero esatto).

Slot delle luci personalizzate (NL=13, NF=14) occupati da ruota e archi nel piazzale: **0**, prima e dopo. Erano gia' liberi:
NF 10-11 (lampioni, tolti), NF 12-13 (pali delle catenarie: nel piazzale spenti, accesi solo nelle piazze del viaggio).
Accesi nel piazzale (Crazy, notte): NL 0,1,2,3,6,7,8,9,10,11,12 (colonne, sfera, gradini, cassa), NF 1,2,4,5,6,8,9 (fari
della giostra). Liberi per la tappa 3: NF 10, 11, 12, 13 (nessuno li scrive nel piazzale). NL 4, 5 e NF 0, 3, 7 erano spenti nel momento della misura ma appartengono alla giostra (colonne/fari): non contarli come liberi senza verificarlo.

### LA MISURA CHE SERVE ALLA TAPPA 2: quattro attrazioni montate sullo stesso spiazzo
Fatta nel viaggio PRIMA di scollegarlo (San Cesario di Lecce, "Area libera in Via Pozzelle"): io Crazy Dance + Free
Style, Kamikaze, Frysbee dei compagni, tutte montate, piazza aperta, giorno. Stessa finestra (canvas 1256x708).

| vista | draw call | triangoli | fps | p99 ms |
|---|---|---|---|---|
| a piedi (io) | 6.757 | 4.767.336 | 23,1 | 50,1 |
| drone | 7.710 | 3.895.882 | 20,8 | 64,5 |
| drone, notte | 7.699 | 3.763.218 | 20,8 | 63,4 |
| drone, senza il mondo del Salento | 7.380 | 3.664.992 | 21,3 | 62,3 |
| drone, senza mondo e senza i 3 compagni (solo la mia) | 983 | 2.335.101 | 76,3 | 16,6 |

Cosa dice: il mondo del Salento pesa poco (~330 draw call). Le tre giostre dei compagni pesano ~6.400 draw call
(~2.100 l'una, contro ~900 la mia nel piazzale) e fanno passare da 76 a 21 fps. Da montate NON sono congelate (`fz` vuoto) e
non passano per merge.js come la giostra giocabile. Anche nascoste (ultima riga) costano: 76 fps contro 141-151 del
piazzale, quindi c'e' anche un costo CPU del loro aggiornamento. E' il primo bersaglio della tappa 2 prima di decidere
quanto puo' essere grande il piazzale. Script in `tools/piazza/` (`quattro.mjs`, `piaz.mjs`, `mis.mjs`, verifica `verif.mjs`; vedi il LEGGIMI li').

## Tappa 2: rendere sostenibili quattro giostre (la piantina dopo)

### REGOLA DI PROGETTO: nascosto = staccato dalla scena, MAI visible=false
Vale per i carri parcheggiati, per la piantina e per qualunque cosa si nasconda. Un oggetto con `visible=false` non
si disegna, ma three.js ne ricalcola comunque le matrici a ogni fotogramma (updateMatrixWorld attraversa anche gli
invisibili). Staccato dalla scena (`parent.remove`) resta in memoria e non costa niente.

Misura (piazzale, `tools/piazza/quattro_piazzale.mjs`, Edge, canvas 1256x708, Alta, drone fermo, 20 s per stato,
ripetuta due volte, scarto ~2%). Io Crazy Dance; compagni Free Style, Kamikaze, Frysbee costruiti col companion_kit vero:

| stato | draw call | triangoli | fps | p99 | matrici mondo/fotogramma |
|---|---|---|---|---|---|
| a) solo la mia | 813 | 2,82 M | 150 | 9,6 ms | 1.821 |
| b) + 3 compagni montati | 5.913 | 4,03 M | 26,7 | 53 ms | 14.244 |
| c) + 3 compagni visible=false | 818 | 2,85 M | ~100 | 14-15 ms | 13.530 |
| d) + 3 compagni staccati | 813 | 2,82 M | 147 | 10 ms | 1.830 |

c contro d: gli invisibili costano ~3,2 ms di sole matrici. d contro a: staccati ~0,2 ms (dentro lo scarto).

### I compagni montati girano e fanno le luci; stima del guscio unito per materiale (UNA giostra per pagina)
`tools/piazza/guscio.mjs <giostra>`: compagno montato accanto al Crazy Dance, piazza aperta, 90 s di osservazione.
Girano quasi sempre (in moto nel 99-100% dei campioni: il kit li riavvia da solo dopo 6-16 s di sosta). Le luci fanno
i programmi cambiando il COLORE dei materiali condivisi: nessuna mesh si accende/spegne, nessuna geometria riscritta
(tranne 3 nel Free Style), quindi le luci NON impediscono di unire per materiale.

| giostra | nodi | mesh disegnate | parti che si muovono (mesh sopra) | materiali (che cambiano) | disegni dopo | di cui guscio fermo |
|---|---|---|---|---|---|---|
| Frysbee | 9.110 | 3.559 | 5 (1001, 1, 1, 1, 1) | 149 (22) | 204 | 127 |
| Free Style | 1.143 | 703 | 22 (133, 39, 8x2, 12x1) | 161 (9) | 226 | 158 |
| Kamikaze | 1.439 | 811 | 5 (104, 104, 2, 1, 1) | 143 (8) | 185 | 125 |

"Disegni dopo" = un disegno per (corpo rigido, materiale, tipo, ombre): il guscio fermo unito per materiale, e ogni parte
che si muove unita per materiale al suo interno. Totale 5.073 -> 615 (x8,2), ma quasi tutto il guadagno viene dal
Frysbee (x17); Free Style x3,1, Kamikaze x4,4: li' il limite e' il numero di materiali, non i pezzi.

### Frysbee: congelamento + guscio unito (freeze.js), PRIMA e DOPO
`tools/piazza/frysbee_guscio.mjs`: Frysbee compagno da solo accanto al mio Crazy, piazzale, piazza aperta, Edge, canvas
1256x708, Alta, drone fermo, 20 s per stato, due sessioni (scarto entro il 2%; p99 "prima" 35-44 ms).

| stato | draw call | triangoli | fps | p99 | matrici mondo/fotogramma |
|---|---|---|---|---|---|
| a) solo la mia | 813 | 2,82 M | 148 | 9,9 ms | 1.821 |
| m) Frysbee in montaggio (30%) | 2.445 | 3,02 M | 57 | 35 ms | 9.907 |
| prima) Frysbee montato, com'e' oggi | 3.920 | 3,15 M | 40 | 35-44 ms | 10.961 |
| dopo) congelato + guscio unito | 1.024 | 3,06 M | 100 | 13 ms | 3.544 |

Il Frysbee da solo passa da ~3.100 a ~210 draw call (stima era 204) e da ~9.100 a ~1.700 matrici. 149 gusci, 3.396
pezzi uniti, 4.927 nodi congelati, 5 sottoalberi nascosti staccati. Foto a giostra ferma prima/dopo identiche (cambiano
solo i colori dei programmi luci). Cane da guardia provato: un pezzo unito spostato torna in scena in 92 ms e il suo
guscio si rifa' senza di lui; un gruppo spento fa uscire dal guscio i suoi 206 pezzi in 166 ms.

Come funziona: `freezeMounted` (congela con keep = braccio, piatto, maniglioni) 2 s dopo il montaggio finito,
`mergeFrozen` 3 s dopo; corpo rigido = primo antenato che si muove; originali STACCATI; `watchPacked` controlla anche
visibilita', materiale, geometria e genitore e chiama `touch` (scioglie e rifa'); `meltPacked` scioglie tutto
(setProg < 1, viaggio, detach). La geometria unita la costruisce `merge.js` (`mergeMesh`, `mergeable`, gli stessi
criteri dell'unione della giostra giocabile). Per ora SOLO il Frysbee.

### I TRIANGOLI NON SCENDONO UNENDO
Unire toglie draw call e matrici, non triangoli: i tre compagni restano ~1,2 M triangoli in piu' (il Frysbee da solo
~0,33 M). Sui portatili leggeri e' quello il limite. Il BASSO POLIGONO PER DISTANZA (guscio semplificato per le giostre
lontane, dettaglio pieno solo per la piu' vicina) e' la SECONDA FASE della tappa 2, non un'idea opzionale.

### Durante il montaggio
Nel viaggio i compagni si montavano NELLO STESSO MOMENTO in cui montavo io: all'arrivo `f.p = 0` per tutti, poi
+1/150 al secondo (2,5 minuti veri ciascuno, journey.js:4400), con gli operai che fanno i passi veri. Il guscio si unisce
solo a montaggio finito: in quei minuti non aiuta. Misura: il Frysbee da solo in montaggio porta la scena da 148 a
57 fps (2.445 draw call, 9.907 matrici). Oggi nel piazzale i compagni non ci sono ancora.

### MATERIALI.md NON c'e' piu': i quattro punti, ricostruiti dal RACCONTO IN CHAT (non dal file)
Era `export_godot/MATERIALI.md`, generato da `export_godot/tools/materiali_libreria.mjs` sui .glb di `out/`: tutto
cancellato col progetto Godot il 2026-12-09 (non e' su disco, nel cestino, in OneDrive). Quello che segue viene dai
messaggi delle conversazioni del 2026-12-06, NON dal file: numeri e nomi sono quelli riportati allora, senza verifica.
1. **393 materiali -> 17/18 classi per FINITURA, mai per tinta.** 393 materiali distinti nei 58 .glb (159 immagini;
   il numero alto veniva quasi tutto dalla tinta: stessa finitura in 10-50 colori). Classi proposte (18): led_luce,
   plastica_opaca, acciaio_cromato, acciaio_inox, acciaio_zincato, metallo_verniciato, gomma, vernice_lucida
   (vetroresina delle gondole), grafica_stampata, similpelle, alluminio_mandorlato, telo_pvc,
   schermo_e_insegna_luminosa, legno, lamiera_mandorlata, grafica_trasparente, vetro_plexiglass, segno_a_terra.
   Approvate: 17 + segno_a_terra fuori conto (grafica_trasparente dentro grafica_stampata col ritaglio alfa);
   plastica divisa in plastica_nera e plastica_opaca colorata. Principio: metalness 0 NON vuol dire plastica.
2. **La tinta e' un dato per istanza** (o colore per vertice), non un materiale: tutte le varianti di colore di una
   classe diventano dato. Vale anche per le gondole del Crazy (stessa texture in 4 colori). Il colore acceso/spento
   dei LED si decide a tempo di gioco, non si cuoce.
3. **Un atlante delle grafiche per giostra** (le giostre si caricano separate): Crazy 4096x4096, Free Style, Frysbee,
   Kamikaze 4096x2048; fuori le texture ridisegnate mentre si gioca (schermo DJ, display, monitor cassa, FunLED,
   cartello prezzi, quadro Crazy). Le 12 texture ripetute (UV fuori 0..1) restano varianti dello stesso materiale.
4. **Correzioni per pezzo** (`materiali_override.json`): chiave giostra + nome del pezzo; cambiano classe o singoli
   parametri (es. rugosita') solo sulle mesh del pezzo che usano il materiale "da". Sempre un override piuttosto che
   un materiale nuovo. 38 override approvati (pali e bracci verniciati -> metallo_verniciato, casse a 0,75, ...).
**L'analisi va RIFATTA sui materiali del gioco web** (three.js, quelli che contano per i draw call del guscio unito di
Free Style e Kamikaze), non sui .glb di allora. E' il problema del loro x3: 140-160 materiali per giostra.

### Il confronto fotografico del guscio sulla MIA giostra (merge.js rigira le facce dei pezzi specchiati)
`tools/piazza/specchiati.mjs`: pezzi con scala negativa propria (l'unico caso che merge.js tocca), con genitore
specchiato e istanze specchiate nelle InstancedMesh. Crazy: 0 / 0 / 0 su 1.009 mesh e 37 InstancedMesh. Free Style
0 / 8 / 0, Frysbee 0 / 0 / 0, Kamikaze 0 / 0 / 0. Le livree del Crazy (aerografo di scafo, cofano e schienale delle 16
gondole, croci: nucleo, braccetti, cupole) sono tutte InstancedMesh (`ride.js:585-608`): merge.js non le unisce mai.
Foto ferme vecchio (senza la riga che rigira) / nuovo / senza unione: nella stessa sessione unione e senza unione
identiche; fra sessioni cambia solo la posa (gondole e piatto si fermano in punti diversi).

### Le due anomalie (90.000 triangoli del Frysbee, ~127 draw call del mini quadro): stessa causa, le OMBRE DEI FARETTI
`tools/piazza/passate.mjs`: draw call e triangoli per passata (telecamera -> bersaglio) e ridisegni al secondo.
Le ombre dei faretti si ridisegnano A TEMPO secondo la distanza dalla telecamera (`main.js:213-243`): sotto 20 m a
ogni immagine, 20-45 m ogni 66 ms, oltre 45 m ogni 250 ms. Una media PER FOTOGRAMMA di una passata a tempo dipende
dagli fps: piu' fps, meno triangoli per fotogramma.
- Frysbee: fuori dal Frysbee i triangoli PER RIDISEGNO sono identici prima e dopo in ogni passata (ombra #561:
  661.087 e 661.087). L'ombra #561 (66 ms) fa 11,8 ridisegni/s a 33,5 fps e 14 a 104 fps: per fotogramma 233.000 ->
  89.000 (-144.000). Il Frysbee stesso SALE di 32.500 (gusci uniti scartati meno dall'inquadratura e dall'ombra).
  Netto ~ -112.000 in quella sessione. Nessun triangolo e' sparito.
- Mini quadro: disegna con la sua telecamera, e budget() misura i faretti da li': #561 e' entro 20 m dal quadro ->
  shadow.needsUpdate = true; il mini disegna con le ombre spente (`minipanel.js:380`), il bit resta e lo consuma il
  disegno principale -> l'ombra #561 si ridisegna a ogni fotogramma invece di 14 volte al secondo. Mini ridisegnato a
  ogni fotogramma: +284 dc = 182 del pannello + 101 dell'ombra (11 -> 112). E' la differenza non spiegata dell'11/12
  (totale +310 con pannello da 183). Con la cadenza di Alta (1 su 3): +88 = 61 + 26.
- Conseguenza per le misure: confrontare per RIDISEGNO, non per fotogramma, le passate d'ombra a tempo.

### REGOLA: il render del mini quadro deve essere ERMETICO
Il disegno del mini quadro non deve lasciare niente di cambiato per il disegno principale. Casi finora:
1. gli interruttori di matrici e ombre (`minipanel.js` draw3D: shadowMap.autoUpdate/needsUpdate,
   scene.matrixWorldAutoUpdate, autoClear, render target): salvati e rimessi nel `finally`;
2. `budget()` chiamato con la telecamera del pannello (`main.js:296-298`): programma `shadow.needsUpdate` dei faretti
   entro 20 m dal QUADRO; il mini disegna senza ombre, il bit resta e lo consuma il disegno principale (ombra #561 a
   ogni fotogramma: +101 dc).
Cura del caso 2: una telecamera che disegna SENZA ombre non programma aggiornamenti d'ombra. NON si corregge la
cadenza delle ombre per compensare. Attenzione: budget() non si puo' semplicemente saltare per il pannello, perche'
tiene anche fisso il NUMERO di luci accese per immagine (tetto hi, `main.js:124-136`): senza, il pannello
disegnerebbe con un numero di luci diverso e three ricompilerebbe tutti i materiali (scatti, schermo nero). La cura
quindi tiene la scelta delle luci e salta solo la programmazione delle ombre (shLod) quando il disegno ha le ombre
spente. FATTA (approvata): `budget(cam, quiet)` in main.js, quiet = shadowMap spenta per quel disegno.
Collaudo (passate.mjs mini): ridisegni/s dell'ombra #561 chiuso 14,5, aperto a ogni fotogramma 14,0, aperto a
cadenza Alta 14,2 -> ridisegni in piu' ZERO (la fascia 66 ms non supera ~15/s). Restano +4 dc per fotogramma (11 -> 15)
solo per gli fps piu' bassi (143 -> 105), uguali per ridisegno. Nessuno scambio dei 4 posti d'ombra.

### Montaggio dei compagni in fila (decisioni del 2026-12-12, da scrivere)
- Un compagno alla volta: il successivo parte quando il precedente ha FINITO davvero (st "mounted"), non a orario.
- ORDINE: il piu' LONTANO dalla mia giostra per primo, il piu' vicino per ultimo. Mentre monto la mia, la mia e'
  smontata e costosa: il compagno in inquadratura che si anima e' il costo peggiore nel momento peggiore; il lontano
  avanza a salti gratis; il vicino si monta quando la mia e' gia' congelata e unita.
- 150 s a testa coi passi veri degli operai (7,5 minuti in tutto), NON comprimere: niente aspetta i compagni montati.
- VICINO = nell'inquadratura (ingombro dentro il cono della telecamera, con un MARGINE sul cono per non farlo
  comparire a scatti sul bordo) ed entro 45 m dal bordo (isteresi 44/46). Per passare ai salti deve stare FUORI dal
  cono da almeno 1 secondo (una panoramica non accende e spegne l'animazione).
- Non vicino: i passi risultano fatti di colpo alla loro ora (A.netApply), niente A.update, operai staccati.
  FUORI INQUADRATURA il compagno si STACCA dalla scena (regola: 0,2 ms) e si riattacca subito quando rientra.
- NON si congela/riunisce a ogni salto (era la parte costosa): solo a montaggio finito, come gia' fa il kit.
- Smontaggio: la stessa fila al contrario. Salto di tempo (riposo, arrivo a montaggio fatto): tutti subito montati.

### Cosa aspetta i compagni montati (letto nel viaggio, journey.js)
Niente di globale. L'apertura della piazza (`s.stato = "aperta"`, journey.js:2491) arriva dalla fine del MIO
montaggio. La gente della piazza (`crowd.flow`, journey.js:2613-2629) conta le giostre della riunione
(`1 + fair.length * 0.05`) appena il sito e' scelto, montate o no. Nessun incasso, conteggio o serata li aspetta.
Aspetta solo la vita di OGNI compagno, per conto suo (compLife, journey.js:395): musica, gente a bordo, apertura
nelle ore 16-01 e chiusura dopo mezz'ora vuota partono quando QUELLA giostra e' montata. In fila, il piu' vicino
(l'ultimo) comincia a vivere 7,5 minuti dopo l'arrivo.

### Ordine deciso: prima Free Style e Kamikaze col guscio unito, POI il montaggio in fila. Perche':
1. La riga di merge.js che rigira le facce dei pezzi specchiati oggi NON e' esercitata da nessuna giostra (Crazy e
   Frysbee non ne hanno). Gli 8 pezzi del Free Style col genitore specchiato sono il suo unico collaudo: quando si
   unisce il Free Style, confronto fotografico DENTRO LA STESSA SESSIONE su quegli 8 pezzi, unione accesa e spenta.
2. La tappa 2 NON e' chiusa finche' non si misurano i TRE compagni uniti insieme nel piazzale (draw call, triangoli,
   fps, p99, matrici). La previsione di ~80 fps e' aritmetica: va verificata prima di cominciare una funzione nuova.
Free Style e Kamikaze: aspettarsi solo x3-x4 (il limite sono i materiali, 140-160 per giostra, non i pezzi). Non
inseguire di piu' adesso: riduzione dei materiali e basso poligono per distanza sono la fase dopo.

### Free Style e Kamikaze col guscio unito (2026-12-12)
`tools/piazza/guscio_compagno.mjs <giostra>`: compagno da solo accanto al mio Crazy, una sessione per volta, niente
in parallelo (canvas 1256x708, Alta, 20 s). MOVERS in companion_kit.js: Free Style = braccio, giostrina, gondole
(rotazione) e barre, i due cancelletti; Kamikaze = i due bracci, pignoni, motore, barre e cappottine.

| | draw call (del compagno) | fps | p99 | matrici mondo | gusci / pezzi uniti |
|---|---|---|---|---|---|
| solo la mia | 813 | 149-153 | 9,5-9,8 | 1.821 | |
| Free Style prima | 1.443 (~630) | 95 | 13,9 | 3.649 | |
| Free Style dopo | 1.034 (~221, x2,85) | 107 | 13,5 | 2.743 | 70 / 495 |
| Kamikaze prima | 1.177 (~365) | 108 | 12,3 | 3.268 | |
| Kamikaze dopo | 983 (~171, x2,1) | 117 | 11,7 | 2.710 | 65 / 321 |

Cane da guardia: nessun pezzo mosso fuori dai MOVERS, nessun congelato spostato.

### Collaudo della riga che rigira le facce (gli 8 pezzi specchiati del Free Style)
Gli 8 pezzi col genitore specchiato sono le RETI TONDE delle 4 gondole (disco a rete, doppia faccia) e il loro CERCHIO
di tubo (una faccia): tutti e 8 finiscono nel guscio. Foto ferme con telecamera fissata, guscio acceso e sciolto nella
stessa sessione, confronto pixel per pixel (`tools/piazza/pngdiff.mjs`, soglia 24):
- con la riga: 66-1.922 pixel diversi per vista (rumore sparso: luci, gente), nessuno sulle reti;
- controprova con la build SENZA la riga: 6.019-25.834 pixel diversi, tutti sulle reti specchiate (si vedono
  illuminate dal lato sbagliato). La riga lavora, e il confronto sa vederne l'errore.

### I TRE compagni uniti insieme nel piazzale (chiusura della tappa 2)
`tools/piazza/quattro_piazzale.mjs`, stato e), due sessioni (scarto <1%):

| stato | draw call | triangoli | fps | p99 | matrici mondo |
|---|---|---|---|---|---|
| a) solo la mia | 813 | 2,83 M | 147-149 | 9,6-9,9 | 1.821 |
| b) + 3 compagni montati | 5.913 | 4,04 M | 26,4-26,9 | 53 | 14.244 |
| e) + 3 compagni UNITI | 1.708 | 3,99 M | 60,8-61 | 34,4-34,7 | 5.357 |

La previsione di ~80 fps NON e' confermata: 61 fps. Dove va il tempo (DETTAGLIO=1):
- e' la CPU, non la scheda video: renderer.render 14,4 ms di CPU per fotogramma (mediana), lavoro del fotogramma
  15,2, fotogramma 16,1. Costo ~8 us per draw call (813 dc = 6,7 ms; 1.710 dc = 14-16 ms).
- il p99 a 35 ms: i fotogrammi vanno a gradini di 16,6 / 33,3 ms; col lavoro a cavallo dei 16,6 ms un fotogramma su
  cinque raddoppia. Poca CPU in meno toglie i fotogrammi da 33 ms (effetto non lineare).
- i ~895 draw call dei compagni: 425 nella vista, 472 nelle ombre dei faretti (#558: 236, #564: 172, #561: 64).
  Insieme pesano piu' della somma delle misure da soli (~600) perche' nella disposizione a quattro entrano in piu'
  inquadrature e coni d'ombra.
- Per 80 fps servono ~1.250 draw call in tutto (a 8 us l'uno). La leva per arrivarci e' la fase dopo (meno materiali,
  basso poligono per distanza). Osservazione, NON fatta: nelle passate d'ombra il materiale non conta (solo
  profondita'): un guscio d'ombra unico per corpo rigido toglierebbe gran parte dei 472 draw call d'ombra.

### Da ricordare: le misure su una giostra sola non dicono tutto
- UNIRE PUO' COSTARE a una giostra i cui pezzi si ritagliano bene da soli: il Kamikaze e' arrivato solo a x2,1 perche'
  molti suoi pezzi erano gia' fuori inquadratura (un guscio unito si disegna intero se ne entra un pezzo). Vale anche
  per il guscio d'ombra (sotto: i triangoli d'ombra SALGONO). Misura, non assumere.
- I tre compagni insieme costano piu' della somma delle misure prese da soli (895 draw call contro ~600): nella
  disposizione a quattro entrano in piu' inquadrature e in piu' coni d'ombra. Le misure su una giostra sola NON si
  sommano: la verifica si fa sempre coi tre insieme.

### Guscio d'OMBRA per corpo rigido (2026-12-13)
freeze.js: nelle passate d'ombra conta solo la profondita'. Per ogni corpo rigido i pezzi fermi che fanno ombra (i
gusci per materiale, i pezzi a se', i comandi, le unioni fatte dalla giostra stessa, il corpo stesso se e' una mesh)
diventano UN disegno di sole posizioni, sullo strato SHADOW_L=6, che vedono solo le telecamere d'ombra dei faretti
(main.js budget() accende lo strato su di loro); i pezzi rappresentati smettono di fare ombra da se'. Un guscio per lato
della faccia. Restano fuori: ritaglio alfa (reti del Free Style), rilievo, piani di taglio, materiale d'ombra proprio,
istanze (livree), pezzi che si muovono. Il sole ha il suo strato (SUN_L=5) e non lo vede: i compagni non facevano e non
fanno ombra al sole. Cane da guardia: un cambio di SOLO materiale (spia) non scioglie il guscio d'ombra; spostamento,
visibilita', geometria, genitore si'. Collaudo (ombre_foto.mjs): pezzo spostato -> riprende l'ombra da se', guscio
rifatto senza di lui; pezzo unito nascosto -> unione e guscio d'ombra rifatti.

`quattro_piazzale.mjs` (stati e/f nella stessa sessione, due sessioni + una col dettaglio):

| | e) uniti | f) uniti + guscio d'ombra |
|---|---|---|
| draw call | 1.708 | 1.372-1.379 |
| dei compagni: vista / ombre | 422 / 473 | 398 / 135 |
| triangoli | 3,98 M | 4,25 M (+270 mila, tutti nelle ombre) |
| fps | 60,3-62,8 | 64,2-66,4 |
| p99 | 34,0-34,9 | 33,1-33,6 |
| matrici mondo | 5.356 | 5.444 (i gusci sono nodi nuovi) |
| CPU in render, mediana | 14,3 ms | 12,9 ms |
| fotogramma mediana / p90 | 16,0 / 33,0 | 14,9 / 16,3 |
| fotogrammi oltre 25 ms (su 600) | 77 | 33 |

L'aspettativa non si e' verificata del tutto: le ombre dei compagni scendono a 135 (non qualche decina: restano 32
pezzi mobili del Kamikaze, 43 livree a istanze, 4 reti, ~66 gusci in tre passate), il totale a ~1.375 (non 1.290), il
fotogramma mediano scende sotto i 16,6 ms ma il p99 NON crolla (33 ms): un fotogramma su venti supera ancora i 16,6.
I triangoli d'ombra salgono: il guscio si ritaglia intero col cono, non pezzo per pezzo.

Confronto fotografico (ombre_foto.mjs, giostre ferme, stessa sessione, viste fisse, pngdiff soglia 24). I faretti con
l'ombra sono solo i 3 del mio Crazy (portata 34 m): i compagni (27-37 m) ne stanno ai margini. Per vedere le loro ombre
la prova presta uno di quei faretti (spostato sopra il compagno, intensita' fissa). Di notte:
- controprova compagni SENZA ombra: 7.587-26.822 pixel diversi per vista (il confronto vede le loro ombre);
- guscio d'ombra acceso/sciolto: 190-5.194, sempre SOTTO il rumore sciolto/sciolto della stessa vista (353-7.419);
  a occhio le differenze sono luci lampeggianti e gente.
Di giorno il sole copre il faretto e la controprova e' debole (26-6.383): vale la prova di notte.

### Osservazione, NON fatta: le ombre dei compagni nei faretti del mio Crazy quasi non si vedono
Senza faretto prestato, togliere del tutto le ombre dei compagni cambia la foto quanto il rumore: i compagni stanno ai
margini della portata (34 m) dei 3 faretti d'ombra del Crazy, e le loro ombre cadono dove la luce e' quasi zero. Prima
del guscio d'ombra erano 473 draw call quasi invisibili, ora 135. -> fatto sotto (portata utile).

### La prossima misura non sulla 2060
Questa macchina: i5-10400F (senza scheda video integrata) e RTX 2060, nient'altro. Tutti i numeri di questi giorni
vengono da qui, che non e' il bersaglio.

### Portata utile delle ombre dei faretti (2026-12-13, ultimo passo di prestazioni)
main.js: la telecamera d'ombra di ogni faretto si ferma (far) dove la sua luce scende sotto SH_EMIN=0,15 (stessa
caduta dello shader, intensita' = la piu' alta vista). Esatto per costruzione: chi fa ombra sta fra faretto e
superficie, quindi oltre la portata si perdono solo ombre su superfici oltre la portata. Faretti del Crazy (I 395,
D 34 m): portata 27,9 m.

Scelta della soglia (ombre_portata.mjs): di notte, compagni chiusi (caso piu' buio), 12 viste; ogni vista disegnata
piu' volte NELLO STESSO ISTANTE (orologio fermo, bagliori dei fari esclusi: si accendono a ogni disegno), a portata
intera e tagliata, confronto pixel per pixel. Controllo intera/intera: 0 (salvo una vista con un'ombra che si muove).
- 0,6 (21,5 m): toglie ombre che si vedono (ombra sul camion illuminato, fino a 8.432 pixel);
- 0,3 (25,3 m), 0,15 (27,9 m), 0,07, 0,02: 0 pixel diversi in tutte le viste. Scelta 0,15 per margine.
Prova col faretto prestato (ombre_foto.mjs) con la portata: acceso/sciolto sotto il rumore in ogni vista, controprova
8.155-27.170, cane da guardia ok. verif.mjs crazy 20/20.

Misura (quattro_piazzale.mjs, stati f/g/h nella stessa sessione, due sessioni):

| | f) guscio d'ombra, portata intera | g) + portata 0,15 | h) + portata 0,3 |
|---|---|---|---|
| draw call | 1.373 | 1.346-1.365 | 1.317-1.363 |
| ombre dei compagni | 136 | 101 | 106 |
| triangoli | 4,25 M | 4,23 M | 4,21 M |
| fps | 63,6-67,2 | 62,8-68 | 62,3-67,1 |
| p99 | 32,3-34 | 31,9-34,1 | 32,7-34,1 |
| oltre 25 ms (su 600) | 55 | 48 | 38 |

L'aspettativa (~1.240 dc, ~80 fps, -270 mila triangoli, oltre 25 ms sotto 33) NON si e' verificata: il guscio d'ombra
e' intero per corpo rigido e si ritaglia col cono intero; quasi ogni guscio dei compagni ha una parte entro la portata
(i bordi dei compagni stanno a 10-20 m dai faretti, i centri a 27-37 m) e si disegna tutto. Le due cure si
sovrappongono: la sola portata senza guscio d'ombra (stato e) toglie di piu' (1.708 -> ~1.560) perche' ritaglia pezzo
per pezzo. Per prenderle tutte e due servirebbero gusci d'ombra spezzati per zona: NON fatto, si chiude qui con le
ottimizzazioni (ordine dell'utente). La portata resta: e' giusta e non toglie niente che si veda.

### Dopo: basta ottimizzazioni (ordine dell'utente, 2026-12-13)
Basso poligono per distanza, riduzione dei materiali, misura sul dispositivo debole (npm run dev e l'indirizzo sulla
rete di casa, come nella guida dell'iPad; parametro di prova e misuratore a schermo quando i compagni saranno nel
piazzale vero) si fanno quando ci sara' una piazza vera su cui girare. Prossimo lavoro: i tre compagni NEL PIAZZALE
del gioco.

### Le due cure delle ombre si sovrappongono (da ricordare)
Guscio d'ombra da solo ~1.375 draw call, portata utile da sola ~1.560, insieme ~1.355: la portata, sopra il guscio, ha
comprato 20 draw call. I gusci d'ombra spezzati per zona (per prenderle tutte e due) restano un'idea NON misurata.

### I 65 fps NON valgono per una disposizione vera
Nelle misure (quattro_piazzale.mjs) i compagni stavano appoggiati sopra i muri, l'erba e gli edifici del piazzale del
Crazy: riunione.layout era chiamato con un "c'e' posto?" finto (|x|,|z| < 90). Il carico di disegno e' quello delle tre
giostre, ma inquadrature, coni d'ombra e portata dipendono dalla disposizione: tutti i numeri dei tre insieme vanno
RIMISURATI quando il piazzale sara' allargato e la piantina reale.

### Decisioni sui compagni nel piazzale (2026-12-13)
- SPAZIO: il piazzale si ALLARGA (asfalto oltre i muri attuali, muri, erba e marciapiedi rifatti di conseguenza). La
  parte davanti NO: lo spazio libero davanti alla giostra principale e' una regola che riunione.js applica gia'.
  Quattro giostre da ~25 m con le distanze vogliono circa 60 m per lato.
- PARTITA A DUE: niente compagni. Non e' un rinvio: nella piazza a due la giostra dell'altro occupa una piazzola, quindi
  si contenderebbero gli stessi posti.
- CAMION dei compagni: rinviati.
- BMW dei compagni: TOLTE (la BMW e' uscita dal gioco per decisione). Il percorso carStep e' stato tolto da
  companion_kit.js.

### Il giro del piazzale (decisione 2026-12-13): la piantina dispone TUTTE e quattro
La piantina assegna le piazzole a tutte e quattro le giostre (non solo alla mia: "il player fara' la piantina delle
attrazioni" e' una delle sei cose chieste) -> i compagni compaiono GIA' MONTATI nella loro piazzola, senza animazione
degli operai -> solo la mia giostra sale per davvero. Niente montaggio in fila, niente cantiere triplo: le regole del
montaggio in fila scritte sopra restano solo come storia. Il codice del montaggio dei compagni resta in
companion_kit.js per il viaggio: non si tocca.

### Misure del piazzale allargato: gli stati che contano
Oltre a "piazza finita" (i tre compagni uniti, ~65 fps sopra i muri, da rimisurare), lo stato in cui il giocatore passa
i minuti: LA MIA GIOSTRA A META' MONTAGGIO con i tre compagni montati intorno (stima dell'utente dai numeri di prima:
~2.150 draw call, una cinquantina di fps, da verificare). Misurare anche lo SMONTAGGIO della mia.

### Tetto: al massimo 4 giostre in piazza (decisione 2026-12-13)
La mia piu' 3 compagni (company.js MAX_COMP = 3, NON configurabile; accanto alla costante e' scritto su cosa si regge:
posti delle luci fissi per tutta la scena, il quinto compagno riporta il fotogramma sopra i 16,6 ms di colpo, i numeri
misurati). CONSEGUENZA, per esteso: "contenere tutte le attrazioni" e' diventato "contenerne QUATTRO SCELTE". Le giostre
oltre il tetto NON entrano in piazza e NON si caricano (ne' pacchetto ne' memoria). Quando le pronte sono piu' di
quattro entrano quelle scelte dal giocatore ("la compagnia"); il menu della scelta si fa solo quando le pronte
diventano cinque, fino ad allora entrano tutte (ordine di RIDES).
Il piazzale e' UNICO (non uno per giostra: ogni piazzale in piu' e' un'altra serie di muri, urti, zone della folla e
percorsi dei camion in coordinate del mondo) e si costruisce sulla combinazione peggiore di quattro.

### Il "c'e' posto?" della riunione nel piazzale: quattro aree vietate
1) bordi del piazzale, 2) cantiere della MIA giostra (misurato da un montaggio e uno smontaggio veri, cantiere.mjs),
3) spazio della fila davanti alla mia (gia' in riunione.js), 4) zone della MIA folla (arrivo, passeggio, uscita): un
compagno non viene mai messo dove passa la mia gente, e il filtro per persona non serve (zero costo per fotogramma; il
filtro del viaggio crowd.okPos resta la riserva).
CONTROLLO DENTRO verif.mjs (non uno script a parte: un controllo che qualcuno deve ricordarsi di lanciare non e' un
controllo): per ogni combinazione ammessa di quattro giostre la disposizione automatica con le quattro aree vietate
deve stare nel piazzale; se no verif fallisce col nome della giostra e della combinazione.

### Ordine del piazzale allargato
1. cantiere di ogni giostra da montaggio e smontaggio veri; 2. "c'e' posto?" con le quattro aree e ricalcolo delle
misure; 3. piazzale unico in env.js (asfalto, muri, erba, marciapiedi e i loro urti, recinto del giocatore) e lo ZOOM
DEL DRONE fino a inquadrarlo tutto (oggi fermo a 34 m: un piazzale che non si puo' inquadrare non si puo' verificare);
4. compagni nelle piazzole, poi le misure: piazza finita, mia a meta' montaggio, smontaggio.
