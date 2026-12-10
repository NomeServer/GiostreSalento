/* ===== PACCHETTO FREE STYLE =====
   Braccio a 360 gradi (freestyle.js), kit in piazza (fs_kit.js), cassa e touch (fs_booth.js), gente (fs_crowd.js),
   montaggio (fs_asm.js), aiuto (fs_help.js) e il Free Style del fratello nel viaggio (companion.js). */
import { buildKit } from "./fs_kit.js";
import { buildBoothFS, buildTouch } from "./fs_booth.js";
import { buildCrowdFS } from "./fs_crowd.js";
import { buildFsAssembly } from "./fs_asm.js";
import { FSHELP, FSGUIDE } from "./fs_help.js";
import { buildCompanionFS } from "./companion.js";
import { BOOTH_FS } from "../../engine/booths.js";
import { ZPC, SX, W2, ZF, ZP0 } from "./freestyle.js";

const FSK = new Set([
  "KeyG",
  "Backspace",
  "KeyC",
  "KeyX",
  "KeyU",
  "KeyJ",
  "KeyZ",
  "KeyK",
  "KeyB",
  "KeyM",
  "KeyN",
  "ArrowLeft",
  "ArrowRight",
  "KeyV",
  "KeyR",
  "KeyY",
  "Comma",
  "Period",
]);

const KMK = new Set([
  "KeyG",
  "Backspace",
  "KeyC",
  "KeyX",
  "KeyZ",
  "KeyK",
  "KeyB",
  "KeyN",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "Comma",
  "Period",
]);
window.GS.registerRide({
  id: "freestyle",
  booth: BOOTH_FS,
  label: "Monto il Free Style, pedana, passerella e fari Fun-Led…",
  build({ scene, env, cap, capNoSun }) {
    const KIT = cap(() => buildKit(scene)),
      F = KIT.F,
      screen = buildTouch(F),
      booth = capNoSun(() => buildBoothFS(scene, screen, KIT.S, KIT.fl));
    KIT.envRef.e = env;
    return { ride: KIT.ride, S: KIT.S, screen, booth, fx: KIT.fx, F, KIT };
  },
  floor: (P) => P.F.floor,
  keys: () => (c) => FSK.has(c),
  crowd: (scene, P) => buildCrowdFS(scene, P.F, P.ride),
  assembly: buildFsAssembly,
  net: (P) => P.F,
  seatM: (P) => (i, out, sc) => P.F.seatM(P.F.seats[i], out, sc),
  cam: { envWide: 14, drone: 30, droneUp: 4, lookY: 9, tillR: 3.2, carR: 6 },
  api: { FSHELP, FSGUIDE, buildCompanionFS },
  // la vita attorno alla giostra quando non c'e' un giocatore (engine/complife.js): coordinate della giostra
  life: () => {
    const B = BOOTH_FS,
      w = (x, z) => B.w(x, z),
      wait = [];
    for (let x = -2.9; x < 4.7; x += 0.66) for (const z of [ZPC - 0.36, ZPC + 0.3]) wait.push([x + (Math.random() - 0.5) * 0.18, z]);
    return {
      cash: [...w(0, 0.46), B.y, B.ry],
      owner: [...w(-0.42, 0.06), B.y, Math.atan2(-0.75, -0.95) + B.ry],
      queue: [w(0, 1.72), ...[1, 2, 3, 4, 5, 6, 7].map((i) => w(-i * 0.3, 2.35 + i * 0.62))],
      backQ: 0,
      wait,
      // si sale dalla scala di destra passando dal cancelletto (lo apre l'operaio), si arriva sul pianerottolo e al posto
      inPath: [
        [SX, ZPC],
        [SX, ZF + 0.05],
        [SX, 2.78],
      ],
      entry: [[W2 - 0.25, 2.78]],
      // si scende dalla scala di sinistra e si esce dalla passerella dell'uscita (cancelletto che si apre quando si passa)
      exit: [[-W2 + 0.2, 2.58]],
      outPath: [
        [-SX, 2.58],
        [-SX, ZF + 0.1],
        [-SX, ZPC],
        [-SX, 8.7],
      ],
      gate: [SX - 0.45, ZP0 + 0.45, SX, ZP0], // l'operaio: dove si mette e dove guarda (il cancelletto)
      exitGate: [-6.4, -4.9, 6.3, 8.4],
      work: [
        [4.6, ZPC + 0.42],
        [-3.0, ZPC + 0.4],
      ],
      look: [0, 0],
      pub: [-13, 14, 10.4, 21],
    };
  },
});
