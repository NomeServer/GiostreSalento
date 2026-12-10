/* ===== FRYSBEE F.lli Marsico: la giostra nel gioco =====
   Modello: fry_model.js (il modellino approvato). Qui la stessa interfaccia del Kamikaze (F) che usano main.js, la cassa,
   la gente e il montaggio: pendolo (braccio) fino a 90 gradi per parte, piatto che gira, 8 gruppi da 4 posti (una "vettura"
   per gruppo, coi suoi maniglioni), programma automatico (anche il collaudo) come detto dal giostraio:
   consenso, dondolio che cresce regolare fino a 90 per lato, a meta' giro cala e riprende, poi si ferma man mano.
   Coordinate: x lungo il rimorchio (collo d'oca verso -x), +z = pubblico, il perno del braccio sopra l'origine. */
import * as THREE from "three";
import { funledColor, funledPoint } from "../../engine/funled.js";
import { V, clamp, smooth, L } from "../../engine/util.js";
import { buildFrisbee, FRY } from "./fry_model.js";
import { frState } from "./fr_steps.js";

const PIV = FRY.PIV,
  ARM = FRY.ARM,
  DR = FRY.DISC_R;
export const YD = PIV.y - ARM - 0.12; // pianerottolo (2,13)
export const DISC_Y = PIV.y - ARM - 0.04; // pavimento del piatto (a riposo)
export const MID_Y = PIV.y - ARM + 0.025; // pedana centrale del piatto
export const YP = 0.45; // pedane della serpentina
export const WL = 1.5;
const nR = Math.ceil((YD - YP) / 0.175),
  TR = 0.28;
export const ZL0 = DR + 0.22,
  ZL1 = ZL0 + 1.0,
  ZS1 = ZL1 + (nR - 1) * TR, // piede della scalinata
  ZB0 = ZS1,
  ZB1 = ZB0 + WL,
  ZC0 = ZB1,
  ZC1 = ZC0 + WL,
  XL = -9.0,
  XCE = 7.0,
  XBE = 14.0,
  XE0 = XCE - WL;
export const ZBM = (ZB0 + ZB1) / 2,
  ZCM = (ZC0 + ZC1) / 2;
// gruppo elettrogeno: sul secondo rimorchio dietro all'attrazione (pannello sul fianco verso la giostra)
export const GEN = V(7.3, 2.05, -16.5 + 1.09);
// posti a sedere: 8 gruppi da 4 (2 archi da 4 gruppi, entrate a +z e -z)
const R_SEAT = DR - 0.56;

