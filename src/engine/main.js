import * as THREE from "three";
import { store, diario } from "./profile.js";
import "./gs_mods.js"; // i moduli del motore a disposizione dei pacchetti delle giostre (lo scrive build.mjs)
import { buildMulti } from "./multi.js";
import { buildBrani } from "./mybrani.js";
import { buildProfileUI } from "./profile_ui.js";
import { staleFrozen } from "./freeze.js";
import * as FREEZE from "./freeze.js";
import { buildMerger } from "./merge.js";
import { disposeRoots } from "./dispose.js";
import { buildSharer } from "./share.js";
import { rideDef, loadRide, loadRides } from "./ridedef.js";
import { kitFloorLocal } from "./complife.js";
import { buildPiazza } from "../piazza/piazza_kits.js";
import { COMP } from "../piazza/company.js";
import { LOTTO, LOTTO0, CORSIA, SPOSTA, spostaMondo } from "../piazza/piazzale.js";
import { rideBack, carSpot, placeCar, buildParkedCar, carHit } from "./ridecar.js";
import { prewarm } from "./prewarm.js";
// misure delle giostre: le danno i loro pacchetti (si leggono solo quando il pacchetto e' caricato)
const CZ = () => rideDef("crazy").api,
  FSA = () => rideDef("freestyle").api,
  KMA = () => rideDef(RC.id === "frysbee" ? "frysbee" : "kamikaze").api;
import { packMirror } from "./netpack.js";
import {
  captureRoots,
  collect,
  mirrorWriter,
  buildRemoteKit,
  mirrorApply,
  mirrorSmooth,
  kitFor,
  saveL,
  restoreL,
  noSunRoots,
  noSunFleet,
} from "./mirror.js";
import { buildAudio as buildAudio2 } from "./audio.js";
import { V, clamp, lerp, smooth, L, NL } from "./util.js";
import { buildMaterials } from "./materials.js";
import { buildEnv } from "./env.js";
import { PROGRAMS } from "./lightsfx.js";
import { buildDJ } from "./djscreen.js";
import { buildPost } from "./post.js";
import { buildAudio } from "./audio.js";
import { buildVoice, PHRASES, promoPrice } from "./voice.js";
import { buildTill } from "./till.js";
import { SITE, has } from "./site.js";
import { RIDES } from "./rides.js";
import { caricaViaggio, rifaiControllo } from "./viaggio_load.js";
import { buildTouch } from "./touch.js";
import { buildMini } from "./minipanel.js";

const $ = (s) => document.querySelector(s),
  Q = new URLSearchParams(location.search);
const tick = () => new Promise((r) => setTimeout(r, 0));
const load = async (p, t) => {
  $("#bar").style.width = p + "%";
  $("#ltxt").textContent = t;
  await tick();
  await tick();
};
const cfg = Object.assign(
  { quality: "alta", auto: true, vol: 6, bassi: 5, alti: 5, sens: 1 },
  JSON.parse(store.getItem("cds") || "{}"),
);
if (cfg.qAuto === undefined) cfg.qAuto = !/"quality"/.test(store.getItem("cds") || "");
const save = () => store.setItem("cds", JSON.stringify(cfg));
// giostra scelta nel menu: all'avvio si costruisce solo quella
const RC = RIDES.find((r) => r.id === (Q.get("ride") || cfg.ride)) || RIDES[0],
  FR = RC.id === "frysbee", // il Frysbee usa la base del Kamikaze (pendolo, cassa, gente), con le sue misure
  KZ = RC.id === "kamikaze" || FR, // il Kamikaze usa la stessa base del Free Style (cassa, gente, operai), con le sue regole
  FS = RC.id === "freestyle" || KZ;
// la giostra (dal suo pacchetto, caricato all'avvio): costruzione, pavimento, cassa, comandi, montaggio, rete
let RD, BOOTH;
window.addEventListener("error", (e) => {
  if ($("#ltxt")) $("#ltxt").textContent = "Errore: " + e.message;
});

