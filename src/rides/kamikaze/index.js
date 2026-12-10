/* ===== PACCHETTO KAMIKAZE =====
   Due bracci a pendolo (kamikaze.js, misure in km_config.js), kit in piazza (km_kit.js), cassa (km_booth.js), gente e
   operai (km_crowd.js), montaggio (km_asm.js), aiuto (km_help.js). */
import { buildKmKit, buildMeters, BOOTH_KZ, KZ_SPOTS } from "./km_kit.js";
import { buildKmAssembly } from "./km_asm.js";
import { buildCrowdKM } from "./km_crowd.js";
import { buildBoothKM } from "./km_booth.js";
import { KMHELP, KMGUIDE } from "./km_help.js";
import { seatLocal, UX, UZ, SZ, PZF, XF, XE, LWY, DY, KZ, GX, EX } from "./kamikaze.js";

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
  id: "kamikaze",
  booth: BOOTH_KZ,
  label: "Monto il Kamikaze, pedane, scale e fari Fun-Led…",
  build({ scene, env, cap, capNoSun }) {
    const KIT = cap(() => buildKmKit(scene)),
      F = KIT.F,
      screen = buildMeters(F),
      booth = capNoSun(() => buildBoothKM(scene, screen, KIT.S, KIT.fl, { booth: BOOTH_KZ, spots: KZ_SPOTS }));
    booth.place(0);
    KIT.envRef.e = env;
    return { ride: KIT.ride, S: KIT.S, screen, booth, fx: KIT.fx, F, KIT };
  },
  floor: (P) => P.F.floor,
  keys: () => (c) => KMK.has(c),
  crowd: (scene, P) => buildCrowdKM(scene, P.F, P.ride),
  assembly: buildKmAssembly,
  net: (P) => P.F,
  seatM: (P) => (i, out, sc) => P.F.seatM(P.F.seats[i], out, sc),
  cam: { envWide: 16, drone: 36, droneUp: 6, lookY: 8, tillR: 3.2, carR: 11 },
  api: { KMHELP, KMGUIDE, seatLocal, UX, UZ, SZ, PZF, XF, XE, LWY, DY, KZ },
  // la vita attorno alla giostra quando non c'e' un giocatore (engine/complife.js): coordinate della giostra.
  // Fila allo sportello sulla pedana dei biglietti e giu' dai gradini davanti; attesa nella serpentina; si sale dal
  // cancelletto in fondo alla serpentina, si esce dalla scala dietro la cassa
  life: () => {
    const B = BOOTH_KZ,
      w = (x, z) => B.w(x, z),
      q0 = w(0, 1.72),
      ZS = (SZ + PZF) / 2,
      wait = [];
    for (let x = GX - 1.0; x > XF + 0.5; x -= 0.6) wait.push([x, ZS + (Math.random() - 0.5) * 0.15]);
    return {
      cash: [...w(0, 0.46), B.y, B.ry],
      owner: [...w(0.85, 0.36), B.y, Math.PI / 2 + B.ry],
      queue: [
        q0,
        [q0[0], q0[1] + 0.55],
        [q0[0], q0[1] + 1.1],
        [q0[0], SZ - 0.25],
        [EX, SZ + 0.5],
        [EX, PZF + 0.15],
        [EX, PZF + 0.95],
        [EX, PZF + 1.75],
        [EX, PZF + 2.55],
      ],
      backQ: 6,
      wait,
      entry: [[GX + 0.3, ZS]],
      exit: [[UX - 0.6, UZ]],
      work: [
        [GX - 0.8, 3.32],
        [-0.3, 3.32],
      ],
      look: [0, 0],
      pub: [-13, 9, PZF + 1.8, PZF + 11],
    };
  },
});