export function buildFrysbee(scene) {
  const MF = buildFrisbee(scene);
  const F = {
    root: MF.root,
    MF,
    col: [],
    gond: [],
    seats: [],
    poles: [],
    ready: true,
    kz: true,
    fr: true,
    pins: [],
    signM: [],
  };
  const R = F.root;
  /* scatole e cilindri di three hanno la geometria divisa in gruppi (una faccia per materiale): con un solo materiale
     non servono, ma l'unione dei pezzi fermi (engine/merge.js) salta chi li ha. Il Frysbee era quasi tutto cosi':
     ~11.000 disegni per fotogramma invece di ~1.500. Si tolgono e i pezzi fermi si uniscono come nelle altre giostre */
  const noGroups = (G) =>
    G.traverse((o) => {
      if (o.isMesh && !Array.isArray(o.material) && o.geometry && o.geometry.groups.length) o.geometry.clearGroups();
    });
  F.noGroups = noGroups;
  noGroups(R);
  // nel gioco: la cassa e' quella vera (fr_booth), il trattore e' del convoglio; il resto come il modellino
  // F.setAsm(K): K = avanzamento dei 21 passi del montaggio (null o tutti a 1 = montata); lo stato viene da fr_steps.js
  F.setAsm = (K) => {
    const st = frState(K),
      key = JSON.stringify(st);
    if (key === F._ak) return;
    F._ak = key;
    let built = true;
    const sNow = st ? st.s : "montato";
    if (!st) {
      MF.setState("montato");
      built = MF.setAsm({ cassaAt: null, mot: null });
    } else if (st.s === "smontato") {
      MF.setState("smontato");
      MF.setSmo(st.smo);
    } else {
      MF.setState("montato");
      built = MF.setAsm({ ...st.asm, cassaAt: null, mot: null });
    }
    F.has.serp = !st || !!(st.asm && st.asm.pedana);
    F.mounted = !st;
    F.asmArm = !!(st && st.s === "montato"); // in montaggio il braccio centrale lo mette in posa il modello (motore, carrucola)
    // i cancelletti della pedana ci sono solo a pedana montata (prima restavano sospesi sul rimorchio)
    F.gateE.parent.visible = F.gateU.parent.visible = F.has.serp;
    // solo bracci/stabilizzatori/braccio centrale in posa: niente ricostruzione (montaggio fluido)
    if (built === false && sNow === F._sNow) {
      legSegs();
      return;
    }
    F._sNow = sNow;
    R.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = !(o.isInstancedMesh && o.userData.base); // le lampadine non fanno ombra
    });
    noGroups(R);
    refresh();
  };
  // ---------- vetture = gruppi di sedili ----------
  // scale sui 4 bracci: ci si sale camminando lungo il braccio (dal piede fino quasi in cima)
  F.legSegs = [];
  const legSegs = () => {
    F.legSegs = [];
    for (const lg of MF.legs || []) {
      if (!lg.parent) continue;
      lg.updateMatrixWorld(true);
      const a = lg.localToWorld(V(0, 0, 0)),
        b = lg.localToWorld(V(0, 0, lg.userData.L));
      if (a.y - b.y > 3) F.legSegs.push({ a, b, dx: a.x - b.x, dz: a.z - b.z, L2: (a.x - b.x) ** 2 + (a.z - b.z) ** 2 });
    }
  };
  function refresh() {
    const pend = MF.pend;
    F.pend = pend;
    F.disc = MF.disc;
    F.motTop = MF._motTop || null; // si puo' stare sopra il vano motore
    F.discW = pend ? pend.userData.disc : null;
    const units = (F.discW && F.discW.userData.units) || [];
    const old = F.gond;
    F.gond = units.map((u, i) => ({
      i,
      open: old[i] ? old[i].open : 0, // a vuoto (collaudo, prova) i maniglioni restano chiusi
      bar: old[i] ? old[i].bar : 0,
      body: u,
      bars: u.userData.bars || [],
      hoods: [],
    }));
    if (!F.seats.length)
      F.gond.forEach((g, c) =>
        g.body.children.forEach((q, k) => {
          if (q.isGroup) F.seats.push({ car: c, q: k, agent: null, k, x: q.position.x });
        }),
      );
    F.seats.forEach((s) => (s.node = F.gond[s.car] ? F.gond[s.car].body.children.filter((q) => q.isGroup)[s.q] : null));
    // fari FunLED delle aste
    F.poles = MF.poleList.map((p, i) => ({ p: p.p.clone(), lm: p.lm, c: (F.poles[i] && F.poles[i].c) || new THREE.Color(), i }));
    legSegs();
    flatDisc();
    pose();
  }
  /* il piatto ha 20 gruppi di sedili, ognuno coi suoi pezzi: l'unione dei pezzi fermi lavora per genitore, quindi ogni
     gruppo restava ~25 disegni (500 in tutto). I pezzi che non si muovono da soli (tutto tranne i maniglioni) passano
     in un solo gruppo del piatto, con la stessa posizione: si uniscono per materiale su tutto il piatto. Al loro posto
     resta un segnaposto vuoto, cosi' l'ordine dei figli (usato per i posti a sedere) non cambia */
  function flatDisc() {
    const D = F.disc;
    if (!D || D.userData.flat) return;
    D.userData.flat = true;
    const ST = new THREE.Group();
    ST.name = "piatto fermo";
    D.add(ST);
    D.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(D.matrixWorld).invert(),
      keep = new Set();
    for (const q of F.gond) for (const b of q.bars) b.traverse((o) => keep.add(o));
    const list = [];
    D.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && !keep.has(o) && o.parent !== ST && o.visible && !Array.isArray(o.material)) list.push(o);
    });
    for (const o of list) {
      const m = inv.clone().multiply(o.matrixWorld),
        par = o.parent,
        ph = new THREE.Object3D();
      ph.position.copy(o.position);
      ph.quaternion.copy(o.quaternion);
      ph.scale.copy(o.scale);
      const i = par.children.indexOf(o);
      par.children[i] = ph;
      ph.parent = par;
      o.parent = null;
      m.decompose(o.position, o.quaternion, o.scale);
      ST.add(o);
    }
  }
  const _m = new THREE.Matrix4(),
    _q = new THREE.Quaternion(),
    _v = V(0, 0, 0),
    _w = V(0, 0, 0);
  F.seatM = (s, out, sc) => {
    out.makeTranslation(0, 0.66 + 0.12 - 0.93 * sc, 0.06);
    return out.premultiply(s.node.matrixWorld);
  };
  // dove si sta in piedi davanti al posto: sul piatto, verso il centro (coordinate della giostra)
  F.seatAng = (s) => {
    R.updateMatrixWorld(true);
    _v.setFromMatrixPosition(s.node.matrixWorld);
    _m.copy(R.matrixWorld).invert();
    _v.applyMatrix4(_m);
    return Math.atan2(_v.z, _v.x);
  };
  F.standAt = (s) => {
    const a = F.seatAng(s);
    return { x: Math.cos(a) * 2.35, z: Math.sin(a) * 2.35, a };
  };
  F.allClosed = () => F.gond.every((q) => q.open < 0.5);

  // ---------- collisioni (pedane chiuse sotto, ringhiere) ----------
  const col = (ax, az, bx, bz, y0, y1, r = 0.06, t = "pedana") => {
    const c = { ax, az, bx, bz, y0, y1, r, t };
    F.col.push(c);
    return c;
  };
  // rimorchio e stabilizzatori: non ci si passa sotto
  col(-9.6, 0, 9.6, 0, 0, 1.6, 1.25, "rig");
  // la serpentina: sotto le pedane non si passa (si sale dai gradini)
  col(XL, ZC1, XE0 - 0.05, ZC1, 0, YP + 1.0, 0.06);
  col(XL, ZB0, XL, ZC1, 0, YP + 1.0, 0.06);
  col(XL, ZB0, -WL, ZB0, 0, YP + 1.0, 0.06);
  col(WL, ZB0, XBE, ZB0, 0, YP + 1.0, 0.06);
  col(XCE, ZC0, XCE, ZC1, 0, YP + 1.0, 0.06);
  col(XCE, ZB1, XBE, ZB1, 0, YP + 1.0, 0.06);
  col(XL + WL, ZB1, XBE, ZB1, YP - 0.2, YP + 1.0, 0.04); // ringhiera fra la pedana di mezzo e quella davanti
  col(0, ZB0, 0, ZB1, YP - 0.2, YP + 1.0, 0.04); // divide entrata e uscita
  col(XBE, ZB0, XBE + 0.9, ZB0, 0, 1.2, 0.04);
  col(XBE, ZB1, XBE + 0.9, ZB1, 0, 1.2, 0.04);
  // scalinata e pianerottolo: fianchi chiusi; in mezzo la ringhiera che divide salita e discesa
  for (const x of [-WL, WL]) col(x, ZL0, x, ZB0, 0, YD + 1.0, 0.06);
  col(0, ZL1, 0, ZB0, YP, YD + 1.0, 0.04);
  F.gateColE = col(-WL, ZL1, -0.05, ZL1, YD - 0.3, YD + 1.2, 0.05); // cancelletto in cima alla salita
  F.gateColU = col(XBE + 0.05, ZB0, XBE + 0.05, ZB1, YP - 0.3, YP + 1.2, 0.05); // cancelletto dell'uscita
  // il piatto quando gira: ci si tiene fuori (lo gestisce main con F.danger)
  F.fenceCol = [];
  F.skirtCol = [];
  F.cassaCol = [];
  // cancelletti
  const gate = (x, y, z, ry, w) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    const G = new THREE.Group();
    g.add(G);
    const mt = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.8, roughness: 0.3 });
    const bar = (a, b) => {
      const d = b.clone().sub(a),
        o = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d.length(), 8), mt);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      G.add(o);
    };
    for (const y2 of [0.1, 0.5, 0.95]) bar(V(0, y2, 0), V(w, y2, 0));
    for (const x2 of [0, w]) bar(V(x2, 0.05, 0), V(x2, 1.0, 0));
    R.add(g);
    return G;
  };
  F.gateE = gate(-WL + 0.03, YD, ZL1, 0, WL - 0.1);
  F.gateU = gate(XBE + 0.05, YP, ZB0 + 0.03, -Math.PI / 2, WL - 0.1);
  F.has = { deck: true, wedges: true, tick: true, serp: true };

  // ---------- pavimento ----------
  const inR = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  F.rideFloor = (x, z, cur) => {
    const c = [];
    if (F.has.serp) {
      // pedane di mezzo e davanti
      if (inR(x, z, XL, XBE, ZB0, ZB1) || inR(x, z, XL, XCE, ZC0, ZC1)) c.push(YP);
      // gradini dell'entrata (dalla pedana davanti giu' verso il pubblico)
      if (inR(x, z, XE0, XCE, ZC1, ZC1 + 0.9)) c.push(YP - YP * clamp(Math.floor((z - ZC1) / 0.3) + 1, 1, 3) / 3 + 0.0001);
      // gradini dell'uscita (dietro la cassa)
      if (inR(x, z, XBE, XBE + 0.9, ZB0, ZB1)) c.push(YP - YP * clamp(Math.floor((x - XBE) / 0.3) + 1, 1, 3) / 3 + 0.0001);
      // scalinata (due corsie) e pianerottolo
      if (inR(x, z, -WL, WL, ZL1, ZS1 + 0.01)) {
        const i = clamp(Math.floor((ZS1 - z) / TR) + 1, 0, nR - 1);
        c.push(YP + ((YD - YP) / nR) * i);
      }
      if (inR(x, z, -WL, WL, ZL0, ZL1)) c.push(YD);
    }
    // il piatto (a riposo: pavimento in lamiera e pedana centrale)
    if (F.still || F.discFloor) {
      const r = Math.hypot(x - (F.discX || 0), z);
      if (r < 2.2) c.push(MID_Y);
      else if (r < DR - 0.2) c.push(DISC_Y);
      // fra il pianerottolo e il piatto non c'e' vuoto: davanti all'entrata il pavimento del piatto arriva al pianerottolo
      else if (r < DR + 0.35 && z > 0 && Math.abs(x) < WL) c.push(DISC_Y);
    }
    for (const s of F.legSegs) {
      const u = clamp(((x - s.b.x) * s.dx + (z - s.b.z) * s.dz) / s.L2, 0, 0.97),
        lx = x - (s.b.x + u * s.dx),
        lz = z - (s.b.z + u * s.dz);
      if (lx * lx + lz * lz < 0.3) c.push(s.b.y + u * (s.a.y - s.b.y) + 0.6 * Math.min(1, u * 8));
    }
    let f = 0;
    for (const y of c) if (y <= cur + 0.45 && y > f) f = y;
    return f;
  };

  F.asmK = Array(21).fill(1);

  // ---------- fisica e programma ----------
  const st = (F.st = { phi: 0, w: 0, mot: 0, spin: 0, ws: 0, power: false, emerg: false, lever: 0, man: false, auto: 0, step: "", cnt: 0, deckT: 1, rot: true, free: false, t: 0, vett: [1, 1], alarm: "", acc: 0, dir: 1, brake: false, amp: 0, rest: 1, pt: 0 });
  const PR = MF.programma,
    W0 = (2 * Math.PI) / PR.T, // un dondolio completo in 7,3 s
    KM = 0.42,
    AMAX = Math.PI / 2, // 90 gradi per parte
    WSP = 0.65; // giri del piatto (rad/s)
  F.W0 = W0;
  F.PROG = PR.fasi;
  F.deckU = 1;
  F.wingU = 1;
  F.giN = 0;
  F.giA = 0;
  F.giM = 0;
  F.giV = 0;
  F.giD = 1;
  F.gondRot = [1, 1];
  F.deck = { position: { y: 99 } };
  F.deckCol = [];
  F.gateCol = [];
  F.full = false;
  F.still = true;
  F.ladder = () => null;
  F.manOff = () => {};
  F.manStart = () => "no";
  F.manUp = () => "no";
  F.setFree = () => {};
  F.giReset = () => {};
  F.deckPose = () => {};
  const E = () => 0.5 * st.w * st.w + W0 * W0 * (1 - Math.cos(st.phi));
  F.start = () => {
    if (st.auto) return "gia";
    if (!st.power || st.emerg) return "corrente";
    if (Math.abs(st.w) > 0.05 || Math.abs(st.phi) > 0.05) return "braccio";
    st.auto = 1;
    for (const q of F.gond) q.open = 0; // in automatico (anche il collaudo) i maniglioni si chiudono da soli
    st.pt = 0;
    st.spin0 = st.spin;
    st.step = PR.fasi[0][2];
    F.full = false;
    F.run = 0;
    return "ok";
  };
  // STOP: dal punto dov'e' finisce come il finale (si arresta man mano)
  F.stop = () => {
    if (st.auto && st.step !== "frena") {
      st.step = "frena";
      st.auto = 2;
    }
  };
  let wsT = 0;
  const end = () => {
    st.auto = 0;
    st.step = "";
    st.w = 0;
    st.phi = 0;
    // si aprono a fine giro solo se c'e' gente a bordo; al collaudo a vuoto restano chiusi
    if (F.seats.some((s) => s.agent)) F.gond.forEach((q) => (q.open = 1));
    if (F.onEnd) F.onEnd();
  };
  // a fine giro il piatto si ferma con un'entrata davanti al pianerottolo (multipli di 180 gradi)
  const align = (dt) => {
    const tgt = Math.round(st.spin / Math.PI) * Math.PI,
      d = tgt - st.spin;
    st.ws = clamp(d * 0.8, -0.25, 0.25);
    st.spin += st.ws * dt;
    return Math.abs(d) < 0.003;
  };
  F.update = (dt) => {
    st.t += dt;
    let acc = 0,
      dir = st.dir,
      brake = st.brake || st.emerg || !st.power;
    if (st.auto === 1) {
      if (st.emerg || !st.power) {
        st.auto = 2;
        st.step = "frena";
      } else {
        // programma automatico: il braccio e il piatto seguono la tabella (fry_model.programma)
        st.pt += dt;
        if (st.pt < PR.durata - 4) {
          const s = PR.stato(st.pt),
            p0 = st.phi;
          st.phi = s.sw;
          st.w = (st.phi - p0) / Math.max(dt, 1e-4);
          const sp0 = st.spin;
          st.spin = st.spin0 + s.spin;
          st.ws = (st.spin - sp0) / Math.max(dt, 1e-4);
          st.step = s.fase;
          st.cnt = Math.round(s.amp);
          st.mot = Math.sign(st.w) * Math.min(1, s.amp / 60);
        } else {
          // fine programma: braccio fermo e il piatto torna con un'entrata davanti alla scalinata
          // (prima la tabella riscriveva il giro del piatto ogni fotogramma e il riallineamento non finiva mai)
          st.phi = 0;
          st.w = 0;
          st.mot = 0;
          if (align(dt) && st.pt >= PR.durata) end();
        }
        if (st.pt > 100) F.full = true; // fatti i 180 e ripresi dopo il calo
        st.amp = Math.max(st.amp * Math.exp(-dt * 0.2), Math.abs(st.phi));
        F.still = false;
        pose(dt);
        return;
      }
    }
    if (st.auto === 2) brake = true; // STOP o emergenza: si ferma man mano
    else if (st.power && !st.emerg && F.allClosed()) {
      acc = st.acc;
      if (acc > 0.02 && F.still) F.full = false;
      // limitatore: oltre i 90 gradi il motore non spinge piu'
      if (acc && E() >= W0 * W0 * (1 - Math.cos(AMAX)) * 0.97 && Math.sign(st.w) === dir) acc = 0;
    }
    st.mot = acc * dir;
    const n = Math.max(1, Math.ceil(dt / 0.01)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      let a = -W0 * W0 * Math.sin(st.phi) + KM * acc * dir - 0.03 * st.w;
      if (brake) {
        a -= 0.55 * st.w + Math.sign(st.w) * Math.min(Math.abs(st.w) / h, 0.02);
        if (Math.abs(st.w) < 0.015 && Math.abs(st.phi) < 0.02) {
          st.w = 0;
          st.phi *= 1 - h * 2;
          a = 0;
        }
      }
      st.w += a * h;
      st.phi = clamp(st.phi + st.w * h, -AMAX - 0.08, AMAX + 0.08);
    }
    st.amp = Math.max(st.amp * Math.exp(-dt * 0.2), Math.abs(st.phi));
    if (st.amp > 1.35) F.full = true;
    // piatto: gira mentre il braccio dondola (motore del vano davanti), poi si riallinea all'entrata
    const moving = Math.abs(st.w) > 0.02 || Math.abs(st.phi) > 0.02;
    const want = st.power && !st.emerg && (moving || acc) && !brake ? WSP : 0;
    if (want) {
      st.ws += clamp(want - st.ws, -dt * 0.12, dt * 0.12);
      st.spin += st.ws * dt;
      st.aligning = false;
      wsT = 0;
    } else if (!st.aligning && Math.abs(st.ws) > 0.06) {
      st.ws -= Math.sign(st.ws) * Math.min(Math.abs(st.ws), dt * 0.1);
      st.spin += st.ws * dt;
    } else if (!moving) st.aligning = !align(dt); // riallineamento all'entrata: una volta partito va fino in fondo
    else st.spin += st.ws * dt;
    F.still = !moving && Math.abs(st.ws) < 0.01 && Math.abs(st.spin - Math.round(st.spin / Math.PI) * Math.PI) < 0.01;
    if (st.auto === 2 && F.still) end();
    pose(dt);
  };
  function pose(dt = 0) {
    // (foto 70) in montaggio non si rimette il braccio a piombo: resta dove l'ha messo il modello
    if (F.pend) F.pend.rotation.z = F.asmArm && MF._armRot != null ? MF._armRot : st.phi;
    if (F.disc) F.disc.rotation.y = st.spin;
    F.discX = Math.sin(st.phi) * ARM;
    for (const q of F.gond) {
      q.bar += clamp(q.open - q.bar, -dt * 1.6, dt * 1.6);
      for (const b of q.bars) b.rotation.x = -q.bar * 1.75;
    }
    // sedili aggiornati subito: chi sta a bordo (telecamera e gente seduta) li legge in questo stesso fotogramma, non in quello prima
    if (F.disc)
      for (const q of F.gond) {
        q.body.updateWorldMatrix(true, false);
        for (const c of q.body.children) if (c.isGroup) c.updateWorldMatrix(false, false);
      }
  }
  // ---------- luci: lampadine (braccio, testa, scritta, sedili), fari FunLED delle aste, fari LED bianchi ----------
  const cc = new THREE.Color(),
    fo = new THREE.Color(),
    vA = V(0, 0, 0),
    vB = V(0, 0, 0);
  let npt = 0;
  F.ledM = MF.ledM;
  F.lit = (t, fun, flood, on, prog, sw, beat) => {
    for (const im of MF.bulbList) {
      const B = im.userData.base,
        c = im.instanceColor;
      if (!B || !c) continue;
      if (!im.userData.pt) {
        const sg = npt++;
        im.userData.pt = B.map((_, i) => funledPoint(sg * 1000 + i, i / Math.max(1, B.length - 1), (i % 8) / 8, sg));
      }
      const PT = im.userData.pt;
      for (let i = 0; i < B.length; i++) {
        let r = 0.3,
          g = 0.3,
          b = 0.28;
        if (on) {
          if (!fun) {
            r = B[i].r * 1.6;
            g = B[i].g * 1.6;
            b = B[i].b * 1.6;
          } else {
            const col = funledColor(fo, prog, PT[i], t, sw),
              m = 1.9 + (beat || 0) * 0.8;
            r = col.r * m;
            g = col.g * m;
            b = col.b * m;
          }
        }
        c.setXYZ(i, r, g, b);
      }
      c.needsUpdate = true;
    }
    F.poles.forEach((p, i) => {
      if (!fun) p.c.setRGB(0, 0, 0);
      else if (sw) p.c.copy(sw);
      else {
        p.pt = p.pt || funledPoint(900 + i, i / Math.max(1, F.poles.length - 1), 0.5, i);
        funledColor(fo, prog, p.pt, t, null);
        p.c.lerp(cc.setRGB(fo.r, fo.g, fo.b), 0.55);
      }
      p.lm.color.setRGB(0.06 + p.c.r * 3, 0.06 + p.c.g * 3, 0.06 + p.c.b * 3);
    });
    // fari tondi dei sedili (bianchi e blu): spenti con l'impianto spento, colori loro a luci accese, col Fun-Led seguono il programma
    const SL = MF.seatLamps || [];
    SL.forEach((o, k) => {
      for (const [mt, base, ph] of [
        [o.w, 0xfff2d8, 0],
        [o.b, 0x5fb8ff, 0.5],
      ]) {
        if (!on) {
          mt.emissive.setHex(base);
          mt.emissiveIntensity = 0.04;
        } else if (!fun) {
          mt.emissive.setHex(base);
          mt.emissiveIntensity = 0.9;
        } else {
          if (sw) cc.copy(sw);
          else {
            o["pt" + ph] = o["pt" + ph] || funledPoint(1500 + k * 2 + ph * 2, k / Math.max(1, SL.length - 1), ph, k);
            funledColor(fo, prog, o["pt" + ph], t, null);
            cc.setRGB(fo.r, fo.g, fo.b);
          }
          mt.emissive.copy(cc);
          mt.emissiveIntensity = 1.2 + (beat || 0) * 0.6;
        }
      }
    });
    F.ledM.color.setScalar(0.08 + flood * 2.6);
    // luce lineare lungo il braccio (bagliore sulla pedana)
    if (F.pend) {
      F.pend.updateWorldMatrix(true, false);
      vA.set(0, -1, 0).applyMatrix4(F.pend.matrixWorld);
      vB.set(0, -ARM + 1.2, 0).applyMatrix4(F.pend.matrixWorld);
      L.uLA.value[0].copy(vA);
      L.uLB.value[0].copy(vB);
      const k = on ? (fun ? 7 : 4) : 0;
      if (fun && !sw) {
        F.armPt = F.armPt || funledPoint(980, 0, 0.5, 0);
        funledColor(cc, prog, F.armPt, t, null);
      } else if (sw) cc.copy(sw);
      else cc.setRGB(1, 0.6, 0.25);
      L.uLC.value[0].set(cc.r * k, cc.g * k, cc.b * k);
      if (L.uLC.value[1]) L.uLC.value[1].set(0, 0, 0);
    }
  };
  // gioco in due: braccio, piatto e maniglioni
  F.netGet = () => ({
    p: Math.round(st.phi * 1e4) / 1e4,
    w: Math.round(st.w * 1e4) / 1e4,
    sp: Math.round(st.spin * 1e4) / 1e4,
    ws: Math.round(st.ws * 1e4) / 1e4,
    a: st.auto,
    s: st.step,
    t: Math.round(st.pt * 100) / 100,
    o: F.gond.map((q) => q.open),
    f: F.full ? 1 : 0,
  });
  F.netSet = (o) => {
    if (!o) return;
    st.phi = o.p;
    st.w = o.w;
    st.spin = o.sp || 0;
    st.ws = o.ws || 0;
    st.auto = o.a;
    st.step = o.s;
    st.pt = o.t || 0;
    F.full = !!o.f;
    (o.o || []).forEach((v, i) => {
      if (F.gond[i]) F.gond[i].open = v;
    });
    pose();
  };
  F.setAsm(null);
  return F;
}