// registro degli ultimi errori (si legge nella console, o con __cds.log() aprendo il gioco con ?dev): utile quando qualcosa si rompe da te
// viaggio sospeso ("in arrivo"): false per riaccenderlo
// istanze del gioco che il pacchetto del viaggio deve usare (controllo all'avvio del pacchetto)
window.GS = window.GS || {};
window.GS.core = { THREE, freeze: FREEZE, build: __BUILD__ }; // il pacchetto del viaggio controlla che combacino
const LOG = [];
const logE = (what, e) => {
  const m = `${new Date().toLocaleTimeString()} ${what}: ${(e && (e.message || e.reason || e)) || "?"}`;
  LOG.push(m + (e && e.stack ? "\n" + String(e.stack).slice(0, 600) : ""));
  if (LOG.length > 30) LOG.shift();
  try {
    diario(LOG);
  } catch (x) {}
  console.error(m, e);
  return m;
};
window.addEventListener("error", (e) => logE("errore", e.error || e));
window.addEventListener("unhandledrejection", (e) => logE("errore", e.reason));
async function boot() {
  await loadRide(RC.id);
  RD = rideDef(RC.id);
  BOOTH = RD.booth;
  const cv = $("#c");
  // iPad (anche quando Safari si presenta come Mac): pulsanti a schermo per i tasti che la tastiera dell'iPad non ha,
  // e la visuale si gira trascinando se il blocco del cursore non c'e'
  const IPAD = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let noLock = false;
  if (IPAD) document.body.classList.add("ipad");
  document.addEventListener("pointerlockerror", () => {
    noLock = true;
  });
  const renderer = new THREE.WebGLRenderer({
    canvas: cv,
    antialias: false,
    powerPreference: "high-performance",
    stencil: false,
    preserveDrawingBuffer: false,
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(66, 1, 0.06, 260);
  camera.rotation.order = "YXZ";
  scene.add(camera);
  /* LUCI DI RISERVA: three.js ricompila TUTTI i materiali quando cambia il numero di luci accese (o di quelle che fanno ombra):
     fine montaggio (si accende la luce della piazza), cambio d'orario, fari del camion, luci della giostra dell'altro giocatore...
     = scatti di decine di secondi. Qui il numero resta sempre lo stesso: per ogni tipo si aggiungono luci spente (intensita' 0)
     fino al massimo visto finora (piu' un margine), cosi' i programmi dei materiali non cambiano mai. */
  {
    const PADG = new THREE.Group(),
      pad = { PointLight: [], SpotLight: [], DirectionalLight: [], HemisphereLight: [] },
      // tetto fisso di luci vere per ogni immagine (le piu' vicine e accese): i programmi dei materiali restano sempre
      // uguali e leggeri. Con tutte le luci di piazza, compagni e camion insieme la scheda video impiegava quasi un minuto
      // a prepararli (e poteva bloccarsi: schermo nero)
      hi = { PointLight: 10, SpotLight: 8, DirectionalLight: 1, HemisphereLight: 1, spotSh: 4, dirSh: 1 },
      mk = {
        PointLight: () => new THREE.PointLight(0xffffff, 0, 1, 2),
        SpotLight: () => new THREE.SpotLight(0xffffff, 0, 1, 0.5, 0, 2),
        DirectionalLight: () => new THREE.DirectionalLight(0xffffff, 0),
        HemisphereLight: () => new THREE.HemisphereLight(0, 0, 0),
      };
    PADG.userData.keep = 1;
    scene.add(PADG);
    let all = [],
      scanT = 0;
    const effVis = (o) => {
      for (; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    const padLights = () => {
      if (--scanT < 0) {
        scanT = 45;
        all = [];
        scene.traverse((o) => {
          if (o.isLight && o.parent !== PADG) all.push(o);
        });
      }
      const n = { PointLight: 0, SpotLight: 0, DirectionalLight: 0, HemisphereLight: 0, spotSh: 0, dirSh: 0 };
      for (const l of all) {
        if (!(l.type in n) || !l.visible || !effVis(l)) continue;
        n[l.type]++;
        if (l.castShadow && l.type === "SpotLight") n.spotSh++;
        if (l.castShadow && l.type === "DirectionalLight") n.dirSh++;
      }
      for (const t in pad) {
        const need = hi[t] - n[t],
          P = pad[t];
        while (P.length < need) {
          const l = mk[t]();
          l.userData.keep = 1;
          l.userData.padL = 1;
          if (l.shadow) {
            l.shadow.autoUpdate = false;
            l.shadow.needsUpdate = false;
            l.shadow.mapSize.set(16, 16);
          }
          if (l.target) PADG.add(l.target);
          PADG.add(l);
          P.push(l);
        }
        // le luci di riserva che "fanno ombra" tengono fisso anche il numero delle ombre (la loro mappa non si disegna mai)
        let sh = t === "SpotLight" ? hi.spotSh - n.spotSh : t === "DirectionalLight" ? hi.dirSh - n.dirSh : 0;
        P.forEach((l, i) => {
          l.visible = i < need;
          l.intensity = 0;
          if (l.shadow) {
            const c = l.visible && sh-- > 0;
            if (l.castShadow !== c) l.castShadow = c;
          }
        });
      }
    };
    // luci delle giostre (uniform comuni a tutti i materiali): un numero non valido (NaN, infinito) rovinerebbe
    // tutta l'immagine; si azzera prima di disegnare
    const LK = ["uLA", "uLB", "uLC", "uFP", "uFC", "uFD"];
    const sanL = () => {
      for (const k of LK)
        for (const v of L[k].value) {
          if (!isFinite(v.x)) v.x = 0;
          if (!isFinite(v.y)) v.y = 0;
          if (!isFinite(v.z)) v.z = 0;
        }
    };
    // (prima di preparare gli shader: conta subito tutte le luci, cosi' i programmi si fanno col numero giusto)
    renderer.padNow = () => {
      scanT = -1;
      padLights();
    };
    // per ogni immagine: si tengono le luci accese piu' vicine alla camera fino al tetto, le altre si spengono solo
    // per quel disegno (e i faretti oltre il tetto delle ombre illuminano senza ombra). Vale per tutte le giostre.
    const offL = [],
      noSh = [],
      cand = { PointLight: [], SpotLight: [], DirectionalLight: [], HemisphereLight: [] };
    // ombre dei faretti per distanza dalla camera: vicino (sotto 20 m) si ridisegnano a ogni immagine, a media distanza
    // ogni ~66 ms, lontano (oltre 45 m) ogni ~250 ms (approssimate: la giostra lontana che gira ha l'ombra un po' a scatti).
    // Ogni ombra ridisegna tutta la scena: era il costo piu' grosso della piazza. Fasce con isteresi (niente salti avanti
    // e indietro sul confine); subito un ridisegno se l'ombra non c'e' ancora o se il faretto riprende a fare ombra.
    const SH_MS = [0, 66, 250],
      SH_UP = [21, 46],
      SH_DN = [19, 44];
    const SHB = 1 << FREEZE.SHADOW_L;
    // PORTATA UTILE delle ombre dei faretti: la telecamera d'ombra si ferma dove la luce del faretto scende sotto SH_EMIN
    // (stessa caduta dello shader: I * (1-(d/D)^4)^2 / d^decay, con I = la piu' alta vista finora, il programma luci la fa
    // salire e scendere). Esatto per costruzione: chi fa ombra sta fra il faretto e chi la riceve, quindi un oggetto oltre
    // la portata oscura solo superfici oltre la portata, dove la luce non si vede gia' piu'. Toglie dalle passate d'ombra
    // cio' che sta lontano (le giostre dei compagni ai margini). Il valore di SH_EMIN viene dalle foto (ombre_portata.mjs).
    const SH_EMIN = { v: 0.15 };
    const shRange = (l) => {
      const u = l.userData,
        I = (u._shI = Math.max(u._shI || 0, l.intensity)),
        D = l.distance,
        k = l.decay,
        E = (d) => (I * (D > 0 ? Math.max(0, 1 - (d / D) ** 4) ** 2 : 1)) / Math.max(d ** k, 0.01);
      let a = 0.5,
        b = D > 0 ? D : 500;
      if (E(b) >= SH_EMIN.v) return b;
      for (let i = 0; i < 24; i++) {
        const m = (a + b) / 2;
        if (E(m) >= SH_EMIN.v) a = m;
        else b = m;
      }
      return b;
    };
    const shRangeOn = (l) => {
      const s = l.shadow;
      if (s.userData_range) return;
      s.userData_range = true;
      const um = s.updateMatrices;
      s.updateMatrices = function (light) {
        um.call(this, light);
        if (SH_EMIN.v <= 0) return;
        const c = this.camera,
          R = Math.max(c.near + 1, shRange(light));
        if (R < c.far) {
          c.far = R;
          c.updateProjectionMatrix();
          THREE.LightShadow.prototype.updateMatrices.call(this, light);
        }
      };
    };
    const shLod = (l) => {
      const s = l.shadow,
        u = l.userData,
        d = Math.sqrt(u._d),
        now = performance.now();
      if (s.autoUpdate) s.autoUpdate = false;
      let k = u._shK ?? 0;
      while (k < 2 && d > SH_UP[k]) k++;
      while (k > 0 && d < SH_DN[k - 1]) k--;
      u._shK = k;
      if (!s.map || !u._shOn || k === 0) {
        s.needsUpdate = true;
        // sfasate: i faretti lontani non si ridisegnano tutti nella stessa immagine
        u._shT = now - Math.random() * SH_MS[k];
      } else if (now - u._shT >= SH_MS[k]) {
        s.needsUpdate = true;
        u._shT = now;
      }
      u._shOn = true;
    };
    // quiet: il disegno non fa ombre (es. il mini quadro: shadowMap spenta): si scelgono le luci come sempre (il numero
    // resta fisso, i programmi non cambiano) ma non si programma nessun aggiornamento d'ombra, che resterebbe in sospeso
    // e lo farebbe il disegno principale (regola: il render del mini quadro e' ermetico)
    const budget = (cam, quiet = false) => {
      if (scanT < 0 || !all.length) {
        scanT = -1;
        padLights();
      }
      const cx = cam.matrixWorld.elements[12],
        cy = cam.matrixWorld.elements[13],
        cz = cam.matrixWorld.elements[14];
      for (const t in cand) cand[t].length = 0;
      for (const l of all) {
        if (!l.visible || !(l.type in cand)) continue;
        if (!(l.intensity > 0) || !effVis(l)) {
          // spenta (intensita' 0) o dentro un gruppo nascosto: non conta
          l.userData._shOn = false;
          if (l.intensity <= 0 && l.type !== "HemisphereLight") {
            l.visible = false;
            offL.push(l);
          }
          continue;
        }
        const e = l.matrixWorld.elements;
        l.userData._d = (e[12] - cx) ** 2 + (e[13] - cy) ** 2 + (e[14] - cz) ** 2;
        cand[l.type].push(l);
      }
      let sh = hi.spotSh;
      for (const t in cand) {
        const c = cand[t],
          max = hi[t];
        if (c.length > max || t === "SpotLight") c.sort((a, b) => a.userData._d - b.userData._d);
        for (let i = 0; i < c.length; i++) {
          const l = c[i];
          if (i >= max) {
            l.visible = false;
            l.userData._shOn = false;
            offL.push(l);
          } else if (t === "SpotLight" && l.castShadow) {
            if (sh > 0) {
              sh--;
              // i gusci d'ombra delle giostre montate (freeze.js) stanno su uno strato che vedono solo i faretti
              if (!(l.shadow.camera.layers.mask & SHB)) l.shadow.camera.layers.enable(FREEZE.SHADOW_L);
              shRangeOn(l);
              if (!quiet) shLod(l);
            } else {
              l.castShadow = false;
              l.userData._shOn = false;
              noSh.push(l);
            }
          }
        }
      }
    };
    const unbudget = () => {
      for (const l of offL) l.visible = true;
      for (const l of noSh) l.castShadow = true;
      offL.length = noSh.length = 0;
    };
    renderer.lightBudget = (cam) => budget(cam);
    renderer.shEmin = SH_EMIN; // per le prove (ombre_portata.mjs): 0 = portata intera
    renderer.lightUnbudget = unbudget;
    const r0 = renderer.render.bind(renderer);
    renderer.render = (sc, cam) => {
      if (sc !== scene) return r0(sc, cam);
      const sm = renderer.shadowMap;
      budget(cam, !sm.enabled || (!sm.autoUpdate && !sm.needsUpdate));
      padLights();
      sanL();
      try {
        return r0(sc, cam);
      } finally {
        unbudget();
      }
    };
  }
  await load(8, "Genero i materiali…");
  buildMaterials();
  await load(38, "Allestisco il luna park…");
  const myRoots = [],
    cap = (f) => captureRoots(scene, myRoots, f),
    capNoSun = (f) => noSunRoots(scene, myRoots, f);
  /* due modi (menu): PIAZZALE = la mia giostra da sola, il terreno di sempre; PIAZZA = le giostre insieme con la
     riunione (piazzale.js, piazza_kits.js), il terreno grande. Il modo si sceglie dal menu e si tiene per la sessione;
     ?modo=piazza o ?modo=piazzale nell'indirizzo lo forzano (prove). La piazza c'e' solo in partita da solo. */
  const PIAZZA = (Q.get("modo") || sessionStorage.getItem("modo")) === "piazza";
  const env = PIAZZA ? buildEnv(scene, 0, LOTTO, CORSIA) : buildEnv(scene, RD.cam.envWide);
  // lo zoom del drone: nella piazza arriva a inquadrare tutto il terreno (nel piazzale resta fermo a 34 m)
  const DRONE_MAX = PIAZZA ? Math.ceil(Math.max(-LOTTO.x0, LOTTO.x1, -LOTTO.z0, LOTTO.z1) * 1.15) : 34;
  // ombre del sole: solo i pezzi delle giostre (layer SUN_L). Le ombre dei fari delle giostre restano su tutto
  const SUN_L = 5;
  env.sun.shadow.camera.layers.set(SUN_L);
  await load(58, RD.label);
  // la mia giostra: stessa costruzione (e stesso ordine dei pezzi) della giostra dell'altro giocatore
  const P = RD.build({ scene, env, cap, capNoSun }),
    KIT = P.KIT,
    FF = P.F,
    ride = P.ride,
    st = ride.state,
    S = P.S;
  await load(74, "Arriva la gente…");
  const crowd = RD.crowd(scene, P);
  await load(80, "Cablaggio del quadro comandi…");
  const screen = P.screen,
    booth = P.booth,
    fx = P.fx;
  if (FS) {
    try {
      if (store.getItem("fsCassa") === "1") {
        booth.place(1);
        crowd.place();
      }
    } catch (e) {
      /* niente */
    }
    KIT.boothRef.b = booth;
    for (const c of S.col) if (c.t === undefined) c.t = "cassa";
  }
  const audio = buildAudio(),
    dj = buildDJ(booth.djCanvas);
  // la console parte con le canzoni della cartella musica/ (elenco scritto da build.mjs)
  if (audio.addLib()) audio.libDefault = true;
  const post = buildPost(renderer, scene, camera);
  const torch = new THREE.SpotLight(0xfff2d8, 0, 14, 0.5, 0.6, 1.6);
  torch.position.set(0.15, -0.15, 0);
  torch.target.position.set(0, 0, -5);
  camera.add(torch, torch.target);

  /* ---------- riflessi dinamici ---------- */
  const proxy = env.proxy,
    strips = [];
  for (let i = 0; i < NL; i++) {
    const m = new THREE.MeshBasicMaterial();
    const b = new THREE.Mesh(i === 10 && !FS ? new THREE.SphereGeometry(0.5, 12, 8) : new THREE.BoxGeometry(1, 1, 1), m);
    if (i !== 10 || FS) {
      const a = L.uLA.value[i],
        c = L.uLB.value[i],
        d = c.clone().sub(a),
        l = d.length();
      b.position.copy(a).add(c).multiplyScalar(0.5);
      b.scale.set(0.22, 0.22, l);
      b.lookAt(c);
    }
    proxy.add(b);
    strips.push(m);
  }
  const pf = S.poles.map((p) => {
    const m = new THREE.MeshBasicMaterial();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.2), m);
    b.position.copy(p.top);
    b.lookAt(0, 2, 0);
    proxy.add(b);
    return m;
  });
  const pfair = env.fair.length
    ? new THREE.Mesh(new THREE.BoxGeometry(13, 4, 1), new THREE.MeshBasicMaterial({ color: 0x8a6a30 }))
    : null;
  if (pfair) {
    pfair.position.set(8, 4, env.fairZ - 1);
    proxy.add(pfair);
  }
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const cubeCam = new THREE.CubeCamera(0.1, 200, cubeRT);
  cubeCam.position.set(0, 3.3, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null,
    envT = 0;
  function updateEnv(dt, force) {
    envT -= dt;
    if (envT > 0 && !force) return;
    envT = 0.14;
    strips.forEach((m, i) => {
      const c = L.uLC.value[i];
      const k = i === 10 ? 0.5 : i === 12 ? 0.5 : 0.9;
      m.color.setRGB(c.x * k + 0.01, c.y * k + 0.01, c.z * k + 0.01);
    });
    pf.forEach((m, i) => {
      const w = fx.whiteL * 26,
        o = S.washMats[i].color;
      m.color.setRGB(w + o.r * 1.5, w + o.g * 1.5, w + o.b * 1.5);
    });
    const day = env.mode === "giorno",
      wl = fx.whiteL,
      a = fx.avg;
    env.proxyGround.color.setScalar(day ? 0.3 : 0.012);
    env.proxyDeck.color.setRGB(
      day ? 0.5 : 0.02 + a.r * 0.28 + wl * 0.3,
      day ? 0.48 : 0.02 + a.g * 0.28 + wl * 0.29,
      day ? 0.45 : 0.02 + a.b * 0.28 + wl * 0.27,
    );
    env.proxyTrees.color.setRGB(
      day ? 0.05 : 0.002 + a.r * 0.03 + wl * 0.02,
      day ? 0.08 : 0.003 + a.g * 0.03 + wl * 0.025,
      day ? 0.03 : 0.002 + a.b * 0.03 + wl * 0.02,
    );
    if (pfair) pfair.material.color.set(0xc09040).multiplyScalar(day ? 0.6 : 1.2);
    const ac = renderer.autoClear;
    renderer.autoClear = true;
    cubeCam.update(renderer, proxy);
    envRT = pmrem.fromCubemap(cubeRT.texture, envRT);
    renderer.autoClear = ac;
    scene.environment = envRT.texture;
  }

  const floorHeight = RD.floor(P);
  /* ---------- stato del gioco ---------- */
  let demo = true,
    menuOpen = true,
    MODE = "menu",
    NET = null;
  /* i compagni nel piazzale (piazza_kits.js): solo in partita da solo e fuori dal viaggio. KITS() = i kit che ci sono
     in scena adesso: quelli del viaggio se il viaggio e' acceso, se no quelli del piazzale (o nessuno) */
  let PZ = null;
  const pzOn = () => !!(PZ && !(NET && NET.on) && !(J && J.on));
  const KITS = () => (J && J.on && J.kits ? J.kits : pzOn() ? PZ.kits : null);
  const mirOn = (k) => !!(J && J.on && J.mirrorOn === k.id);
  const ctl = booth.ctl;
  let toastT = 0;
  const toast = (t, s = 2.8) => {
    $("#toast").textContent = t;
    $("#toast").style.opacity = 1;
    toastT = s;
  };
  // i miei brani (menu -> Musica -> Aggiungi musica): file scelti dal giocatore, salvati solo su questo dispositivo.
  // Si sommano alle canzoni di musica/ (elenco.js, il percorso del PC), non le sostituiscono.
  const brani = buildBrani({ audio, toast, $, cambia: () => mplay() });
  // play visibile: su iOS un brano parte solo da un tocco vero, quindi finche' in questa visita non ne e' partito uno
  // c'e' il bottone "Musica" in alto (e "Suona" nel menu)
  let musOk = false;
  const mplay = () => ($("#mplay").hidden = musOk || !audio.user.length);
  audio.onPlaying = () => ((musOk = true), mplay());
  audio.onBlocked = () => {
    musOk = false;
    mplay();
    toast("Tocca ▶ Musica per far partire i brani", 4);
  };
  const musGo = () => {
    audio.init();
    if (!audio.user.length) return toast("Nessun brano: Aggiungi musica (mp3 o m4a)", 3);
    if (audio.curUser()) {
      if (!audio.playing) audio.play();
    } else audio.randomLib(true);
    audio.shuffle = true;
    toast("♪ " + audio.title(), 3);
  };
  $("#mplay").onclick = musGo;
  $("#mgo").onclick = musGo;
  brani.carica().then((n) => {
    if (n && !audio.libN) {
      audio.libDefault = true;
      if (audio.ready && !audio.libDone) {
        audio.libDone = 1;
        audio.shuffle = true;
        audio.randomLib(false);
      }
    }
    mplay();
    audio.braniPronti = true; // per le prove (tools/touch/brani.mjs): caricamento dei brani finito
    // niente canzoni (cartella musica/ vuota o assente, come sul sito pubblicato, e nessun brano mio): lo si dice una volta sola
    if (!audio.user.length && !store.getItem("musicaAvviso2")) {
      store.setItem("musicaAvviso2", 1);
      setTimeout(() => toast("Nessuna canzone: ☰ Menu (Esc) → Musica → Aggiungi musica, mp3 o m4a dal dispositivo", 10), 4000);
    }
  });
  ctl.vol.v = cfg.vol;
  ctl.bassi.v = cfg.bassi;
  ctl.alti.v = cfg.alti;
  const G = {
    gruppo: 0,
    gt: 0,
    prova: { ok: false, A: 0, B: 0, P: 0, S: 0 },
    open: false,
    cheer: 0,
    phase: "spento",
    wasRun: false,
    stillT: 0,
    boardT: 0,
    rides: 0,
    music: false,
    level: 0,
    last: false,
    deliver: (n, w, last) => {
      till.collected += n;
      booth.tkPile.visible = till.collected > 0;
      booth.tkPile.scale.y = clamp(till.collected / 40, 0.2, 4);
      const nm = w && crowd.workers.length > 1 ? w.name : "Operaio";
      toast(
        n
          ? `${nm}: ${last ? "tutto chiuso! " : ""}Ti lascio ${n} bigliett${n === 1 ? "o" : "i"} in cassa`
          : `${nm}: tutto chiuso, vai!`,
        4,
      );
      audio.snap(0.3);
    },
  };
  const till = buildTill({
    toast,
    audio,
    cfg,
    save,
    onSell: (g) => {
      crowd.sell(g);
      if (G.sit === "stool") booth.giveTk();
    },
    onRefuse: (g) => crowd.refuse(g),
    closed: () => {
      booth.drawerOpen = booth.tkOpen = 0;
      booth.saleCash.visible = false;
    },
    opened: () => {
      $("#till").classList.toggle("side", G.sit === "stool");
      if (G.sit === "stool") {
        booth.drawerOpen = booth.tkOpen = 1;
        booth.saleCash.visible = true;
      }
    },
    onQuick: () => {
      crowd.cashier.reach = 1;
      booth.giveTk();
    },
    onAuto: (v) => {
      if (v && G.sit === "stool") stand();
      toast(v ? "Cassiere allo sportello: pensa a tutto chi è in fila" : "Cassiere mandato via: i biglietti li fai tu", 3.5);
    },
  });
  crowd.snap = () => {}; // (niente scatto quando l'operaio apre e chiude maniglioni e cancelletto)
  Object.assign(st, { power: false, mains: false, luci: false, whites: false, auto: false, fumo: false, screenReady: false });
  // giostra spenta del tutto: gruppo fermo e tutti gli interruttori giu' (viaggio nuovo, montaggio). Vale per ogni giostra.
  function allOff() {
    G.gruppo = 0;
    for (const c of Object.values(ctl)) if (c.type !== "pot" && c.type !== "fader" && "on" in c) c.on = false;
    if (KIT && KIT.fl) KIT.fl.power = KIT.fl.ready = false;
    screen.ready = false;
  }
  function gruppo(on) {
    if (on && SITE.on) return toast("Prima finisci il montaggio e i collegamenti", 3);
    if (on && J && J.on && J.crewAway && J.crewAway())
      return toast("Gli operai non sono ancora in piazza: vai a prenderli al deposito con la BMW", 4);
    if (on) {
      if (G.gruppo) return;
      G.gruppo = 1;
      G.gt = 0;
      audio.init();
      audio.crank();
      toast("Gruppo elettrogeno: avviamento…");
    } else {
      if (!G.gruppo) return;
      G.gruppo = 0;
      audio.clunk();
      toast("Gruppo elettrogeno spento");
      G.prova = { ok: false, A: 0, B: 0, P: 0, S: 0 };
    }
  }
  function toggle(id, v) {
    const r = toggle0(id, v);
    if (NET && NET.guest && !NET.own && !NET.remote) NET.ctl(id);
    return r;
  }
  function toggle0(id, v) {
    const c = ctl[id];
    if (!c) return;
    const on = v === undefined ? !c.on : v;
    if (c.on === on) return;
    c.on = on;
    audio.click(c.type === "tog" ? 1 : 0.7);
    if (FS) {
      if (id === "gen" && on && !st.mains)
        toast(FR ? "Non arriva corrente: accendi il gruppo elettrogeno sul secondo rimorchio dietro all'attrazione (tasto 0)" : KZ ? "Non arriva corrente: accendi il gruppo elettrogeno nel cassone grigliato in coda (tasto 0)" : "Non arriva corrente: accendi il gruppo elettrogeno in coda al rimorchio", 4);
      else if (id === "gen" && st.mains) audio.clunk();
      if (id === "mic") voice.set(on);
      if (id === "apri" && on) {
        fsOpen();
        setTimeout(() => {
          c.on = false;
        }, 500);
      }
      hint(c);
      if (id === "emerg")
        toast(
          on
            ? "EMERGENZA! Ripremi il fungo e poi RESET ALLARMI sullo schermo"
            : "Fungo ripristinato: premi RESET ALLARMI sullo schermo",
          4,
        );
      return;
    }
    if (id === "emerg" && on) toast("EMERGENZA! Ripremi il fungo per ripristinare");
    if ((id === "crociA" || id === "crociB" || id === "gen") && st.mains) audio.clunk();
    if (id === "mic") voice.set(on);
    if (id === "gen" && on && !st.mains) toast("Non arriva corrente: accendi il gruppo elettrogeno dietro alla giostra", 4);
    if (id === "gen" && !on && st.mains)
      toast("Generale spento: le luci LED restano accese, le spegni dalla levetta LUCI LED (J)", 4.5);
    if (id === "dir" && Math.abs(st.ws) > 0.05) toast("Le croci frenano e ripartono al contrario");
    hint(c);
  }
  function setPot(id, v) {
    const r = setPot0(id, v);
    if (NET && NET.guest && !NET.own && !NET.remote) NET.ctl(id);
    return r;
  }
  function setPot0(id, v) {
    const c = ctl[id],
      o = c.v;
    c.v = clamp(v, 0, c.max);
    if (c.type === "pot" && Math.floor(o * 2) !== Math.floor(c.v * 2)) audio.click(1.7);
    if (c.type === "fader") {
      cfg[id] = c.v;
      save();
    }
    hint(c);
    if ((id === "potP" || id === "potS") && c.v > 0.15 && o <= 0.15 && st.hold) toast(holdWhy(), 3.2);
  }
  /* ---------- FREE STYLE: regole del quadro ---------- */
  const onDeckMe = () =>
    onMotNow() || me.onMot
      ? false
      : FR
      ? CAM.mode !== "drone" && KMA().danger(me)
      : KZ
      ? CAM.mode !== "drone" && me.y > KMA().DY - 0.1 && me.y < 6 && Math.abs(me.z) > KMA().KZ.gondola.offZ - 0.9 && Math.abs(me.z) < KMA().KZ.gondola.offZ + 0.9 && Math.abs(me.x) < 5.4 // dove passano le gondole
      : CAM.mode !== "drone" && me.y > 1.2 && Math.abs(me.x) < 5.05 && Math.abs(me.z) < 4.8;
  function fsWhy() {
    if (!st.power) return st.mains ? "Metti il consenso operatore (G)" : "Manca corrente";
    if (st.emerg) return "Emergenza inserita";
    if (st.alarm) return "Allarme: premi RESET ALLARMI sullo schermo";
    if (!FF.allClosed()) return "Maniglioni aperti: dì «vai chiudi» agli operai";
    if (crowd.gateOpen || crowd.gj) return "Il cancelletto dell’entrata è ancora aperto: dì «vai chiudi»";
    if (crowd.job || crowd.pend || crowd.onDeck()) return "C’è ancora qualcuno sulla pedana";
    // gente che sta ancora salendo o scendendo dalle gondole: si parte solo a bracci fermi e tutti seduti
    if (crowd.agents.some((a) => a.state === "sale" || a.state === "siede" || a.state === "scende"))
      return "C’è gente che sta ancora salendo o scendendo: aspetta che siano tutti seduti o giù";
    if (me.y > 9 && !onMotNow()) return "C’è una persona sulla pedanina dell’anta";
    if (onDeckMe()) return FR ? "Sei sul piatto! Scendi sul pianerottolo prima di partire" : KZ ? "Sei dove passano le gondole! Sali sulla pedana prima di partire" : "Sei sulla pedana! Scendi prima di far partire";
    return "";
  }
  // manuale: START (o DISCESA) -> maniglioni in forma, pedana giu', poi la guida con la levetta e' tua
  function fsManStart() {
    if (st.mstep)
      return toast(
        st.mstep === "guida" ? "Stai già guidando: levetta ↑ ↓, Y sgancia le vetture" : "Aspetta: preparazione in corso",
        2.5,
      );
    const w = fsWhy();
    if (w) return toast(w, 3);
    if (FF.deckU < 0.99) return toast("La pedana deve essere su (U)", 3);
    const r = FF.manStart();
    if (r === "ok") {
      audio.snap(1);
      FF.manRun = true;
      toast("MANUALE: i maniglioni prendono forma, poi scende la pedana", 4);
    } else toast(r === "braccio" ? "Il braccio deve essere fermo in basso" : fsWhy() || "Non si può", 3);
  }
  function fsFree() {
    if (!st.man) return toast("In automatico le vetture le sgancia il programma: lo sgancio a mano è in MANUALE (M)", 3.5);
    if (st.mstep !== "guida") return toast("Prima START: maniglioni in forma e pedana giù", 3);
    FF.setFree(!st.free);
    toast(st.free ? "Vetture SGANCIATE: girano libere" : "Freni vetture INSERITI: le gondole tornano dritte", 2.5);
  }
  function fsStart() {
    if (st.auto) return toast("Programma già in corso", 2);
    if (st.man) return fsManStart();
    const w = fsWhy();
    if (w) return toast(w, 3);
    if (FF.deckU < 0.99) return toast("La pedana deve essere su (U)", 3);
    const r = FF.start();
    if (r === "ok") {
      audio.snap(1);
      toast("START: i maniglioni prendono forma, poi scende la pedana", 4);
    } else toast("Il braccio deve essere fermo in basso", 3);
  }
  function fsStop() {
    if (st.auto) {
      FF.stop();
      toast("STOP: il programma frena e chiude il giro", 3);
    }
  }
  function fsDeck(up) {
    if (!st.power || st.emerg) return toast(fsWhy(), 3);
    if (st.auto) return toast("Comando manuale: aspetta la fine del giro", 2.5);
    if (st.man && st.mstep) {
      if (!up) return fsManStart();
      const r = FF.manUp();
      if (r === "libere") return toast("Prima reinserisci i freni delle vetture (Y)", 3);
      if (r !== "ok")
        return toast(
          st.mstep === "guida" ? "Ferma il braccio in basso e aspetta le gondole" : "Aspetta: preparazione in corso",
          3,
        );
      audio.clunk();
      return toast("Salita pedana: poi si aprono i maniglioni", 2.5);
    }
    if (st.man && !up) return fsManStart();
    if (up) {
      if (Math.abs(st.phi) > 0.06 || Math.abs(st.w) > 0.05 || FF.giM) return toast("Braccio e girella devono essere fermi", 3);
      st.deckT = 1;
      audio.clunk();
      toast("Salita pedana", 1.6);
    } else {
      const w = fsWhy();
      if (w) return toast(w, 3);
      st.deckT = 0;
      FF.gond.forEach((q) => {
        q.tight = 1;
      });
      audio.clunk();
      toast("Discesa pedana", 1.6);
    }
  }
  function fsOpen() {
    if (!ride.still) return toast("Maniglioni bloccati: giostra in moto o pedana bassa", 3);
    if (!st.mains) return toast("Manca corrente", 2);
    FF.gond.forEach((q, i) => {
      q.open = 1;
      q.tight = 0;
      crowd.unboard(i);
    });
    toast("Maniglioni sganciati", 2);
    if (st.man && FF.manRun && !st.mstep) fsEnd();
    if (KZ && FF.run) {
      FF.run = 0;
      fsEnd();
    }
  }
  function fsEnd() {
    const n = crowd.seatedOrBoarding();
    FF.manRun = false;
    for (let i = 0; i < FF.gond.length; i++) crowd.unboard(i);
    if (!G.prova.ok) {
      if (!n && FF.full) {
        G.prova.ok = true;
        audio.cash();
        toast("Giro di prova fatto: la giostra è aperta!", 4.5);
        crowd.spawn(6);
        crowd.boost = 14;
      } else if (!n) toast("Il giro di prova va fatto tutto: ripremi START", 4);
    } else {
      G.rides++;
      till.ride();
      toast(KZ ? "Fine giro: maniglioni sganciati, la gente scende" : "Fine giro: pedana su e maniglioni sganciati", 3);
    }
  }
  if (FS) {
    FF.onEnd = fsEnd;
    FF.onMan = (s) => {
      if (s === "guida")
        toast("Pedana giù: hai l’autorizzazione. Guida con la levetta (↑ ↓), Y sgancia / reinserisce le vetture", 6);
    };
    FF.onFree = (v) => {
      if (v) audio.snap(1);
      audio.hiss ? audio.hiss() : audio.clunk();
      if (v && crowd.seatedOrBoarding()) for (let i = 0; i < 4; i++) setTimeout(() => audio.scream(), i * 420);
    };
  }
  function fsTouch(h) {
    audio.click(2.2);
    if (h.k === "vett") {
      if (st.auto) return toast("Non durante il giro", 2);
      FF.gondRot[h.i] ^= 1;
      toast(`Vettura ${h.i + 1} ${FF.gondRot[h.i] ? "inserita" : "esclusa"}`, 2);
    } else if (h.k === "man") {
      if (st.auto || !ride.still || (st.mstep && st.mstep !== "forma"))
        return toast("Solo a giostra ferma con la pedana su", 2.5);
      if (FF.manOff) FF.manOff();
      st.man = !st.man;
      if (st.man) {
        G.vg = ctl.velG.v;
        ctl.velG.v = 0;
      } else ctl.velG.v = Math.max(1, G.vg || 6);
      toast(
        st.man
          ? "MANUALE: fai chiudere i maniglioni, poi START (C): forma, pedana giù e guidi tu con la levetta ↑ ↓; Y sgancia le vetture; braccio fermo e U per finire"
          : "AUTOMATICO",
        4,
      );
    } else if (h.k === "rot") {
      st.rot = !st.rot;
      toast("Rotazione vetture " + (st.rot ? "ON" : "OFF"), 2);
    } else if (h.k === "reset") {
      if (st.emerg) return toast("Prima rialza il fungo di emergenza", 2.5);
      st.alarm = "";
      toast("Allarmi azzerati", 1.8);
    } else if (h.k === "home") screen.page = 0;
    else if (h.k === "alarm") screen.page = 2;
    else if (h.k === "next") screen.page = (screen.page + 1) % 3;
    else if (h.k === "prev") screen.page = (screen.page + 2) % 3;
  }
  // operatore: guida lui la giostra (chiama, fa chiudere, START) come il cassiere fa i biglietti
  function setOper(v) {
    crowd.oper.on = v;
    G.opT = 0;
    if (v && st.man && !st.auto && ride.still) fsTouch({ k: "man" });
    toast(v ? "Operatore al quadro: pensa lui ai giri (B per mandarlo via)" : "Operatore mandato via: al quadro ci pensi tu", 4);
  }
  function operRun(dt) {
    const o = crowd.oper;
    if (!o.on || demo || SITE.on) return;
    G.opT = (G.opT || 0) + dt;
    if (st.auto || crowd.task()) {
      if (st.auto) G.opT = 0;
      return;
    }
    if (G.gruppo !== 2 || st.emerg) return;
    if (!ctl.gen.on) {
      if (G.opT > 1.5) {
        o.reach = 1;
        toggle("gen", true);
        G.opT = 0;
      }
      return;
    }
    if (st.alarm) {
      if (G.opT > 2) {
        o.reach = 1;
        fsTouch({ k: "reset" });
        G.opT = 0;
      }
      return;
    }
    if (!ctl.led.on && env.mode !== "giorno") toggle("led", true);
    if (st.man) return;
    const n = crowd.seatedOrBoarding(),
      why = fsWhy();
    if (!G.prova.ok) {
      if (!why && !n && G.opT > 4) {
        o.reach = 1;
        fsMom(ctl.start);
        G.opT = 0;
      }
      return;
    }
    if (n && crowd.allClosed() && !why) {
      if (G.opT > 3) {
        o.reach = 1;
        fsMom(ctl.start);
        G.opT = 0;
      }
      return;
    }
    if (!ride.barOpen.some((q) => q > 0.5) || !crowd.gateOpen) return;
    if (crowd.boardingLeft()) {
      G.opT = Math.min(G.opT, 14);
      return;
    }
    if ((n >= 14 && G.opT > 6) || (n >= 4 && G.opT > 34)) {
      cmd("chiudi");
      G.opT = 0;
    } else if (G.opT > 45) {
      cmd("inizia");
      G.opT = 10;
    }
  }
  function fsMom(c) {
    c.t = 0.25;
    audio.click(1);
    if (c.id === "start") fsStart();
    else if (c.id === "stop") fsStop();
    else if (c.id === "su") fsDeck(true);
    else if (c.id === "giu") fsDeck(false);
    else if (c.id === "sgancio") fsFree();
    else if (c.id === "freno") c.t = 1.2;
    else if (c.id === "acc" || c.id === "spSx" || c.id === "spDx") c.t = 0.6;
  }
  function fsApply() {
    const mains = demo || G.gruppo === 2,
      power = mains && ctl.gen.on && !ctl.emerg.on;
    st.mains = mains;
    st.power = power;
    st.emerg = ctl.emerg.on;
    st.luci = mains;
    st.motors = power;
    st.whites = ctl.led.on;
    st.funled = ctl.fun ? ctl.fun.on : true;
    st.screenReady = KIT.fl.ready;
    if (st.emerg && mains && !st.alarm) st.alarm = "EMERGENZA PREMUTA";
    if (KZ) {
      // guida a mano: due bottoni rossi, ACCELERATORE (tieni premuto, o freccia su) e FRENO (tieni premuto, o X / freccia giu')
      // Frysbee: una levetta come al Free Style (avanti spinge, indietro frena)
      const frLev = FR ? (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown || keys.KeyX ? 1 : 0) || (drag && drag.joy ? drag.v : 0) : 0;
      // Kamikaze: due bottoni rossi, SPINTA A SINISTRA (o freccia sinistra) e SPINTA A DESTRA (o freccia destra);
      // niente acceleratore e niente freno: si dondola e si ferma spingendo da una parte e dall'altra
      const KS = !!ctl.spSx,
        spL = KS && (!!keys.ArrowLeft || (ctl.spSx.t || 0) > 0),
        spR = KS && (!!keys.ArrowRight || (ctl.spDx.t || 0) > 0);
      let accH = FR ? frLev > 0.3 : KS ? spL !== spR : !!keys.ArrowUp || (ctl.acc && (ctl.acc.t || 0) > 0);
      // da fermo non si spinge se c'e' gente che sale o scende, maniglioni aperti o qualcuno sulla pedana
      if (accH && !st.auto && ride.still && st.power && !demo) {
        const w = fsWhy();
        if (w) {
          accH = false;
          if (!(G.kzWhyT > performance.now())) {
            G.kzWhyT = performance.now() + 3000;
            toast(w, 2.5);
          }
        }
      }
      st.acc = accH ? 1 : 0;
      if (KS) {
        if (spL !== spR) st.dir = spL ? -1 : 1;
        st.brake = false;
        ctl.spSx.lit = mains && accH && spL;
        ctl.spDx.lit = mains && accH && spR;
      } else {
        st.dir = ctl.dirG.on ? -1 : 1;
        st.brake = FR ? frLev < -0.3 : !!keys.KeyX || !!keys.ArrowDown || (ctl.freno.t || 0) > 0;
        ctl.freno.lit = mains && st.brake;
        if (ctl.acc) ctl.acc.lit = mains && accH;
      }
      if (st.acc > 0.02 && !st.auto && !G.kzRunT && FF.allClosed() && power) FF.run = 1;
    }
    const lv = FR ? (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown || keys.KeyX ? 1 : 0) : KZ ? 0 : (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    FF.giV = ctl.velG.v < 0.15 ? 0 : 0.22 + (ctl.velG.v / 12) * 1.5;
    FF.giD = ctl.dirG.on ? -1 : 1;
    ctl.leva.v = lv || (drag && drag.joy ? drag.v : 0);
    st.lever = st.man && st.mstep === "guida" ? ctl.leva.v : 0;
    ctl.sgancio.lit = mains && !!st.free;
    const why = demo ? "" : fsWhy();
    ctl.start.lit = !!st.auto;
    booth.hl2.emissiveIntensity = mains && (st.auto || (!why && ride.still)) ? 2.2 : 0.05;
    booth.emMat.emissiveIntensity = ctl.emerg.on && mains ? (Math.sin(performance.now() / 90) > 0 ? 1.6 : 0.1) : power ? 0.12 : 0;
    ctl.su.lit = mains && FF.deckU > 0.99;
    screen.msg = !mains
      ? ""
      : st.alarm
        ? "ALLARME: " + st.alarm
        : st.auto
          ? "PROGRAMMA AUTOMATICO IN CORSO"
          : why && power
            ? why.toUpperCase()
            : !power
              ? "CONSENSO OPERATORE ASSENTE"
              : st.man
                ? st.mstep === "guida"
                  ? st.free
                    ? "MANUALE: VETTURE SGANCIATE"
                    : "MANUALE: GUIDA CON LA LEVETTA"
                  : st.mstep
                    ? "MANUALE: MANIGLIONI E PEDANA IN MOVIMENTO"
                    : "MOVIMENTO MANUALE ABILITATO"
                : "MOVIMENTO PEDANA ABILITATO";
    audio.vol = ctl.vol.v / 10;
    audio.bass = ctl.bassi.v / 10;
    audio.treb = ctl.alti.v / 10;
    audio.talk = voice.talk;
    booth.shutT = mains ? 0 : 1;
    L.uShut.value = booth.shut;
  }
  function fsPhases(dt) {
    if (G.gruppo === 1 && (G.gt += dt) > 2) {
      G.gruppo = 2;
      audio.clunk();
      toast("Gruppo in moto: 240 V, 50 Hz");
    }
    if (SITE.on) {
      G.open = false;
      G.phase = "";
      return;
    }
    if (demo) {
      G.open = true;
      if (!st.auto && FF.deckU > 0.99 && (G.dT = (G.dT || 0) + dt) > 2) {
        G.dT = 0;
        FF.gond.forEach((q) => {
          q.open = 0;
        });
        FF.start();
      }
      return;
    }
    const p = G.prova;
    G.cheer = Math.max(0, G.cheer - dt);
    G.open = p.ok && G.gruppo === 2 && ctl.gen.on;
    // Frysbee: la gente si avvicina e fa il biglietto anche durante il giro di prova (sale solo dopo)
    G.sell = (p.ok || FR) && G.gruppo === 2 && ctl.gen.on;
    const w = crowd.task(),
      open = ride.barOpen.some((v) => v > 0.5);
    if (p.ok && G.open && ride.still && !open && !w && !crowd.seatedOrBoarding() && !st.auto && !G.opened) {
      G.opened = 1;
      crowd.open();
    }
    if (crowd.seatedOrBoarding() || st.auto) G.opened = 0;
    if (p.ok && G.open && ride.still && open && !w && !crowd.agents.some((a) => ["scende", "esce"].includes(a.state))) {
      G.boardT += dt;
      if (G.boardT > 15) {
        G.boardT = 9;
        crowd.boardCall();
      }
    } else if (!ride.still || !open) G.boardT = 0;
    operRun(dt);
    const N = {
      forma: "I maniglioni prendono forma",
      scendi: "Scende la pedana",
      gira: "Gira la girella",
      pompa: "Le braccia dondolano a forbice e prendono slancio",
      inverti: "Inversione: controcoppia, si cambia verso",
      giri: "Giri completi a 360°",
      rallenta: "Controcoppia: rallenta",
      45: "Dondolio a 45°",
      90: "Dondolio a 90°",
      270: "Dondolio a 270°",
      360: "Giri completi a 360°",
      a90: "Arrivo a 90° in avanti",
      flip: "Vetture libere!",
      assesta: "Dondola e rallenta da solo",
      frena: "Il braccio frena",
      risali: "Risale la pedana",
    };
    G.phase = !G.gruppo
      ? "Gruppo spento"
      : G.gruppo === 1
        ? "Avviamento del gruppo…"
        : st.emerg
          ? "EMERGENZA"
          : st.alarm
            ? "Allarme: RESET ALLARMI sullo schermo"
            : !ctl.gen.on
              ? "Manca il consenso operatore (G)"
              : st.auto
                ? N[st.step] || "In giro"
                : st.man
                  ? "Manuale"
                  : !p.ok
                    ? "Giro di prova in automatico"
                    : w === "chiude"
                      ? "Gli operai chiudono i maniglioni"
                      : w === "consegna"
                        ? "L’operaio scende e porge i biglietti dalla finestra"
                        : w === "apre"
                          ? "Gli operai aprono i maniglioni"
                          : w === "cancelletto"
                            ? crowd.pend || crowd.gj === "chiude"
                              ? "L’operaio chiude il cancelletto"
                              : "Tutti scesi: l’operaio apre il cancelletto"
                            : crowd.seatedOrBoarding()
                              ? crowd.allClosed()
                                ? fsWhy()
                                  ? "Pronta tra poco"
                                  : FR
                                    ? "Pronta: C programma automatico, oppure la levetta (↑ spinge, ↓ frena)"
                                    : KZ
                                    ? KZ && !FR
                                      ? "Pronta: spingi a sinistra (←) e a destra (→) per dare slancio; per fermarla spingi contro"
                                      : "Pronta: acceleratore ↑, direzione N per dare slancio, freno X"
                                    : "Pronta: START SB1 (C)"
                                : "Salita: quando vuoi «vai chiudi»"
                              : "Ferma: vendi i biglietti e chiama la gente";
    till.auto(dt, crowd);
  }
  const onPlate = (a) => Math.hypot(a.x, a.z) < 7.4;
  function holdWhy() {
    if (FS) return "";
    if (demo || Math.abs(st.wp) > 0.03 || Math.abs(st.ws) > 0.05) return "";
    if (crowd.job || crowd.workers.some(onPlate))
      return crowd.workers.length > 1 ? "C’è un operaio ancora sul piatto" : "L’operaio è ancora sul piatto";
    if (me.y > 1.0 && onPlate(me) && CAM.mode !== "drone") return "Sei sul piatto! Scendi prima di far partire";
    if (crowd.agents.some((a) => ["sale", "siede", "scende", "esce"].includes(a.state) && (a.state !== "esce" || onPlate(a))))
      return "C’è gente in piedi sul piatto";
    if (crowd.seatedOrBoarding() && !crowd.allClosed()) return "Sicure aperte: dì «vai chiudi» all’operaio";
    return "";
  }
  function apply() {
    if (FS) return fsApply();
    const mains = demo || G.gruppo === 2,
      power = mains && ctl.gen.on && !ctl.emerg.on;
    st.mains = mains;
    st.power = power;
    st.luci = ctl.luci.on;
    st.motors = ctl.mot.on;
    st.liftCmd[1] = ctl.crociA.on;
    st.liftCmd[0] = ctl.crociB.on;
    st.whites = ctl.led.on;
    st.auto = ctl.auto.on;
    st.palla = ctl.palla.on;
    st.fumo = ctl.fumo.on;
    st.refP = ctl.potP.v < 0.15 ? 0 : CZ().plateRpm(ctl.potP.v);
    st.refS = ctl.potS.v < 0.15 ? 0 : CZ().crossRpm(ctl.potS.v);
    st.brakeP = ctl.frenoP.on || ctl.emerg.on;
    st.brakeS = ctl.frenoS.on || ctl.emerg.on;
    st.dir = ctl.dir.on ? -1 : 1;
    st.screenReady = screen.ready;
    st.hold = !!holdWhy();
    audio.vol = ctl.vol.v / 10;
    audio.bass = ctl.bassi.v / 10;
    audio.treb = ctl.alti.v / 10;
    audio.talk = voice.talk;
    booth.emMat.emissiveIntensity =
      ctl.emerg.on && ctl.gen.on && mains ? (Math.sin(performance.now() / 90) > 0 ? 1.6 : 0.1) : power ? 0.12 : 0;
    booth.shutT = mains && ctl.gen.on ? 0 : 1;
    L.uShut.value = booth.shut;
  }
  function phases(dt) {
    if (FS) return fsPhases(dt);
    if (G.gruppo === 1 && (G.gt += dt) > 2) {
      G.gruppo = 2;
      audio.clunk();
      toast("Gruppo in moto: 240 V, 50 Hz");
    }
    if (SITE.on) {
      G.open = false;
      G.phase = "";
      return;
    }
    if (demo) {
      G.open = true;
      return;
    }
    const moving = !ride.still,
      p = G.prova;
    G.cheer = Math.max(0, G.cheer - dt);
    if (!st.power && !st.mains && ride.still && !crowd.job && !ride.seats.some((q) => q.agent)) ride.barOpen.fill(0);
    if (st.power && !p.ok) {
      p.A = Math.max(p.A, st.lift[1] / CZ().LIFT_MAX);
      p.B = Math.max(p.B, st.lift[0] / CZ().LIFT_MAX);
      p.P = Math.max(p.P, Math.abs(st.wp) / 0.47);
      p.S = Math.max(p.S, Math.abs(st.ws) / 0.8);
      if (p.A > 0.95 && p.B > 0.95 && p.P >= 1 && p.S >= 1 && ride.still) {
        p.ok = true;
        G.wasRun = false;
        crowd.open();
        audio.cash();
        toast("Giro di prova fatto: la giostra è aperta!", 4.5);
        crowd.spawn(7);
        crowd.boost = 14;
      }
    }
    G.open = p.ok && G.gruppo === 2 && (ctl.gen.on || ctl.luci.on) && ctl.gen.on;
    const w = crowd.task();
    if (moving) {
      G.wasRun = true;
      G.stillT = 0;
    } else G.stillT += dt;
    if (G.wasRun && ride.still && G.stillT > 1.4 && !w) {
      if (p.ok) {
        G.wasRun = false;
        const r = crowd.open();
        if (r === "ok" || r === "gia") {
          G.rides++;
          till.ride();
        }
        if (r === "ok") toast("L’operaio apre le sicure, la gente scende", 3);
      } else if (!crowd.seatedOrBoarding()) G.wasRun = false;
    }
    const open = ride.barOpen.some((v) => v > 0.5);
    if (p.ok && G.open && ride.still && open && !w && !crowd.agents.some((a) => ["scende", "esce"].includes(a.state))) {
      G.boardT += dt;
      if (G.boardT > 15) {
        G.boardT = 9;
        crowd.boardCall();
      }
    } else if (!ride.still || !open) G.boardT = 0;
    G.phase = !G.gruppo
      ? "Gruppo spento"
      : G.gruppo === 1
        ? "Avviamento del gruppo…"
        : !ctl.gen.on
          ? ctl.luci.on
            ? "Generale spento, luci LED accese"
            : "Generale spento"
          : !p.ok
            ? "Giro di prova obbligatorio"
            : moving
              ? "In giro"
              : w === "chiude"
                ? "L’operaio chiude le sicure e ritira i biglietti"
                : w === "consegna"
                  ? "L’operaio porta i biglietti in cassa"
                  : w === "apre"
                    ? "L’operaio apre le sicure"
                    : crowd.seatedOrBoarding()
                      ? crowd.allClosed()
                        ? "Pronta: puoi partire"
                        : "Salita: quando vuoi «vai chiudi»"
                      : "Ferma: vendi i biglietti e chiama la gente";
    till.auto(dt, crowd);
  }
  /* ---------- voce ---------- */
  if (FS) till.oper = { on: () => crowd.oper.on, set: (v) => setOper(v) };
  const VC = {};
  const voice = buildVoice({ command: (k, t) => cmd(k, t), status: (s) => toast(s, 5) }, cfg.kws, (k) => {
    cfg.kws = k;
    save();
  });
  function cmd(k, text = "") {
    if (demo) return;
    const call = (n) => {
      if (!G.prova.ok && !FR) return toast("Prima serve il giro di prova");
      crowd.spawn(n);
      crowd.boost = 10;
      const b = G.prova.ok && ride.still && !crowd.task() && ride.barOpen.some((v) => v > 0.5) ? crowd.boardCall() : 0;
      toast(
        b
          ? `La gente si avvicina e ${b} salgono`
          : ride.still && G.prova.ok
            ? "La gente si avvicina"
            : "La gente si avvicina e aspetta il prossimo giro",
      );
    };
    if (k === "chiudi") {
      if (!G.prova.ok) return toast("Prima serve il giro di prova");
      const r = crowd.close();
      toast(
        {
          ok: "Operaio: ok, chiudo!",
          mosso: FS
            ? "Non si può: la giostra si muove o la pedana è bassa"
            : "Non si può: la giostra si muove o le croci sono alzate",
          occupato: "L’operaio sta già lavorando",
          gia: "Le sicure sono già chiuse",
        }[r],
        3,
      );
      if (r === "ok") G.boardT = -99;
    } else if (k === "apri") {
      const r = crowd.open();
      toast(
        {
          ok: "Operaio: apro!",
          mosso: FS
            ? "Non si può: la giostra si muove o la pedana è bassa"
            : "Non si può: la giostra si muove o le croci sono alzate",
          occupato: "L’operaio sta già lavorando",
          gia: "Le sicure sono già aperte",
        }[r],
        3,
      );
    } else if (k === "inizia") call(5);
    else if (k === "altri") call(4);
    else if (k === "ultimi") call(6);
    else if (k === "promo") {
      if (!G.prova.ok) return toast("Prima serve il giro di prova");
      const p = promoPrice(text) ?? 2,
        base = till.data.base || till.data.price;
      till.promo(p);
      const n = clamp(Math.round(9 + (base - p) * 5), 5, 22);
      crowd.promo = 240;
      crowd.spawn(n);
      crowd.boost = 20;
      toast(
        `PROMOZIONE ${p.toFixed(2).replace(".", ",")} €: arriva la folla! («fine promozione» rimette ${base.toFixed(2).replace(".", ",")} €)`,
        5,
      );
    } else if (k === "finepromo") {
      crowd.promo = 0;
      toast(
        till.endPromo()
          ? `Promozione finita: si torna a ${till.data.price.toFixed(2).replace(".", ",")} €`
          : "Non c’è nessuna promozione",
        3,
      );
    } else if (k === "mani") {
      G.cheer = 4;
      for (let i = 0; i < 4; i++) setTimeout(() => audio.scream(), i * 260);
    }
  }
  function action(id) {
    if (id === "play") {
      audio.play();
      toast(audio.playing ? "♪ " + audio.title() : "Musica in pausa");
    } else if (id === "next") {
      audio.next();
      toast("♪ " + audio.title());
    } else if (id === "prev") {
      audio.prev();
      toast("♪ " + audio.title());
    } else if (id === "cue") {
      audio.cue();
      audio.click(1.4);
    } else if (id === "load") $("#file").click();
  }
  // bottone dei file della console: stesso percorso di "Aggiungi musica" del menu (salvati sul dispositivo)
  $("#file").onchange = (e) => {
    const f = [...e.target.files];
    e.target.value = "";
    if (f.length) brani.aggiungi(f);
  };
  addEventListener("dragover", (e) => e.preventDefault());
  addEventListener("drop", (e) => {
    e.preventDefault();
    const f = [...e.dataTransfer.files];
    if (f.length) brani.aggiungi(f);
  });
  function scr(h, fl) {
    if (!h) return;
    if (FS && !fl) return fsTouch(h);
    audio.click(2.2);
    if (h.k === "sw") {
      fx.swatch = fx.swatch === h.i ? -1 : h.i;
      fx.auto = false;
      fx.running = true;
    } else if (h.k === "pg") fx.select(h.name);
    else if (h.k === "all") fx.select("Programma Completo");
    else if (h.k === "start") fx.running = !fx.running;
    else if (h.k === "spd+") fx.speed = Math.min(2.5, fx.speed * 1.2);
    else if (h.k === "spd-") fx.speed = Math.max(0.25, fx.speed / 1.2);
  }
  function djHit(h) {
    if (!h) return;
    audio.click(2.2);
    if (h.k === "track") {
      audio.select(h.i);
      toast("♪ " + audio.title());
    } else action(h.k);
  }
  function button(c) {
    const id = c.id;
    if (id === "extB") {
      booth.extT ^= 1;
      audio.clunk();
      toast(booth.extT ? "Vano del rack: si estende" : "Vano del rack: rientra", 2);
    } else if (id === "rack") {
      toast(
        st.mains
          ? `PLC in marcia, ${st.auto ? "programma automatico" : st.man ? "manuale" : "in attesa"}; inverter biella ${(Math.abs(st.w) * 9.55).toFixed(1)} giri/min`
          : "Rack spento: manca corrente",
        3.5,
      );
    } else if (id === "door") {
      booth.doorOpen = booth.doorOpen ? 0 : 1;
      audio.clunk();
    } else if (id === "drawer") {
      booth.drawerOpen = 1;
      audio.cash();
      openTill();
    } else if (id === "tkDrawer") {
      booth.tkOpen ^= 1;
      audio.click(0.6);
    } else if (id === "sash") {
      booth.sashT ^= 1;
      audio.click(0.5);
    } else if (id === "stool") {
      G.sit === "stool" ? stand() : sit();
    } else if (id === "sofa") {
      G.sit === "sofa" ? stand() : sitSofa();
    } else if (id === "pouch") holdPouch(true);
    else if (id === "van") {
      if (!till.pouchHeld) toast("Non hai la pochette in mano: prendila in cassa, dal cassetto dei soldi", 3.5);
      else {
        const v = till.toHome();
        audio.cash();
        toast(v ? `${euro(v)} portati a casa` : "La pochette è vuota", 3.5);
      }
    } else if (id === "mm") {
      booth.mmMode ^= 1;
      audio.click(2);
    } else if (id === "genStart") gruppo(true);
    else if (id === "genStop") gruppo(false);
    else action(id);
  }
  function openTill() {
    $("#till").classList.remove("side");
    unlock();
    setTimeout(() => till.openDrawer(crowd), 250);
  }
  // seduti allo sportello: si alza il vetro di 20 cm e si passano soldi e biglietti da sotto
  function sit() {
    if (till.data.auto) {
      toast("Sullo sgabello c’è il cassiere (I per mandarlo via)");
      return false;
    }
    if (G.sit === "stool") return true;
    G.sit = "stool";
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    me.yaw = Math.PI;
    me.pitch = -0.2;
    me.vx = me.vz = 0;
    booth.sashT = 1;
    return true;
  }
  function sitSofa() {
    if (G.sit === "stool" && !till.data.auto) booth.sashT = 0;
    G.sit = "sofa";
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    me.yaw = booth.sofaYaw !== undefined ? booth.sofaYaw + (BOOTH.ry || 0) : -Math.PI / 2;
    me.pitch = -0.05;
    me.vx = me.vz = 0;
    toast("Seduto sul divano (WASD o Spazio per alzarti)", 2.2);
  }
  const pouchCam = booth.mkPouch();
  pouchCam.position.set(0.34, -0.27, -0.62);
  pouchCam.rotation.set(0.25, -0.5, -0.12);
  pouchCam.scale.setScalar(0.55);
  pouchCam.visible = false;
  camera.add(pouchCam);
  // dove finisce la pochette: il Free Style ha la cassaforte sul rimorchio (F.safe, freestyle.js); Crazy Dance,
  // Kamikaze e Frysbee versano quando la posi in cassa (la BMW non c'e' piu'). Due flussi voluti: vedi DIVERGENZE.md
  const SAFE = RC.id === "freestyle";
  const euro = (x) => x.toFixed(2).replace(".", ",") + " €";
  function holdPouch(v) {
    till.pouchHeld = v;
    booth.pouch.visible = !v;
    audio.click(0.5);
    if (v)
      toast(
        `Pochette in mano (${euro(till.data.pouch)}): ${SAFE ? "portala alla cassaforte sul rimorchio" : "quando la posi in cassa i soldi vanno a casa"}, o paga gli operai`,
        3.5,
      );
    else if (!SAFE) {
      const x = till.toHome();
      if (x) audio.cash();
      toast(x ? `${euro(x)} portati a casa (cassonetto: «Portati a casa»)` : "Pochette posata in cassa (era vuota)", 3.5);
    } else toast("Pochette posata in cassa", 3.5);
  }
  till.onPouch = holdPouch;
  // per l'etichetta del bottone "Posa la pochette" (till.js): versa a casa? quanti operai non hai ancora pagato?
  till.posaInfo = () => ({ casa: !SAFE, operai: (crowd.workers || []).filter((w) => !(w.paid > 0)).length });
  function workerNear() {
    if (demo || SITE.on) return false;
    if (CAM.mode !== "io" || inBooth()) return false;
    return (
      crowd.workers.find((w) => {
        const dx = w.x - me.x,
          dz = w.z - me.z,
          d = Math.hypot(dx, dz);
        return d < 1.9 && (dx * -Math.sin(me.yaw) + dz * -Math.cos(me.yaw)) / (d || 1) > 0.8;
      }) || false
    );
  }
  function payWorker(near) {
    unlock();
    till.openPay({
      near: near || workerNear() || null,
      list: () => crowd.workers,
      hire: () => {
        const w = crowd.hire();
        if (w) toast(`${w.name}: arrivo subito!`, 3);
      },
      fire: (w) => {
        if (crowd.left) crowd.left = 0;
        if (w.tickets) till.collected += w.tickets;
        if (crowd.fire(w)) toast(`${w.name} se ne va`, 3);
      },
      paid: (w, v) => {
        w.happy = 1.6;
        toast(`${w.name}: grazie capo!`, 3);
      },
    });
  }
  till.onWorkers = () => payWorker();
  const barCar = () =>
    !(J && J.on && J.drv) && !SITE.on && CAM.mode === "io" && me.y > 1.0 && Math.hypot(me.x, me.z) < RD.cam.carR
      ? crowd.nearCar(me.x, me.z, me.yaw)
      : -1;
  function bar(c, who) {
    if (demo) return;
    const r = crowd.barToggle(c);
    if (r.wait) return who ? null : toast("Aspetta: si stanno ancora sedendo");
    if (r.n) {
      till.collected += r.n;
      booth.tkPile.visible = true;
    }
    if (!r.open) G.boardT = Math.min(G.boardT, 0);
    const nb = `${r.n} bigliett${r.n > 1 ? "i" : "o"}`;
    // in due: se la chiude un ospite, i biglietti li prende lui e li riporta in cassa da solo; chi guida lo vede
    if (who) toast(r.open ? `${who} ha aperto la sicura` : r.n ? `${who} ha chiuso la sicura e ha riportato in cassa ${nb}` : `${who} ha chiuso la sicura`, 3.5);
    else toast(r.open ? "Sicura aperta" : r.n ? `Sicura chiusa, ritiri ${nb}` : "Sicura chiusa", 1.8);
  }
  // gioco in due: seduto sullo sgabello o sul divanetto della cassa DELL'ALTRO (la sua giostra e' uno specchio): mi siedo io,
  // al posto suo nella mia scena; non si manda nessun comando al proprietario
  const remSitV = new THREE.Vector3(),
    remSitQ = new THREE.Quaternion(),
    remSitE = new THREE.Euler(0, 0, 0, "YXZ");
  function sitRemote(id, obj) {
    obj.updateWorldMatrix(true, false);
    obj.getWorldPosition(remSitV);
    // verso della cassa dell'altro: la sua rotazione nel mondo
    let by = 0;
    const RB = obj.userData.rb || (REM && REM.booth),
      bg = RB && RB.group;
    if (bg) {
      bg.updateWorldMatrix(true, false);
      bg.getWorldQuaternion(remSitQ);
      by = remSitE.setFromQuaternion(remSitQ).y;
    }
    const stool = id === "stool";
    G.sit = stool ? "rstool" : "rsofa";
    // il posto vero nella cassa dell'altro (lo sgabello o il divanetto, nelle coordinate della sua cassa)
    const rb = RB,
      sl = rb && (stool ? rb.seatL : rb.sofaL);
    let fy = remSitV.y - (stool ? 0.6 : 0.42);
    if (bg && sl) {
      remSitV.set(sl[0], 0, sl[1]);
      bg.localToWorld(remSitV);
      fy = remSitV.y;
    }
    G.remSit = { x: remSitV.x, z: remSitV.z, y: fy, by, eye: rb && rb.stoolEye };
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    me.yaw = by + (stool ? Math.PI : rb && rb.sofaYaw !== undefined ? rb.sofaYaw : -Math.PI / 2);
    me.pitch = stool ? -0.2 : -0.05;
    me.vx = me.vz = 0;
    toast(stool ? "Seduto allo sportello (WASD o Spazio per alzarti)" : "Seduto sul divanetto (WASD o Spazio per alzarti)", 2.2);
  }
  /* A BORDO DELLE GIOSTRE DEGLI ALTRI (compagni in piazza o l'altro giocatore): tasto destro su un seggiolino o una gondola
     a giostra ferma; si fa il giro seduti; si scende (Spazio, W A S D) solo a giostra ferma */
  const rideM = new THREE.Matrix4(),
    rideQ = new THREE.Quaternion(),
    rideV = new THREE.Vector3(),
    rideS = new THREE.Vector3();
  function rideTargets() {
    const out = [];
    if (KITS())
      for (const k of Object.values(KITS())) {
        if (k.st !== "mounted" || !k.wrap.visible || mirOn(k) || !chainVis(k.wrap)) continue;
        out.push({
          root: k.wrap,
          n: k.seats,
          seatM: (i, o, s) => k.seatM(i, o, s),
          still: () => (k.life ? k.life.stillT > 0.5 : !k.running),
          kit: k,
          exit: () => {
            const e = k.life && k.life.exit[0];
            return e ? new THREE.Vector3(e.x, e.y, e.z).applyMatrix4(k.wrap.matrixWorld) : null;
          },
        });
      }
    if (REM && J && J.remSeat && REM.KM) {
      const n = REM.F ? REM.F.seats.length : REM.ride && REM.ride.seats ? REM.ride.seats.length : 0,
        root = REM.F ? REM.F.root : REM.ride && REM.ride.group;
      if (n && root)
        out.push({
          root,
          n,
          seatM: (i, o, s) => J.remSeat(i, o, s),
          still: () => (REM.F ? !!REM.F.still : !!REM.ride.still),
          exit: () => null,
        });
    }
    return out;
  }
  function tryRide() {
    if (!(J && J.on) || J.drv || G.sit || G.ride || CAM.mode !== "io") return false;
    const T = rideTargets();
    if (!T.length) return false;
    ray.setFromCamera(locked() ? C0 : mouse, camera);
    ray.far = 9;
    const h = ray
      .intersectObjects(
        T.map((t) => t.root),
        true,
      )
      .find((q) => q.object.visible && q.object.isMesh && !q.object.isSprite);
    ray.far = Infinity;
    if (!h) return false;
    let best = null;
    for (const t of T) {
      let o = h.object;
      while (o && o !== t.root) o = o.parent;
      if (!o) continue;
      for (let i = 0; i < t.n; i++) {
        t.seatM(i, rideM, 1);
        rideV.setFromMatrixPosition(rideM);
        rideV.y += 0.93;
        const d = rideV.distanceTo(h.point);
        if (d < 2.6 && (!best || d < best.d) && !(t.kit && t.kit.life && t.kit.life.seated.has(i))) best = { t, i, d };
      }
    }
    if (!best) return false;
    if (!best.t.still()) {
      toast("Si sale solo a giostra ferma: aspetta la fine del giro", 2.5);
      return true;
    }
    // al posto ci si arriva a piedi (fila, serpentina, scala; o dall'uscita): da lontano non si sale
    best.t.seatM(best.i, rideM, 1);
    rideV.setFromMatrixPosition(rideM);
    if (Math.hypot(rideV.x - me.x, rideV.z - me.z) > 1.7 || Math.abs(rideV.y - me.y) > 1.4) {
      toast("Vai fino al posto: sali dall'entrata (o dall'uscita) e poi siediti", 2.5);
      return true;
    }
    G.ride = { ...best.t, i: best.i, from: { x: me.x, y: me.y, z: me.z } };
    if (best.t.kit) best.t.kit.riderMe = best.i;
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    me.yaw = 0;
    me.pitch = -0.1;
    toast("Sei a bordo: buon giro! (5 = vista a bordo, Spazio per scendere a giostra ferma)", 3);
    return true;
  }
  function rideOff() {
    const R = G.ride;
    if (!R) return;
    if (!R.still()) return toast("Non si scende con la giostra in moto!", 2);
    G.ride = null;
    if (R.kit) R.kit.riderMe = -1;
    if (CAM.mode === "bordo") {
      CAM.mode = "io";
      CAM.fov = FOV.io;
    }
    const p = R.exit() || R.from;
    me.x = p.x;
    me.z = p.z;
    me.y = floorAll(p.x, p.z, p.y + 0.5);
    me.vx = me.vy = me.vz = 0;
    me.ground = true;
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    toast("Sceso dalla giostra", 1.6);
  }
  function rideMove() {
    const R = G.ride;
    if ((keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD) && R.still()) return rideOff();
    R.seatM(R.i, rideM, 1);
    rideM.decompose(rideV, rideQ, rideS);
    // occhi del seduto: sopra il seggiolino, la testa segue la giostra; il mouse gira lo sguardo
    tp.set(0, 1.58, 0.06).applyMatrix4(rideM);
    me.x = tp.x;
    me.z = tp.z;
    me.y = tp.y - 1.58;
    me.vx = me.vy = me.vz = 0;
    me.pitch = clamp(me.pitch, -1.2, 1.0);
    me.yaw = clamp(me.yaw, -1.9, 1.9);
    q1.copy(rideQ).multiply(new THREE.Quaternion().setFromEuler(tmpE.set(me.pitch, Math.PI + me.yaw, 0)));
  }
  function stand() {
    if (G.ride) return rideOff();
    if (!G.sit) return;
    const was = G.sit;
    G.sit = false;
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = 0;
    if (G.remSit) {
      // mi alzo di fianco al posto della cassa dell'altro
      const r = G.remSit;
      G.remSit = null;
      me.x = r.x + Math.cos(r.by) * 0.3;
      me.z = r.z - Math.sin(r.by) * 0.3;
      me.y = r.y;
      return;
    }
    me.x = was === "sofa" ? BOOTH.x - 0.28 : booth.seat.x + 0.28;
    me.z = BOOTH.z + (was === "sofa" ? -0.02 : 0.06);
    if (was === "sofa" && booth.sofaStand) {
      me.x = booth.sofaStand.x;
      me.z = booth.sofaStand.z;
      me.y = BOOTH.y;
      return;
    }
    if (FS) {
      const q = BOOTH.w(0.34, 0.52);
      me.x = q[0];
      me.z = q[1];
    }
    me.y = BOOTH.y;
    if (!till.data.auto) booth.sashT = 0;
  }
  const inBx = (o) => {
      if (FS) {
        const q = BOOTH.l(o.x, o.z);
        return Math.abs(q[0]) < 1.48 && Math.abs(q[1]) < 1.3;
      }
      return Math.abs(o.x - BOOTH.x) < 1.2 && Math.abs(o.z - BOOTH.z) < 1.4;
    },
    inBooth = () => inBx(me) && me.y > 0.4;
  function sale(a) {
    if (!a) return;
    if (NET && NET.guest && NET.on && !NET.own) {
      NET.act("sale", a.id);
      toast(`Biglietti a ${a.grp ? a.grp.m.length : 1} person${a.grp && a.grp.m.length > 1 ? "e" : "a"}`, 2);
      return;
    }
    if (!inBooth()) {
      unlock();
      return till.openSale(a.grp);
    }
    if (!sit()) return;
    booth.sashT = 1;
    unlock();
    if (booth.shut > 0.3) return toast("Prima alza le protezioni dei vetri: generale acceso (G)");
    setTimeout(
      () => {
        if (G.sit === "stool" && !menuOpen && a.grp && !a.grp.paid) till.openSale(a.grp);
      },
      booth.sash.position.y > 0.15 ? 60 : 650,
    );
  }
  const unlock = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    for (const k in keys) keys[k] = false;
  };

  /* ---------- giocatore e telecamere ---------- */
  const me = {
    x: BOOTH.x + 0.16,
    y: BOOTH.y,
    z: BOOTH.z - 0.42,
    vy: 0,
    vx: 0,
    vz: 0,
    yaw: -Math.PI / 2,
    pitch: -0.3,
    ground: true,
    eye: 1.66,
    crouch: 0,
    bob: 0,
  };
  const CAM = {
    mode: "io",
    yaw: 0,
    pitch: 0,
    fov: 66,
    car: 0,
    orbit: 0.4,
    blend: 1,
    p0: V(),
    q0: new THREE.Quaternion(),
    dist: 19,
    rise: 0,
  };
  const dirTo = (a, b) => {
    const d = b.clone().sub(a);
    return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))];
  };
  G.sit = false;
  G.remSit = null;
  const names = {
    cassa: "In cassa",
    quadro: "Quadro comandi",
    schermo: "Schermo effetti luci",
    pubblico: "Dal pubblico",
    bordo: "A bordo",
    drone: "Drone",
    cammina: "Sulla pedana",
    sotto: "Sotto il piatto",
    console: "Console",
    gruppo: FS ? "In coda al rimorchio, al gruppo elettrogeno" : "Dietro, al gruppo elettrogeno",
  };
  const FOV = { io: 72, quadro: 58, schermo: 44, console: 52, bordo: 80, drone: 55 };
  function put(x, y, z, yaw, pitch) {
    Object.assign(me, { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0, ground: true });
  }
  let J = null,
    W = null;
  const asm = RD.assembly(scene, { F: FF, S, ride, booth, crowd, audio, me, put, toast, CAM, env });
  asm.camera = camera;
  noSunFleet(cap(() => asm.fleet()));
  asm.hideMarks();
  // gioco in due: i pezzi della mia giostra (per farla vedere vera all'altro) e la giostra dell'altro (REM)
  // luci calcolate della giostra dell'altro: il Free Style non usa le colonne LED e solo i primi fari, li' ci vanno quelle del Crazy Dance (spostate nelle mie coordinate)
  const remM3 = new THREE.Matrix3(),
    remV = new THREE.Vector3();
  function remLights(lx) {
    if (!FS || !REM || !REM.KM) return;
    const M = REM.KM;
    remM3.setFromMatrix4(M);
    for (let i = 0; i < NL; i++) {
      L.uLA.value[i].fromArray(lx.a, i * 3).applyMatrix4(M);
      L.uLB.value[i].fromArray(lx.b, i * 3).applyMatrix4(M);
      L.uLC.value[i].fromArray(lx.c, i * 3);
    }
    const free = [];
    for (let j = FF.poles.length; j < 10; j++) free.push(j);
    const ord = [...Array(10).keys()]
      .map((k) => [k, lx.fc[k * 3] + lx.fc[k * 3 + 1] + lx.fc[k * 3 + 2]])
      .sort((a, b) => b[1] - a[1]);
    free.forEach((j, n) => {
      const q = ord[n];
      if (!q || q[1] < 0.01) {
        L.uFC.value[j].set(0, 0, 0);
        return;
      }
      const k = q[0];
      L.uFP.value[j].fromArray(lx.fp, k * 3).applyMatrix4(M);
      L.uFD.value[j].copy(
        remV
          .fromArray(lx.fd, k * 3)
          .applyMatrix3(remM3)
          .normalize(),
      );
      L.uFC.value[j].fromArray(lx.fc, k * 3);
    });
  }
  const remIcV = new Map(),
    remMc = new Map(),
    lxL = { a: [], b: [], c: [], fp: [], fd: [], fc: [] };
  function remFx(dt, time) {
    if (!REM || !REM.fxLocal || !REM.fx || !REM.st) return;
    const X = REM.fx,
      sL = saveL();
    if (REM.Lk) restoreL(REM.Lk);
    X.beat = lerp(X.beat || 0, X.beatT || 0, 1 - Math.exp(-dt * 12));
    REM.nodes.forEach((o, i) => {
      if (o.isInstancedMesh && o.instanceColor) remIcV.set(i, o.instanceColor.version);
    });
    for (const mt of REM.mats)
      if (mt.color) {
        const c = remMc.get(mt) || remMc.set(mt, new THREE.Color()).get(mt);
        c.copy(mt.color);
      }
    try {
      X.update(dt, time, REM.st, camera);
    } catch (e) {
      REM.fxLocal = false;
      console.warn("luci della giostra dell’altro", e);
    }
    REM.nodes.forEach((o, i) => {
      if (o.isInstancedMesh && o.instanceColor && o.instanceColor.version !== remIcV.get(i)) REM.fxIc.add(i);
    });
    for (const mt of REM.mats) if (mt.color && !mt.color.equals(remMc.get(mt))) REM.fxMat.add(mt);
    const f3 = (arr, n, out) => {
      out.length = 0;
      for (let i = 0; i < n; i++) out.push(arr[i].x, arr[i].y, arr[i].z);
    };
    f3(L.uLA.value, NL, lxL.a);
    f3(L.uLB.value, NL, lxL.b);
    f3(L.uLC.value, NL, lxL.c);
    f3(L.uFP.value, 10, lxL.fp);
    f3(L.uFD.value, 10, lxL.fd);
    f3(L.uFC.value, 10, lxL.fc);
    REM.Lk = saveL();
    restoreL(sL);
    // la colonna di luce del piatto (10) e' gia' nel mio mondo (segue il piatto vero): non si sposta di nuovo
    if (REM.id === "crazy" && REM.KM) {
      const inv = new THREE.Matrix4().copy(REM.KM).invert();
      for (const k of ["a", "b"]) remV.fromArray(lxL[k], 30).applyMatrix4(inv).toArray(lxL[k], 30);
    }
    remLights(lxL);
    const Ls = REM.lights || [];
    if (Ls.length) {
      const on = Ls.filter((l) => l.intensity > 0)
        .sort((a, b) => b.intensity - a.intensity)
        .slice(0, 4);
      for (const l of Ls) l.visible = on.includes(l);
    }
  }
  // istanze e materiali che il motore delle luci cambia da solo: l'altro li calcola gia' con le sue luci, non si mandano
  const fxSkip = { ic: new Set(), m: new Set() },
    mirSt = {};
  let fxSkT = 0;
  const fxSkV = new Map(),
    fxSkM = [];
  function fxTrack(run) {
    if ((fxSkT -= 1) > 0 || !((NET && NET.on) || window.__fxTrack)) return run();
    fxSkT = 15;
    MIR.nodes.forEach((o, i) => {
      if (o.isInstancedMesh && o.instanceColor) fxSkV.set(i, o.instanceColor.version);
    });
    MIR.mats.forEach((mt, j) => {
      const c = mt.color,
        e = mt.emissive;
      fxSkM[j] =
        (c ? c.r + c.g * 3 + c.b * 7 : 0) +
        (e ? e.r * 11 + e.g * 13 + e.b * 17 : 0) +
        (mt.emissiveIntensity ?? 0) * 19 +
        (mt.opacity ?? 0) * 23;
    });
    run();
    for (const [i, v] of fxSkV) if (MIR.nodes[i].instanceColor.version !== v) fxSkip.ic.add(i);
    MIR.mats.forEach((mt, j) => {
      const c = mt.color,
        e = mt.emissive,
        k =
          (c ? c.r + c.g * 3 + c.b * 7 : 0) +
          (e ? e.r * 11 + e.g * 13 + e.b * 17 : 0) +
          (mt.emissiveIntensity ?? 0) * 19 +
          (mt.opacity ?? 0) * 23;
      if (k !== fxSkM[j]) fxSkip.m.add(j);
    });
  }
  const MIR = collect(myRoots),
    mirOut = (() => {
      if (!FS && ride.instSets)
        ride.instSets().forEach((s) => {
          s.userData.mirNoMat = 1;
        });
      return mirrorWriter(MIR.nodes, MIR.mats, MIR.idx, scene, MIR.lights, fxSkip);
    })();
  let REM = null,
    A2 = null;
  const remoteAll = [];
  // la musica dell'altro parte da un messaggio di rete: al primo tasto o clic il browser la lascia suonare
  for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => A2 && A2.init(), true);
  // cassa della giostra dell'altro: schermo, dischi, multimetro, prezzo e schermo DJ li disegno io col suo stato
  // (pezzi, leve e colori arrivano gia' dallo specchio); solo da vicino, da lontano non si leggono
  const remBP = new THREE.Vector3();
  let remDjT = 0;
  function remBooth(dt) {
    if (!REM || !REM.booth || !REM.st || !REM.fx) return;
    const B = REM.booth,
      S2 = REM.st,
      on = !!S2.mains;
    B.group.getWorldPosition(remBP);
    if (remBP.distanceToSquared(camera.position) > 400) return;
    if (REM.screen && REM.screen.update(dt, !!(S2._scr ?? on), REM.fx)) B.screenTex.needsUpdate = true;
    if (B.screenMat) B.screenMat.color.setScalar(on ? 1.15 : 0.6);
    B.camPos = camera.position;
    if (B.drawJogs) B.drawJogs(dt, S2, !!REM.playing);
    if (B.drawMeter) B.drawMeter(dt, { ...S2, lightLoad: REM.fx.load || 0 });
    if (REM.KIT && REM.KIT.fl && B.flTex && REM.KIT.fl.update(dt, on, REM.fx)) B.flTex.needsUpdate = true;
    if (B.drawPrice && S2._pr !== undefined) B.drawPrice(S2._pr, !!S2._pb);
    if (A2 && B.djCanvas && (remDjT -= dt) < 0) {
      remDjT = 0.05;
      if (!REM.dj) REM.dj = buildDJ(B.djCanvas);
      REM.dj.draw(A2, on, !!S2._mic);
      B.djTex.needsUpdate = true;
    }
  }
  // salita sull'anta con l'imbracatura
  function climbStart(ld) {
    const P = FF.climbPts(ld.l),
      L0 = FF.climbLen(P);
    me.cl = { l: ld.l, P, L: L0, s: ld.up ? 0.02 : L0 - 0.02, dir: ld.up ? 1 : -1, st: 0 };
    me.yaw = ld.l.side > 0 ? Math.PI / 2 : -Math.PI / 2;
    me.pitch = ld.up ? 0.35 : -0.1;
    audio.snap(0.9);
    toast(
      ld.up
        ? "Imbracatura messa e moschettone agganciato. W sali, S scendi, F inverti"
        : "Scendi con l’imbracatura. S scendi, W sali",
      4,
    );
  }
  function climbMove(dt) {
    const c = me.cl,
      v = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    if (v) c.dir = v;
    c.s += c.dir * dt * (keys.ShiftLeft ? 2.6 : 1.45);
    const n = Math.floor(c.s / 0.3);
    if (n !== c.st) {
      c.st = n;
      audio.click(0.35);
    }
    FF.climbAt(c.P, clamp(c.s, 0, c.L), tp);
    me.x = tp.x;
    me.y = tp.y;
    me.z = tp.z;
    me.vx = me.vy = me.vz = 0;
    me.ground = true;
    me.eye = lerp(me.eye, 1.6, 1 - Math.exp(-dt * 9));
    me.bob = 0;
    if (c.s <= 0 || c.s >= c.L) {
      const top = c.s > 0;
      me.cl = null;
      FF.cord(1, null);
      if (top) {
        me.y += 0.03;
        toast("In cima all’anta, agganciato alla pedanina (F per scendere)", 2.5);
      } else {
        me.y = 0;
        toast("A terra: imbracatura tolta", 2);
      }
      audio.snap(0.8);
    } else {
      FF.climbAt(c.P, Math.min(c.L, c.s + 2.1), tv);
      tv.x -= c.l.side * 0.3;
      FF.cord(1, tv, V(me.x - c.l.side * 0.12, me.y + 1.12, me.z));
    }
    tp.set(me.x, me.y + me.eye + Math.sin(c.s * 10.5) * 0.012, me.z);
    q1.setFromEuler(tmpE.set(me.pitch, me.yaw, 0));
  }
  asm.climb = climbStart;
  const FSPOS = FR
    ? KMA().FSPOS(BOOTH)
    : KZ
    ? {
        get cassa() {
          // dentro la cassa, al quadro comandi sotto il finestrone verso la giostra
          const q = BOOTH.w(0.55, 0.36);
          return [q[0], BOOTH.y, q[1], BOOTH.ry - Math.PI / 2, -0.18];
        },
        cammina: [KMA().XF + 0.5, KMA().LWY, (KMA().SZ + KMA().PZF) / 2, -Math.PI / 2, 0.05],
        pubblico: [0, 0, 17, 0, 0.32],
        sotto: [5.5, 0, -7.5, Math.PI + 0.55, 0.3],
        gruppo: [KMA().KZ.rim.tail + 0.75, 0, 0.2, Math.PI / 2, -0.05], // da terra, dietro al rimorchio, davanti al quadro del gruppo
      }
    : FS
    ? {
        get cassa() {
          const q = BOOTH.w(-0.32, 0.18);
          return [q[0], BOOTH.y, q[1], (BOOTH.ry ? 1.45 : 0.95) + BOOTH.ry, -0.14];
        },
        cammina: [-3.9, 0.27, 6.97, -1.0, 0.2],
        pubblico: [1, 0, 20, 0, 0.24],
        sotto: [1.5, 0, -3.9, Math.PI, 0.05],
        gruppo: [8.5, 0, 2.5, 0.1, 0.0],
      }
    : {};
  function setCam(m, first, keep) {
    // a bordo di una giostra degli altri: 5 = vista a bordo di quella giostra (di nuovo 5 = come prima); le altre viste no
    if (G.ride && !first) {
      if (m !== "bordo") return toast("Sei a bordo: Spazio per scendere a giostra ferma", 2);
      CAM.p0.copy(camera.position);
      CAM.q0.copy(camera.quaternion);
      CAM.blend = 0;
      CAM.mode = CAM.mode === "bordo" ? "io" : "bordo";
      CAM.fov = FOV[CAM.mode];
      document.querySelectorAll("#cams button").forEach((b) => b.classList.toggle("on", b.dataset.c === (CAM.mode === "bordo" ? "bordo" : "")));
      return toast(CAM.mode === "bordo" ? "A bordo" : "Seduto", 1.4);
    }
    if (FS && m === "schermo" && !keep) CAM.fl = CAM.mode === "schermo" ? CAM.fl ^ 1 : 1;
    if (J && J.on && (J.drv || (SITE.on && !asm.on)) && !first) return;
    if (SITE.on && !first) {
      if (CAM.mode === "guida") return;
      if (m === "drone" && CAM.mode !== "drone") {
        CAM.dist = RD.cam.drone;
      } else {
        if (CAM.mode === "drone") {
          CAM.mode = "io";
          CAM.fov = 72;
          CAM.blend = 0;
          CAM.p0.copy(camera.position);
          CAM.q0.copy(camera.quaternion);
        }
        return;
      }
    }
    if (G.sit) {
      G.sit = false;
      G.remSit = null;
      if (!till.data.auto) booth.sashT = 0;
    }
    if (m === "bordo" && CAM.mode === "bordo") CAM.car = (CAM.car + 5) % 16;
    if (FS && m === "bordo") CAM.car %= FF.gond.length;
    if (FS && m === "drone" && CAM.mode !== "drone") CAM.dist = 30;
    CAM.p0.copy(camera.position);
    CAM.q0.copy(camera.quaternion);
    CAM.blend = first ? 1 : 0;
    const nm = names[m];
    const tab = m;
    if (FS && FSPOS[m]) {
      put(...FSPOS[m]);
      m = "io";
    } else if (m === "cassa") {
      put(BOOTH.x + 0.1, BOOTH.y, BOOTH.z - 0.45, -Math.PI / 2 + 0.06, -0.42);
      m = "io";
    } else if (m === "cammina") {
      put(3.5, CZ().DECK_Y, 10, 0.35, 0);
      m = "io";
    } else if (m === "pubblico") {
      put(2.2, 0, 17.5, ...dirTo(V(2.2, 1.7, 17.5), V(-0.5, 2.2, 0)));
      m = "io";
    } else if (m === "sotto") {
      put(4.6, 0, 2.2, ...dirTo(V(4.6, 1.15, 2.2), V(0, 1.2, 0)));
      m = "io";
    } else if (m === "gruppo") {
      put(-2.9, 0, -8.8, -Math.PI / 2, 0.02);
      m = "io";
    }
    CAM.mode = m;
    CAM.fov = FOV[m] || 70;
    CAM.rise = 0;
    if (m !== "io" && document.pointerLockElement) document.exitPointerLock();
    if (m === "quadro" || m === "schermo" || m === "console") {
      const [pos, tgt] = spot(m);
      [CAM.yaw, CAM.pitch] = dirTo(pos, tgt);
    } else if (m === "bordo" && FS) {
      const b = FF.gond[CAM.car % FF.gond.length].body;
      tp.set(0.27, 0.62, 0.02).applyMatrix4(b.matrixWorld);
      b.getWorldQuaternion(q1);
      q1.multiply(new THREE.Quaternion().setFromEuler(tmpE.set(CAM.pitch, Math.PI + CAM.yaw, 0)));
    } else if (m === "bordo") {
      CAM.yaw = 0;
      CAM.pitch = 0;
    }
    document.querySelectorAll("#cams button").forEach((b) => b.classList.toggle("on", b.dataset.c === tab));
    if (!first) toast(nm, 1.6);
  }
  function spot(m) {
    const o = m === "quadro" ? booth.panel : m === "schermo" ? (FS && CAM.fl ? booth.flMesh : booth.screenMesh) : booth.dj;
    o.updateWorldMatrix(true, false);
    const w = (x, y, z) => V(x, y, z).applyMatrix4(o.matrixWorld);
    if (FS && m === "quadro") return [w(0, 0.16, 0.7), w(0, -0.16, 0)];
    if (FS && m === "schermo" && CAM.fl) return [w(0, -0.02, 0.34), w(0, 0, 0)];
    return m === "quadro"
      ? [w(0, 0.6, 0.2), w(0, 0.02, -0.06)]
      : m === "schermo"
        ? [w(0, -0.05, 0.24), w(0, 0, 0)]
        : [w(0, 0.64, 0.5), w(0, 0.115, -0.045)];
  }
  const keys = {},
    tmpE = new THREE.Euler(0, 0, 0, "YXZ"),
    tv = V(0, 0, 0),
    tp = V(0, 0, 0),
    tm = new THREE.Matrix4(),
    q1 = new THREE.Quaternion();
  // pavimento della giostra dell'altro giocatore (quando e' montata): il punto passa nelle sue coordinate, si usa il suo pavimento, poi si torna nelle mie
  const remInv = new THREE.Matrix4(),
    remP = new THREE.Vector3();
  let remKM = null;
  // pavimento delle giostre dei compagni in piazza (pedane, scale, serpentine, passerelle, cassa): come quella dell'altro giocatore
  const kitP = new THREE.Vector3();
  function kitFloor(x, z, cur) {
    let best = 0;
    for (const k of Object.values(KITS() || {})) {
      if (k.st !== "mounted" || !k.wrap.visible || mirOn(k) || !chainVis(k.wrap)) continue;
      const M = k.wrap.matrixWorld,
        key = M.elements[12] + M.elements[13] * 7 + M.elements[14] * 13 + M.elements[8] * 17;
      if (!k.invM || k.invK !== key) {
        k.invM = (k.invM || new THREE.Matrix4()).copy(M).invert();
        k.invK = key;
      }
      kitP.set(x, cur, z).applyMatrix4(k.invM);
      if (Math.hypot(kitP.x, kitP.z) > 26) continue;
      const off = M.elements[13],
        r = kitFloorLocal(k, kitP.x, kitP.z, Math.max(cur - off, 0));
      if (r > 0.02) best = Math.max(best, r + off);
    }
    return best;
  }
  // urti contro le giostre dei compagni: il giocatore passa nelle coordinate della giostra, si spinge fuori dai suoi muri, si torna
  const kitQ = new THREE.Vector3();
  function kitCollide(R) {
    for (const k of Object.values(KITS() || {})) {
      if (k.st !== "mounted" || !k.wrap.visible || mirOn(k) || !k.invM) continue;
      const cols = k.K.S && k.K.S.col;
      if (!cols) continue;
      kitQ.set(me.x, me.y, me.z).applyMatrix4(k.invM);
      if (Math.hypot(kitQ.x, kitQ.z) > 26) continue;
      const F = k.K.F,
        x0 = kitQ.x,
        z0 = kitQ.z;
      for (const c of cols) {
        if (c.off || kitQ.y >= c.y1 - 0.02 || kitQ.y + 1.5 <= c.y0) continue;
        if (F && (c === F.gateColE || c === F.gateColU)) continue; // (cancelletti: aperti per chi passa)
        const ex = c.bx - c.ax,
          ez = c.bz - c.az,
          l2 = ex * ex + ez * ez,
          t = l2 ? clamp(((kitQ.x - c.ax) * ex + (kitQ.z - c.az) * ez) / l2) : 0,
          px = kitQ.x - c.ax - ex * t,
          pz = kitQ.z - c.az - ez * t,
          d = Math.hypot(px, pz),
          m = R + c.r;
        if (d < m && d > 1e-5) {
          kitQ.x += (px / d) * (m - d);
          kitQ.z += (pz / d) * (m - d);
        }
      }
      if (kitQ.x !== x0 || kitQ.z !== z0) {
        kitQ.applyMatrix4(k.wrap.matrixWorld);
        me.x = kitQ.x;
        me.z = kitQ.z;
      }
    }
  }
  // sopra il motore (Frysbee, Free Style): ci si sale a giostra ferma, a gradini; in giro ci si resta sopra
  const _mt = new THREE.Vector3();
  function motPos() {
    const o = FF && FF.motTop;
    if (!o || !o.parent) return null;
    o.updateWorldMatrix(true, false);
    return o.getWorldPosition(_mt);
  }
  function motFloor(x, z, cur) {
    if (!ride.still) return 0;
    const p = motPos();
    if (!p) return 0;
    const d = Math.hypot(x - p.x, z - p.z);
    for (const [r, dy] of [
      [0.45, 0],
      [0.8, 0.45],
      [1.1, 0.9],
    ])
      if (d < r && p.y - dy <= cur + 0.45) return p.y - dy;
    return 0;
  }
  const onMotNow = () => {
    const p = motPos();
    return !!p && Math.hypot(me.x - p.x, me.z - p.z) < 0.6 && Math.abs(me.y - p.y) < 0.25;
  };
  function floorAll(x, z, cur) {
    const f0 = Math.max(floorHeight(x, z, cur), motFloor(x, z, cur)),
      f = KITS() ? Math.max(f0, kitFloor(x, z, cur)) : f0;
    if (!REM || !REM.KM || !(J && J.on)) return f;
    const prog = J.own ? J.hostProg : J.remote && J.remote["c_" + REM.id] ? J.remote["c_" + REM.id].d.prog : 0;
    if (!(prog >= 0.999)) return f;
    if (remKM !== REM.KM) {
      remKM = REM.KM;
      remInv.copy(REM.KM).invert();
    }
    const off = REM.KM.elements[13];
    remP.set(x, cur, z).applyMatrix4(remInv);
    if (Math.hypot(remP.x, remP.z) > 26) return f;
    const sv = { on: SITE.on, ground: SITE.ground, floor: SITE.floor };
    SITE.on = false;
    SITE.ground = null;
    SITE.floor = null;
    let r = 0;
    const cr = Math.max(cur - off, 0); // i piedi si contano almeno dalla base della sua giostra
    try {
      if (REM.id === "crazy") r = CZ().floorCrazy(remP.x, remP.z, cr);
      else if (REM.F && REM.F.floor) {
        const F = REM.F,
          w = F.wingU,
          u = F.deckU;
        F.wingU = F.deckU = 1;
        r = F.floor(remP.x, remP.z, cr);
        F.wingU = w;
        F.deckU = u;
      }
    } finally {
      Object.assign(SITE, sv);
    }
    return r > 0.02 ? Math.max(f, r + off) : f;
  }
  function walk(dt, time) {
    if (me.cl) return climbMove(dt);
    if (G.ride) return rideMove(dt);
    // sul motore: quando la giostra parte ci si resta sopra e si fa il giro (anche l'operaio o un ospite in multiplayer)
    if (!me.onMot && !ride.still && !G.sit && CAM.mode === "io" && onMotNow()) me.onMot = true;
    if (me.onMot) {
      const p = motPos();
      if (!p || ride.still) me.onMot = false;
      else {
        me.x = p.x;
        me.y = p.y;
        me.z = p.z;
        me.vx = me.vy = me.vz = 0;
        me.ground = true;
        me.eye = lerp(me.eye, 1.6, 1 - Math.exp(-dt * 9));
        tp.set(me.x, me.y + me.eye, me.z);
        q1.setFromEuler(tmpE.set(me.pitch, me.yaw, 0));
        return;
      }
    }
    if (G.sit) {
      if (keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD) stand();
      else {
        const sp0 = G.remSit || (G.sit === "sofa" ? booth.sofa : booth.seat);
        me.x = sp0.x;
        me.z = sp0.z;
        me.y = G.remSit ? G.remSit.y : BOOTH.y;
        me.vx = me.vy = me.vz = 0;
        me.ground = true;
        me.eye = lerp(me.eye, G.sit === "sofa" || G.sit === "rsofa" ? 1.12 : G.sit === "rstool" ? G.remSit.eye || 1.24 : booth.stoolEye || 1.24, 1 - Math.exp(-dt * 9));
        tp.set(me.x, me.y + me.eye, me.z);
        q1.setFromEuler(tmpE.set(me.pitch, me.yaw, 0));
        return;
      }
    }
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
      r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
      inB = inBx(me) && me.y > 0.5,
      sp = (inB ? 1.5 : keys.ShiftLeft ? 4.8 : 2.5) * (1 - (me.stair || 0) * (me.stairUp ? 0.32 : 0.2));
    tv.set(-Math.sin(me.yaw) * f + Math.cos(me.yaw) * r, 0, -Math.cos(me.yaw) * f - Math.sin(me.yaw) * r);
    if (tv.lengthSq() > 0) tv.normalize().multiplyScalar(sp);
    const px0 = me.x,
      pz0 = me.z;
    const k = 1 - Math.exp(-dt * (me.ground ? 11 : 2.5));
    me.vx += (tv.x - me.vx) * k;
    me.vz += (tv.z - me.vz) * k;
    const n = Math.max(1, Math.ceil((Math.hypot(me.vx, me.vz) * dt) / 0.08)),
      R = inB ? 0.19 : 0.24;
    for (let i = 0; i < n; i++) {
      me.x += (me.vx * dt) / n;
      me.z += (me.vz * dt) / n;
      if (!J || !J.on) {
        if (PIAZZA) {
          // il recinto della piazza (piazzale.js LOTTO): i muri, 0,5 m di qua
          me.x = clamp(me.x, LOTTO.x0 + 0.5, LOTTO.x1 - 0.5);
          me.z = clamp(me.z, LOTTO.z0 + 0.5, LOTTO.z1 - 0.5);
        } else {
          me.x = clamp(me.x, -40, 40);
          me.z = clamp(me.z, -25.7, 40);
        }
      }
      const push = (ax, az, bx, bz, rr) => {
        const ex = bx - ax,
          ez = bz - az,
          l2 = ex * ex + ez * ez,
          t = l2 ? clamp(((me.x - ax) * ex + (me.z - az) * ez) / l2) : 0,
          px = me.x - ax - ex * t,
          pz = me.z - az - ez * t,
          d = Math.hypot(px, pz),
          m = R + rr;
        if (d < m && d > 1e-5) {
          me.x += (px / d) * (m - d);
          me.z += (pz / d) * (m - d);
        }
      };
      for (const c of S.col) if (!c.off && has(c.t) && me.y < c.y1 - 0.02 && me.y + 1.5 > c.y0) push(c.ax, c.az, c.bx, c.bz, c.r);
      if (KITS()) kitCollide(R);
      if (J && J.on && i === n - 1) {
        const p = W.toWorld(me.x, me.z),
          q = W.push(p.x, p.z, 0.3, me.y - W.ground(me.x, me.z) < 0.7);
        if (q.hit) {
          const o = W.toScene(q.x, q.z);
          me.x = o.x;
          me.z = o.z;
        }
      }
      const rr = Math.hypot(me.x, me.z);
      if (KZ) {
        crowd.gate2Me = Math.hypot(me.x - KMA().UX, me.z - KMA().UZ) < 1.1 && me.y > KMA().DY - 0.4 ? 1 : 0;
        if (!FR && me.y > 1.2 && ride.still)
          for (const q of FF.gond) {
            const e = q.body.matrixWorld.elements;
            push(e[12] - e[0] * 3.0, e[14] - e[2] * 3.0, e[12] + e[0] * 3.0, e[14] + e[2] * 3.0, 0.92);
          }
        // in giro: fuori dalla fascia dove passano le gondole, sul camminamento
        if (!ride.still && onDeckMe()) FR ? KMA().pushOut(me) : (me.z = Math.sign(me.z) * (KMA().KZ.gondola.offZ + 1.1));
      } else if (FS) {
        crowd.gateMe = FF.ready && me.x < -4.9 && me.x > -6.4 && me.z > 6.2 && me.z < (FF.gateO ? 8.6 : 7.7);
        crowd.gate2Me = FF.ready && Math.hypot(me.x - 5.62, me.z - 6.3) < 1.1 && me.y < 1.6 ? 1 : 0;
        const bu = FF.ready && FF.deckU > 0.99;
        FF.gateCol.forEach((c) => {
          c.off = bu;
        });
        FF.deckCol.forEach((c) => {
          c.off = FF.deckU < 0.6;
        });
        if (FF.ready && me.y > 1.2 && rr < 6.6 && bu)
          for (const q of FF.gond) {
            const e = q.body.matrixWorld.elements;
            push(e[12] - e[0] * 0.9, e[14] - e[2] * 0.9, e[12] + e[0] * 0.9, e[14] + e[2] * 0.9, 0.55);
          }
        if (FF.ready && !bu && me.y > 0.6 && rr < 4.8 && !ride.still) {
          const q = 4.9 / Math.max(0.1, rr);
          me.x *= q;
          me.z *= q;
        }
      } else if (me.y > 1.0 && rr < 8.05 && (!J || !J.on || J.s.stato !== "chiusa")) {
        if (!ride.still && rr < 7.45 && rr > 5) {
          const q = 7.45 / rr;
          me.x *= q;
          me.z *= q;
        }
        if (ride.still)
          for (let c = 0; c < 16; c++) {
            const e = ride.carNode(c).matrixWorld.elements;
            push(e[12], e[14], e[12], e[14], 0.72);
          }
        push(0, 0, 0, 0, 0.62);
      }
    }
    const fl = floorAll(me.x, me.z, me.y);
    me.vy -= 13 * dt;
    // gradini (vale per ogni giostra: guarda solo il pavimento sotto e davanti ai piedi)
    {
      const v0 = Math.min(Math.hypot(me.vx, me.vz), Math.hypot(me.x - px0, me.z - pz0) / Math.max(dt, 1e-4));
      let ah = fl;
      if (v0 > 0.2) {
        const vv = Math.hypot(me.vx, me.vz) || 1,
          ux = me.vx / vv,
          uz = me.vz / vv;
        ah = floorAll(me.x + ux * 0.34, me.z + uz * 0.34, me.y + 0.3);
      }
      const dh = ah - fl,
        onSt =
          me.ground &&
          v0 > 0.2 &&
          ((Math.abs(dh) > 0.05 && Math.abs(dh) < 0.5) || (Math.abs(fl - me.y) > 0.04 && Math.abs(fl - me.y) < 0.5));
      me.stair = lerp(me.stair || 0, onSt ? 1 : 0, 1 - Math.exp(-dt * (onSt ? 10 : 4)));
      if (onSt) me.stairUp = dh > 0 || fl > me.y;
    }
    if (me.ground && fl > me.y - 0.46) {
      const d = fl - me.y;
      me.y += d * (1 - Math.exp(-dt * 24));
      if (Math.abs(fl - me.y) < 0.004) me.y = fl;
      me.vy = 0;
    } else {
      me.y += me.vy * dt;
      me.ground = false;
      if (me.y <= fl) {
        if (me.vy < -3) audio.step && audio.step(1.4, fl > 0.25);
        me.y = fl;
        me.vy = 0;
        me.ground = true;
      }
    }
    const under =
      !FS && (!J || !J.on || J.s.stato !== "chiusa") && fl < 0.02 && me.y < 0.9 && Math.hypot(me.x, me.z) < 9.05 && me.z < 8.5;
    let eye = keys.KeyQ ? 1.0 : 1.66;
    if (under) {
      const rr = Math.hypot(me.x, me.z),
        ce = CZ().planeY(me.z) - (rr < 7.25 ? lerp(0.75, 0.05, clamp(rr / 6.95)) : 0.25);
      eye = clamp(ce - 0.12, 0.62, eye);
    }
    if (FS && FF.ready && me.y < 1 && Math.abs(me.x) < 5 && Math.abs(me.z) < 4.7 && fl < 0.5)
      eye = clamp(FF.deck.position.y - me.y - 0.35, 0.5, eye);
    me.eye = lerp(me.eye, eye, 1 - Math.exp(-dt * 9));
    const v = Math.min(Math.hypot(me.vx, me.vz), Math.hypot(me.x - px0, me.z - pz0) / Math.max(dt, 1e-4)),
      st0 = me.stair || 0,
      b0 = me.bob;
    me.bob += v * dt * lerp(5.2, 10.4, st0);
    if (me.ground && v > 0.5 && Math.floor(b0 / Math.PI) !== Math.floor(me.bob / Math.PI) && audio.step)
      audio.step(clamp(v / 3, 0.35, 1) * (inB ? 0.6 : 1), me.y > 0.25 || fl > 0.25);
    me.cy = me.cy === undefined || Math.abs(me.cy - me.y) > 0.8 ? me.y : lerp(me.cy, me.y, 1 - Math.exp(-dt * 11));
    tp.set(
      me.x,
      me.cy +
        me.eye +
        (me.ground
          ? -Math.abs(Math.sin(me.bob)) * lerp(0.022, 0.05, st0) * clamp(v / 2) + lerp(0.011, 0.025, st0) * clamp(v / 2)
          : 0),
      me.z,
    );
    q1.setFromEuler(tmpE.set(me.pitch, me.yaw, 0));
  }
  function camUpdate(dt, time) {
    const m = CAM.mode;
    if (m === "io") walk(dt, time);
    else if (m === "quadro" || m === "schermo" || m === "console") {
      CAM.rise = clamp(CAM.rise + ((keys.PageUp ? 1 : 0) - (keys.PageDown ? 1 : 0)) * dt * 0.4, -0.2, 0.5);
      tp.copy(spot(m)[0]);
      tp.y += CAM.rise;
      q1.setFromEuler(tmpE.set(CAM.pitch, CAM.yaw, 0));
      if (keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD) {
        const y = CAM.yaw,
          p = CAM.pitch;
        setCam("cassa");
        me.yaw = y;
        me.pitch = clamp(p, -1.2, 1.2);
      }
    } else if (m === "guida") (J && J.on && J.drv ? J : asm).cam(tp, q1, tmpE);
    else if (m === "bordo" && G.ride) {
      // vista a bordo della giostra degli altri: dal mio posto, un po' piu' alta e indietro, larga
      rideMove(dt);
      if (G.ride) tp.set(0, 1.74, -0.3).applyMatrix4(rideM);
    } else if (m === "bordo") {
      const c = ride.carNode(FR ? CAM.car % 8 : KZ ? CAM.car % 2 : CAM.car);
      tp.copy((FR ? KMA().bordo() : KZ ? V(KMA().seatLocal(1, 1, 0).x, KMA().seatLocal(1, 1, 0).y + 0.8, 0.2) : V(0.0, 1.3, -0.4)).applyMatrix4(c.matrixWorld));
      c.getWorldQuaternion(q1);
      q1.multiply(new THREE.Quaternion().setFromEuler(tmpE.set(CAM.pitch - 0.08, Math.PI + CAM.yaw, 0)));
    } else {
      // la vetrina della schermata iniziale gira piano da sola; il drone del giocatore sta fermo e gira solo trascinando (pointermove)
      if (demo && !CAM.dragging) CAM.orbit += dt * 0.05;
      const d = CAM.dist,
        h = 6 + CAM.pitch * -9 + Math.max(0, d - 34) * 0.6; // oltre i 34 m il drone sale: dall'alto si vede tutto il piazzale
      tp.set(Math.sin(CAM.orbit) * d, Math.max(1, h + RD.cam.droneUp), Math.cos(CAM.orbit) * d);
      tm.lookAt(tp, V(0, RD.cam.lookY, 0), V(0, 1, 0));
      q1.setFromRotationMatrix(tm);
    }
    if (CAM.blend < 1) {
      CAM.blend = Math.min(1, CAM.blend + dt * 1.9);
      const k = smooth(0, 1, CAM.blend);
      camera.position.lerpVectors(CAM.p0, tp, k);
      camera.quaternion.slerpQuaternions(CAM.q0, q1, k);
    } else {
      camera.position.copy(tp);
      camera.quaternion.copy(q1);
    }
    if (Math.abs(camera.fov - CAM.fov) > 0.02) {
      camera.fov = lerp(camera.fov, CAM.fov, 1 - Math.exp(-dt * 6));
      camera.updateProjectionMatrix();
    }
  }

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(),
    mouse = new THREE.Vector2(),
    C0 = new THREE.Vector2();
  let hover = null,
    drag = null,
    lx = 0,
    ly = 0,
    tipT = 0;
  ray.far = 2.3;
  const all = [...booth.controls, ...S.controls];
  let MINI = null; // mini quadro del touch (minipanel.js)
  const locked = () => !!document.pointerLockElement,
    ui = () => menuOpen || till.isOpen() || !!(J && J.on && J.isOpen());
  const kitApi = (k) => ({
    toast,
    click: (q) => audio.click(q),
    name: { crazy: "il Crazy Dance", freestyle: "il Free Style", kamikaze: "il Kamikaze", frysbee: "il Frysbee" }[k.kind],
  });
  // ogni fotogramma: le casse delle giostre dei compagni (schermi, console, musica, ritorno in automatico)
  const kitBP = new THREE.Vector3();
  function kitCasse(dt) {
    if (!KITS()) return;
    for (const k of Object.values(KITS())) {
      if (!k.cassaPost || !k.wrap.visible || k.st !== "mounted" || mirOn(k)) continue;
      const B = k.K.booth;
      let inC = false;
      if (B && B.group) {
        B.group.getWorldPosition(kitBP);
        inC = kitBP.distanceTo(camera.position) < 3.6;
      }
      k.cassaPost(dt, !!k.open, !!k.night, camera.position, inC, kitApi(k));
    }
  }
  /* ---------- la BMW della mia giostra: 5 m dietro alla giostra montata (motore comune, ridecar.js) ----------
     fuori dal viaggio sta li' parcheggiata; nel viaggio e' la BMW che guidi: quando scendi in piazza si parcheggia li' */
  const MYCAR = { T: null, spot: null, col: null };
  const carFrame = new THREE.Object3D();
  function mySpot() {
    if (SITE.on || asm.on || asm.packed || (J && J.on && !(J.s && J.s.stato === "aperta"))) return null;
    if (!MYCAR.spot) {
      const f = asm.fleet && asm.fleet();
      if (f)
        for (const k of ["T", "T2", "W"])
          if (f[k] && f[k].g)
            f[k].g.traverse((o) => {
              o.userData.noCarBox = 1;
            });
      if (FF && FF.van && FF.van.g)
        FF.van.g.traverse((o) => {
          o.userData.noCarBox = 1;
        });
      MYCAR.spot = carSpot(rideBack(myRoots, carFrame));
    }
    return MYCAR.spot;
  }
  function myCarStep() {
    if (SITE.on && MYCAR.spot) MYCAR.spot = null;
    // la BMW parcheggiata dietro alla giostra e' tolta (tappa 1 del sistema piazza, 2026-12-12): la pochette si
    // posa in cassa e va dritta in "portati a casa" (holdPouch). Qui sotto non si costruisce piu' niente.
    const free = false;
    if (!free || !mySpot()) {
      if (MYCAR.T) MYCAR.T.g.visible = false;
      if (MYCAR.col) MYCAR.col.off = true;
      return;
    }
    if (!MYCAR.T) {
      MYCAR.T = buildParkedCar(0x1d3557);
      scene.add(MYCAR.T.g);
      all.push(carHit(MYCAR.T));
      MYCAR.col = { ax: 0, az: 0, bx: 0, bz: 0, y0: 0, y1: 1.45, r: 0.95 };
      S.col.push(MYCAR.col);
    }
    if (MYCAR.at !== MYCAR.spot) {
      MYCAR.at = MYCAR.spot;
      const sp = MYCAR.spot,
        p = placeCar(MYCAR.T, sp, null),
        sx = Math.sin(p.yaw),
        cx = Math.cos(p.yaw);
      MYCAR.T.g.position.set(p.x, 0.07, p.z);
      MYCAR.T.g.rotation.set(0, p.yaw, 0);
      Object.assign(MYCAR.col, { ax: sp.x + sx * 1.5, az: sp.z + cx * 1.5, bx: sp.x - sx * 1.5, bz: sp.z - cx * 1.5 });
    }
    MYCAR.T.g.visible = true;
    MYCAR.col.off = false;
  }
  // nel viaggio: dove va la mia BMW (coordinate della scena: la piazza ha l'origine sulla mia giostra)
  const mySpotScene = () => {
    const sp = mySpot();
    if (!sp || !(J && J.car)) return null;
    return placeCar(J.car, sp, null);
  };
  // sgabelli e divanetti delle casse delle giostre dei compagni (in piazza, montate)
  function kitCtl() {
    if (!KITS()) return [];
    const out = [];
    for (const k of Object.values(KITS())) if (k.sitCtl && k.wrap.visible && k.st === "mounted" && chainVis(k.wrap)) out.push(...k.sitCtl);
    return out;
  }
  function pick() {
    if (!["io", "quadro", "schermo", "console"].includes(CAM.mode)) return null;
    ray.setFromCamera(locked() ? C0 : mouse, camera);
    const kc = kitCtl(),
      h = ray.intersectObjects(remoteAll.length || kc.length ? [...all, ...remoteAll, ...kc] : all, false)[0];
    if (!h || !h.object.userData.ctl) return null;
    const c = h.object.userData.ctl;
    if (h.object.userData.remote) return { c, h, remote: true };
    if ((c.id === "stool" && G.sit === "stool") || (c.id === "sofa" && G.sit === "sofa")) return null;
    if (c.id === "sash" && booth.sashT && client()) return null;
    return { c, h };
  }
  function client() {
    if (CAM.mode !== "io") return null;
    const inB = inBx(me) && me.y > 0.4;
    if (inB) {
      const f = crowd.front();
      return f && Math.hypot(f.x - me.x, f.z - me.z) < RD.cam.tillR ? f : null;
    }
    const a = crowd.near(me.x, me.z, 2.0);
    if (!a) return null;
    const d = V(a.x - me.x, 0, a.z - me.z).normalize();
    return d.x * -Math.sin(me.yaw) + d.z * -Math.cos(me.yaw) > 0.35 ? a : null;
  }
  function desc(c) {
    if (c.id === "velG")
      return `${c.label}: ${c.v.toFixed(1)}  →  ${(c.v < 0.15 ? 0 : (0.22 + (c.v / 12) * 1.5) * 9.55).toFixed(1)} giri/min`;
    if (c.id === "dirG") return `${c.label}: ${c.on ? "SINISTRA" : "DESTRA"}`;
    if (c.type === "pot")
      return (
        `${c.label}: ${c.v.toFixed(1)}` +
        (c.id === "potP"
          ? `  →  ${(c.v < 0.15 ? 0 : CZ().plateRpm(c.v)).toFixed(1)} giri/min`
          : `  →  ${(c.v < 0.15 ? 0 : CZ().crossRpm(c.v)).toFixed(1)} giri/min`)
      );
    if (c.type === "fader") return `${c.label}: ${c.v.toFixed(1)}`;
    if (c.id === "dir") return `${c.label}: ${c.on ? "SINISTRA" : "DESTRA"}`;
    if (c.id === "mic") return `${c.label}: ${c.on ? "ACCESO" : "SPENTO"}`;
    if (c.type === "tog" || c.type === "sel") return `${c.label}: ${c.on ? "ON" : "OFF"}`;
    if (c.id === "emerg") return c.on ? "EMERGENZA inserita – clicca per ripristinare" : c.label;
    return c.label;
  }
  function tip(t) {
    $("#tip").textContent = t;
    $("#tip").style.opacity = 1;
    if (locked()) {
      $("#tip").style.left = innerWidth / 2 + 18 + "px";
      $("#tip").style.top = innerHeight / 2 + 14 + "px";
    }
  }
  function hint(c) {
    tip(desc(c));
    tipT = 1.4;
  }
  function press(p) {
    const c = p.c;
    // cassa di una giostra dei compagni: quadro, console, porta... (kitcassa.js); sgabello e divanetto: mi siedo io
    const kit = p.remote && p.h.object.userData.kit;
    if (kit && c.id !== "stool" && c.id !== "sofa") {
      const r = kit.press(c, p.h, kitApi(kit));
      if (r === "drag") drag = { c, kit };
      if (!drag) drag = { none: 1 };
      return;
    }
    // console dell'altro giocatore: lo schermo lo tocco io, il comando va a lui. I miei file audio no: restano sul mio dispositivo
    if (p.remote && c.type === "dj" && REM && REM.dj && A2 && NET) {
      const q = REM.dj.pick(p.h.uv.x, p.h.uv.y, A2);
      if (q && q.k === "load") toast("I tuoi brani restano sul tuo dispositivo: non si mettono nella console dell’altro", 4);
      else if (q) NET.djTo && NET.djTo(q.k === "track" ? { k: "track", n: A2.names()[q.i] } : q);
      if (!drag) drag = { none: 1 };
      return;
    }
    // porta della cassa di una giostra dei compagni: la apro io
    if (p.remote && c.id === "door" && p.h.object.userData.rb) {
      const rb = p.h.object.userData.rb;
      rb.doorOpen = rb.doorOpen ? 0 : 1;
      if (!drag) drag = { none: 1 };
      return;
    }
    if (p.remote && (c.id === "stool" || c.id === "sofa")) {
      // sedersi nella cassa dell'altro: mi siedo io, non lui
      if (G.sit) stand();
      else sitRemote(c.id, p.h.object);
      if (!drag) drag = { none: 1 };
      return;
    }
    if (p.remote) {
      if (NET) NET.remotePress(c);
      if (!drag) drag = { none: 1 };
      return;
    }
    if (NET && NET.guest && NET.on && !NET.own) {
      if (c.type === "mom" || c.type === "lamp" || SHARED.has(c.id)) {
        NET.press(c.id);
        if (!drag) drag = { none: 1 };
        return;
      }
      if (c.type === "screen") {
        const fl = c.id === "fl",
          hit = (fl ? KIT.fl : screen).pick(p.h.uv.x, p.h.uv.y);
        if (hit) {
          NET.scr(hit, fl);
          if (!drag) drag = { none: 1 };
          return;
        }
      }
    }
    if (c.type === "tog" || c.type === "sel" || c.type === "latch" || c.type === "mic") toggle(c.id);
    else if (c.type === "pot" || c.type === "fader") drag = { c };
    else if (c.type === "mom") fsMom(c);
    else if (c.type === "lamp") toast(fsWhy() || "Marcia abilitata", 3);
    else if (c.type === "joy") {
      drag = { joy: 1, v: 0, c: null };
      if (FR) toast("Levetta: avanti spinge, indietro frena (tieni premuto)", 2.5);
      else if (!st.man) toast("La levetta funziona in MANUALE (M)", 2.5);
      else if (st.mstep !== "guida") toast("Prima START (C): maniglioni in forma e pedana giù, poi guidi tu", 3);
    } else if (c.type === "screen") {
      const fl = c.id === "fl",
        hit = (fl ? KIT.fl : screen).pick(p.h.uv.x, p.h.uv.y);
      if (hit) scr(hit, fl);
      else if (CAM.mode === "io") {
        CAM.fl = fl ? 1 : 0;
        setCam("schermo", false, true);
      }
    } else if (c.type === "dj") djHit(st.mains ? dj.pick(p.h.uv.x, p.h.uv.y, audio) : null);
    else button(c);
    if (!drag) drag = { none: 1 };
  }
  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect(),
      dx = locked() ? e.movementX : e.clientX - lx,
      dy = locked() ? e.movementY : e.clientY - ly;
    if (!locked()) {
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      $("#tip").style.left = Math.min(innerWidth - 280, e.clientX + 18) + "px";
      $("#tip").style.top = e.clientY + 14 + "px";
    }
    lx = e.clientX;
    ly = e.clientY;
    if (drag && drag.joy) {
      drag.y = (drag.y || 0) - dy;
      drag.v = clamp(drag.y / 40, -1, 1);
      return;
    }
    if (drag && drag.c) {
      const k = drag.c.type === "pot" ? 0.03 : 0.045,
        v = drag.c.v + ((drag.c.type === "pot" ? dx : 0) - dy) * k;
      if (drag.kit) drag.kit.setPot(drag.c, v);
      else setPot(drag.c.id, v);
      return;
    }
    if (locked() || (drag && drag.look)) {
      const s = locked() ? -1 : 1,
        k = 0.0026 * cfg.sens * (locked() ? 0.8 : 1) * (CAM.fov / 72);
      if (CAM.mode === "guida") (J && J.on && J.drv ? J : asm).look(dx * k * s, dy * k * s);
      else if (CAM.mode === "drone") {
        CAM.orbit -= dx * 0.005;
        CAM.pitch = clamp(CAM.pitch - dy * 0.003, -1.2, 0.6);
      } else {
        const o = CAM.mode === "io" ? me : CAM;
        o.yaw += dx * k * s;
        o.pitch = clamp(o.pitch + dy * k * s, -1.5, 1.5);
      }
    }
  });
  cv.addEventListener("pointerdown", (e) => {
    audio.init();
    if (ui()) return;
    lx = e.clientX;
    ly = e.clientY;
    const r = cv.getBoundingClientRect();
    if (!locked()) mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    // mini quadro aperto e tocco dentro: il comando lo trova lui (telecamera del quadro), poi tutto come al quadro vero
    const mp = MINI ? MINI.down(e) : null;
    if (mp === "none" || mp === "hold") return; // "hold": conferma al rilascio, lo aziona il mini quadro (fire)
    const p = mp || (J && J.on && (J.drv || SITE.on) ? null : pick());
    if (cv.setPointerCapture && e.isTrusted && !locked()) cv.setPointerCapture(e.pointerId);
    if (p && e.button === 0) {
      // touch: niente hover, la descrizione compare al tocco (vicino al dito)
      if (e.pointerType === "touch" && p.c.label) {
        $("#tip").style.left = Math.min(innerWidth - 280, e.clientX + 18) + "px";
        $("#tip").style.top = Math.max(10, e.clientY - 60) + "px";
        tip(desc(p.c));
        tipT = 2;
      }
      return press(p);
    }
    if (e.button === 2 && tryRide()) return;
    const a = e.button === 0 && client();
    if (e.button === 0 && locked() && workerNear()) return payWorker();
    if (a && locked()) return sale(a);
    if (e.button === 0 && locked() && asm.on) {
      asm.key("KeyF", true);
      return;
    }
    if (e.button === 0 && locked()) {
      const b = barCar();
      if (b >= 0) return bar(b);
    }
    if ((CAM.mode === "io" || (J && J.on && J.drv)) && !locked() && e.button === 0 && e.isTrusted && cv.requestPointerLock && e.pointerType === "mouse" && !noLock) {
      cv.requestPointerLock();
      return;
    }
    drag = { look: true };
    CAM.dragging = true;
  });
  addEventListener("pointerup", () => {
    if (asm.on) asm.key("KeyF", false);
    drag = null;
    CAM.dragging = false;
  });
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (ui()) return;
      const p = pick(),
        s = Math.sign(e.deltaY);
      const pk = p && p.remote && p.h.object.userData.kit;
      if (pk && (p.c.type === "pot" || p.c.type === "fader")) pk.setPot(p.c, p.c.v - s * 0.5);
      else if (pk && p.c.type === "dj" && pk.dj()) pk.dj().wheel(s, pk.audio());
      else if (p && (p.c.type === "pot" || p.c.type === "fader")) setPot(p.c.id, p.c.v - s * 0.5);
      else if (p && p.c.type === "tog") toggle(p.c.id, s < 0);
      else if (p && p.c.type === "dj") dj.wheel(s, audio);
      else if (CAM.mode === "drone") CAM.dist = clamp(CAM.dist + s, 9, DRONE_MAX);
      else CAM.fov = clamp(CAM.fov + s * 3, 22, 95);
    },
    { passive: false },
  );
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  const tkey = {
      KeyG: "gen",
      KeyM: "mot",
      KeyJ: "luci",
      KeyY: "auto",
      KeyU: "fumo",
      KeyQ: "palla",
      KeyR: "cassa",
      KeyK: "led",
      KeyC: "crociA",
      KeyV: "crociB",
      KeyZ: "frenoP",
      KeyX: "frenoS",
      KeyN: "dir",
      Backspace: "emerg",
      KeyE: "mic",
    },
    ckey = {
      Digit1: "cassa",
      Digit2: "quadro",
      Digit3: "schermo",
      Digit4: "console",
      Digit5: "bordo",
      Digit6: "drone",
      Digit7: "cammina",
      Digit8: "sotto",
      Digit9: "pubblico",
      Digit0: "gruppo",
    };
  // tasti che comandano una giostra: li dichiara ogni giostra (modulo comune)
  const isCmd = RD.keys(tkey),
    isCmdOf = (id, c) => rideDef(id).keys(tkey)(c);
  // i comandi vanno alla giostra dove sta il giocatore: la mia, quella dell'altro giocatore (in rete) o quella del fratello (si comanda solo dopo lo scambio)
  const wpos = (o) => {
      o.updateWorldMatrix(true, false);
      return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    },
    chainVis = (o) => {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
  function cmdTarget() {
    if (!(J && J.on && J.s && J.s.site) || J.drv) return { t: "mine" };
    const p = camera.position,
      mine = p.distanceTo(wpos(FS ? FF.root : ride.group));
    let best = { t: "mine", d: mine };
    if (NET && NET.on && REM) {
      const o = REM.id === "crazy" ? REM.ride.group : REM.F.root,
        d = p.distanceTo(wpos(o));
      if (d < best.d && d < 24) best = { t: "rem", d, id: REM.id };
    }
    for (const k of Object.values(J.kits || {})) {
      if (!k.wrap.visible || !chainVis(k.wrap) || J.mirrorOn === k.id) continue;
      const d = p.distanceTo(wpos(k.root));
      if (d < best.d && d < 24) best = { t: "kit", d, kit: k };
    }
    return best;
  }
  let cmdWas = "mine";
  const cmdHint = (tg) => {
    const k = tg.t + (tg.id || (tg.kit && tg.kit.id) || "");
    if (k === cmdWas) return;
    cmdWas = k;
    if (tg.t === "rem") toast(`Comandi: ${REM.id === "crazy" ? "Crazy Dance" : "Free Style"} dell’altro giocatore`, 2.5);
    else if (tg.t === "mine") toast(`Comandi: il tuo ${RC.name}`, 2);
  };
  // comando arrivato da un ospite: lo esegue l'host
  function cmdKey(c) {
    if (c === "Comma" || c === "Period") {
      const i = PROGRAMS.indexOf(fx.program),
        n = (i + (c === "Period" ? 1 : PROGRAMS.length - 1)) % PROGRAMS.length;
      fx.select(PROGRAMS[n]);
      return;
    }
    if (FS) return fsKey(c);
    if (tkey[c]) toggle(tkey[c]);
    else if (c === "KeyB") {
      const v = !(ctl.crociA.on && ctl.crociB.on);
      toggle("crociA", v);
      toggle("crociB", v);
    } else if (c === "ArrowUp" || c === "ArrowDown") setPot("potP", ctl.potP.v + (c === "ArrowUp" ? 0.25 : -0.25));
    else if (c === "ArrowRight" || c === "ArrowLeft") setPot("potS", ctl.potS.v + (c === "ArrowRight" ? 0.25 : -0.25));
  }
  const SHARED = new Set(["genStart", "genStop", "extB", "rack", "door", "sash"]); // comandi che cambiano la giostra per tutti
  function pressId(id) {
    const o = all.find((q) => q.userData.ctl && q.userData.ctl.id === id);
    if (!o) return;
    const c = o.userData.ctl;
    if (c.type === "tog" || c.type === "sel" || c.type === "latch") toggle(c.id);
    else if (c.type === "pot" || c.type === "fader") setPot(c.id, (c.v + 1) % ((c.max || 4) + 0.5));
    else if (c.type === "mom") fsMom(c);
    else if (c.type === "lamp") {
      /* niente */
    } else button(c);
  }
  const kzKey = (c) => {
    if (c === "KeyG") toggle("gen");
    else if (c === "Backspace") toggle("emerg");
    else if (c === "KeyE") toggle("mic");
    else if (c === "KeyC") fsMom(ctl.start);
    else if (c === "KeyX" && ctl.freno) {
      ctl.freno.t = 0.3;
      audio.click(1);
    } else if (c === "KeyZ") toggle("apri", true);
    else if (c === "KeyK") toggle("led");
    else if (c === "KeyB") setOper(!crowd.oper.on);
    else if (c === "KeyN" && !ctl.spSx) toggle("dirG"); // Kamikaze: niente manopola della direzione
    else if (c === "ArrowUp" || c === "ArrowDown") {
      // tenuti premuti: acceleratore / freno (li legge fsApply dai tasti)
      if (c === "ArrowUp" && ctl.acc) ctl.acc.t = 0.15;
    } else if (ctl.spSx && (c === "ArrowLeft" || c === "ArrowRight")) {
      // tenuti premuti: spinta a sinistra / a destra (li legge fsApply dai tasti)
      audio.click(1);
    } else if (c === "ArrowLeft") setPot("velG", 0);
    else return false;
    return true;
  };
  const fsKey = (c) => {
    if (KZ) return kzKey(c);
    if (c === "KeyG") toggle("gen");
    else if (c === "Backspace") toggle("emerg");
    else if (c === "KeyE") toggle("mic");
    else if (c === "KeyC") fsMom(ctl.start);
    else if (c === "KeyX") fsMom(ctl.stop);
    else if (c === "KeyU") fsMom(ctl.su);
    else if (c === "KeyJ") fsMom(ctl.giu);
    else if (c === "KeyZ") toggle("apri", true);
    else if (c === "KeyK") toggle("led");
    else if (c === "KeyB") setOper(!crowd.oper.on);
    else if (c === "KeyM") fsTouch({ k: "man" });
    else if (c === "KeyN") toggle("dirG");
    else if (c === "ArrowLeft" || c === "ArrowRight") {
      setPot("velG", ctl.velG.v + (c === "ArrowRight" ? 0.25 : -0.25));
      toast(desc(ctl.velG));
    } else if (c === "KeyV") fsTouch({ k: "rot" });
    else if (c === "KeyR") fsTouch({ k: "reset" });
    else if (c === "KeyY") fsMom(ctl.sgancio);
    else return false;
    return true;
  };
  addEventListener("keydown", (e) => {
    if (till.isOpen()) {
      till.key(e);
      return;
    }
    if (J && J.on && !menuOpen) {
      if (e.code === "F1" || e.code === "Tab" || e.code === "Space") e.preventDefault();
      if (J.isOpen()) {
        if (J.key(e.code, true, e)) return;
      } else if (!e.repeat && !e.ctrlKey && J.key(e.code, true, e)) {
        keys[e.code] = true;
        return;
      }
    }
    if (e.code === "Escape") {
      menu(!menuOpen);
      return;
    }
    if (menuOpen) {
      if (e.code === "Enter") menu(false);
      return;
    }
    if (e.ctrlKey && e.code !== "ControlLeft") return;
    keys[e.code] = true;
    audio.init();
    if (
      e.code === "Tab" ||
      e.code === "Space" ||
      e.code.startsWith("Page") ||
      e.code.startsWith("Arrow") ||
      e.code === "Backspace"
    )
      e.preventDefault();
    if (e.repeat && !e.code.startsWith("Arrow")) return;
    const c = e.code;
    if (asm.on && asm.key(c, true)) return;
    if (NET && NET.guest && NET.on && !NET.own && !e.repeat && isCmd(c)) {
      NET.key(c);
      return;
    }
    if (!e.repeat && !ckey[c] && J && J.on && !asm.on) {
      const tg = cmdTarget();
      if (tg.t === "rem" && isCmdOf(tg.id, c)) {
        cmdHint(tg);
        NET.keyTo(c);
        return;
      }
      if (tg.t === "kit" && isCmdOf(tg.kit.kind, c)) {
        toast("Questa è la giostra di tuo fratello: comandala col mouse dal quadro nella sua cassa (o F1 → Scambia)", 3.5);
        return;
      }
      if (isCmd(c)) cmdHint(tg);
    }
    if (ctl.mic.on && /^Digit[1-8]$/.test(c)) {
      if (e.shiftKey) voice.teach(+c[5] - 1);
      else voice.phrase(+c[5] - 1);
    } else if (ckey[c]) setCam(ckey[c]);
    else if (FS && fsKey(c)) {
      /* fatto */
    } else if (!FS && tkey[c]) toggle(tkey[c]);
    else if (!FS && c === "KeyB") {
      const v = !(ctl.crociA.on && ctl.crociB.on);
      toggle("crociA", v);
      toggle("crociB", v);
    } else if (!FS && (c === "ArrowUp" || c === "ArrowDown")) {
      setPot("potP", ctl.potP.v + (c === "ArrowUp" ? 0.25 : -0.25));
      toast(desc(ctl.potP));
    } else if (!FS && (c === "ArrowRight" || c === "ArrowLeft")) {
      setPot("potS", ctl.potS.v + (c === "ArrowRight" ? 0.25 : -0.25));
      toast(desc(ctl.potS));
    } else if (c === "Space") {
      if (G.ride) rideOff();
      else if (G.sit) stand();
      else if (CAM.mode === "io" && me.ground) {
        me.vy = 4.6;
        me.ground = false;
        me.y += 0.02;
      }
    } else if (c === "KeyF") {
      const a = client(),
        p = pick();
      if (p) {
        press(p);
        drag = null;
      } else if (me.cl) me.cl.dir *= -1;
      else if (FS && FF.ready && FF.ladder(me)) {
        climbStart(FF.ladder(me));
      } else if (workerNear()) payWorker();
      else if (a) sale(a);
      else {
        const b = barCar();
        if (b >= 0) {
          if (NET && NET.guest && NET.on && !NET.own) {
            NET.act("bar", 0, b);
            toast("Sicura: se chiudi, prendi i biglietti e li riporti in cassa in automatico", 2.5);
          } else bar(b);
        } else tryRide();
      }
    } else if (c === "Tab") {
      if (locked()) document.exitPointerLock();
      else cv.requestPointerLock && cv.requestPointerLock();
    } else if (c === "F2") {
      e.preventDefault();
      if (!demo) payWorker();
    } else if (c === "KeyI") {
      if (!demo) till.setAuto(!till.data.auto);
    } else if (c === "KeyP") action("play");
    else if (c === "BracketLeft" || c === "F7") action("prev");
    else if (c === "BracketRight" || c === "F8") action("next");
    else if (c === "KeyO") {
      torch.intensity = torch.intensity ? 0 : 9;
      toast(torch.intensity ? "Torcia accesa" : "Torcia spenta", 1.2);
    } else if (c === "KeyT") {
      const l = ["notte", "sera", "giorno"],
        m = l[(l.indexOf(env.mode) + 1) % 3];
      if (J && J.on) J.setTimeMode(m);
      else {
        env.setMode(m);
        window.__wantT = m;
      }
      toast("Orario: " + env.mode);
    } else if (c === "KeyH") $("#help").classList.toggle("show");
    else if (c === "KeyL") {
      $("#hud").classList.toggle("hide");
      $("#stat").classList.toggle("hide");
    } else if (c === "Comma" || c === "Period") {
      const i = PROGRAMS.indexOf(fx.program),
        n = (i + (c === "Period" ? 1 : PROGRAMS.length - 1)) % PROGRAMS.length;
      fx.select(PROGRAMS[n]);
      toast("Luci: " + PROGRAMS[n]);
    } else if (c === "F11") {
      e.preventDefault();
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    }
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (asm.on) asm.key(e.code, false);
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
  });
  function demoOn() {
    if (FS) {
      ctl.gen.on = true;
      booth.shut = booth.shutT = 0;
      booth.drawShut();
      crowd.fillDemo();
      fx.select("Programma Completo");
      screen.power = screen.ready = true;
      KIT.fl.power = KIT.fl.ready = true;
      ctl.led.on = true;
      G.gruppo = 0;
      apply();
      FF.start();
      for (let i = 0; i < 1500; i++) {
        st.mains = st.power = true;
        ride.update(1 / 30, i / 30);
      }
      setCam("drone", true);
      CAM.orbit = 0.5;
      CAM.dist = 27;
      CAM.pitch = 0.0;
      return;
    }
    for (const k of ["gen", "mot", "luci", "auto", "palla", "crociA", "crociB", "cassa"]) ctl[k].on = true;
    ctl.potP.v = 2.2;
    ctl.potS.v = 4;
    booth.shut = booth.shutT = 0;
    booth.drawShut();
    crowd.fillDemo();
    fx.select("Programma Completo");
    fx.autoI = PROGRAMS.indexOf("Arcobaleno");
    screen.power = screen.ready = true;
    for (let i = 0; i < 900; i++) {
      apply();
      ride.update(1 / 60, i / 60);
    }
    setCam("drone", true);
    CAM.orbit = 0.55;
    CAM.dist = 17;
    CAM.pitch = 0.12;
  }
  function demoOff() {
    if (FS) {
      demo = false;
      camera.clearViewOffset();
      screen.ready = KIT.fl.ready = false;
      KIT.fl.power = false;
      for (const c of Object.values(ctl)) if (c.type !== "fader" && c.type !== "pot") c.on = false;
      ride.reset();
      crowd.clear();
      fx.select("Programma Completo");
      booth.shut = booth.shutT = 1;
      booth.drawShut();
      CAM.pitch = 0;
      CAM.dist = 30;
      setCam("cassa", true);
      return;
    }
    demo = false;
    camera.clearViewOffset();
    screen.ready = false;
    for (const c of Object.values(ctl)) if (c.type !== "pot" && c.type !== "fader") c.on = false;
    ctl.potP.v = ctl.potS.v = 0;
    Object.assign(st, { wp: 0, ws: 0, IP: 0, IS: 0 });
    st.lift[0] = st.lift[1] = st.liftV[0] = st.liftV[1] = 0;
    ride.reset();
    crowd.clear();
    fx.auto = false;
    fx.select("Colore giostra");
    booth.shut = booth.shutT = 1;
    booth.drawShut();
    CAM.pitch = 0;
    CAM.dist = 19;
    setCam("cassa", true);
  }
  const rideList = () => {
    $("#rides").innerHTML =
      RIDES.map(
        (r) => `<button data-r="${r.id}" class="${r === RC ? "on" : ""}"><b>${r.name}</b><small>${r.ditta}</small></button>`,
      ).join("") + "<span>Scegli la giostra: la prossima arriverà qui</span>";
    document.querySelectorAll("[data-r]").forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.r === RC.id) return;
          if (J && J.on) J.save();
          if (asm.on) asm.abort();
          cfg.ride = b.dataset.r;
          save();
          if (NET && NET.host) sessionStorage.setItem("netRehost", "1");
          Q.get("ride") ? (location.search = location.search.replace(/ride=\w+/, "ride=" + cfg.ride)) : location.reload();
        }),
    );
    if (FS) {
      $("#guida").innerHTML = KZ ? KMA().KMGUIDE : FSA().FSGUIDE;
      $("#help").innerHTML = KZ ? KMA().KMHELP : FSA().FSHELP;
      document.querySelectorAll("#cams [data-c=schermo]").forEach((b) => {
        b.textContent = "3 Schermi";
      });
    }
  };
  rideList();
  // c'e' un viaggio salvato di questa giostra? (chiave del viaggio: save della giostra, con la versione del mondo)
  const jSaved = () => {
    if (J && J.hasSave) return J.hasSave();
    try {
      for (const k of store.keys()) {
        if ((k === RC.save || k.startsWith(RC.save + "_")) && JSON.parse(store.getItem(k) || "null")) return true;
      }
    } catch (e) {}
    return false;
  };
  function menu(v) {
    if (!v && demo) demoOff();
    menuOpen = v;
    $("#menu").classList.toggle("show", v);
    $("#stat").classList.toggle("on", !v);
    $("#gores").style.display = !(J && J.on) && (asm.on || asm.canResume()) ? "inline-block" : "none";
    // il viaggio e' scollegato dal menu (tappa 1 del sistema piazza, 2026-12-12): niente bottoni, niente controllo
    // anticipato delle mappe. travel() resta solo per i percorsi del gioco in due (fuori da questa tappa).
    if (J && J.on) J.close();
    $("#gores").textContent = asm.on
      ? asm.mode === "smonta"
        ? "Torna allo smontaggio"
        : "Torna al montaggio"
      : "Riprendi da dove eri";
    if (!v) audio.init();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  const goAsm = (mode) => {
    MODE = "asm-" + mode;
    if (J && J.on) {
      J.stop();
      demo = true;
    }
    if (asm.on) asm.abort();
    menu(false);
    if (G.gruppo) {
      G.gruppo = 0;
      for (const k of ["gen", "mot", "luci", "auto", "palla", "crociA", "crociB", "cassa", "led"]) if (ctl[k]) ctl[k].on = false;
    }
    marks();
    setCam("cassa", true);
    asm.start(false, mode);
  };
  /* la giornata della PIAZZA (solo modo piazza, partita da solo): di mattina la riunione dei giostrai sui posti
     (riunione_ui.js, la piantina coi quadratini), poi tutti montano di mattina; finito il mio montaggio si fa sera e le
     giostre aprono una alla volta (PZ.apri). Apri e smontaggio: si e' gia' di sera, le altre aprono una alla volta. */
  const pzGiorno = () => PIAZZA && PZ && !(NET && NET.on) && !(J && J.on);
  const ora = (m) => {
    env.setMode(m);
    window.__wantT = m;
    marks();
  };
  const pzSera = () => {
    if (!pzGiorno()) return;
    if (env.mode === "giorno") ora("sera");
    if (PZ.fase !== "sera") PZ.apri();
  };
  let inRiunione = false;
  $("#goasm").onclick = async () => {
    if (!pzGiorno()) return goAsm("monta");
    if (inRiunione) return;
    inRiunione = true;
    menu(false);
    if (asm.on) asm.abort();
    ora("giorno");
    PZ.chiudi();
    const { apriRiunione } = await import("../piazza/riunione_ui.js");
    const nomi = {},
      chi = {};
    for (const k of Object.values(PZ.kits)) {
      const c = COMP.find((q) => q.id === k.id);
      if (c) {
        nomi[k.kind0] = c.name;
        chi[k.kind0] = c.who;
      }
    }
    // la riunione lavora in coordinate del terreno (la mia giostra spostabile); nel gioco la mia sta all'origine e si
    // sposta il terreno: muri, ingresso, corsia, insegna (env.sposta, piazzale.js spostaMondo)
    const T = (o, sx, sz) => ({ ...o, x: o.x + sx, z: o.z + sz });
    const items = await apriRiunione({
      myId: RC.id,
      myName: RC.name,
      items: PZ.items.map((o) => T(o, SPOSTA.x, SPOSTA.z)),
      nomi,
      chi,
      lotto: LOTTO0,
      FP: PZ.FP,
    });
    inRiunione = false;
    if (!items) return menu(true);
    const m = { x: items[0].x, z: items[0].z };
    spostaMondo(m);
    env.sposta(-m.x, -m.z);
    if (pfair) pfair.position.set(8 - m.x, 4, env.fairZ - 1 - m.z);
    renderer.shadowMap.needsUpdate = true;
    PZ.metti(items.map((o) => T(o, -m.x, -m.z)));
    PZ.monta();
    goAsm("monta");
    toast("D’accordo tutti: è mattina, si monta. Le altre giostre montano insieme a te", 6);
  };
  $("#godis").onclick = () => {
    goAsm("smonta");
    pzSera();
  };
  // i due modi: "Piazzale" (la mia giostra da sola) e "Piazza" (le giostre insieme). Dentro, montaggio, smontaggio e
  // apertura. Cambiare modo ricarica la pagina (il terreno e le altre giostre si preparano al caricamento).
  const vaiModo = (m) => {
    if ((m === "piazza") === PIAZZA) {
      $("#pzscelta i").textContent = PIAZZA ? "Piazza" : "Piazzale";
      $("#menu").classList.add("inpz");
      return;
    }
    sessionStorage.setItem("modo", m);
    if (Q.get("modo")) location.search = location.search.replace(/modo=\w+/, "modo=" + m);
    else location.reload();
  };
  $("#gopz").onclick = () => vaiModo("piazzale");
  $("#gopiazza").onclick = () => vaiModo("piazza");
  $("#gores").onclick = () => {
    menu(false);
    if (asm.on || (J && J.on)) return;
    marks();
    setCam("cassa", true);
    asm.start(true);
    MODE = "asm-" + asm.mode;
  };
  asm.finished = (m) => {
    if (J && J.on) {
      if (m !== "smonta") {
        G.prova = { ok: false, A: 0, B: 0, P: 0, S: 0 };
        FS ? put(-1, 0, 13, 0, 0.1) : put(-6, CZ().DECK_Y, 10.4, Math.PI / 2, 0);
      }
      return;
    }
    if (m === "smonta") return toast("Smontaggio finito: il " + RC.name + " è chiuso e agganciato al trattore", 9);
    if (pzGiorno()) {
      // montaggio finito: si fa sera, le altre giostre aprono una alla volta
      ora("sera");
      PZ.apri();
      setTimeout(() => toast("Si è fatta sera: le altre giostre aprono una alla volta", 6), 9500);
    }
    G.prova = { ok: false, A: 0, B: 0, P: 0, S: 0 };
    if (FS) {
      put(-1, 0, 13, 0, 0.1);
      return toast(
        "Montaggio finito! Collaudo: avvia il gruppo dietro (0), consenso operatore (G) e START SB1 (C): giro di prova in automatico",
        9,
      );
    }
    put(-6, CZ().DECK_Y, 10.4, Math.PI / 2, 0);
    toast("Montaggio finito! Adesso il collaudo: avvia il gruppo dietro, poi GENERALE, MOTORI e giro di prova", 9);
  };
  // ---------- viaggio e piazze ----------
  let ownHost = null; // ospite col suo mezzo: dove l'host ha la mia giostra montata (null = viaggio nuovo)
  let LOADING = false;
  async function travel(resume, from, inject) {
    MODE = "viaggio";
    LOADING = true;
    try {
      return await travel0(resume, from, inject);
    } finally {
      LOADING = false;
    }
  }
  async function travel0(resume, from, inject) {
    if (asm.on) asm.abort();
    if (J && J.on) J.stop();
    menu(false);
    $("#nero").style.opacity = 1;
    $("#carica").classList.add("show");
    const L = (t) => {
      $("#caricat").textContent = t;
    };
    L("Carico le strade del Salento…");
    await new Promise((r) => setTimeout(r, 60));
    allOff();
    let VG;
    try {
      VG = await caricaViaggio(L);
    } catch (e) {
      rifaiControllo();
      console.error(e);
      $("#carica").classList.remove("show");
      $("#nero").style.opacity = 0;
      menu(true);
      return toast("Viaggio non disponibile: " + e.message, 8);
    }
    try {
      if (!W) {
        // nel viaggio ci sono anche le giostre del fratello (in piazza girano da sole): servono i loro pacchetti
        await loadRides(RIDES.map((r) => r.id).filter((id) => id !== "dummy"));
        W = await VG.buildWorld(scene, renderer);
        J = VG.buildJourney({
          scene,
          renderer,
          camera,
          W,
          ride0: RC,
          asm,
          S,
          ride,
          booth,
          crowd,
          env,
          audio,
          me,
          put,
          toast,
          CAM,
          till,
          G,
          fx,
          post,
          keys,
          gruppo,
        });
        J.mirQ = cfg.quality;
        J.inBooth = inBooth;
        J.allOff = allOff;
        J.mySpot = mySpotScene;
        if (J.car && !J.car.hit) all.push((J.car.hit = carHit(J.car)));
        crowd.okPos = (x, z) => {
          if (!J.on) return true;
          const p = W.toWorld(x, z);
          return !W.inside(p.x, p.z);
        };
      }
    } catch (e) {
      console.error(e);
      $("#carica").classList.remove("show");
      $("#nero").style.opacity = 0;
      menu(true);
      return toast("Viaggio non disponibile, le mappe non si caricano: " + e.message, 8);
    }
    L("Costruisco paesi, campagne e strade…");
    setCam("cassa", true);
    J.from = from;
    J.switchRide = (id) => {
      if (NET && NET.host) sessionStorage.setItem("netRehost", "1");
      sessionStorage.setItem("swapGo", "1");
      cfg.ride = id;
      save();
      const q = new URLSearchParams(location.search);
      q.set("ride", id);
      location.search = q.toString();
    };
    J.swapAsk = () => NET && NET.swapAsk();
    J.guest = !!(NET && NET.guest) && !NET.own;
    J.own = !!(NET && NET.own);
    J.hostSpot = J.own ? ownHost : null;
    J.rideNet = () => RD.net(P).netGet();
    if (inject) J.inject = inject;
    await J.start(resume, (n) => L(`Costruisco paesi, campagne e strade… ${n}`));
    // tutti i materiali pronti subito (camion, giostre dei compagni, pezzi nascosti): niente scatti quando compaiono
    L("Preparo gli shader…");
    await prewarm(renderer, scene, camera);
    if (window.__wantT) {
      J.setTimeMode(window.__wantT);
      window.__wantT = null;
    }
    if (J.s.site && J.s.stato === "aperta" && !J.s.crew)
      toast("Sei in piazza. Premi J per finire la piazza: si smonta e si riparte", 6);
    $("#carica").classList.remove("show");
    $("#nero").style.opacity = 0;
  }
  // comandi touch: joystick, guida, azioni e tasti senza oggetto (il quadro si tocca nel 3D)
  buildTouch({
    keys,
    mode: () => CAM.mode,
    J: () => J,
    asm,
    menuOpen: () => menuOpen,
    till,
    mic: () => !!ctl.mic.on,
    micSet: (v) => toggle("mic", v),
    voice,
    mouseOff: () => mouse.set(9, 9),
    cfg,
    save,
  });
  // mini quadro comandi (touch): in tutte le viste dei bottoni tranne "2 Quadro" (li' c'e' gia' il quadro vero); il tocco va a
  // press(), lo stesso del quadro vero
  MINI = buildMini({
    renderer,
    scene,
    post,
    ride: RC.id,
    fire: (p) => press(p),
    booth: () => booth,
    spot: () => spot("quadro"),
    controls: all,
    quality: () => cfg.quality,
    avail: () =>
      document.body.classList.contains("touch") &&
      CAM.mode !== "quadro" &&
      !G.ride &&
      !ui() &&
      !asm.on &&
      !asm.packed &&
      !!booth.panel &&
      chainVis(booth.panel),
    // lo stesso perche' del quadro: spia di marcia (Free Style, Kamikaze, Frysbee) o blocco dei potenziometri (Crazy Dance)
    blocked: () => {
      const w = FS ? fsWhy() : st.hold ? holdWhy() : "";
      return { why: w, ids: FS ? ["start", "acc", "spSx", "spDx"] : ["potP", "potS"], types: FS ? ["joy"] : [] };
    },
  });
  $("#ipmenu").onclick = () => menu(!menuOpen);
  $("#ipop").onclick = () => {
    if (!demo && !menuOpen) payWorker();
  };
  $("#go").onclick = () => {
    MODE = "spento";
    if (J && J.on) {
      J.stop();
      demo = true;
    }
    if (asm.on) {
      asm.abort();
      demo = true;
    }
    menu(false);
    if (NET && NET.guest) return;
    pzSera();
    toast("Tutto spento. Esci dalla porta (F), vai dietro e avvia il gruppo. O = torcia", 7);
  };
  // giostra gia' montata (niente piu' voce nel menu): resta per gli strumenti di misura, __cds.goAuto()
  const goAuto = () => {
    MODE = "libero";
    if (J && J.on) {
      J.stop();
      demo = true;
    }
    if (asm.on) {
      asm.abort();
      demo = true;
    }
    menu(false);
    if (!(NET && NET.guest)) quickStart();
    pzSera();
  };
  document.querySelectorAll("#cams button").forEach((b) => (b.onclick = () => setCam(b.dataset.c)));
  document.querySelectorAll("[data-q]").forEach(
    (b) =>
      (b.onclick = () => {
        cfg.qAuto = b.dataset.q === "auto";
        cfg.quality = cfg.qAuto ? detectQ() : b.dataset.q;
        save();
        quality();
      }),
  );
  document.querySelectorAll("[data-t]").forEach(
    (b) =>
      (b.onclick = () => {
        env.setMode(b.dataset.t);
        marks();
        if (J && J.on) J.setTimeMode(b.dataset.t);
        else window.__wantT = b.dataset.t;
      }),
  );
  buildProfileUI();
  function quickStart() {
    if (FS) {
      if (!G.gruppo) G.gruppo = 2;
      setTimeout(() => {
        toggle("gen", true);
        toggle("led", true);
        if (!audio.playing) audio.play();
        toast(
          FR
            ? "Collaudo a vuoto: C fa il programma automatico (consenso, dondolio fino a 180, calo a metà giro, ripresa, fermata man mano)"
            : KZ
            ? "Giro di prova a vuoto: spingi a sinistra (←) e a destra (→) a ogni ritorno finché passa sopra; per fermarla spingi contro. Oppure C: lo fa da solo"
            : "Adesso il giro di prova in automatico: START SB1 (C)",
          7,
        );
      }, 600);
      return;
    }
    if (!G.gruppo) {
      G.gruppo = 2;
    }
    toggle("gen", true);
    toggle("cassa", true);
    setTimeout(() => {
      toggle("led", true);
      toggle("luci", true);
      toggle("palla", true);
      toggle("auto", true);
    }, 700);
    setTimeout(() => {
      toggle("mot", true);
      if (!audio.playing) audio.play();
      if (!G.prova.ok) toast("Adesso il giro di prova a vuoto: croci su, piatto e croci almeno a 3, poi ferma tutto", 7);
    }, 2600);
  }
  function marks() {
    document.querySelectorAll("[data-q]").forEach((b) => b.classList.toggle("on", b.dataset.q === cfg.quality || (b.dataset.q === "auto" && cfg.qAuto)));
    document.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === env.mode));
  }

  /* ---------- qualità ---------- */
  // grafica automatica: dal nome della scheda video (il browser lo dice quasi sempre) e da processore e memoria.
  // Integrate (Intel, Radeon Graphics dei portatili, telefoni) -> media; dedicate recenti -> ultra; le altre -> alta
  function detectQ() {
    let gpu = "";
    try {
      const gl = renderer.getContext(),
        x = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "").toLowerCase();
    } catch (e) {
      /* niente */
    }
    const cores = navigator.hardwareConcurrency || 4,
      mem = navigator.deviceMemory || 8;
    let q = "alta";
    if (/swiftshader|llvmpipe|basic render|software/.test(gpu)) q = "media";
    else if (/rtx\s*[3-9]0[6-9]0|rtx\s*[3-9]0[6-9]0\s*ti|rx\s*[6-9][7-9]\d\d|radeon rx [7-9]\d{3}|arc a7/.test(gpu)) q = "ultra";
    else if (/geforce|rtx|gtx|radeon rx|radeon pro|quadro|arc a|apple m[2-9]/.test(gpu)) q = "alta";
    else if (/intel|uhd|iris|radeon\(tm\) graphics|radeon graphics|vega \d+ graphics|mali|adreno|powervr|apple/.test(gpu)) q = "media";
    if (cores <= 4 || mem <= 4) q = q === "ultra" ? "alta" : "media";
    console.log("[grafica auto]", gpu || "scheda sconosciuta", "cpu", cores, "mem", mem, "->", q);
    return q;
  }
  if (cfg.qAuto) cfg.quality = detectQ();
  let scale = 1,
    baseScale = 1;
  function resize() {
    const w = innerWidth,
      h = innerHeight,
      pr = Math.min(devicePixelRatio || 1, 1.5);
    camera.aspect = w / h;
    if (demo) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    const W = w * pr * scale,
      H = h * pr * scale;
    renderer.setSize(w * pr, h * pr, false);
    post.resize(W, H);
  }
  function quality() {
    const q = cfg.quality;
    post.samples = q === "media" ? 2 : 4;
    post.ao = q !== "media";
    post.scatter = true;
    baseScale = { ultra: 1, alta: 1, media: 0.75 }[q];
    scale = baseScale;
    const sz = { ultra: 2048, alta: 1280, media: 768 }[q];
    fx.spots.forEach(({ s }) => {
      s.shadow.mapSize.set(sz, sz);
      if (s.shadow.map) {
        s.shadow.map.dispose();
        s.shadow.map = null;
      }
    });
    if (J) J.mirQ = q;
    resize();
    marks();
  }
  addEventListener("resize", resize);
  // la scheda video si e' bloccata (schermo nero): il browser la riavvia, si rifa' tutto da solo e si scende di un gradino di qualita'
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    console.warn("WebGL: contesto perso");
    logE("scheda video", "contesto perso");
    toast("La scheda video si è bloccata: aspetta qualche secondo, riparto da solo…", 6);
  });
  cv.addEventListener("webglcontextrestored", () => {
    const dn = { ultra: "alta", alta: "media" }[cfg.quality];
    if (dn) {
      cfg.quality = dn;
      save();
      marks();
    }
    quality();
    renderer.shadowMap.needsUpdate = true;
    if (post.exposure !== undefined) post.exposure = 1;
    prewarm(renderer, scene, camera);
    toast(dn ? `Grafica ripartita: qualità abbassata a «${dn}» per non bloccarsi di nuovo` : "Grafica ripartita", 6);
  });
  let fT = 0,
    fN = 0,
    fps = 60;
  function perf(dt) {
    fT += dt;
    fN++;
    if (fT > 1.2) {
      fps = fN / fT;
      fT = fN = 0;
      $("#fps").textContent = fps.toFixed(0) + " fps";
      if (cfg.auto && !Q.has("shot") && document.hasFocus()) {
        if (fps < 50 && scale > 0.55) {
          scale = Math.max(0.55, scale - 0.08);
          resize();
        }
        // in automatico: risoluzione gia' al minimo e ancora lento per ~10 s di gioco -> un gradino di grafica in meno
        const dn = { ultra: "alta", alta: "media" }[cfg.quality];
        if (cfg.qAuto && dn && !menuOpen && fps < 40 && scale <= 0.56) {
          if ((perf.dn = (perf.dn || 0) + 1) > 8) {
            perf.dn = 0;
            cfg.quality = dn;
            save();
            quality();
            toast("Grafica automatica: passo a " + dn[0].toUpperCase() + dn.slice(1), 4);
          }
        } else perf.dn = 0;
        if (fps > 57 && scale < baseScale && (perf.up = (perf.up || 0) + 1) > 6) {
          perf.up = 0;
          scale = Math.min(baseScale, scale + 0.05);
          resize();
        }
      }
    }
  }

  /* ---------- pannello di stato ---------- */
  let hudT = 0;
  const tickB = (v) => (v ? "✔" : "○");
  function hud(dt) {
    if ((hudT -= dt) > 0) return;
    hudT = 0.2;
    if (J && J.on && (J.drv || (SITE.on && !asm.on))) {
      $("#stat").innerHTML = "";
      $("#mic").classList.remove("on");
      return;
    }
    if (asm.on) {
      $("#stat").innerHTML = asm.stat() || "";
      $("#mic").classList.remove("on");
      return;
    }
    const p = G.prova;
    let h = `<b>${G.phase}</b>`;
    if (FS) {
      if (G.gruppo === 2 && !p.ok)
        h += FR
          ? `<ul><li>${tickB(ctl.gen.on)} consenso operatore (G)</li><li>${tickB(FF.full)} a vuoto: programma automatico (C) fino ai 180 e alla ripresa dopo il calo</li><li>○ si ferma da solo: a vuoto i maniglioni restano chiusi</li></ul>`
          : KZ
          ? `<ul><li>${tickB(ctl.gen.on)} consenso operatore (G)</li><li>${tickB(FF.full)} a vuoto: spingi a sinistra (←) e a destra (→) a ogni ritorno finché passa sopra; oppure C fa il giro da solo</li><li>○ fermalo spingendo contro e apri i maniglioni (Z)</li></ul>`
          : `<ul><li>${tickB(ctl.gen.on)} consenso operatore (G)</li><li>${tickB(st.auto)} START SB1 (C) senza gente a bordo</li><li>○ il programma fa tutto da solo, alla fine apre</li></ul>`;
      if (FR && st.auto) h += `<span>${st.step} <i>${st.cnt}°</i></span>`;
      else if (st.auto && st.cnt) h += `<span>${st.step === "360" ? "Giri" : "Dondolii"} <i>${st.cnt}</i></span>`;
    } else if (G.gruppo === 2 && ctl.gen.on && !p.ok)
      h += `<ul><li>${tickB(p.A > 0.95)} croci rossa e blu su (C)</li><li>${tickB(p.B > 0.95)} croci verde e gialla su (V)</li><li>${tickB(p.P >= 1)} piatto almeno a 3 (↑)</li><li>${tickB(p.S >= 1)} croci almeno a 3 (→)</li><li>○ ferma tutto e croci giù</li></ul>`;
    if (p.ok)
      h +=
        `<span>Da servire <i>${crowd.waiting()}</i></span><span>Col biglietto <i>${crowd.ticketed().length}</i></span><span>In vettura <i>${crowd.seatedOrBoarding()}/${ride.seats.length}</i></span><span>Incasso <i>${till.total().toFixed(2).replace(".", ",")} €</i></span><span>Giri <i>${G.rides}</i></span><span>Prezzo <i>${till.data.price.toFixed(2).replace(".", ",")} €${till.data.base ? " promozione" : ""}</i></span>` +
        (till.pouchHeld ? `<span>Pochette <i>${till.data.pouch.toFixed(2).replace(".", ",")} €</i></span>` : "") +
        (crowd.workers.length > 1 ? `<span>Operai <i>${crowd.workers.length}</i></span>` : "");
    $("#stat").innerHTML = h;
    const mic = $("#mic");
    mic.classList.toggle("on", ctl.mic.on && !ui());
    if (ctl.mic.on) {
      $("#micl").style.width = clamp(Math.max(voice.level, voice.hold > 0 ? 0.4 : 0) * 1.6) * 100 + "%";
      $("#mict").textContent = voice.heard ? "«" + voice.heard.slice(-60) + "»" : voice.status || "";
      const kn = PHRASES.map((q) => voice.known(q.k)).join();
      if ($("#micp").dataset.k !== kn) {
        $("#micp").dataset.k = kn;
        $("#micp").innerHTML = PHRASES.map(
          (q, i) => `<li><kbd>${i + 1}</kbd> ${q.t}${voice.known(q.k) ? " <em>imparata</em>" : ""}</li>`,
        ).join("");
      }
    }
  }
  function genDraw() {
    const q = S.genCanvas.getContext("2d");
    q.fillStyle = G.gruppo ? "#0a1a0c" : "#060706";
    q.fillRect(0, 0, 512, 200);
    if (G.gruppo) {
      const on = G.gruppo === 2;
      q.fillStyle = "#6dff7a";
      q.font = "bold 60px Consolas,monospace";
      q.textAlign = "left";
      q.fillText(on ? ((238 + Math.random() * 1.9) | 0) + " V" : "--- V", 24, 78);
      q.fillText(on ? (50 + Math.random() * 0.15).toFixed(1) + " Hz" : "0.0 Hz", 250, 78);
      q.font = "40px Consolas,monospace";
      q.fillText(on ? "IN MOTO" : "AVVIAMENTO…", 24, 160);
    }
    S.genTex.needsUpdate = true;
    S.genOn.emissiveIntensity = G.gruppo ? 1.6 : 0.08;
    S.genOff.emissiveIntensity = G.gruppo ? 0.06 : 0.8;
  }

  /* ---------- ciclo ---------- */
  let last = performance.now(),
    time = 0,
    djT = 0,
    sec = 0;
  // segna (una volta al secondo, solo i pezzi nuovi) quali oggetti fanno ombra col sole: le giostre, mia e dell'altro
  let sunT = 0;
  // trasparenti a doppia faccia: three li disegna due volte ricompilando il materiale ogni volta; i vetri sottili vanno bene in un passaggio
  function singlePass() {
    scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      for (const q of Array.isArray(m) ? m : [m])
        if (q.transparent && q.side === THREE.DoubleSide && !q.forceSinglePass) q.forceSinglePass = true;
    });
  }
  const sharer = buildSharer();
  function sunCasters() {
    singlePass();
    sharer.check();
    sharer.run(REM ? [...myRoots, ...REM.roots] : myRoots);
    for (const rs of [myRoots, REM ? REM.roots : null])
      if (rs)
        for (const r of rs)
          if (!r.userData.noSun)
            r.traverse((o) => {
              if ((o.isMesh || o.isLine) && !o.userData.merged && !o.layers.isEnabled(SUN_L)) o.layers.enable(SUN_L);
            });
  }
  let djMesh;
  // pezzi fermi uguali delle giostre (mia e dell'altro) in un solo disegno; i comandi restano pezzi a se'
  const merger = buildMerger({
    roots: () => (REM ? [...myRoots, ...REM.roots] : myRoots),
    skip: (o) => !!(o.userData.ctl || o.userData.remote || o.userData.mergeSkip || (o.parent && o.parent.userData.pedBake)),
  });
  let crowdDt = 0,
    crowdN = 0;
  const onRide = (a) => a.state === "seduto" || a.state === "siede" || a.state === "scende" || a.state === "sale";
  const tmpDj = new THREE.Vector3();
  const pzMe = new THREE.Vector3();
  function frame(dt) {
    time += dt;
    if ((sunT -= dt) <= 0) {
      sunT = 1;
      sunCasters();
    }
    if (NET) NET.update(dt, time);
    if (REM) mirrorSmooth(REM);
    if (REM && REM.ride && REM.ride.syncRemote) REM.ride.syncRemote(time);
    remFx(dt, time);
    remBooth(dt);
    kitCasse(dt);
    myCarStep();
    // (per strada il secondo rimorchio segue il convoglio: lo porta il viaggio, journey.js myRig2)
    if (FS && FF && FF.rig2 && FF.rig2.parent === FF.root) FF.rig2.visible = !(J && J.on && J.s && J.s.stato === "chiusa" && J.drv);
    if (A2 && REM) {
      const c0 = REM.nodes[0];
      c0.updateWorldMatrix(true, false);
      const d = camera.position.distanceTo(new THREE.Vector3().setFromMatrixPosition(c0.matrixWorld));
      A2.vol = 0.55 * clamp(1 - (d - 15) / 90, 0, 1);
      A2.update(dt, {
        mains: REM.st && REM.st.mains !== undefined ? !!REM.st.mains : true,
        power: false,
        gen: 0,
        people: 0,
        genDist: 999,
        dist: 12,
        indoor: false,
        wp: 0,
        ws: 0,
        run: false,
        whoosh: 0,
        pump: 0,
        load: 0,
        fumo: false,
        thrill: 0,
        pax: 0,
        eng: 0,
      });
    }
    voice.update(dt);
    if ((voice.on ? voice.stream : null) !== (audio._micS || null)) audio.mic(voice.on ? voice.stream : null);
    if (!FS && S.motArm) {
      const t = !ride.asm && !asm.packed ? -0.12 : 0;
      S.motArm.rotation.z += (t - S.motArm.rotation.z) * Math.min(1, dt * 1.2);
      {
        const up = t < -0.01 ? 1 : 0,
          y = 0.92 + 0.28 * up;
        S.motArm.position.y += (y - S.motArm.position.y) * Math.min(1, dt * 1.2);
        if (S.motRod) {
          const top = S.motArm.position.y - 0.03 - 0.67;
          S.motRod.scale.y = Math.max(0.05, top);
        }
      }
    }
    apply();
    phases(dt);
    asm.update(dt, time, ui() ? {} : keys);
    if (J && J.on) J.update(dt, time, menuOpen);
    if (PZ) {
      PZ.show(pzOn());
      if (pzOn())
        PZ.update(
          dt,
          time,
          env.night > 0.5,
          pzMe.set(me.x, me.y, me.z),
          asm.on && asm.mode === "monta" ? (asm.progress ? asm.progress() : asm.phases.length ? asm.ph / asm.phases.length : 0) : null,
        );
      // il mio montaggio nel piazzale: corsia dei camion e dove si puo' guidare (nel viaggio no)
      asm.piazzale = J && J.on ? null : PZ.piazzale;
      asm.okWorld = J && J.on ? null : (x, z) => (pzOn() ? PZ.okGuida(x, z) : PZ.okLotto(x, z));
    }
    $("#hud").classList.toggle("hide2", !!(J && J.on && (J.drv || (SITE.on && !asm.on))));
    G.music = audio.playing && st.mains;
    G.level = audio.level;
    crowd.cashier.on = !demo && till.data.auto;
    if (crowd.cashier.on) booth.sashT = (FR ? G.sell : G.open) && booth.shut < 0.1 ? 1 : 0;
    ride.update(dt, time);
    // gente: da lontano (da tutte e due le giostre) si aggiorna meno spesso; chi e' seduto sulla giostra la segue sempre a ogni fotogramma
    {
      let d = Math.hypot(camera.position.x, camera.position.z);
      if (REM && REM.nodes[0]) d = Math.min(d, camera.position.distanceTo(tmpDj.setFromMatrixPosition(REM.nodes[0].matrixWorld)));
      const every = d < 80 ? 1 : d < 200 ? 2 : 4;
      crowdDt += dt;
      if (every === 1 || ++crowdN >= every || crowd.agents.some(onRide)) {
        crowd.update(Math.min(crowdDt, 0.2), time, G);
        crowdDt = 0;
        crowdN = 0;
      }
    }
    fx.beat = audio.beat;
    fxTrack(() => fx.update(dt, time, st, camera));
    env.update(dt, time, audio.level);
    if (FS) {
      if (KIT.fl.update(dt, st.mains, fx)) booth.flTex.needsUpdate = true;
      booth.drawPrice(till.data.price, !!till.data.base);
      booth.rackM.forEach((m) => {
        m.emissiveIntensity = st.mains ? 0.22 + 0.05 * Math.sin(time * 7) : 0.01;
      });
    }
    if (screen.update(dt, FS ? st.mains : st.mains && (st.luci || ctl.gen.on || demo), fx)) booth.screenTex.needsUpdate = true;
    booth.screenMat.color.setScalar(st.mains ? 1.15 : 0.6);
    booth.camPos = camera.position;
    booth.animate(dt, st, audio);
    booth.drawMeter(dt, { ...st, lightLoad: fx.load || 0 });
    if ((djT -= dt) < 0) {
      // schermo DJ: fluido da vicino, da lontano (non si legge) basta poco
      if (djMesh === undefined) {
        djMesh = null;
        scene.traverse((o) => {
          if (!djMesh && o.material === booth.djMat) djMesh = o;
        });
      }
      djT = !djMesh || djMesh.getWorldPosition(tmpDj).distanceToSquared(camera.position) < 100 ? 0.05 : 0.5;
      dj.draw(audio, st.mains, ctl.mic.on);
      booth.djTex.needsUpdate = true;
    }
    if ((sec -= dt) < 0) {
      sec = 0.4;
      genDraw();
    }
    const red = FS ? (st.mains ? 1 : 0) : ctl.cassa.on && st.mains ? 1 : 0;
    if (FS) booth.redMat.color.setRGB(0.2 + red * 3, 0.2 + red * 2.8, 0.2 + red * 2.4);
    else booth.redMat.color.setRGB(0.05 + red * 7, red * 0.25, red * 0.15);
    booth.red1.intensity = red * 1.5;
    booth.red2.intensity = red * 1.4;
    booth.neonMat.color.setScalar(red ? 2.0 : 0.12);
    booth.scrL.intensity = st.mains && screen.ready ? 0.1 : 0;
    camUpdate(dt, time);
    pouchCam.visible = !!till.pouchHeld && CAM.mode === "io";
    const inB = FS
      ? inBx(camera.position) && camera.position.y < BOOTH.y + 2.5
      : Math.abs(camera.position.x - BOOTH.x) < 1.15 && Math.abs(camera.position.z - BOOTH.z) < 1.4;
    const dist = camera.position.length();
    const sp =
      CAM.mode === "bordo"
        ? clamp((Math.abs(st.wp) * 4 + Math.abs(st.ws) * 1.7) / 9)
        : clamp((Math.abs(st.wp) * 4 + Math.abs(st.ws) * 1.7) / 9) * clamp(1.1 - dist / 22, 0.05, 1) * 0.6;
    const thrill = FS
      ? clamp(Math.abs(st.w) * 0.55 + (st.free ? 0.3 : 0) - 0.1)
      : clamp(Math.abs(st.wp) * 0.45 + Math.abs(st.ws + st.wp) * 0.28 + Math.max(...st.lift) * 0.6 - 0.25);
    audio.update(dt, {
      power: st.power,
      mains: st.mains,
      gen: G.gruppo === 2 ? 1 : G.gruppo * 0.5,
      people: G.gruppo ? crowd.agents.length : 0,
      genDist: camera.position.distanceTo(S.genPos),
      dist,
      indoor: inB,
      wp: st.wp,
      ws: st.ws,
      run: st.motors && st.power,
      whoosh: sp,
      pump: st.pump,
      load: fx.load || 0,
      fumo: st.fumo && st.power,
      thrill,
      pax: SITE.on ? 0 : ride.paxCount(),
      eng: J && J.on && J.drv ? J.eng : (asm.on && asm.eng) || 0,
    });
    if (!ui()) {
      const p = J && J.on && (J.drv || SITE.on) ? null : pick();
      hover = p ? p.c : null;
      cv.style.cursor = hover ? (hover.type === "pot" || hover.type === "fader" ? "ns-resize" : "pointer") : "default";
      if (hover && hover.type === "screen") {
        const h = hover.id === "fl" ? KIT.fl.pick(p.h.uv.x, p.h.uv.y) : screen.pick(p.h.uv.x, p.h.uv.y);
        (hover.id === "fl" ? KIT.fl : screen).hover = h && h.k === "pg" ? h.i : -1;
      } else screen.hover = -1;
      if (hover && hover.type === "dj") {
        const h = dj.pick(p.h.uv.x, p.h.uv.y, audio);
        dj.hover = h ? (h.k === "track" ? "t" + h.i : h.k) : null;
        tip(
          h
            ? {
                prev: "Brano precedente",
                next: "Brano successivo",
                play: "Play / pausa",
                load: "Carica MP3",
                track: "Scegli questo brano",
              }[h.k]
            : "",
        );
        tipT = 0.15;
      } else dj.hover = null;
      if (hover && hover.label) {
        tip(desc(hover));
        tipT = 0.15;
      } else if (!hover && tipT <= 0) {
        const a = client();
        const b = a ? -1 : barCar(),
          at = asm.tip() || (J && J.on && J.tip());
        if (at) {
          tip(at);
          tipT = 0.15;
        } else if (me.cl) {
          tip("W sali, S scendi (imbracatura agganciata)");
          tipT = 0.15;
        } else if (FS && FF.ready && FF.ladder(me)) {
          tip(me.y > 8 ? "F: scendi dall’anta con l’imbracatura" : "F: metti l’imbracatura e sali sull’anta");
          tipT = 0.15;
        } else if (workerNear()) {
          tip(`F: paga ${workerNear().name || "l’operaio"}`);
          tipT = 0.15;
        } else if (b >= 0) {
          tip(ride.barOpen[b] > 0.5 ? "F: chiudi la sicura" : "F: apri la sicura");
          tipT = 0.15;
        } else if (a) {
          tip(`F: servi ${a.grp.m.length} person${a.grp.m.length > 1 ? "e" : "a"}`);
          tipT = 0.15;
        }
      }
    }
    tipT -= dt;
    if (tipT < 0) $("#tip").style.opacity = 0;
    toastT -= dt;
    if (toastT < 0) $("#toast").style.opacity = 0;
    $("#cross").style.display = locked() ? "block" : "none";
    if (!demo) hud(dt);
    updateEnv(dt);
    const bright = fx.whiteL * 0.55 + fx.washL * 0.25;
    post.exposure = lerp(post.exposure, env.exposure * lerp(1.15, 0.8, clamp(bright)) * (inB ? 1.12 : 1), 1 - Math.exp(-dt * 2));
    post.haze = fx.haze * (env.mode === "giorno" ? 0.05 : 1) * (inB ? 1 - booth.shut * 0.9 : 1);
    scene.environmentIntensity = inB ? 1 - booth.shut * 0.85 : 1;
    if (window.__camPose) {
      const q = window.__camPose;
      camera.position.set(q[0], q[1], q[2]);
      camera.lookAt(q[3], q[4], q[5]);
      if (q[6]) {
        camera.fov = q[6];
        camera.updateProjectionMatrix();
      }
      if (W && W.on) {
        const p = W.toWorld(q[0], q[2]);
        W.update(0.016, p.x, p.z, 8);
      }
    }
    merger.update(dt);
    renderer.info.reset();
    // durante la schermata di caricamento non si disegna: gli shader si preparano tutti insieme (in parallelo) alla fine
    // (se il caricamento resta appeso oltre 15 s si torna comunque a disegnare: mai schermo nero fisso)
    const ld = LOADING || (J && J.loading);
    if (ld && !ldT0) ldT0 = performance.now();
    if (!ld) ldT0 = 0;
    if (!ld || performance.now() - ldT0 > 15000) {
      post.render(time);
      if (MINI) MINI.frame(dt);
    }
  }
  let ldT0 = 0,
    errN = 0;
  /* ---------- debug prestazioni (F9 pannello, F10 registra 60 s) ---------- */
  const DBG = { seen: new Set(), stale: 0, on: false, el: null, t: 0, n: 0, acc: 0, rec: null, res: null, prev: 0 };
  const dbgStats = () => (W && W.stats ? W.stats() : null);
  const dbgStart = (sec = 60, tag = "") => {
    DBG.rec = { tag, t0: performance.now(), dur: sec * 1000, ms: [], upl: [], q: [] };
    DBG.res = null;
  };
  const dbgEnd = () => {
    const r = DBG.rec;
    DBG.rec = null;
    const ms = r.ms.slice().sort((a, b) => a - b);
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
    const tot = r.ms.reduce((x, y) => x + y, 0);
    DBG.res = {
      tag: r.tag,
      frames: r.ms.length,
      fps: (r.ms.length * 1000) / tot,
      msAvg: avg(r.ms),
      msP99: ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.99))],
      msMax: ms[ms.length - 1],
      uplAvg: r.upl.length ? avg(r.upl) : null,
      uplMax: r.upl.length ? Math.max(...r.upl) : null,
      qAvg: r.q.length ? avg(r.q) : null,
      qMax: r.q.length ? Math.max(...r.q) : null,
    };
    console.log("[perf]", JSON.stringify(DBG.res));
  };
  const dbgFrame = (now) => {
    const fm = DBG.prev ? now - DBG.prev : 0;
    DBG.prev = now;
    if (!fm) return;
    const st = dbgStats();
    if (DBG.rec) {
      DBG.rec.ms.push(fm);
      if (st) {
        DBG.rec.upl.push(st.upl);
        DBG.rec.q.push(st.q);
      }
      if (now - DBG.rec.t0 >= DBG.rec.dur) dbgEnd();
    }
    // modalita' debug: controllo continuo dei pezzi congelati (le transizioni: montaggio, apertura, cambio vista)
    if (DBG.on && DBG.n % 30 === 0) {
      const bad = staleFrozen(scene);
      DBG.stale = bad.length;
      for (const b of bad) if (!DBG.seen.has(b)) (DBG.seen.add(b), console.warn("[stale]", b));
    }
    DBG.n++;
    DBG.acc += fm;
    if (!DBG.on || now - DBG.t < 250) return;
    if (!DBG.el) {
      DBG.el = document.createElement("pre");
      DBG.el.style.cssText = "position:fixed;right:8px;top:8px;z-index:99999;margin:0;padding:6px 9px;background:rgba(0,0,0,.72);color:#9f9;font:12px monospace;pointer-events:none";
      document.body.appendChild(DBG.el);
    }
    const f = (v, d = 1) => (v == null || isNaN(v) ? "-" : v.toFixed(d));
    let t = `fps ${f((DBG.n * 1000) / DBG.acc)}  ms ${f(DBG.acc / DBG.n)}
`;
    t += `congelati fuori posto ${DBG.stale}
`;
    t += st ? `ch ${st.ch} q ${st.q} quarters ${st.quarters} far ${st.far} upl ${st.upl}` : "W: -";
    if (DBG.rec) t += `
REC ${f((now - DBG.rec.t0) / 1000, 0)}/60 s`;
    if (DBG.res) {
      const r = DBG.res;
      t += `
[${r.tag}] fps ${f(r.fps)} ms ${f(r.msAvg)} p99 ${f(r.msP99)} upl ${f(r.uplAvg, 2)}/${f(r.uplMax, 0)} q ${f(r.qAvg, 1)}/${f(r.qMax, 0)}`;
    }
    DBG.el.textContent = t;
    DBG.el.style.display = "";
    DBG.t = now;
    DBG.n = 0;
    DBG.acc = 0;
  };
  addEventListener(
    "keydown",
    (e) => {
      if (e.code === "F9") {
        DBG.on = !DBG.on;
        if (DBG.el) DBG.el.style.display = DBG.on ? "" : "none";
        e.preventDefault();
      } else if (e.code === "F10") {
        DBG.on = true;
        dbgStart(60, J && J.on ? "viaggio" : "piazzale");
        e.preventDefault();
      }
    },
    true,
  );
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    dbgFrame(now);
    // un errore in un fotogramma non deve fermare tutto il gioco (prima si bloccava: immagine ferma o nera)
    requestAnimationFrame(loop);
    if (!window.__hold) {
      try {
        frame(dt);
        perf(dt);
      } catch (e) {
        const m = logE("fotogramma", e);
        if (errN++ % 600 === 0) toast("Errore nel gioco (registrato): " + m.slice(9, 140), 6);
        try {
          renderer.setRenderTarget(null);
        } catch (x) {}
      }
    }
  }
  /* ---------- avvio ---------- */
  setCam("cassa", true);
  quality();
  if (Q.get("t")) env.setMode(Q.get("t"));
  demoOn();
  // i compagni nel piazzale (gia' montati): caricati prima della compilazione degli shader, cosi' sono pronti anche loro.
  // ?compagni=0 = senza compagni (per le misure di confronto)
  if (PIAZZA && Q.get("compagni") !== "0")
    try {
      await load(80, "Arrivano le altre giostre…");
      PZ = await buildPiazza({ myId: RC.id, scene, env, camera, log: (m) => console.warn(m) });
      PZ.show(pzOn());
    } catch (e) {
      logE("piazzale", e);
      PZ = null;
    }
  await load(90, "Compilo gli shader…");
  updateEnv(1, true);
  await prewarm(renderer, scene, camera);
  for (let i = 0; i < 3; i++) frame(0.016);
  await load(100, "Pronto");
  $("#load").style.opacity = 0;
  setTimeout(() => $("#load").remove(), 600);
  menu(true);
  if (PIAZZA) vaiModo("piazza"); // appena ricaricata nella piazza: subito le scelte (Montaggio, Smontaggio, Apri)
  marks();
  // agganci per le prove (tools/touch, misure): esistono solo col parametro di sviluppo ?dev, mai sul sito normale
  if (Q.has("dev"))
    window.__cds = {
    keys, // tasti premuti (anche quelli dei comandi touch): per le prove
    PIAZZA, // true = modo piazza (le giostre insieme)
    get PZ() {
      return PZ;
    },
    goAuto: () => goAuto(),
    get mini() {
      return MINI && MINI.test;
    },
    audio,
    brani,
    perf: {
      stats: () => dbgStats(),
      start: (sec, tag) => {
        DBG.on = true;
        dbgStart(sec, tag);
      },
      get res() {
        return DBG.res;
      },
      get rec() {
        return !!DBG.rec;
      },
      get stale() {
        return [...DBG.seen];
      },
    },
    staleFrozen: () => staleFrozen(scene),
    tryRide: () => tryRide(),
    rideOff: () => rideOff(),
    floorAll: (x, z, y) => floorAll(x, z, y),
    merger,
    sharer,
    // prove: peso dello specchio in binario e in JSON (stesso contenuto)
    mirPack: (full) => {
      const o = { ...mirOut(full), ts: performance.now(), org: [0, 0, 0, 0], full: !!full };
      return [packMirror(o).byteLength, JSON.stringify(o).length, o.n.length, o.m.length, o.ic.length];
    },
    fxSkip,
    mirOut: (f) => mirOut(f),
    L,
    get REM() {
      return REM;
    },
    get MIR() {
      return MIR;
    },
    get A2() {
      return A2;
    },
    get NET() {
      return NET;
    },
    get MODE() {
      return MODE;
    },
    FS,
    FF,
    get booth() {
      return booth;
    },
    fsStart,
    fsDeck,
    fsTouch,
    log: () => LOG.join("\n"),
    fsWhy,
    get J() {
      return J;
    },
    get W() {
      return W;
    },
    travel,
    asm,
    SITE,
    ride,
    fx,
    st,
    ctl,
    env,
    post,
    setCam,
    CAM,
    me,
    G,
    crowd,
    till,
    voice,
    audio,
    cmd,
    toggle,
    setPot,
    frame,
    menu,
    camera,
    renderer,
    quality,
    booth,
    screen,
    scene,
    S,
    dj,
    djHit,
    keys,
    put,
    gruppo,
    client,
    fps: () => fps,
    scale: () => scale,
    scr,
    quickStart,
    floorHeight,
    spot,
    info: () => renderer.info,
  };
  // gioco in due
  NET = buildMulti({
    ctl,
    toggle,
    setPot,
    cmdKey,
    pressId,
    asm,
    RC,
    scene,
    toast,
    audio,
    J: () => J,
    crowd: () => crowd,
    mode: () => MODE,
    myPose: () => {
      if (J && J.on && W) {
        if (J.drv) return { x: 0, y: 0, z: 0, yaw: 0, w: 1, drv: 1, mode: MODE };
        const w = W.toWorld(me.x, me.z);
        return {
          x: +w.x.toFixed(2),
          z: +w.z.toFixed(2),
          y: +me.y.toFixed(2),
          yaw: +(me.yaw - W.org.th).toFixed(3),
          w: 1,
          mode: MODE,
        };
      }
      if (menuOpen && MODE === "menu") return null;
      return { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), yaw: +me.yaw.toFixed(3), w: 0, mode: MODE };
    },
    fromPose: (m) => {
      if (m.w) {
        if (!(J && J.on && W)) return null;
        const o = W.toScene(m.x, m.z);
        return { x: o.x, z: o.z, y: m.y, yaw: m.yaw + W.org.th };
      }
      if (J && J.on) return null;
      return { x: m.x, y: m.y, z: m.z, yaw: m.yaw };
    },
    rideGet: () => RD.net(P).netGet(),
    rideSet: (o) => RD.net(P).netSet(o),
    gGet: () => ({
      g: G.gruppo,
      o: G.open ? 1 : 0,
      p: G.prova && G.prova.ok ? 1 : 0,
      sh: booth.shutT,
      e: env.mode,
      mu: (() => {
        const u = audio.curUser && audio.curUser();
        const p = audio.pos ? audio.pos() : [0, 0];
        return [audio.playing ? 1 : 0, u ? -1 : audio.cur | 0, u ? u.id : "", Math.round(p[0] * 10) / 10];
      })(),
      fx: [
        fx.program,
        fx.auto ? 1 : 0,
        fx.autoI | 0,
        fx.running ? 1 : 0,
        fx.swatch ?? -1,
        Math.round((fx.speed || 1) * 100) / 100,
      ],
      sc: [screen.power ? 1 : 0, screen.ready ? 1 : 0, FS && KIT.fl.power ? 1 : 0, FS && KIT.fl.ready ? 1 : 0],
      cr: crowd.netGet(),
      td: { ...till.data, cash: { ...till.data.cash } },
      tc: till.collected,
      ri: G.rides,
      ph: G.phase,
      chr: G.cheer || 0,
      bo: [booth.doorOpen || 0, booth.sashT || 0, booth.extT || 0],
    }),
    gSet: (o) => {
      G.gruppo = o.g;
      G.open = !!o.o;
      if (G.prova) G.prova.ok = !!o.p;
      booth.shutT = o.sh;
      if (env.mode !== o.e) {
        env.setMode(o.e);
        marks();
      }
      if (o.mu) {
        audio.init();
        const want = o.mu[1] >= 0 ? (o.mu[1] < audio.count() ? o.mu[1] : -1) : audio.idxOf(o.mu[2]);
        if (want >= 0) {
          if (want !== audio.cur) audio.select(want, !!o.mu[0]);
          if (!!o.mu[0] !== !!audio.playing) audio.play();
          if (o.mu[1] < 0 && audio.playing) {
            const q = audio.pos();
            if (Math.abs(q[0] - o.mu[3]) > 1.5) audio.seek(o.mu[3]);
          }
        } else if (audio.playing) audio.play();
      }
      if (o.fx) {
        if (fx.program !== o.fx[0]) fx.select(o.fx[0]);
        fx.auto = !!o.fx[1];
        fx.autoI = o.fx[2];
        fx.running = !!o.fx[3];
        fx.swatch = o.fx[4];
        fx.speed = o.fx[5];
      }
      if (o.cr) crowd.netSet(o.cr);
      if (o.td) {
        Object.assign(till.data, o.td);
        till.collected = o.tc;
      }
      G.rides = o.ri;
      G.phase = o.ph;
      G.cheer = o.chr;
      if (o.bo) {
        booth.doorOpen = o.bo[0];
        booth.sashT = o.bo[1];
        if (booth.extT !== o.bo[2]) {
          booth.extT = o.bo[2];
          booth.extPose && booth.extPose();
        }
      }
      if (o.sc) {
        screen.power = !!o.sc[0];
        screen.ready = !!o.sc[1];
        if (FS) {
          KIT.fl.power = !!o.sc[2];
          KIT.fl.ready = !!o.sc[3];
        }
      }
    },
    scrHit: (h, fl) => scr(h, fl),
    // console toccata dall'altro giocatore sulla mia cassa: brano scelto per nome (i suoi file non arrivano mai)
    djHit: (q) => {
      if (q.k === "track") {
        const i = audio.names().indexOf(q.n);
        if (i >= 0) djHit({ k: "track", i });
      } else if (q.k !== "load") djHit(q);
    },
    // la mia giostra per l'altro: pezzi mossi, colori, musica
    mirrorOut: (full) => {
      if (!(J && J.on && W)) return null;
      const o = mirOut(full),
        u = audio.curUser && audio.curUser(),
        q = audio.pos ? audio.pos() : [0, 0];
      const r2 = (v) => Math.round(v * 100) / 100,
        flat = (arr, n) => arr.slice(0, n).flatMap((v) => [r2(v.x), r2(v.y), r2(v.z)]),
        // posizioni delle luci calcolate: servono solo se l'altro non ha il motore delle luci (pacchetto completo)
        lx =
          FS || (fx && fx.netGet && !full)
            ? null
            : {
                a: flat(L.uLA.value, NL),
                b: flat(L.uLB.value, NL),
                c: flat(L.uLC.value, NL),
                fp: flat(L.uFP.value, 10),
                fd: flat(L.uFD.value, 10),
                fc: flat(L.uFC.value, 10),
              };
      // stato della giostra: solo i valori cambiati (l'altro li unisce a quelli che ha gia')
      const stn = {};
      for (const k in st) {
        const v0 = st[k],
          v =
            typeof v0 === "boolean"
              ? v0
                ? 1
                : 0
              : typeof v0 === "number" && isFinite(v0)
                ? Math.round(v0 * 1000) / 1000
                : undefined;
        if (v === undefined || (!full && mirSt[k] === v)) continue;
        stn[k] = mirSt[k] = v;
      }
      // cassa: schermo acceso, microfono e prezzo (l'altro ridisegna la mia cassa col suo modello)
      const bx = {
        _scr: (FS ? st.mains : st.mains && (st.luci || ctl.gen.on || demo)) ? 1 : 0,
        _mic: ctl.mic && ctl.mic.on ? 1 : 0,
        _pr: Math.round(till.data.price * 100) / 100,
        _pb: till.data.base ? 1 : 0,
      };
      for (const k in bx) if (full || mirSt[k] !== bx[k]) stn[k] = mirSt[k] = bx[k];
      const fxs = fx && fx.netGet ? { ...fx.netGet(), st: stn } : null;
      return {
        ride: RC.id,
        ts: performance.now(),
        org: [W.org.x, W.org.z, W.org.th, W.org.h || 0],
        ...o,
        lx,
        fxs,
        full: !!full,
        mu: [audio.playing ? 1 : 0, u ? -1 : audio.cur | 0, u ? u.id : "", Math.round(q[0] * 10) / 10],
      };
    },
    // la giostra dell'altro nella mia scena
    mirrorIn: (m) => {
      if (!(J && J.on && W) || m.ride === RC.id) return;
      // la giostra dell'altro: se il suo pacchetto non e' ancora caricato lo carica e la costruisce al messaggio dopo
      if (!kitFor(m.ride)) {
        loadRide(m.ride).catch((e) => console.warn(e));
        return;
      }
      if (!REM || REM.id !== m.ride) {
        if (REM) {
          clearTimeout(REM.sT);
          disposeRoots(REM.roots, [scene, env.proxy]);
        }
        REM = buildRemoteKit(m.ride, scene, env);
        prewarm(renderer, scene, camera); // (la giostra dell'altro: i suoi materiali pronti prima che si muova)
        remoteAll.length = 0;
        remoteAll.push(...REM.controls);
        J.mirrorOn = "c_" + m.ride;
        J.remSeat = REM.seatM;
        if (NET) NET.askFull();
      }
      if (m.fxs && REM.fx && REM.fx.netSet) {
        REM.fxNet = m.fxs;
        REM.fx.netSet(m.fxs);
        REM.st = Object.assign(REM.st || {}, m.fxs.st);
        if (!REM.fxLocal) {
          REM.fxLocal = true;
          REM.fxIc = new Set();
          REM.fxMat = new Set();
        }
      }
      mirrorApply(REM, m, scene, m.org, W.org);
      if (m.lx && !REM.fxLocal) remLights(m.lx);
      if (m.mu) {
        REM.playing = !!m.mu[0];
        if (!A2) {
          A2 = buildAudio2();
          A2.init();
        }
        const want = m.mu[1] >= 0 ? (m.mu[1] < A2.count() ? m.mu[1] : -1) : A2.idxOf(m.mu[2]);
        if (want >= 0) {
          if (want !== A2.cur) A2.select(want, !!m.mu[0]);
          if (!!m.mu[0] !== !!A2.playing) A2.play();
          if (m.mu[1] < 0 && A2.playing && Math.abs(A2.pos()[0] - m.mu[3]) > 1.5) A2.seek(m.mu[3]);
        } else if (A2.playing) A2.play();
      }
    },
    // voce dell'altro giocatore: piu' forte se sei vicino alla sua giostra
    voiceIn: (d) => {
      window.__vcN = (window.__vcN || 0) + 1;
      try {
        if (!VC.ctx) {
          VC.ctx = new AudioContext();
          VC.g = VC.ctx.createGain();
          VC.g.connect(VC.ctx.destination);
          VC.t = 0;
        }
        const b = Uint8Array.from(atob(d), (c) => c.charCodeAt(0)),
          a = new Int16Array(b.buffer),
          ab = VC.ctx.createBuffer(1, a.length, 16000),
          ch = ab.getChannelData(0);
        for (let i = 0; i < a.length; i++) ch[i] = a[i] / 32767;
        let vol = 0.9;
        if (REM) {
          const c0 = REM.nodes[0];
          c0.updateWorldMatrix(true, false);
          const dd = camera.position.distanceTo(new THREE.Vector3().setFromMatrixPosition(c0.matrixWorld));
          vol = 1.1 * clamp(1 - (dd - 12) / 110, 0, 1);
        }
        VC.g.gain.value = vol;
        const s = VC.ctx.createBufferSource();
        s.buffer = ab;
        s.connect(VC.g);
        const t0 = Math.max(VC.ctx.currentTime + 0.06, VC.t);
        s.start(t0);
        VC.t = t0 + ab.duration;
      } catch (e) {}
    },
    ownStart: async () => {
      const inj = sessionStorage.getItem("swapInj");
      if (inj) {
        sessionStorage.removeItem("swapInj");
        await travel(true, "deposito", JSON.parse(inj));
        return;
      }
      // l'ospite rientra: se la sua giostra era montata in piazza la ritrova li' e riparte dal deposito con la BMW,
      // altrimenti si comincia al deposito col convoglio
      // ...ma solo se l'host e' nella stessa partita: piazza montata con la mia giostra al suo posto. Viaggio nuovo dell'host = si riparte dal camion
      const hf = NET && NET.lastFull && NET.lastFull.s,
        mine = hf && hf.stato === "aperta" && hf.site && (hf.site.fair || []).find((f) => f.id === "c_" + RC.id);
      ownHost = mine || null;
      await travel(!!mine, "deposito");
      if (J && J.ownPlace && !(J.s.stato === "aperta" && J.s.site)) J.ownPlace();
    },
    ownState: () => (J && J.on && J.ownGet ? J.ownGet() : null),
    ownIn: (from, name, rd, d) => {
      if (J && J.on && J.remoteIn) J.remoteIn(from, name, rd, d);
    },
    ownLeft: (id) => {
      if (J && J.remoteLeft) J.remoteLeft(id);
      if (REM) {
        // la giostra dell'altro se ne va: si toglie dalla scena e si libera la memoria
        clearTimeout(REM.sT);
        disposeRoots(REM.roots, [scene, env.proxy]);
        voice.onPCM = (f) => {
          if (NET && NET.on && NET.voiceOut) NET.voiceOut(f);
        };
        REM = null;
        remoteAll.length = 0;
        if (A2 && A2.playing) A2.play();
      }
      if (J) {
        J.mirrorOn = null;
        J.remSeat = null;
      }
    },
    otherRide: (id) => RIDES.find((r) => r.id !== id && r.pronta),
    misGet: () => (J && J.on && J.misGet ? J.misGet() : null),
    misIn: (from, dx, dz, dth) => {
      if (J && J.misIn) J.misIn(from, dx, dz, dth);
    },
    myProg: () => (J && J.on && J.myProg ? Math.round(J.myProg() * 1000) / 1000 : 0),
    act: (k, id, b, who) => {
      if (k === "sale") {
        const a = crowd.agents.find((q) => q.id === id);
        if (a && a.grp && !a.grp.paid) {
          till.quick(a.grp);
          audio.cash && audio.cash();
        }
      } else if (k === "bar" && b >= 0) bar(b, who || "L’ospite"); // l'ospite chiude la sicura: i biglietti li riporta lui in cassa
    },
    follow: async (m, s) => {
      if (m === "viaggio") {
        await travel(true, "deposito", s);
        return;
      }
      if (m === "menu") {
        toast("L’host è nel menu", 3);
        return;
      }
      if (m === "spento" || m === "libero") {
        $("#go").onclick();
        MODE = m;
        return;
      }
      if (m.startsWith("asm-")) {
        goAsm(m.slice(4));
      }
    },
    switchRide: (id) => {
      cfg.ride = id;
      save();
      const q = new URLSearchParams(location.search);
      q.set("ride", id);
      q.set("nome", store.getItem("netName") || "Ospite");
      location.search = q.toString();
    },
    rides: () => RIDES.filter((r) => r.pronta),
    guestUI: () => {
      document.querySelectorAll("#menu .start, #rides").forEach((e) => {
        e.style.display = "none";
      });
      if (!$("#nchgrow")) {
        const d = document.createElement("div");
        d.id = "nchgrow";
        d.className = "start";
        d.innerHTML = '<button id="nchg">Cambia attrazione (viaggio)</button>';
        $("#menu .start").after(d);
        $("#nchg").onclick = () => {
          menu(false);
          NET.change();
        };
      }
      menu(false);
    },
  });
  NET.autoJoin();
  if (sessionStorage.getItem("swapGo")) {
    sessionStorage.removeItem("swapGo");
    setTimeout(() => travel(true, "deposito"), 300);
  }
  requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });
}
boot().catch((e) => {
  console.error(e);
  if (/WebGL/i.test(e.message || "") && $("#ltxt")) {
    $("#ltxt").innerHTML = "Il browser non riesce ad aprire la grafica 3D (WebGL).<br>Prova: attiva l'accelerazione hardware nelle impostazioni del browser,<br>disattiva modalit&agrave; isolamento/protezione avanzata per questo sito,<br>aggiorna i driver della scheda video, oppure apri il gioco con Chrome, Edge o Firefox.";
    return;
  }
  if ($("#ltxt")) $("#ltxt").textContent = "Errore: " + e.message;
});
