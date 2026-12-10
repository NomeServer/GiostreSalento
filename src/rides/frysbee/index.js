/* ===== PACCHETTO FRYSBEE (F.lli Marsico) =====
   Pendolo col piatto da 32 posti (frysbee.js, modello fry_model.js), kit in piazza (fr_kit.js), cassa (fr_booth.js),
   gente e operaio (fr_crowd.js), montaggio in 21 passi (fr_asm.js, fr_steps.js), aiuto (fr_help.js). */
import { buildFrKit, buildMeters, BOOTH_FR, FR_SPOTS, CAS, TICK } from "./fr_kit.js";
import { buildFrAssembly } from "./fr_asm.js";
import { buildCrowdFR } from "./fr_crowd.js";
import { buildBoothKM } from "./fr_booth.js";
import { FRHELP, FRGUIDE } from "./fr_help.js";
import { V } from "../../engine/util.js";
import { YD, YP, ZL0, ZL1, ZB0, ZBM, ZCM, XBE, XL, XCE, GEN } from "./frysbee.js";

const FRK = new Set(["KeyG", "Backspace", "KeyC", "KeyX", "KeyZ", "KeyK", "KeyB", "KeyN", "ArrowUp", "ArrowDown", "ArrowLeft", "Comma", "Period"]);
const DR = 3.9;
window.GS.registerRide({
  id: "frysbee",
  booth: BOOTH_FR,
  label: "Monto il Frysbee, pedane, scalinata e fari Fun-Led…",
  build({ scene, env, cap, capNoSun }) {
    const KIT = cap(() => buildFrKit(scene)),
      F = KIT.F,
      screen = buildMeters(F),
      booth = capNoSun(() => buildBoothKM(scene, screen, KIT.S, KIT.fl, { booth: BOOTH_FR, spots: FR_SPOTS, shell: F.MF.cassaShell, quadro: F.MF.quadroShell }));
    booth.place(0);
    F.noGroups(booth.group);
    KIT.envRef.e = env;
    KIT.boothRef.b = booth;
    return { ride: KIT.ride, S: KIT.S, screen, booth, fx: KIT.fx, F, KIT };
  },
  floor: (P) => P.F.floor,
  keys: () => (c) => FRK.has(c),
  crowd: (scene, P) => buildCrowdFR(scene, P.F, P.ride),
  assembly: buildFrAssembly,
  net: (P) => P.F,
  seatM: (P) => (i, out, sc) => P.F.seatM(P.F.seats[i], out, sc),
  cam: { envWide: 18, drone: 40, droneUp: 8, lookY: 7, tillR: 3.2, carR: 12 },
  api: {
    FR: true,
    KMHELP: FRHELP,
    KMGUIDE: FRGUIDE,
    DY: YD,
    UX: XBE + 0.05,
    UZ: ZBM,
    // dove passa il piatto quando gira (sul pianerottolo si sta, sul piatto no)
    danger: (me) => me.y > 1.3 && me.y < 6 && Math.hypot(me.x, me.z) < DR + 0.25,
    pushOut: (me) => {
      // fuori dal giro del piatto: sul pianerottolo
      me.x = Math.max(-1.2, Math.min(1.2, me.x));
      me.z = ZL0 + 0.6;
    },
    bordo: () => V(0, 1.45, 0.25), // occhi di chi e' seduto (nel gruppo di sedili)
    FSPOS: (BOOTH) => ({
      get cassa() {
        // al quadro, sul bancone sotto il finestrone verso la giostra
        const q = BOOTH.w(CAS.op[0], CAS.op[1]);
        return [q[0], BOOTH.y, q[1], BOOTH.ry, -0.18];
      },
      cammina: [-0.75, YP, ZBM + 0.4, Math.PI, 0.1],
      pubblico: [0, 0, 22, 0, 0.3],
      sotto: [6, 0, -9, Math.PI + 0.5, 0.25],
      gruppo: [GEN.x, 0, GEN.z + 1.7, Math.PI, -0.05],
    }),
    rimTail: 9.6,
  },
  life: () => {
    const B = BOOTH_FR,
      w = (x, z) => B.w(x, z),
      q0 = w(0, TICK.z0 + 0.35),
      wait = [];
    for (let x = -1.3; x > XL + 0.6; x -= 0.6) wait.push([x, ZBM]);
    for (let x = XL + 0.75; x < XCE - 0.6; x += 0.6) wait.push([x, ZCM]);
    return {
      cash: [...w(CAS.seat[0], CAS.seat[1]), B.y, B.ry],
      owner: [...w(CAS.op[0], CAS.op[1]), B.y, Math.PI + B.ry],
      queue: [q0, w(0, TICK.z1 - 0.3), w(0, TICK.z1 + 0.45), w(0, TICK.z1 + 1.2), w(0.7, TICK.z1 + 1.8), w(-0.7, TICK.z1 + 1.8)],
      backQ: 3,
      wait,
      entry: [[-0.75, ZL1 + 0.2]],
      exit: [[XBE + 1.4, ZBM]],
      work: [
        [0.9, ZL0 + 0.55],
        [-0.9, ZL0 + 0.35],
      ],
      look: [0, 0],
      pub: [-14, 12, 13, 24],
    };
  },
});
void ZB0;
void YD;
