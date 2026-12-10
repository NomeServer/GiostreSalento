/* ===== PACCHETTO CRAZY DANCE =====
   Tutto quello che e' solo del Crazy Dance: piatto inclinato e croci (ride.js), struttura e pedane (structure.js), cassa
   (booth.js), gente (crowd.js), montaggio (assembly.js, plateparts.js). Si registra nel motore con le stesse voci
   delle altre giostre; in api le misure che servono al motore (inquadrature, pavimento, giri). */
import * as THREE from "three";
import { buildRide, TILT, YC, LIFT_MAX, plateRpm, crossRpm } from "./ride.js";
import { buildStructure, floorHeight as floorCrazy, BOOTH as BOOTH_CD, planeY, DECK_Y, XL } from "./structure.js";
import { buildScreen } from "../../engine/screen.js";
import { buildBooth } from "./booth.js";
import { buildLights } from "../../engine/lightsfx.js";
import { buildCrowd } from "./crowd.js";
import { buildAssembly } from "./assembly.js";

const CDK = new Set(["KeyB", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Comma", "Period"]);
window.GS.registerRide({
  id: "crazy",
  booth: BOOTH_CD,
  label: "Monto il semirimorchio, il piatto, pedana, ringhiere e fari Fun-Led…",
  build({ scene, env, cap, capNoSun }) {
    const ride = cap(() => buildRide(scene)),
      S = cap(() => buildStructure(scene)),
      screen = buildScreen(),
      booth = capNoSun(() => buildBooth(scene, screen, S)),
      fx = cap(() => buildLights(scene, S, ride, booth, env));
    return { ride, S, screen, booth, fx, F: null, KIT: null };
  },
  floor: () => floorCrazy,
  keys: (tkey) => (c) => (!!tkey[c] && c !== "KeyE") || CDK.has(c),
  crowd: (scene, P) => buildCrowd(scene, P.ride),
  assembly: buildAssembly,
  net: (P) => P.ride,
  seatM: (P) => (i, out, sc) => {
    const s = P.ride.seats[i];
    if (!s) return out;
    const n = P.ride.carNode(s.car);
    n.updateWorldMatrix(true, false);
    return out.multiplyMatrices(n.matrixWorld, new THREE.Matrix4().makeTranslation(s.q ? 0.27 : -0.27, 0.6 - 0.93 * sc, -0.44));
  },
  cam: { envWide: 0, drone: 24, droneUp: 0, lookY: 1.9, tillR: 2.9, carR: 7.65 },
  // la vita attorno alla giostra quando non c'e' un giocatore (engine/complife.js): coordinate della giostra
  life: () => {
    const B = BOOTH_CD,
      ZB = B.z + 1.46,
      wait = [];
    for (const z of [10.6, 9.95, 9.35])
      for (let x = -6.3; x < 7.0; x += 0.66)
        if (!(z > 10.4 && x < -3.6)) wait.push([x + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * 0.2]);
    return {
      cash: [B.x, B.z + 0.46, B.y, 0],
      owner: [B.x + 0.72, B.z - 0.1, B.y, -0.35],
      queue: [...Array(8).keys()].map((i) => [B.x - 0.05 + i * 0.62, ZB + 0.46]),
      backQ: 0,
      wait,
      entry: [
        [-2.6, 8.2],
        [2.6, 8.2],
      ],
      exit: [
        [-6.6, 9.5],
        [6.6, 9.5],
      ],
      work: [
        [-3.9, 8.6],
        [3.9, 8.6],
      ],
      look: [0, 0],
      pub: [-15, 15, 12.4, 23],
    };
  },
  api: { TILT, YC, LIFT_MAX, plateRpm, crossRpm, floorCrazy, planeY, DECK_Y, XL },
});
