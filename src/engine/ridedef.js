/* ===== MODULO GIOSTRA COMUNE =====
   Ogni giostra si dichiara qui, una volta sola: come si costruisce, pavimento e scale, cassa, comandi,
   montaggio, gente, sincronia in rete, inquadrature. La usano sia il gioco (la mia giostra) sia lo specchio
   (la giostra dell'altro giocatore): stessi pezzi nello stesso ordine, quindi una correzione vale per tutte e due.
   Per una giostra nuova: una voce in RIDES (rides.js) e una voce qui con gli stessi campi.

   build({ scene, env, cap, capNoSun })  costruisce modello, struttura, cassa e luci; cap/capNoSun raccolgono
                                          i pezzi (capNoSun: senza ombra del sole, es. la cassa)
     -> { ride, S, screen, booth, fx, F, KIT }
   floor(P)          pavimento (con le scale) della giostra costruita: (x, z, piediY) -> altezza
   booth             posti della cassa (BOOTH dei moduli struttura)
   keys(tkey)        tasti che comandano la giostra
   crowd(scene, P)   la gente   · assembly   montaggio/smontaggio (stesse opzioni per tutte)
   net(P)            stato in rete: { netGet, netSet }
   seatM(P)          posa di un seggiolino (per chi e' seduto sulla giostra dell'altro)
   cam               misure per le inquadrature */
/* Le giostre sono PACCHETTI a parte (src/rides/<giostra>/, compilati in rides/<giostra>.js): il motore carica solo
   quella che serve (loadRide), quando serve. Ogni pacchetto si registra con window.GS.registerRide(def). */
export const RIDE_DEFS = {};
window.GS = window.GS || {};
window.GS.registerRide = (def) => {
  RIDE_DEFS[def.id] = def;
};
const loading = {};
// carica il pacchetto della giostra (script accanto a index.html: funziona anche aprendo il gioco da file)
export function loadRide(id) {
  if (RIDE_DEFS[id]) return Promise.resolve(RIDE_DEFS[id]);
  if (!loading[id])
    loading[id] = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "rides/" + id + ".js";
      s.onload = () => (RIDE_DEFS[id] ? res(RIDE_DEFS[id]) : rej(new Error("Il pacchetto " + id + " non ha registrato la giostra")));
      s.onerror = () => {
        delete loading[id];
        rej(new Error("Manca il pacchetto della giostra: rides/" + id + ".js"));
      };
      document.head.appendChild(s);
    });
  return loading[id];
}
export const loadRides = (ids) => Promise.all(ids.map(loadRide));
export const rideDef = (id) => RIDE_DEFS[id] || RIDE_DEFS.crazy;
