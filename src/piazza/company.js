import * as THREE from "three";
import { box, cyl, rbox, xf, merge, std, mesh } from "../engine/util.js";
import { M, textTex } from "../engine/materials.js";
import { buildScania } from "../engine/fleet.js";

/* La compagnia: le altre giostre che possono viaggiare con te (si scelgono al deposito). Ognuna ha il suo camion e il suo giostraio. */
import { RIDES } from "../engine/rides.js";
/* La compagnia: per adesso solo le giostre F.lli Marsico (quella che non stai guidando ti segue se vuole) */
export const COMP = [];
const CC = {
  crazy: { id: "c_crazy", k: "crazydance", col: 0x0f3fa8, who: "Tuo fratello", voice: 0.85, shirt: 0x1b4fd0 },
  freestyle: { id: "c_freestyle", k: "freestyle", col: 0x1b1c1f, who: "Tuo fratello", voice: 0.85, shirt: 0x2a2a2e },
  kamikaze: { id: "c_kamikaze", k: "kamikaze", col: 0xb01218, who: "Tuo cugino", voice: 0.95, shirt: 0xc8161c },
  frysbee: { id: "c_frysbee", k: "frysbee", col: 0xf1f1f1, who: "Tuo zio", voice: 0.9, shirt: 0xf07a1a },
};
/* TETTO: in piazza al massimo la mia giostra piu' MAX_COMP compagni (4 in tutto). NON configurabile. Se un giorno si
   vuole alzare, prima si rimisura tutto cio' su cui si regge:
   - i posti delle luci sono FISSI per tutta la scena (8 faretti, 10 punti luce, 4 ombre: main.js budget) e si dividono
     fra le giostre: e' il limite che nessuna ottimizzazione sposta;
   - un quinto compagno riporta il fotogramma sopra i 16,6 ms, cioe' fa tornare lo scatto DI COLPO, non gradualmente
     (i fotogrammi vanno a gradini di 16,6 / 33,3 ms);
   - i numeri misurati (NOTE_PIAZZA.md, RTX 2060): 3 compagni = ~1.355 draw call e ~65 fps a piazza finita;
     170-220 draw call per compagno.
   Quando le giostre pronte sono piu' di MAX_COMP + 1, entrano quelle scelte dal giocatore (il menu della scelta si fa
   quando le pronte saranno cinque); finche' non c'e', l'ordine di RIDES. Le altre non entrano e non si caricano.
   Il piazzale unico deve contenere ogni combinazione ammessa: lo controlla verif. */
export const MAX_COMP = 3;
export function setComp(rideId, scelte = null) {
  COMP.length = 0;
  const ok = RIDES.filter((r) => r.id !== rideId && r.pronta && CC[r.id]);
  const ord = scelte ? scelte.map((id) => ok.find((r) => r.id === id)).filter(Boolean) : ok;
  for (const r of ord.slice(0, MAX_COMP)) COMP.push({ ...CC[r.id], name: r.name, hw: r.FP.hw, hd: r.FP.hd });
}
export const SAY = {
  hi: [
    "Allora, come ci mettiamo?",
    "Bella piazza questa, speriamo che viene gente.",
    "Io ho solo bisogno della corrente vicino.",
    "Decidi tu capo, noi ci regoliamo.",
    "L’anno scorso qui si è lavorato bene.",
    "Basta che davanti resta spazio per la fila.",
    "Io scarico subito, ditemi dove.",
  ],
  ok: [
    "Va bene, mi metto lì.",
    "Per me è perfetto.",
    "Sì sì, ci sto bene.",
    "Come dici tu capo.",
    "D’accordo, da lì mi vedono tutti.",
    "Buono, così passa la gente.",
    "Ok, mi giro di là e monto.",
  ],
  cm: [
    "Così il Crazy Dance resta davanti, giusto.",
    "Giusto, e il passaggio resta largo.",
    "Io mi metto di fianco, nessun problema.",
    "Così la sera si vede tutto dalla strada.",
    "E i camion li mettiamo dietro.",
    "Perfetto, siamo tutti d’accordo.",
  ],
  no: [
    "Lì non ci entro, ci sono le case.",
    "Lì ci pestiamo i piedi, spostami un poco.",
    "Lì non ci sta, prova un po’ più in là.",
  ],
  end: ["D’accordo tutti, si monta!", "Forza ragazzi, scarichiamo!", "Buon lavoro a tutti."],
  cd: ["Il Crazy Dance lì sta bene, capo.", "Bello davanti all’entrata, tira gente.", "Va bene, noi ci mettiamo attorno a te."],
};
export function buildCompTruck(c, i) {
  const T = buildScania(c.col, false, c.who, `GS ${100 + i * 37} LU`),
    g = new THREE.Group(),
    L = 10.6,
    H = 2.75,
    F = 1.15;
  T.comp = c;
  T.id = c.id;
  T.KP = -4.1;
  const w = [box(2.5, H, L, 0, F + H / 2, 0)],
    a = [box(2.54, 0.1, L + 0.04, 0, F, 0), box(2.54, 0.08, L + 0.04, 0, F + H, 0)],
    b = [],
    r = [];
  for (const x of [-1.25, 1.25]) for (const z of [-L / 2, L / 2]) a.push(box(0.09, H, 0.09, x, F + H / 2, z));
  for (const s of [-1, 1]) {
    b.push(box(0.12, 0.34, L - 0.6, s * 0.45, F - 0.28, 0));
    for (const z of [2.4, 3.65])
      b.push(
        xf(new THREE.TorusGeometry(0.36, 0.15, 12, 26), s * 1.02, 0.51, z, 0, Math.PI / 2),
        cyl(0.24, 0.22, 0.16, 18, s * 1.06, 0.51, z, 0, 0, Math.PI / 2),
      );
    r.push(rbox(0.34, 0.14, 0.05, 0.02, s * 0.95, 0.84, L / 2 + 0.02));
    b.push(box(0.1, 0.75, 0.1, s * 1.0, 0.62, -2.2));
  }
  b.push(box(2.3, 0.1, 0.1, 0, 0.6, L / 2));
  const tm = (txt, col) =>
    textTex(1024, 300, (q, W, Hh) => {
      const d = q.createLinearGradient(0, 0, W, 0);
      d.addColorStop(0, "#" + new THREE.Color(col).getHexString());
      d.addColorStop(1, "#f4f0e6");
      q.fillStyle = d;
      q.fillRect(0, 0, W, Hh);
      q.font = `italic 900 ${Math.min(150, 1500 / txt.length)}px Impact,"Arial Black"`;
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.lineWidth = 14;
      q.strokeStyle = "#2a0a30";
      q.strokeText(txt, W / 2, Hh / 2);
      q.fillStyle = "#ffe640";
      q.fillText(txt, W / 2, Hh / 2);
    });
  g.add(mesh(w, M.sheetWhite), mesh(a, M.galv), mesh(b, M.black), mesh(r, M.redPaint));
  const mt = std({ map: tm(c.name.toUpperCase(), c.col), roughness: 0.5 });
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.6, H - 0.5), mt);
    o.rotation.y = (s * Math.PI) / 2;
    o.position.set(s * 1.262, F + H / 2, 0);
    g.add(o);
  }
  g.rotation.order = "YXZ";
  return { T, g };
}
