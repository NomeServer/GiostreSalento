/* ===== FRYSBEE F.lli Marsico: modello (dal modellino approvato, scratchpad fry/frisbee.js v46) =====
   Nel gioco lo usa frysbee.js (fisica, gente, luci). Qui solo piccole aggiunte: lampadine e fari registrati per le luci. =====
   Coordinate: x lungo il rimorchio (collo d'oca verso -x), y in alto, +z = lato pubblico.
   Ingombro montato 19 m (x) x 15 m (z).
   Due cavalletti ad A ai lati (z = +-), chiusi in alto nelle due guance blu del corpo motore; tra le guance
   l'asse coi due rosoni dentati fissi; il braccio centrale pendola nel piano y-z (fino a 180 gradi) e porta in cima
   la scatola motore rossa con la T (alle estremita' i pignoni coperti che camminano sui rosoni).
   Giu' il disco: telaio giallo a raggi, corona dentata e motorino blu col pignone, 8 gruppi da 4 sedili
   (32 posti) in due archi da 4 con due entrate aperte una di fronte all'altra.
   Smontato: nucleo del disco con 4 gruppi nel ribassato, torretta in coda col corpo motore, braccio e bracci
   laterali sdraiati in avanti; secondo rimorchio con gli altri 4 gruppi, la pedana e il gruppo elettrogeno. */
import * as THREE from "three";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const FRY = {
  PIV: V(0, 15.5, 0), // braccio +1 m (in viaggio arriva a misura alle X davanti); +10 cm per le rampe
  /* prima: 14.28 */ // braccio un po' piu' basso: il piatto (piu' piccolo) dondolando sfiora le rampe (verificato a calcolo)
  ARM: 13.25, // foto 27 rialzata, poi 40 cm piu' giu'
  DISC_R: 3.9, // piu' piccolo di circonferenza
  PED_Y: 1.5,
  LEG_TOP: [0.92, 15.4, 1.07], // i bracci entrano nei fianchi bassi dell'ovale (foto 50), sx e dx staccati
  HEAD_S: 0.55, // corpo motore, rosoni e corone molto piu' piccoli
  LEG_FOOT: [9.0, 0, 7.5], // piatto e schienali passano a ~20 cm dai bracci nel dondolio (verificato a calcolo)
  HINGE: 0.775, // frazione del braccio dove c'e' l'attacco al palo dello stabilizzatore e da dove esce il braccetto
  TR_H: 0.7, // traliccio degli stabilizzatori: alto 0,8, profondo 0,52
  TR_D: 0.52,
};

function mats() {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.25, ...o });
  return {
    or: M(0xf05a16),
    or2: M(0xd84a0e),
    ye: M(0xf4c000),
    bl: M(0x1c55b4),
    bl2: M(0x2c72d8),
    wh: M(0xf0f0ec),
    gr: M(0x80868c, { metalness: 0.7, roughness: 0.35 }),
    st: M(0xc9cdd2, { metalness: 0.9, roughness: 0.22 }),
    dk: M(0x2a2c2f, { roughness: 0.7 }),
    rub: M(0x151515, { roughness: 0.95, metalness: 0 }),
    red: M(0xc41c1c),
    wood: M(0x9a7247, { roughness: 0.9, metalness: 0 }),
    bolt: M(0x9aa0a6, { metalness: 0.9, roughness: 0.3 }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  };
}
const BULB = { o: 0xff6410, w: 0xffffff, y: 0xffcc10, b: 0x2050e0 };

// profilo dei longheroni (x, quota del piano): collo d'oca allungato, scalini del ribassato smussati
const PX0 = 9.4; /* stabilizzatori (X e pali) nello STESSO posto da montato e da smontato, simmetrici: il rimorchio
   finisce subito dopo le X da tutti e due i lati (i bracci sx smontati arrivano col perno sul loro palo) */
const TFE = -(PX0 + 0.12), // il rimorchio finisce agli stabilizzatori: le X si chiudono DENTRO il rimorchio
  TRE = PX0 + 0.12; // in coda sporge solo il quadro PLC
const LTOP = 0.95; // il braccio comincia dove finisce l'attacco blu del corpo motore (si attaccano, non si accavallano)
const PXof = (sx) => PX0; // sx come dx: stessa pendenza dei bracci (simmetrici)
const DLEG = 14.42; // bracci lunghi uguali a prima (dalla testa al perno): non si accorciano
const RZ = 1.1; // bordo del rimorchio fuori dal centro (piu' stretto)
const ZA = 1.32; // ante chiuse lungo i fianchi
const TPROF = [[TFE, 1.55], [-5.35, 1.55], [-5.0, 1.5], [-4.75, 1.38], [-4.35, 0.95], [-4.15, 0.84], [-3.85, 0.8], [3.75, 0.8], [4.05, 0.84], [4.25, 0.93], [4.65, 1.22], [4.9, 1.3], [5.2, 1.32], [TRE, 1.32]]; // ribassato 80 cm piu' lungo: la gondola (braccio +15 cm) passa sopra i rialzi;
const deckY = (X) => {
  if (X <= TPROF[0][0]) return TPROF[0][1];
  for (let i = 0; i < TPROF.length - 1; i++) {
    const [x0, y0] = TPROF[i],
      [x1, y1] = TPROF[i + 1];
    if (X <= x1) return y0 + ((X - x0) / (x1 - x0)) * (y1 - y0);
  }
  return TPROF[TPROF.length - 1][1];
};
export function buildFrisbee(scene) {
  const m = mats();
  const root = new THREE.Group();
  scene.add(root);
  const F = { root, m, bulbList: [], poleList: [], seatLamps: [] };
  F.cassaShell = (q) => cassa(q, 0, 0, false, {}); // la cassa del Frysbee per il gioco
  F.quadroShell = (q, labels) => quadroComandi(q, labels, true); // il quadro del Frysbee senza comandi (li mette la cassa)
  F.ledM = new THREE.MeshBasicMaterial({ color: 0x151515, toneMapped: false }); // fari LED bianchi sulle aste

  /* ---------- aiuti ---------- */
  const box = (p, w, h, d, mat, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const cyl = (p, r0, r1, h, mat, x, y, z, seg = 20) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  // sezione scatolata con spigoli smussati, lunga 1 lungo z (si scala in z)
  const secCache = new Map();
  const section = (w, h, ch) => {
    const k = w + "_" + h + "_" + ch;
    if (secCache.has(k)) return secCache.get(k);
    const s = new THREE.Shape(),
      a = w / 2,
      b = h / 2;
    s.moveTo(-a + ch, -b);
    s.lineTo(a - ch, -b);
    s.lineTo(a, -b + ch);
    s.lineTo(a, b - ch);
    s.lineTo(a - ch, b);
    s.lineTo(-a + ch, b);
    s.lineTo(-a, b - ch);
    s.lineTo(-a, -b + ch);
    s.lineTo(-a + ch, -b);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    secCache.set(k, g);
    return g;
  };
  // profilo a I (longheroni, travi della pedana)
  const iCache = new Map();
  const iSec = (w, h, t = 0.025) => {
    const k = w + "_" + h;
    if (iCache.has(k)) return iCache.get(k);
    const s = new THREE.Shape(),
      a = w / 2,
      b = h / 2,
      f = t * 1.6;
    s.moveTo(-a, -b);
    s.lineTo(a, -b);
    s.lineTo(a, -b + f);
    s.lineTo(t, -b + f);
    s.lineTo(t, b - f);
    s.lineTo(a, b - f);
    s.lineTo(a, b);
    s.lineTo(-a, b);
    s.lineTo(-a, b - f);
    s.lineTo(-t, b - f);
    s.lineTo(-t, -b + f);
    s.lineTo(-a, -b + f);
    s.lineTo(-a, -b);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    iCache.set(k, g);
    return g;
  };
  // gruppo con asse z da a verso b, asse y verso "out"
  const frame = (p, a, b, out = V(0, 1, 0)) => {
    const zA = b.clone().sub(a);
    const L = zA.length();
    zA.normalize();
    const yA = out.clone().sub(zA.clone().multiplyScalar(out.dot(zA)));
    if (yA.lengthSq() < 1e-6) yA.set(1, 0, 0);
    yA.normalize();
    const xA = yA.clone().cross(zA).normalize();
    const g = new THREE.Group();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
    g.position.copy(a);
    g.userData.L = L;
    p.add(g);
    return g;
  };
  const sbeam = (p, z0, z1, w, h, mat, x = 0, y = 0, ch) => {
    const o = new THREE.Mesh(section(w, h, ch ?? +(Math.min(w, h) * 0.12).toFixed(3)), mat);
    o.position.set(x, y, z0);
    o.scale.z = z1 - z0;
    p.add(o);
    return o;
  };
  const seg = (p, a, b, w, h, mat, out) => {
    const g = frame(p, a, b, out);
    sbeam(g, 0, g.userData.L, w, h, mat);
    return g;
  };
  const iseg = (p, a, b, w, h, mat, out) => {
    const g = frame(p, a, b, out);
    const o = new THREE.Mesh(iSec(w, h), mat);
    o.scale.z = g.userData.L;
    g.add(o);
    return g;
  };
  const tube = (p, a, b, r, mat, n = 8) => {
    const d = b.clone().sub(a),
      L = d.length();
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, n), mat);
    o.position.copy(a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    p.add(o);
    return o;
  };
  // tubo quadro (l'orientamento della faccia non conta)
  const sq = (p, a, b, s, mat) => {
    const d = b.clone().sub(a).normalize();
    const up = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    return seg(p, a, b, s, s, mat, up);
  };
  // bulloni (istanze)
  const boltGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.035, 6);
  boltGeo.rotateX(Math.PI / 2);
  const bolts = (p, list, geo = boltGeo, mat = m.bolt) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const M4 = new THREE.Matrix4();
    list.forEach((q, i) => {
      M4.makeRotationFromQuaternion(q.q || new THREE.Quaternion());
      M4.setPosition(q.x, q.y, q.z);
      im.setMatrixAt(i, M4);
    });
    p.add(im);
    return im;
  };
  // flangia bullonata (8 bulloni per lato) a quota z di una sezione w x h (nel gruppo frame)
  const flange = (g, z, w, h, mat) => {
    box(g, w + 0.16, h + 0.16, 0.05, mat, 0, 0, z);
    const L = [];
    for (const [u, v] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ])
      for (const dz of [-0.035, 0.035]) L.push({ x: u * (w / 2 + 0.05), y: v * (h / 2 + 0.05), z: z + dz });
    bolts(g, L);
  };
  // lampadine (istanze colorate)
  const bulbGeo = new THREE.SphereGeometry(0.036, 7, 5);
  const bulbs = (p, list, geo = bulbGeo) => {
    const im = new THREE.InstancedMesh(geo, m.bulb, list.length);
    const M4 = new THREE.Matrix4(),
      C = new THREE.Color();
    im.userData.base = [];
    list.forEach((q, i) => {
      M4.makeTranslation(q.x, q.y, q.z);
      im.setMatrixAt(i, M4);
      im.setColorAt(i, C.setHex(q.c));
      im.userData.base.push(new THREE.Color(q.c));
    });
    p.add(im);
    F.bulbList.push(im); // per le luci del gioco
    return im;
  };
  // frecce di lampadine su una faccia (quota y del gruppo), da z0 a z1, larghezza w
  const chevrons = (p, y, z0, z1, w, seq, band = 1.5) => {
    const L = [];
    for (let z = z0; z < z1 - 0.45; z += 0.42) {
      const c = BULB[seq[Math.floor((z - z0) / band) % seq.length]];
      const n = 5;
      for (let i = -n; i <= n; i++) {
        const x = (i / n) * (w / 2 - 0.06);
        for (let r = 0; r < 2; r++) L.push({ x, y, z: z + r * 0.085 + (n - Math.abs(i)) * 0.045, c });
      }
    }
    return bulbs(p, L);
  };
  // traliccio piano di tubi quadri
  const truss = (p, a, b, up, hgt, s, mat, n = 4) => {
    const u = up.clone().normalize().multiplyScalar(hgt);
    const a2 = a.clone().add(u),
      b2 = b.clone().add(u);
    sq(p, a, b, s, mat);
    sq(p, a2, b2, s, mat);
    for (let i = 0; i <= n; i++) {
      const q = a.clone().lerp(b, i / n),
        q2 = a2.clone().lerp(b2, i / n);
      sq(p, q, q2, s * 0.8, mat);
      if (i < n) {
        const r = a.clone().lerp(b, (i + 1) / n),
          r2 = a2.clone().lerp(b2, (i + 1) / n);
        sq(p, q, r2, s * 0.6, mat);
        sq(p, q2, r, s * 0.6, mat);
      }
    }
  };
  // cassone a traliccio (foto 36): lungo z locale, alto H, profondo D, n campate con le X sulle due facce
  const boxTruss = (p, a, b, up, H, D, n, mat, s = 0.075) => {
    const g = frame(p, a, b, up),
      L = g.userData.L,
      h = H / 2 - s / 2,
      d = D / 2 - s / 2;
    for (const x of [-d, d]) for (const y of [-h, h]) sbeam(g, 0, L, s, s, mat, x, y);
    for (let i = 0; i <= n; i++) {
      const z = Math.min(L - s / 2, Math.max(s / 2, (i / n) * L));
      for (const x of [-d, d]) box(g, s * 0.85, H - s, s * 0.85, mat, x, 0, z);
      for (const y of [-h, h]) box(g, D - s, s * 0.85, s * 0.85, mat, 0, y, z);
      if (i < n) {
        const z1 = Math.min(L - s / 2, ((i + 1) / n) * L);
        for (const x of [-d, d]) {
          sq(g, V(x, -h, z), V(x, h, z1), s * 0.6, mat);
          sq(g, V(x, h, z), V(x, -h, z1), s * 0.6, mat);
        }
        sq(g, V(-d, -h, z), V(d, -h, z1), s * 0.5, mat);
      }
    }
    // piastre bullonate alle due teste
    for (const z of [0.025, L - 0.025]) {
      box(g, D + 0.08, H + 0.08, 0.04, m.or2, 0, 0, z);
      const B = [];
      for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) B.push({ x: u * (D / 2 + 0.01), y: v * (H / 2 + 0.01), z: z + (z < 0.1 ? 0.03 : -0.03) });
      bolts(g, B);
    }
    return g;
  };
  // cerniera: due occhioni e il perno (asse lungo "ax")
  const hingePin = (p, at, ax, len = 0.62) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 10), m.st);
    c.position.copy(at);
    c.quaternion.setFromUnitVectors(V(0, 1, 0), ax.clone().normalize());
    p.add(c);
    for (const k of [-0.36, 0, 0.36]) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), m.or2);
      e.position.copy(at).addScaledVector(ax.clone().normalize(), k * len * 0.8);
      e.quaternion.copy(c.quaternion);
      p.add(e);
    }
  };
  // sotto del piatto: lamiere chiare con i riquadri in diagonale (foto 12)
  m.under = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#dcdcd6";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#6c6e70";
    g.lineWidth = 3;
    for (let k = -256; k < 512; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 256, 256);
      g.stroke();
      g.beginPath();
      g.moveTo(k, 256);
      g.lineTo(k + 256, 0);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.5, 2.5);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
  })();
  // traliccio col corrente basso dritto e quello alto sagomato (foto 40: dopo la cerniera sale in curva verso il palo)
  // pts = [[z, yAlto], ...] lungo z (gia' col segno), yb = quota del corrente basso, D = profondita' (in x)
  const taperTruss = (p, x, pts, yb, D, mat, s = 0.075) => {
    const d = D / 2 - s / 2;
    for (let i = 0; i < pts.length; i++) {
      const [z, yt] = pts[i];
      for (const xx of [x - d, x + d]) sq(p, V(xx, yb, z), V(xx, yt, z), s * 0.85, mat);
      sq(p, V(x - d, yt, z), V(x + d, yt, z), s * 0.85, mat);
      sq(p, V(x - d, yb, z), V(x + d, yb, z), s * 0.85, mat);
      if (i < pts.length - 1) {
        const [z1, yt1] = pts[i + 1];
        for (const xx of [x - d, x + d]) {
          sq(p, V(xx, yb, z), V(xx, yb, z1), s, mat);
          sq(p, V(xx, yt, z), V(xx, yt1, z1), s, mat);
          sq(p, V(xx, yb, z), V(xx, yt1, z1), s * 0.6, mat);
          sq(p, V(xx, yt, z), V(xx, yb, z1), s * 0.6, mat);
        }
        sq(p, V(x - d, yb, z), V(x + d, yb, z1), s * 0.5, mat);
      }
    }
  };
  // fazzoletto smussato (lamiera piana nel piano y-z) per gli attacchi
  const gusset = (p, x, z0, z1, y0, y1, sgn, mat, t = 0.03) => {
    const sh = new THREE.Shape();
    const a = Math.abs(z1 - z0),
      h = y1 - y0,
      c = Math.min(a, h) * 0.45;
    sh.moveTo(0, 0);
    sh.lineTo(a, 0);
    sh.lineTo(a, h - c);
    sh.lineTo(a - c, h);
    sh.lineTo(0, h);
    sh.lineTo(0, 0);
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), mat);
    o.rotation.y = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
    o.position.set(x + (sgn > 0 ? t / 2 : -t / 2), y0, z0);
    p.add(o);
    return o;
  };
  // lamiera mandorlata
  m.plate = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#9aa0a6";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#c8ccd0";
    g.lineWidth = 3;
    for (let y = 0; y < 128; y += 16)
      for (let x = 0; x < 128; x += 16) {
        const o = (y / 16) % 2 ? 8 : 0;
        g.beginPath();
        g.moveTo(x + o + 2, y + 4);
        g.lineTo(x + o + 9, y + 11);
        g.stroke();
      }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 1.5);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.75, roughness: 0.4 });
  })();

  /* ---------- rimorchio ribassato a 3 assi ---------- */
  function trailer(p, opt = {}) {
    const g = new THREE.Group();
    p.add(g);
    const W = 0.8; // longheroni piu' interni: fuori dal centro il rimorchio e' largo 1,54 (ante chiuse ai lati)
    const prof = TPROF;
    for (const s of [-1, 1]) {
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, y0] = prof[i],
          [x1, y1] = prof[i + 1];
        iseg(g, V(x0, y0 - 0.27, s * W), V(x1, y1 - 0.27, s * W), 0.26, 0.5, m.or, V(0, 1, 0));
        // bordino esterno: largo pieno solo al centro (cerniere degli stabilizzatori), rientrato altrove
        for (const [a0, a1, zz] of [[-99, -2.5, RZ], [-2.5, 2.5, RZ + 0.36], [2.5, 99, RZ]]) {
          const xa = Math.max(x0, a0),
            xb = Math.min(x1, a1);
          if (xb - xa < 0.01) continue;
          const ya = y0 + ((xa - x0) / (x1 - x0)) * (y1 - y0),
            yb2 = y0 + ((xb - x0) / (x1 - x0)) * (y1 - y0);
          seg(g, V(xa, ya - 0.07, s * zz), V(xb, yb2 - 0.07, s * zz), 0.06, 0.14, m.or2, V(0, 1, 0));
        }
      }
      for (let x = -3.4; x <= 3.5; x += 0.9) if (Math.abs(x) < 2.5) box(g, 0.08, 0.3, 0.26, m.or2, x, 0.62, s * (RZ + 0.24));
      // gradino del rientro (dove finisce la parte larga)
      for (const k of [-1, 1]) box(g, 0.08, 0.16, 0.34, m.or2, k * 2.5, 0.73, s * (RZ + 0.2));
    }
    // lamiere di raccordo sui fianchi del rientro (smussate)
    for (const s of [-1, 1])
      for (const [xa, ya, xb, yb] of [
        [-5.35, 1.55, -3.85, 0.8],
        [3.75, 0.8, 5.2, 1.32],
      ]) {
        const sh = new THREE.Shape();
        const lo = Math.min(ya, yb) - 0.52;
        sh.moveTo(xa, ya - 0.52);
        sh.bezierCurveTo((xa + xb) / 2, ya - 0.52, (xa + xb) / 2, yb - 0.52, xb, yb - 0.52);
        sh.lineTo(xb, yb - 0.02);
        sh.bezierCurveTo((xa + xb) / 2, yb - 0.02, (xa + xb) / 2, ya - 0.02, xa, ya - 0.02);
        sh.lineTo(xa, ya - 0.52);
        const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 16 }), m.or);
        o.position.z = s * (RZ - 0.01) - 0.015;
        g.add(o);
      }
    box(g, -5.1 - TFE, 0.05, 2 * RZ, m.plate, (TFE - 5.1) / 2, 1.535, 0);
    box(g, 5.0, 0.05, 2 * RZ + 0.72, m.plate, 0, 0.785, 0);
    for (const k of [-1, 1]) box(g, 1.8, 0.05, 2 * RZ, m.plate, k * 3.3, 0.785, 0);
    box(g, TRE - 5.2, 0.05, 2 * RZ, m.plate, (TRE + 5.2) / 2, 1.305, 0);
    for (let x = -3.4; x <= 3.5; x += 0.9) box(g, 0.12, 0.22, 2 * W + 0.3, m.or2, x, 0.64, 0);
    for (let x = 5.1; x <= TRE - 0.1; x += 0.8) box(g, 0.12, 0.22, 2 * W + 0.3, m.or2, x, 1.16, 0);
    box(g, 0.2, 0.6, 2 * RZ, m.or, TFE - 0.05, 1.25, 0);
    box(g, 1.2, 0.05, 1.2, m.dk, TFE + 1.3, 1.02, 0);
    cyl(g, 0.06, 0.06, 0.25, m.st, TFE + 1.3, 0.9, 0, 10);
    for (const s of [-1, 1]) {
      box(g, 0.16, 1.05, 0.16, m.dk, TFE + 2.5, 0.6, s * 1.0);
      box(g, 0.12, 0.5, 0.12, m.gr, TFE + 2.5, 0.25, s * 1.0);
      box(g, 0.35, 0.04, 0.35, m.gr, TFE + 2.5, 0.02, s * 1.0);
    }
    tube(g, V(-6.0, 0.9, -1.0), V(-6.0, 0.9, 1.0), 0.03, m.dk);
    for (const x of [TRE - 2.95, TRE - 1.75, TRE - 0.55]) {
      tube(g, V(x, 0.5, -1.3), V(x, 0.5, 1.3), 0.07, m.dk);
      for (const s of [-1, 1])
        for (const k of [1.0, 1.32]) {
          const w = cyl(g, 0.5, 0.5, 0.3, m.rub, x, 0.5, s * k, 28);
          w.rotation.x = Math.PI / 2;
          const r = cyl(g, 0.3, 0.3, 0.31, m.st, x, 0.5, s * k, 16);
          r.rotation.x = Math.PI / 2;
          const h = cyl(g, 0.1, 0.1, 0.33, m.dk, x, 0.5, s * k, 10);
          h.rotation.x = Math.PI / 2;
        }
    }
    for (const s of [-1, 1]) {
      box(g, 3.6, 0.06, 0.2, m.dk, TRE - 1.75, 1.08, s * 1.07);
      box(g, 3.6, 0.25, 0.04, m.or2, TRE - 1.75, 0.85, s * 1.49);
    }
    box(g, 0.1, 0.1, 2 * RZ + 0.5, m.dk, TRE + 0.05, 0.55, 0);
    for (const s of [-1, 1]) {
      box(g, 0.08, 0.5, 0.08, m.dk, TRE, 0.8, s * 1.0);
      box(g, 0.05, 0.14, 0.4, m.red, TRE + 0.06, 1.05, s * 1.05);
    }
    // piedini del rimorchio (giu' e cugnati quando si stabilizza): gruppo a parte, nel viaggio si nascondono
    const jg = new THREE.Group();
    g.add(jg);
    g.userData.jacks = jg;
    if (opt.jacks)
      for (const [x, y0] of [
        [TFE + 3.2, 1.28],
        [-4.5, 1.28],
        [-2.6, 0.53],
        [0, 0.53],
        [2.6, 0.53],
        [4.9, 1.05],
        [TRE - 0.2, 1.05],
      ])
        for (const s of [-1, 1]) {
          box(jg, 0.14, y0 - 0.12, 0.14, m.dk, x, (y0 - 0.12) / 2 + 0.12, s * 0.8);
          box(jg, 0.08, 0.2, 0.08, m.st, x, 0.2, s * 0.8);
          box(jg, 0.5, 0.06, 0.5, m.wood, x, 0.03, s * 0.8);
          box(jg, 0.4, 0.05, 0.4, m.wood, x, 0.085, s * 0.8);
        }
    return g;
  }

  /* ---------- gruppo da 4 sedili (rivolti verso +z locale = fuori) ---------- */
  // tubo curvo (maniglioni)
  const ctube = (G, pts, r, mat) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((q) => V(...q)));
    const o = new THREE.Mesh(new THREE.TubeGeometry(cv, 24, r, 10, false), mat);
    G.add(o);
    return o;
  };
  const SEAT_M = {
    pad: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55 }),
    inox: new THREE.MeshStandardMaterial({ color: 0xd4d7db, roughness: 0.22, metalness: 0.9 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.3, metalness: 0.75 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2f7fd0, roughness: 0.45 }),
    lampB: new THREE.MeshStandardMaterial({ color: 0xcfeaff, emissive: 0x5fb8ff, emissiveIntensity: 0.9 }),
    lampW: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.9 }),
    ring: new THREE.MeshStandardMaterial({ color: 0x1b2a3c, roughness: 0.4, metalness: 0.5 }),
  };
  /* ---------- gruppo da 4 sedili (rivolti verso +z locale = verso il centro del cerchio) ----------
     i 4 posti stanno su un arco di raggio R (il gruppo e' piegato per fare il cerchio, anche smontato);
     maniglioni come quelli del Free Style (sopra le spalle, imbottiti neri, perno inox);
     da fuori (foto 27): sotto gli schienali la fascia blu ondulata coi fari tondi e la fascia argento coi fari doppi */
  function seatUnit(p, nSeats = 4, pitch = 0.5, R = FRY.DISC_R - 0.72) {
    const g = new THREE.Group();
    p.add(g);
    const S = SEAT_M;
    g.userData.bars = [];
    // fari dei sedili: materiali propri per ogni gruppo, cosi' il Fun-Led li colora uno per uno (frysbee.js F.lit)
    const lw = S.lampW.clone(),
      lb0 = S.lampB.clone();
    F.seatLamps.push({ g, w: lw, b: lb0 });
    for (let i = 0; i < nSeats; i++) {
      const ph = ((i - (nSeats - 1) / 2) * pitch) / R;
      const q = new THREE.Group();
      q.position.set(R * Math.sin(ph), 0, R * (1 - Math.cos(ph)));
      q.rotation.y = -ph;
      g.add(q);
      const w = pitch + 0.015;
      // basamento giallo
      box(q, w, 0.1, 0.9, m.ye, 0, 0.05, -0.05);
      for (const z of [-0.45, 0.35]) box(q, w, 0.08, 0.08, m.ye, 0, 0.5, z);
      for (const z of [-0.45, 0.35]) box(q, 0.08, 0.5, 0.08, m.ye, -pitch / 2, 0.27, z);
      if (i === nSeats - 1) for (const z of [-0.45, 0.35]) box(q, 0.08, 0.5, 0.08, m.ye, pitch / 2, 0.27, z);
      // fianchi gialli con la X sulle due teste del gruppo
      if (i === 0 || i === nSeats - 1) {
        const x = i === 0 ? -pitch / 2 : pitch / 2;
        sq(q, V(x, 0.08, -0.45), V(x, 0.48, 0.35), 0.05, m.ye);
        sq(q, V(x, 0.48, -0.45), V(x, 0.08, 0.35), 0.05, m.ye);
      }
      // sedile, schienale a guscio arancione, poggiatesta
      box(q, 0.42, 0.14, 0.5, m.bl, 0, 0.6, 0.05);
      box(q, 0.42, 0.4, 0.08, m.bl, 0, 0.36, 0.32);
      box(q, 0.44, 1.0, 0.16, m.or, 0, 1.12, -0.24);
      const hd = cyl(q, 0.22, 0.22, 0.16, m.or, 0, 1.62, -0.24, 18);
      hd.rotation.x = Math.PI / 2;
      // (foto 72) niente alette ai lati dello schienale
      box(q, 0.44, 0.04, 0.22, m.gr, 0, 0.12, 0.48);
      // maniglione (come il Free Style): perno inox sopra le spalle, due bracci imbottiti che scendono davanti
      const bar = new THREE.Group();
      bar.position.set(0, 1.48, -0.1);
      q.add(bar);
      for (const s2 of [-1, 1])
        ctube(bar, [[s2 * 0.12, 0.0, -0.02], [s2 * 0.15, 0.1, 0.16], [s2 * 0.165, -0.12, 0.3], [s2 * 0.15, -0.46, 0.34], [s2 * 0.1, -0.72, 0.34]], 0.052, S.pad);
      ctube(bar, [[-0.1, -0.72, 0.34], [0, -0.76, 0.36], [0.1, -0.72, 0.34]], 0.045, S.pad);
      box(bar, 0.1, 0.12, 0.05, S.inox, 0, -0.8, 0.33);
      const pv = cyl(bar, 0.03, 0.03, 0.44, S.inox, 0, 0, -0.02, 12);
      pv.rotation.z = Math.PI / 2;
      g.userData.bars.push(bar);
      // laterali della gondola (foto 27), fuori sotto gli schienali
      const zo = -0.53;
      box(q, w, 0.42, 0.05, S.silver, 0, 0.3, zo);
      box(q, w, 0.46, 0.05, S.blue, 0, 0.74, zo - 0.005);
      // luci fisse dei sedili: le uniche luci del piatto (fari tondi bianchi e blu sotto gli schienali)
      for (const s2 of [-1, 1]) {
        const l = cyl(q, 0.055, 0.055, 0.03, lw, s2 * 0.1, 0.3, zo - 0.03, 14);
        l.rotation.x = Math.PI / 2;
        const rg = cyl(q, 0.075, 0.075, 0.02, S.ring, s2 * 0.1, 0.3, zo - 0.03, 14);
        rg.rotation.x = Math.PI / 2;
      }
      const lb = cyl(q, 0.065, 0.065, 0.03, lb0, 0, 0.74, zo - 0.035, 16);
      lb.rotation.x = Math.PI / 2;
      const rb = cyl(q, 0.09, 0.09, 0.02, S.ring, 0, 0.74, zo - 0.03, 16);
      rb.rotation.x = Math.PI / 2;
      box(q, w, 0.04, 0.07, S.ring, 0, 0.98, zo - 0.005); // bordino sopra la fascia blu
    }
    return g;
  }

  /* ---------- attacco braccio-piatto (foto 3): QUADRATO sopra, scatola gialla a tramoggia che scende in un collo tondo
     con gli anelli bullonati fino al rosone (solo il rosone e' tondo) ---------- */
  function hopper(g, fx) {
    /* foto 60: il ROSONE (corona dentata) e' al centro e gira col piatto; dentro il rosone c'e' l'ATTACCO DEL BRACCIO
       (quadrato); sul bordo del rosone, davanti verso il pubblico (+z), l'ingranaggio del motore. Il VANO MOTORE sta
       sopra l'ingranaggio, retto da una piastra e da due puntoni: e' attaccato al braccio e NON gira col piatto. */
    // rosone dentato al centro (gira col piatto: gruppo g)
    cyl(g, 0.5, 0.5, 0.1, m.ye, 0, -0.05, 0, 28);
    {
      const T = [],
        tg = new THREE.BoxGeometry(0.05, 0.09, 0.07);
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        T.push({ x: Math.cos(a) * 0.53, y: -0.05, z: Math.sin(a) * 0.53, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a) });
      }
      bolts(g, T, tg, m.dk);
    }
    // da qui in giu' e' tutto fisso al braccio (gruppo fx)
    // attacco del braccio dentro il rosone: collo con anelli, flangia bullonata e colonna quadra fino al braccio
    cyl(fx, 0.3, 0.3, 0.5, m.ye, 0, 0.25, 0, 24);
    for (const y of [0.08, 0.22, 0.36]) cyl(fx, 0.38, 0.38, 0.06, m.ye, 0, y, 0, 24);
    cyl(fx, 0.42, 0.42, 0.08, m.ye, 0, 0.52, 0, 24);
    {
      const B = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        B.push({ x: Math.cos(a) * 0.38, y: 0.57, z: Math.sin(a) * 0.38, q: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2) });
      }
      bolts(fx, B);
    }
    box(fx, 1.0, 1.02, 0.86, m.ye, 0, 1.08, 0); // attacco grande come il braccio (1,00 x 0,86)
    // QUADRATO dove si attacca il braccio, dietro il vano motore: piastra quadra in acciaio coi bulloni
    box(fx, 1.08, 0.08, 0.94, m.st, 0, 1.62, 0);
    box(fx, 1.0, 0.12, 0.86, m.dk, 0, 1.52, 0);
    {
      const B = [];
      for (let i = -3; i <= 3; i++)
        for (const [x, z] of [[i * 0.14, 0.43], [i * 0.14, -0.43], [0.5, i * 0.12], [-0.5, i * 0.12]]) B.push({ x, y: 1.67, z, q: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2) });
      bolts(fx, B);
    }
    for (const s of [-1, 1]) {
      box(fx, 0.04, 0.5, 0.3, m.ye, s * 0.52, 0.82, 0);
      box(fx, 0.3, 0.5, 0.04, m.ye, 0, 0.82, -s * 0.45);
    }
    // ingranaggio del motore sul bordo del rosone, davanti (lato pubblico)
    const zM = 0.7;
    cyl(fx, 0.12, 0.12, 0.1, m.dk, 0, -0.05, zM, 14);
    {
      const T2 = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        T2.push({ x: Math.cos(a) * 0.13, y: -0.05, z: zM + Math.sin(a) * 0.13, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a) });
      }
      bolts(fx, T2, new THREE.BoxGeometry(0.035, 0.09, 0.05), m.dk);
    }
    // albero che sale dall'ingranaggio al vano motore
    cyl(fx, 0.04, 0.04, 0.4, m.st, 0, 0.15, zM, 8);
    // piastra di base larga (fissata al collo dell'attacco) e i due puntoni dal vano alla piastra
    box(fx, 1.3, 0.05, 0.42, m.ye, 0, 0.12, zM);
    box(fx, 0.3, 0.05, zM - 0.3, m.ye, 0, 0.12, (zM + 0.3) / 2 - 0.05);
    // vano motore: cassa sopra, fondo a tramoggia che scende verso l'albero
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.17, 0.45, 4, 1), m.ye);
    fr.rotation.y = Math.PI / 4;
    const zB = zM + 0.14; // vano motore davanti all'attacco del braccio
    fr.position.set(0, 0.55, zB);
    fx.add(fr);
    box(fx, 0.7, 0.4, 0.7, m.ye, 0, 0.975, zB);
    box(fx, 0.76, 0.06, 0.76, m.ye, 0, 1.2, zB);
    {
      // punto dove si sta in piedi sopra il vano motore (nel gioco ci si sale a giostra ferma e si fa il giro)
      const mt = new THREE.Object3D();
      mt.position.set(0, 1.23, zB);
      fx.add(mt);
      F._motTop = mt;
    }
    for (const x of [-0.2, 0.2]) box(fx, 0.05, 0.34, 0.04, m.ye, x, 0.975, zB + 0.36);
    box(fx, 0.25, 0.18, 0.03, m.gr, 0, 0.975, zB + 0.36);
    box(fx, 0.05, 0.07, 0.05, m.dk, 0.09, 0.975, zB + 0.385);
  }

  /* ---------- disco ---------- */
  function disc(p, full) {
    // w e' fisso al braccio (attacco + vano motore); g e' il piatto che gira (rosone, sedili, pavimento)
    const w = new THREE.Group();
    p.add(w);
    const g = new THREE.Group();
    w.add(g);
    w.userData.rot = g;
    const R = FRY.DISC_R;
    hopper(g, w);
    if (full) {
      const nS = 20,
        Ro = R - 0.12;
      for (let i = 0; i < nS; i++) {
        const a = (i / nS) * Math.PI * 2,
          a2 = ((i + 1) / nS) * Math.PI * 2;
        const c = Math.cos(a),
          s = Math.sin(a),
          c2 = Math.cos(a2),
          s2 = Math.sin(a2);
        seg(g, V(c * 0.65, -0.22, s * 0.65), V(c * Ro, -0.42, s * Ro), 0.14, 0.26, m.ye, V(0, 1, 0));
        sq(g, V(c * 2.4, -0.33, s * 2.4), V(c2 * 2.4, -0.33, s2 * 2.4), 0.1, m.ye);
        sq(g, V(c * Ro, -0.42, s * Ro), V(c2 * Ro, -0.42, s2 * Ro), 0.14, m.ye);
        if (i % 2 == 0) sq(g, V(c * 2.4, -0.36, s * 2.4), V(c2 * Ro, -0.42, s2 * Ro), 0.07, m.ye);
      }
      // (niente motorino sotto: il motore e' il vano davanti sopra il rosone, foto 60)
      // pavimento in lamiera
      const sh = new THREE.Shape();
      sh.absarc(0, 0, R, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, 0.72, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      const fl = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 56 }), m.plate);
      fl.rotation.x = -Math.PI / 2;
      fl.position.y = -0.14;
      // il sotto del piatto (foto 12): lamiere chiare a riquadri sopra le razze gialle
      const under = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 64), m.under);
      under.rotation.x = Math.PI / 2;
      under.position.y = -0.15;
      g.add(under);
      g.add(fl);
      // fascia esterna blu e bordino bianco (niente lampadine sul piatto: le luci sono solo quelle dei sedili)
      const bandB = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R - 0.06, 0.38, 72, 1, true), m.bl);
      bandB.position.y = -0.3;
      g.add(bandB);
      const bandW = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.09, R + 0.06, 0.08, 72, 1, true), m.wh);
      bandW.position.y = -0.08;
      g.add(bandW);
      // pedana centrale: 150 cm attorno al braccio
      cyl(g, 2.2, 2.2, 0.05, m.plate, 0, 0, 0, 48);
    } else {
      // centro del piatto da trasporto (foto 36): fianchi gialli a lente, sotto il rosone del piatto, sopra il motore
      const ls = new THREE.Shape();
      ls.moveTo(-3.6, -0.14);
      ls.quadraticCurveTo(0, -1.05, 3.6, -0.14);
      ls.lineTo(3.6, -0.06);
      ls.lineTo(-3.6, -0.06);
      ls.lineTo(-3.6, -0.14);
      const lg = new THREE.ExtrudeGeometry(ls, { depth: 0.14, bevelEnabled: false, curveSegments: 24 });
      for (const z of [-1.07, 0.93]) {
        const o = new THREE.Mesh(lg, m.ye);
        o.position.z = z;
        g.add(o);
      }
      for (let x = -3.3; x <= 3.31; x += 1.1) box(g, 0.14, 0.2, 2.0, m.ye, x, -0.17, 0);
      for (const z of [-0.5, 0.5]) seg(g, V(-3.4, -0.2, z), V(3.4, -0.2, z), 0.12, 0.16, m.ye, V(0, 1, 0));
      box(g, 7.2, 0.05, 2.3, m.plate, 0, -0.05, 0);
      // rosone del piatto (ralla dentata) sotto il centro
      const rs = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 48), m.dk);
      rs.rotation.x = Math.PI / 2;
      rs.position.y = -0.55;
      g.add(rs);
      {
        const T = [],
          tg = new THREE.BoxGeometry(0.06, 0.12, 0.1);
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          T.push({ x: Math.cos(a) * 1.04, y: -0.55, z: Math.sin(a) * 1.04, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a) });
        }
        bolts(g, T, tg, m.dk);
      }
      cyl(g, 0.85, 0.85, 0.3, m.ye, 0, -0.32, 0, 28);
      box(g, 1.2, 0.06, 1.2, m.plate, 0, 0.0, 0);
    }
    // sedili: 2 archi da 4 gruppi, due entrate aperte una di fronte all'altra
    const units = [];
    if (full) {
      // i sedili arrivano fino alla circonferenza del piatto (dietro, i laterali a filo del bordo)
      const r = R - 0.56,
        step = 0.62;
      for (const base of [0, Math.PI])
        for (let k = 0; k < 4; k++) {
          const a = base + (k - 1.5) * step;
          const u = seatUnit(g, 4, 0.5, r);
          u.position.set(Math.cos(a) * r, -0.12, Math.sin(a) * r);
          u.rotation.y = -Math.PI / 2 - a; // sedili rivolti verso l'interno
          units.push(u);
        }
    } else {
      // 4 gruppi di traverso (come nelle foto 2, 3, 17), schienali verso il centro, sedili verso fuori
      for (const x of [-2.8, -1.4, 1.4, 2.8]) {
        const u = seatUnit(g);
        u.position.set(x, -0.03, 0);
        u.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
        units.push(u);
      }
    }
    g.userData.units = units;
    w.userData.units = units;
    return w;
  }

  /* ---------- corpo motore fisso (foto 38): asse di traverso (z), il pendolo oscilla lungo il rimorchio ----------
     Due fiancate blu (z = +-1) dove si uniscono i due bracci laterali di ogni lato, coi cuscinetti dell'asse.
     Su ogni fiancata due motoriduttori coi pignoni che ingranano le corone dentate del mozzo del pendolo.
     Sopra un telaio a U di tubi. */
  /* corpo motore (schizzo foto 50), in metri, centro sull'asse del pendolo:
     - di fronte (dal pubblico) e' un tamburo ovale blu; i bracci sx e dx partono dai suoi fianchi in basso e NON si
       toccano (a forma di A ma staccati)
     - di lato i bracci stanno fuori dal tamburo, uno per parte (z = +-), il braccio centrale scende in mezzo;
       sopra un telaio di tubi va dalla testa di un braccio a quella dell'altro */
  /* corpo motore (schizzi foto 50 e 51, foto 45 e 46), in metri, centro = asse del pendolo:
     - ROSONE: disco tondo blu sull'asse, uno per faccia (foto 46): di fronte e' l'ovale dove arrivano i bracci,
       ai suoi fianchi bassi (foto 50)
     - ATTACCHI: dai fianchi bassi del rosone salgono dritti, larghi e lunghi quanto il braccio (foto 51, i due
       blocchi ai lati); sx e dx staccati
     - MOTORE: in mezzo fra gli attacchi, sopra il rosone, largo quanto gli attacchi (foto 51, la colonna centrale)
     - UN SOLO ferro sopra, da un rosone all'altro (foto 51)
     - il mozzo del braccio (l'esagono in foto 51) sotto, sull'asse */
  /* corpo motore (foto 50 = di fronte, foto 51 = di lato dx), in metri, centro = asse del pendolo:
     - DI FRONTE (foto 50): un OVALE per lato (z+ e z-); i bracci sx e dx di quel lato escono dai suoi fianchi
       bassi, staccati fra loro; sopra l'ovale non c'e' niente
     - DI LATO (foto 51): i due ovali (spessi quanto il braccio) sono i due blocchi ai lati, sotto girano verso
       fuori nei bracci; in mezzo la colonna: motore sopra, mozzo ottagonale e braccio centrale sotto, larghi uguali;
       UN SOLO ferro sopra, da un ovale all'altro */
  const HD = { OX: 0.75, OY: 0.62, OC: 0.25, AZ: 1.07, OD: 0.86, MX: 0.62, MY0: 0.6, MY1: 1.0, MZ: 0.5 };
  HD.TOP = HD.OC + HD.OY;
  function headBody(p, trasporto) {
    const g = new THREE.Group();
    p.add(g);
    const { OX, OY, OC, AZ, OD, MX, MY0, MY1, MZ } = HD;
    const ax = cyl(g, 0.15, 0.15, 2 * (AZ + OD / 2) + 0.1, m.st, 0, 0, 0, 16);
    ax.rotation.x = Math.PI / 2;
    const oval = (rx, ry, d, mat, z, y = OC) => {
      const sh = new THREE.Shape();
      sh.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
      const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 40 }), mat);
      o.position.set(0, y, z - d / 2);
      g.add(o);
      return o;
    };
    for (const s of [-1, 1]) {
      const z = s * AZ;
      oval(OX, OY, OD, m.bl, z);
      // coperchio bullonato sulla faccia esterna, mozzo dell'asse e bulloni
      const zf = z + s * (OD / 2 + 0.02);
      oval(OX - 0.07, OY - 0.07, 0.05, m.bl2, zf);
      const hb = cyl(g, 0.24, 0.24, 0.14, m.bl, 0, 0, zf + s * 0.06, 24);
      hb.rotation.x = Math.PI / 2;
      const B = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        B.push({ x: Math.cos(a) * (OX - 0.13), y: OC + Math.sin(a) * (OY - 0.13), z: zf + s * 0.04 });
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        B.push({ x: Math.cos(a) * 0.17, y: Math.sin(a) * 0.17, z: zf + s * 0.14 });
      }
      bolts(g, B);
      // fasce di rinforzo sul bordo dell'ovale
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), m.bl2);
      rim.scale.set(OX, OY, 1);
      rim.position.set(0, OC, z - s * (OD / 2));
      g.add(rim);
    }
    /* in mezzo (foto 54): in alto la RUOTA DENTATA PICCOLA che muove il braccio, ingranata sulle corone al lato
       dei due ovali; sotto il DIFFERENZIALE stretto; sotto ancora la testa ottagonale del braccio (nel pendolo) */
    {
      const yP = 0.86,
        rP = 0.17,
        zc = AZ - OD / 2; // faccia interna degli ovali
      // corone dentate sulle facce interne degli ovali, attorno all'asse
      for (const s of [-1, 1]) {
        const zr = s * (zc - 0.04);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(yP - rP - 0.02, 0.05, 8, 56), m.bl2);
        ring.position.z = zr;
        g.add(ring);
        const T = [],
          tg = new THREE.BoxGeometry(0.07, 0.07, 0.08);
        for (let i = 0; i < 56; i++) {
          const an = (i / 56) * Math.PI * 2;
          T.push({ x: Math.cos(an) * (yP - rP + 0.04), y: Math.sin(an) * (yP - rP + 0.04), z: zr, q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), an) });
        }
        bolts(g, T, tg, m.dk);
      }
      // ruota dentata piccola, da corona a corona
      const pin = cyl(g, rP, rP, 2 * zc - 0.1, m.st, 0, yP, 0, 20);
      pin.rotation.x = Math.PI / 2;
      {
        const T = [],
          tg = new THREE.BoxGeometry(0.06, 0.06, 2 * zc - 0.14);
        for (let i = 0; i < 14; i++) {
          const an = (i / 14) * Math.PI * 2;
          T.push({ x: Math.cos(an) * (rP + 0.02), y: yP + Math.sin(an) * (rP + 0.02), z: 0, q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), an) });
        }
        bolts(g, T, tg, m.dk);
      }
      // scatola della ruota piccola (sopra) e differenziale stretto sotto
      box(g, 0.62, 0.16, 2 * zc - 0.2, m.bl, 0, yP + rP + 0.1, 0);
      box(g, 0.44, 0.2, 0.24, m.bl, 0, yP - rP - 0.03, 0);
      const df = cyl(g, 0.11, 0.11, 0.34, m.bl2, 0, yP - rP - 0.03, 0, 18);
      df.rotation.x = Math.PI / 2;
      const cv = new THREE.CatmullRomCurve3([V(-0.2, yP + rP + 0.18, 0.1), V(-0.45, yP + 0.35, 0.2), V(-0.75, OC + 0.2, zc - 0.05), V(-0.8, OC - 0.2, zc - 0.1)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 18, 0.035, 6, false), m.dk));
    }
    /* attacchi dei bracci (foto 54, 55): fanno parte del corpo motore (anche da smontato). Larghi, partono dal
       fianco dell'ovale a meta' altezza e scendono nella direzione del braccio: di fronte il contorno dell'ovale
       continua nei bracci, fra i due attacchi resta solo il fondo dell'ovale */
    for (const l of F.LEGS || []) {
      const a = l.a.clone().sub(FRY.PIV),
        dir = l.b.clone().sub(l.a).normalize();
      const st = frame(g, a.clone().addScaledVector(dir, -0.42), a.clone().addScaledVector(dir, 0.95), l.out);
      const AL = st.userData.L;
      // stessa sezione del braccio (0.86 x 0.66), spigoli smussati, niente che sporga oltre
      sbeam(st, 0, AL, 0.86, 0.66, m.bl);
      flange(st, AL - 0.03, 0.86, 0.66, m.bl2);
      const B = [];
      for (let i = 0; i < 4; i++) for (const yy of [-1, 1]) B.push({ x: -0.3 + i * 0.2, y: yy * 0.36, z: AL - 0.1 });
      bolts(st, B);
    }
    if (trasporto) return g;
    // UN SOLO pezzo di ferro sopra, da un ovale all'altro
    {
      const y0 = OC + OY - 0.08,
        yt = OC + OY + 0.6,
        q = [V(0, y0, -AZ), V(0, yt, -AZ), V(0, yt, AZ), V(0, y0, AZ)];
      for (let i = 0; i < 3; i++) seg(g, q[i], q[i + 1], 0.16, 0.16, m.st, V(1, 0, 0));
    }
    // scritta FRYSBEE davanti al motore (lato pubblico), sopra l'ovale
    const sg = frysSign(false, F._signFold);
    const zs = AZ + OD / 2 + 0.14;
    sg.position.set(0, OC - 0.2, zs);
    g.add(sg);
    // attacchi corti dalla faccia dell'ovale davanti al telaio della scritta
    for (const sx of [-0.45, 0.45]) for (const yy of [OC - 0.05, OC + 0.45]) box(g, 0.1, 0.1, 0.16, m.st, sx, yy, AZ + OD / 2 + 0.06);
    return g;
  }

  /* ---------- cassa (quadrato grande) al lato dx, lato pubblico: entrata a destra, finestra biglietti a sinistra
     (verso la pedana), finestra sul tetto; dentro il quadro comandi della foto 58 ---------- */
  const canvasTex = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const texMat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0, ...o });
  const plane = (p, w, h, mat, x, y, z, ry = 0, rx = 0) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0, "YXZ");
    p.add(o);
    return o;
  };
  // strumento analogico (voltmetro / amperometro)
  const analogFace = (unit, max, needle = true) =>
    canvasTex(256, 256, (q) => {
      q.fillStyle = "#eef0ea";
      q.fillRect(0, 0, 256, 256);
      q.strokeStyle = "#111";
      q.fillStyle = "#111";
      q.lineWidth = 3;
      q.beginPath();
      q.arc(128, 200, 150, Math.PI * 1.2, Math.PI * 1.8);
      q.stroke();
      for (let k = 0; k <= 30; k++) {
        const a = Math.PI * (1.2 + (0.6 * k) / 30),
          L = k % 5 === 0 ? 22 : 12;
        q.lineWidth = k % 5 === 0 ? 3 : 1.5;
        q.beginPath();
        q.moveTo(128 + Math.cos(a) * 150, 200 + Math.sin(a) * 150);
        q.lineTo(128 + Math.cos(a) * (150 - L), 200 + Math.sin(a) * (150 - L));
        q.stroke();
        if (k % 10 === 0) {
          q.font = "bold 20px Arial";
          q.textAlign = "center";
          q.fillText(String(Math.round((max * k) / 30)), 128 + Math.cos(a) * 112, 206 + Math.sin(a) * 112);
        }
      }
      q.font = "bold 44px Arial";
      q.textAlign = "center";
      q.fillText(unit, 128, 180);
      if (!needle) return;
      q.strokeStyle = "#c01010";
      q.lineWidth = 4;
      q.beginPath();
      q.moveTo(128, 200);
      const a = Math.PI * 1.62;
      q.lineTo(128 + Math.cos(a) * 140, 200 + Math.sin(a) * 140);
      q.stroke();
    });
  // multimetro L1-L2-L3 come nella Crazy Dance (EM-100D, cifre rosse)
  const multiFace = () =>
    canvasTex(512, 400, (q) => {
      q.fillStyle = "#17181a";
      q.fillRect(0, 0, 512, 400);
      q.strokeStyle = "#c9ccd0";
      q.lineWidth = 3;
      q.strokeRect(10, 10, 492, 380);
      q.fillStyle = "#e4e6e8";
      q.font = "bold 32px Arial";
      q.fillText("EM-100D", 30, 52);
      q.font = "bold 26px Arial";
      q.textAlign = "center";
      q.fillText("— V —", 178, 86);
      q.fillText("— A —", 405, 86);
      ["L1", "L2", "L3"].forEach((l, i) => {
        q.textAlign = "left";
        q.fillStyle = "#e4e6e8";
        q.font = "bold 26px Arial";
        q.fillText(l, 28, 140 + i * 82);
        q.fillStyle = "#250505";
        q.fillRect(80, 100 + i * 82, 176, 66);
        q.fillRect(340, 100 + i * 82, 146, 66);
        q.textAlign = "right";
        q.font = 'bold 62px "Consolas","Courier New",monospace';
        q.fillStyle = "#ff3a2a";
        q.fillText(["238", "237", "239"][i], 252, 155 + i * 82);
        q.fillText(["12.4", "11.8", "12.9"][i], 482, 155 + i * 82);
      });
    });
  // piano dei comandi: scritte sotto ogni comando (foto 58)
  const panelFace = (gL, pw = 1.11) =>
    canvasTex(1024, 512, (q) => {
      q.fillStyle = "#d9dcdf";
      q.fillRect(0, 0, 1024, 512);
      q.fillStyle = "#111";
      q.textAlign = "center";
      q.font = "bold 30px Arial";
      if (gL) {
        // nel gioco: le scritte dei comandi veri (x da -W/2 a W/2, u da 0 dietro a 1 davanti)
        for (const [x, u, t] of gL) {
          const ls = t.split(/[|\n]/);
          ls.forEach((l, i) => q.fillText(l, 512 + (x / pw) * 1024, u * 512 + (i - ls.length + 1) * 30, 200));
        }
        return;
      }
      const L = [
        [170, 60, "MANUALE / AUTOMATICO"],
        [512, 60, "MANIGLIONI"],
        [854, 60, "CONSENSO MOTORI"],
        [170, 300, "JOYSTICK GUIDA AUTOMATICA"],
        [512, 300, "DIREZIONE GONDOLA"],
        [854, 300, "VELOCITÀ GONDOLA"],
      ];
      for (const [x, y, s] of L) q.fillText(s, x, y, 320);
      q.font = "bold 26px Arial";
      q.fillText("MAN", 120, 230);
      q.fillText("AUTO", 225, 230);
      q.fillText("SX", 440, 480);
      q.fillText("0", 512, 342);
      q.fillText("DX", 590, 480);
      q.fillText("MIN", 780, 480);
      q.fillText("MAX", 935, 480);
    });
  /* quadro comandi del Frysbee: grande come quello del Crazy Dance (stile Fabbri, foto 57): piano bianco inclinato,
     fianchi rossi, frontalino con la fascia verde; dietro il pannello strumenti (amperometro a lancetta e multimetro
     volt / Hz), sopra la barretta con gli switch FUN-LED e FARI LED; sul piano emergenza, consenso, marcia, maniglioni,
     start, stop, direzione e la levetta come al Free Style. gL = nel gioco (i comandi veri li mette la cassa) */
  const Q_LBL = [
    [-0.21, 0.14, "EMERGENZA"],
    [-0.07, 0.14, "CONSENSO"],
    [0.06, 0.14, "MARCIA"],
    [0.19, 0.14, "MANIGLIONI"],
    [-0.21, 0.58, "START"],
    [-0.1, 0.58, "STOP"],
    [0.04, 0.58, "DIREZIONE"],
    [0.19, 0.58, "LEVETTA"],
  ];
  function quadroComandi(p, gL = null, game = !!gL) {
    const C = new THREE.Group();
    p.add(C);
    const sheet = new THREE.MeshStandardMaterial({ color: 0xd9d8d4, roughness: 0.45, metalness: 0.1 }),
      cheek = new THREE.MeshPhysicalMaterial({ color: 0xc3090c, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
      greenS = new THREE.MeshStandardMaterial({ color: 0x3fae1c, roughness: 0.4 }),
      dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.5 }),
      chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.2 });
    const W = 0.62,
      D = 0.4,
      tl = 0.3,
      pc = [0.15, 0.03]; // centro del piano (y, z)
    const zf = pc[1] + (D / 2) * Math.cos(tl),
      yf = pc[0] - (D / 2) * Math.sin(tl),
      zb = pc[1] - (D / 2) * Math.cos(tl),
      yb = pc[0] + (D / 2) * Math.sin(tl);
    const uz = zb - 0.1,
      uy = yb + 0.3;
    const PN = new THREE.Group();
    PN.position.set(0, pc[0], pc[1]);
    PN.rotation.x = tl;
    C.add(PN);
    box(PN, W, 0.012, D, sheet, 0, -0.006, 0);
    plane(PN, W - 0.04, D - 0.04, texMat(panelFace(gL || Q_LBL, W - 0.04)), 0, 0.001, 0, 0, -Math.PI / 2);
    const side = new THREE.Shape();
    [
      [zf + 0.02, 0],
      [zf + 0.02, yf + 0.02],
      [zb + 0.01, yb + 0.03],
      [uz + 0.012, uy + 0.02],
      [uz - 0.05, uy + 0.015],
      [uz - 0.05, 0],
    ].forEach((q, i) => (i ? side.lineTo(...q) : side.moveTo(...q)));
    side.closePath();
    for (const s of [-1, 1]) {
      const q = new THREE.ExtrudeGeometry(side, { depth: 0.022, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
      q.rotateY(-Math.PI / 2);
      q.translate(s > 0 ? W / 2 + 0.024 : -W / 2, 0, 0);
      C.add(new THREE.Mesh(q, cheek));
    }
    box(C, W, yf, 0.012, sheet, 0, yf / 2, zf + 0.004);
    box(C, W, 0.045, 0.004, greenS, 0, yf * 0.52, zf + 0.012);
    box(C, W, uy, 0.012, sheet, 0, uy / 2, uz - 0.045);
    box(C, W, 0.012, 0.07, sheet, 0, uy + 0.006, uz - 0.015);
    // pannello strumenti: amperometro a lancetta e multimetro volt / Hz
    const UP = new THREE.Group();
    UP.position.set(0, (yb + uy) / 2, (zb + uz) / 2);
    UP.rotation.x = -Math.atan2(zb - uz, uy - yb);
    C.add(UP);
    const uh = Math.hypot(uy - yb, zb - uz);
    box(UP, W, uh, 0.012, sheet, 0, 0, -0.006);
    box(UP, 0.2, 0.19, 0.02, dark, -0.15, 0.01, 0.006);
    plane(UP, 0.18, 0.15, texMat(analogFace("A", 150, !game)), -0.15, 0.02, 0.017);
    const nd = new THREE.Group(); // lancetta (nel gioco si muove)
    nd.position.set(-0.15, -0.035, 0.019);
    UP.add(nd);
    box(nd, 0.003, 0.11, 0.002, new THREE.MeshStandardMaterial({ color: 0xc01010 }), 0, 0.055, 0);
    nd.rotation.z = 0.3;
    box(UP, 0.23, 0.22, 0.02, dark, 0.13, 0.0, 0.006);
    const mid = plane(UP, 0.2, 0.2, texMat(multiFace(), { emissive: 0x220000 }), 0.13, 0.0, 0.017);
    // sopra: barretta con gli switch FUN-LED e FARI LED
    const TB = new THREE.Group();
    TB.position.set(0, uy + 0.012, uz - 0.015);
    C.add(TB);
    box(TB, W - 0.04, 0.06, 0.07, sheet, 0, 0.03, 0);
    box(TB, W - 0.04, 0.012, 0.003, greenS, 0, 0.012, 0.036);
    {
      const t = canvasTex(512, 64, (q) => {
        q.fillStyle = "#d9d8d4";
        q.fillRect(0, 0, 512, 64);
        q.fillStyle = "#111";
        q.font = "bold 30px Arial";
        q.textAlign = "center";
        q.fillText("FUN-LED", 256 - 0.12 / (W - 0.04) * 512, 42);
        q.fillText("FARI LED", 256 + 0.12 / (W - 0.04) * 512, 42);
      });
      plane(TB, W - 0.04, 0.035, texMat(t), 0, 0.04, 0.0362);
    }
    if (game) {
      Object.assign(C.userData, { PN, UP, TB, W, D, tl, pc, mid, needle: nd });
      return C;
    }
    for (const x of [-0.12, 0.12]) {
      cyl(TB, 0.012, 0.012, 0.01, chrome, x, 0.065, 0, 12);
      const lv = cyl(TB, 0.005, 0.004, 0.035, chrome, x, 0.082, 0.006, 8);
      lv.rotation.x = 0.4;
    }
    // comandi sul piano (u: 0 dietro, 1 davanti)
    const at = (x, u) => [x, 0, -D / 2 + u * D];
    const knob = (x, u, r, h, mat) => {
      const [a, b, c] = at(x, u);
      return cyl(PN, r, r, h, mat, a, b + h / 2, c, 24);
    };
    knob(-0.21, 0.3, 0.04, 0.004, new THREE.MeshStandardMaterial({ color: 0xe8b81a }));
    knob(-0.21, 0.3, 0.028, 0.035, m.red);
    for (const x of [-0.07, 0.19]) {
      knob(x, 0.3, 0.026, 0.016, dark);
      const [a, b, c] = at(x, 0.3);
      box(PN, 0.012, 0.012, 0.05, dark, a, b + 0.022, c);
    }
    knob(0.06, 0.3, 0.017, 0.018, new THREE.MeshStandardMaterial({ color: 0x30ff60, emissive: 0x20ff50, emissiveIntensity: 0.6 }));
    knob(-0.21, 0.74, 0.02, 0.014, new THREE.MeshStandardMaterial({ color: 0x1c8a5a }));
    knob(-0.1, 0.74, 0.02, 0.014, new THREE.MeshStandardMaterial({ color: 0xc01420 }));
    knob(0.04, 0.74, 0.026, 0.016, dark);
    {
      const [a, b, c] = at(0.04, 0.74);
      box(PN, 0.012, 0.012, 0.05, dark, a, b + 0.022, c);
    }
    {
      const [a, b, c] = at(0.19, 0.74);
      cyl(PN, 0.026, 0.027, 0.01, chrome, a, b + 0.005, c, 24);
      cyl(PN, 0.005, 0.006, 0.05, chrome, a, b + 0.035, c, 10);
      cyl(PN, 0.009, 0.007, 0.03, dark, a, b + 0.07, c, 14);
    }
    return C;
  }
  // texture FRYSBEE per rivestire i vuoti sotto scalinate e stabilizzatori
  const frysTex = (() => {
    const t = canvasTex(1024, 256, (q) => {
      q.fillStyle = "#e8601a";
      q.fillRect(0, 0, 1024, 256);
      q.fillStyle = "#1c55b4";
      q.fillRect(0, 0, 1024, 22);
      q.fillRect(0, 234, 1024, 22);
      q.font = "bold 170px Arial Black, Arial, sans-serif";
      q.textAlign = "center";
      q.lineWidth = 14;
      q.strokeStyle = "#8a2a06";
      q.strokeText("FRYSBEE", 512, 195);
      q.fillStyle = "#f6d23a";
      q.fillText("FRYSBEE", 512, 195);
    });
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  })();
  const frysMat = new THREE.MeshStandardMaterial({ map: frysTex, roughness: 0.6, side: THREE.DoubleSide });
  /* pannello verticale con la forma del vuoto: base da A a B (orizzontale), poligono (s lungo A->B, y in quota) */
  function frysSkirt(g, A, B, poly, lw) {
    const d = B.clone().sub(A).setY(0),
      L = d.length();
    d.normalize();
    const sh = new THREE.Shape();
    poly.forEach(([s, y], i) => (i ? sh.lineTo(s, y) : sh.moveTo(s, y)));
    sh.closePath();
    const ge = new THREE.ShapeGeometry(sh);
    const pa = ge.attributes.position,
      uv = ge.attributes.uv;
    const ymax = Math.max(...poly.map((q) => q[1])),
      ymin = Math.min(...poly.map((q) => q[1]));
    const Lw = lw || Math.max(1.2, (ymax - ymin) * 4); // una scritta ogni ~4 volte l'altezza
    // la scritta deve leggersi da fuori (verso l'esterno della giostra), non a specchio
    const mid = A.clone().add(B).multiplyScalar(0.5).setY(0),
      flip = -d.z * mid.x + d.x * mid.z < 0 ? -1 : 1;
    for (let i = 0; i < pa.count; i++) {
      const s = pa.getX(i),
        y = pa.getY(i);
      uv.setXY(i, (flip * s) / Lw, (y - ymin) / (ymax - ymin));
      pa.setXYZ(i, A.x + d.x * s, y, A.z + d.z * s);
    }
    pa.needsUpdate = true;
    ge.computeVertexNormals();
    const o = new THREE.Mesh(ge, frysMat);
    g.add(o);
    return o;
  }
  // parete con un foro rettangolare: normale lungo "n" ('x' o 'z'), a quota c; u lungo la parete, y in altezza
  function wallHole(g, n, c, u0, u1, yb, yt, t, mat, hole) {
    const put = (a0, a1, b0, b1) => {
      if (a1 - a0 < 0.005 || b1 - b0 < 0.005) return;
      if (n === "x") box(g, t, b1 - b0, a1 - a0, mat, c, (b0 + b1) / 2, (a0 + a1) / 2);
      else box(g, a1 - a0, b1 - b0, t, mat, (a0 + a1) / 2, (b0 + b1) / 2, c);
    };
    if (!hole) return put(u0, u1, yb, yt);
    const [h0, h1, v0, v1] = hole;
    put(u0, h0, yb, yt);
    put(h1, u1, yb, yt);
    put(h0, h1, yb, v0);
    put(h0, h1, v1, yt);
  }
  /* cassa (foto 58, in blu): rettangolare, grande come quella della Crazy, lato lungo verso il pubblico, rialzata.
     Davanti: vetro grande quanto il lato che si alza, banco e scalinata per prendere il biglietto, sotto la scritta
     F.lli Marsico rossa fissa. Dietro (dove si manovra): finestra grande quanto il lato con la serranda, bancone col
     quadro comandi Fabbri. Entrata a destra con la scalinata, finestra a sinistra verso la pedana, finestra sul tetto,
     divanetto e sgabello della biglietteria */
  function cassa(p, cx, cz, viaggio = false, gm = null) {
    // gm: cassa nel gioco (dentro ci sono quadro, console, sportello, sgabello e divanetto veri); gambe, pedana e scala in gL
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    p.add(g);
    const SX = 3.6,
      SZ = 3.0, // piu' profonda
      H = 2.45,
      y0 = 1.0,
      t = 0.07,
      hx = SX / 2,
      hz = SZ / 2,
      wall = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.55 }), // cassa arancione
      roofM = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 }),
      glass = new THREE.MeshStandardMaterial({ color: 0x8fc6e8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3 }),
      alu = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.3, metalness: 0.8 });
    const yt = y0 + H;
    const gL = gm ? new THREE.Group() : g;
    if (gm) g.add(gL);
    g.userData.legs = gL;
    if (viaggio) g.position.y = 1.31 - y0 + 0.07; // sul pianale del secondo rimorchio, senza gambe ne' scale
    box(g, SX + 0.1, 0.14, SZ + 0.1, m.plate, 0, y0 - 0.07, 0);
    if (!viaggio) for (const x of [-hx + 0.1, 0, hx - 0.1]) for (const z of [-hz + 0.1, hz - 0.1]) {
      box(gL, 0.1, y0 - 0.14, 0.1, m.st, x, (y0 - 0.14) / 2, z);
      box(gL, 0.3, 0.05, 0.3, m.wood, x, 0.025, z);
    }
    if (!viaggio) for (const z of [-hz + 0.1, hz - 0.1]) for (const s of [-1, 1]) sq(gL, V(s * (hx - 0.1), 0.15, z), V(0, y0 - 0.2, z), 0.04, m.st);
    // serranda col cassonetto sopra un vetro (parete con normale nz/nx verso fuori): u0..u1 lungo la parete, yTop
    const serranda = (n, c, sgn, u0, u1, yTop, giu = 0.12) => {
      const at = (u, y, d, w, h, dd) => (n === "z" ? box(g, w, h, dd, alu, u, y, c + sgn * d) : box(g, dd, h, w, alu, c + sgn * d, y, u));
      const um = (u0 + u1) / 2,
        L = u1 - u0;
      // cassonetto basso (0,14): sopra, nell'angolo di guida, parte subito il vetro in diagonale
      if (n === "z") box(g, L + 0.1, 0.14, 0.2, alu, um, yTop + 0.07, c + sgn * 0.12);
      else box(g, 0.2, 0.14, L + 0.1, alu, c + sgn * 0.12, yTop + 0.07, um);
      for (const u of [u0 - 0.02, u1 + 0.02]) at(u, yTop - 0.4, 0.08, 0.05, 0.8, 0.06);
      if (gm) giu = 0; // nel gioco le serrande vere sono quelle della cassa (si chiudono)
      for (let y = yTop; y > yTop - giu; y -= 0.05) at(um, y - 0.022, 0.07, L, 0.045, 0.02);
      if (n === "z") box(g, L, 0.04, 0.04, m.dk, um, yTop - giu - 0.02, c + sgn * 0.07);
      else box(g, 0.04, 0.04, L, m.dk, c + sgn * 0.07, yTop - giu - 0.02, um);
    };
    const ferro = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.45, metalness: 0.7 });
    // ---- davanti (biglietteria): vetro grande quanto il lato, diviso in due da un ferro; la meta' vicino al quadro
    //      comandi (sinistra) e' alzata un poco per fare i biglietti; una serranda e un cassonetto per meta' ----
    const fw = [-hx + 0.1, hx - 0.1, y0 + 0.85, y0 + 1.95];
    wallHole(g, "z", hz - t / 2, -hx, hx, y0, yt, t, wall, fw);
    if (!gm) box(g, 0.09, fw[3] - fw[2], 0.12, ferro, 0, (fw[2] + fw[3]) / 2, hz); // ferro in mezzo
    for (const x of gm ? [fw[0], -0.52, 0.52, fw[1]] : [fw[0], fw[1]]) box(g, 0.06, fw[3] - fw[2], 0.1, alu, x, (fw[2] + fw[3]) / 2, hz + 0.01);
    if (gm) {
      for (const [a, b] of [[fw[0], -0.52], [0.52, fw[1]]]) box(g, b - a, fw[3] - fw[2] - 0.04, 0.025, glass, (a + b) / 2, (fw[2] + fw[3]) / 2, hz + 0.03);
      serranda("z", hz, 1, fw[0], fw[1], fw[3]); // cassonetto della serranda vera, per tutto il vetro
    }
    else {
      const hw = (fw[1] - fw[0]) / 2 - 0.06,
        hh = fw[3] - fw[2] - 0.04,
        alza = 0.32;
      for (const [xc, dy, dz] of [[(fw[0] - 0.045) / 2, alza, 0.06], [(fw[1] + 0.045) / 2, 0, 0.03]]) {
        box(g, hw, hh, 0.025, glass, xc, (fw[2] + fw[3]) / 2 + dy, hz + dz);
        box(g, hw, 0.04, 0.04, alu, xc, fw[2] + 0.02 + dy, hz + dz);
      }
      serranda("z", hz, 1, fw[0], -0.05, fw[3]);
      serranda("z", hz, 1, 0.05, fw[1], fw[3]);
    }
    box(g, SX - 0.1, 0.05, 0.4, m.st, 0, fw[2] - 0.02, hz + 0.18); // banco fuori
    if (gm) {
      // bancone dei biglietti alto (ci stanno i cassetti, la cassa e i biglietti)
      // (a sinistra lascia posto al divanetto)
      box(g, 2.9, 0.05, 0.5, new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.6 }), 0.25, y0 + 0.925, hz - 0.32);
      box(g, 2.9, 0.3, 0.03, wall, 0.25, y0 + 0.75, hz - 0.55);
    } else box(g, SX - 0.2, 0.04, 0.45, new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.7 }), 0, fw[2] - 0.02, hz - 0.28); // banco dentro
    {
      const tx = canvasTex(1024, 192, (q) => {
        q.fillStyle = "#e85a10";
        q.fillRect(0, 0, 1024, 192);
        q.fillStyle = "#fff";
        q.font = "bold 140px Arial";
        q.textAlign = "center";
        q.fillText("CASSA", 512, 150);
      });
      plane(g, 1.5, 0.22, texMat(tx), 0, yt - 0.1, hz + 0.27);
      // F.lli Marsico: rossa, accesa fissa, sotto il vetro
      const mk = canvasTex(1024, 160, (q) => {
        q.fillStyle = "#120304";
        q.fillRect(0, 0, 1024, 160);
        q.font = "italic bold 120px Georgia, serif";
        q.textAlign = "center";
        q.shadowColor = "#ff2020";
        q.shadowBlur = 28;
        q.fillStyle = "#ff3030";
        q.fillText("F.lli Marsico", 512, 122);
      });
      plane(g, 2.6, 0.42, new THREE.MeshStandardMaterial({ map: mk, emissive: 0xffffff, emissiveMap: mk, emissiveIntensity: 1.1, roughness: 0.5 }), 0, y0 + 0.42, hz + 0.012);
    }
    // pedana per fare il biglietto davanti al vetro, coi gradini e le ringhiere
    if (!viaggio) {
      const ht = 0.76,
        n = 4,
        rr = ht / n,
        tr = 0.3,
        w = SX + 0.4,
        zp = hz + 0.05,
        dp = 1.4;
      box(gL, w, 0.08, dp, m.plate, 0, ht - 0.04, zp + dp / 2);
      box(gL, w, ht - 0.08, 0.04, m.dk, 0, (ht - 0.08) / 2, zp + dp);
      for (const s2 of [-1, 1]) box(gL, 0.04, ht - 0.08, dp, m.dk, s2 * w / 2, (ht - 0.08) / 2, zp + dp / 2);
      for (let i = 0; i < n - 1; i++) {
        const yy = ht - rr * (i + 1);
        box(gL, w - 1.2, 0.05, tr, m.plate, 0, yy - 0.025, zp + dp + tr * (i + 0.5));
        box(gL, w - 1.2, yy - 0.05, 0.03, m.dk, 0, (yy - 0.05) / 2, zp + dp + tr * (i + 1));
      }
      for (const s2 of [-1, 1]) {
        const x = s2 * (w / 2);
        for (const zz of [zp + 0.1, zp + dp / 2, zp + dp]) tube(gL, V(x, ht, zz), V(x, ht + 0.95, zz), 0.025, m.st);
        tube(gL, V(x, ht + 0.95, zp + 0.1), V(x, ht + 0.95, zp + dp), 0.025, m.st);
        tube(gL, V(x, ht + 0.95, zp + dp), V(s2 * (w / 2 - 0.6), ht + 0.95, zp + dp), 0.025, m.st);
        const xs = s2 * (w / 2 - 0.6);
        tube(gL, V(xs, ht + 0.95, zp + dp), V(xs, rr + 0.95, zp + dp + tr * (n - 1)), 0.025, m.st);
        tube(gL, V(xs, rr, zp + dp + tr * (n - 1)), V(xs, rr + 0.95, zp + dp + tr * (n - 1)), 0.025, m.st);
      }
    }
    // ---- dietro (lato guida, verso la giostra): finestra grande quanto il lato con la serranda ----
    /* (foto 64) angolo di guida (dietro a sinistra): il vetro arriva fino all'angolo (solo un ferretto) e sopra le
       finestre, al posto della parte bianca, sale un vetro in diagonale fino al vetro del tetto */
    const CX1 = 0, // il vetro del tetto e la diagonale arrivano a meta' del vetro di guida
      CZ1 = -hz + 1.15,
      DI = 0.4, // quanto rientra la diagonale
      ydb = y0 + 2.1; // (foto 69) la diagonale parte subito sopra il vetro: niente bianco in mezzo
    const bw = [-hx, hx - 0.1, y0 + 0.85, y0 + 2.1];
    wallHole(g, "z", -hz + t / 2, -hx, CX1, y0, ydb, t, wall, [-hx, CX1, bw[2], bw[3]]);
    wallHole(g, "z", -hz + t / 2, CX1, hx, y0, yt, t, wall, [CX1, bw[1], bw[2], bw[3]]);
    box(g, bw[1] - bw[0], bw[3] - bw[2], 0.02, glass, (bw[0] + bw[1]) / 2, (bw[2] + bw[3]) / 2, -hz + 0.02);
    serranda("z", -hz, -1, bw[0], bw[1], bw[3], 0.2);
    // ---- sinistra (opposta alla porta): meta' muro e sopra il vetro, con la serranda ----
    const lw = [-hz + t, hz - 0.1, y0 + 1.1, y0 + 2.1];
    wallHole(g, "x", -hx + t / 2, -hz + t, CZ1, y0, ydb, t, wall, [-hz + t, CZ1, lw[2], lw[3]]);
    wallHole(g, "x", -hx + t / 2, CZ1, hz - t, y0, yt, t, wall, [CZ1, lw[1], lw[2], lw[3]]);
    box(g, 0.02, lw[3] - lw[2], lw[1] - lw[0] + 0.05, glass, -hx + 0.02, (lw[2] + lw[3]) / 2, (lw[0] + lw[1] - 0.05) / 2);
    serranda("x", -hx, -1, lw[0], lw[1], lw[3]);
    box(g, 0.07, ydb - bw[2], 0.07, roofM, -hx + 0.03, (bw[2] + ydb) / 2, -hz + 0.03); // pezzetto bianco dell'angolo (struttura)
    {
      // vetro in diagonale: due falde che si incontrano sullo spigolo dell'angolo, dal cassonetto al vetro del tetto
      const gD = glass.clone();
      gD.side = THREE.DoubleSide;
      const e = t / 2,
        A = [CX1, ydb, -hz + e], B = [-hx + e, ydb, -hz + e], C = [-hx + e, ydb, CZ1],
        A2 = [CX1, yt, -hz + DI], B2 = [-hx + DI, yt, -hz + DI], C2 = [-hx + DI, yt, CZ1];
      const tri = (pts, mat) => {
        const ge = new THREE.BufferGeometry();
        ge.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
        ge.computeVertexNormals();
        const o = new THREE.Mesh(ge, mat);
        g.add(o);
        return o;
      };
      tri([A, B, B2, A, B2, A2, B, C, C2, B, C2, B2], gD);
      // fianchi a triangolo (bianchi) dove la diagonale finisce contro il muro
      const wD = roofM.clone();
      wD.side = THREE.DoubleSide;
      tri([A, A2, [CX1, yt, -hz + e], C, C2, [-hx + e, yt, CZ1]], wD);
      // ferri: sotto, sullo spigolo e sopra
      const fr = (a, b) => sq(g, V(...a), V(...b), 0.035, m.st);
      fr(A, B);
      fr(B, C);
      fr(B, B2);
      fr(A2, B2);
      fr(B2, C2);
      fr(A, A2);
      fr(C, C2);
    }
    // ---- destra: la porta per entrare, con la scalinata ----
    const dw = [-0.95, -0.05, y0, y0 + 2.05];
    wallHole(g, "x", hx - t / 2, -hz + t, hz - t, y0, yt, t, wall, dw);
    {
      // telaio e porta (chiusa) con la maniglia e il vetrino
      for (const z of [dw[0] - 0.03, dw[1] + 0.03]) box(g, 0.1, 2.1, 0.06, ferro, hx + 0.01, y0 + 1.05, z);
      box(g, 0.1, 0.06, dw[1] - dw[0] + 0.12, ferro, hx + 0.01, y0 + 2.08, (dw[0] + dw[1]) / 2);
      const door = new THREE.Group();
      door.position.set(hx - t / 2 + 0.02, y0, dw[0]);
      door.rotation.y = 0;
      g.add(door);
      door.visible = !gm; // nel gioco la porta e' quella della cassa (si apre)
      const dm = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.4, metalness: 0.5 });
      box(door, 0.05, 2.03, 0.88, dm, 0, 1.02, 0.45);
      box(door, 0.055, 0.55, 0.5, glass, 0, 1.5, 0.45);
      box(door, 0.08, 0.04, 0.16, m.dk, 0.06, 1.0, 0.76);
      box(door, 0.06, 0.12, 0.05, m.dk, 0.05, 0.9, 0.8);
      const n = viaggio ? 0 : 5,
        rr = y0 / (n + 1),
        tr = 0.28,
        zc = (dw[0] + dw[1]) / 2;
      if (!viaggio) box(gL, 0.9, 0.08, 1.1, m.plate, hx + 0.45, y0 - 0.04, zc);
      for (let i = 0; i < n; i++) box(gL, tr + 0.02, 0.05, 1.0, m.plate, hx + 0.9 + tr * (i + 0.5), y0 - rr * (i + 1) - 0.025, zc);
      if (!viaggio) for (const s2 of [-1, 1]) {
        const zz = zc + s2 * 0.55;
        sq(gL, V(hx + 0.9, y0 - 0.05, zz), V(hx + 0.9 + tr * n, 0.02, zz), 0.06, m.st);
        tube(gL, V(hx + 0.05, y0 + 0.95, zz), V(hx + 0.9, y0 + 0.95, zz), 0.025, m.st);
        tube(gL, V(hx + 0.9, y0 + 0.95, zz), V(hx + 0.9 + tr * n, 0.95, zz), 0.025, m.st);
        tube(gL, V(hx + 0.9, y0, zz), V(hx + 0.9, y0 + 0.95, zz), 0.025, m.st);
        tube(gL, V(hx + 0.9 + tr * n, 0, zz), V(hx + 0.9 + tr * n, 0.95, zz), 0.025, m.st);
      }
    }
    // ---- tetto con finestra ----
    {
      // vetro sul tetto solo nell'angolo di guida (quadro comandi): dall'angolo fino a meta' del vetro verso la giostra
      const yr = yt + 0.05,
        RX = (SX + 0.2) / 2,
        RZ2 = hz + 0.1,
        x0 = -hx + DI,
        x1 = CX1,
        z0 = -hz + DI,
        z1 = CZ1;
      const slab = (xa, xb, za, zb) => box(g, xb - xa, 0.1, zb - za, roofM, (xa + xb) / 2, yr, (za + zb) / 2);
      // nell'angolo di guida il tetto non c'e': diagonale tutto attorno e in mezzo il vetro
      slab(x1, RX, -RZ2, RZ2);
      slab(-RX, x1, z1, RZ2);
      box(g, x1 - x0, 0.03, z1 - z0, glass, (x0 + x1) / 2, yr + 0.02, (z0 + z1) / 2);
      for (const z of [z0, z1]) box(g, x1 - x0 + 0.1, 0.1, 0.06, m.st, (x0 + x1) / 2, yr + 0.06, z);
      for (const x of [x0, x1]) box(g, 0.06, 0.1, z1 - z0 + 0.1, m.st, x, yr + 0.06, (z0 + z1) / 2);
      box(g, 0.06, 0.08, z1 - z0, m.st, (x0 + x1) / 2, yr + 0.05, (z0 + z1) / 2); // ferro in mezzo
      // bordi arancioni (dove c'e' la diagonale finiscono contro di lei)
      box(g, SX + 0.22, 0.14, 0.04, m.or, 0, yr, hz + 0.11);
      box(g, 0.04, 0.14, SZ + 0.22, m.or, hx + 0.11, yr, 0);
      box(g, RX + 0.11 - x1, 0.14, 0.04, m.or, (RX + 0.11 + x1) / 2, yr, -(hz + 0.11));
      box(g, 0.04, 0.14, RZ2 + 0.01 - z1, m.or, -(hx + 0.11), yr, (RZ2 + 0.01 + z1) / 2);
      box(g, 0.04, 0.14, z1 + hz + 0.11, m.or, x1, yr, (z1 - hz - 0.11) / 2);
      box(g, x1 + hx + 0.11, 0.14, 0.04, m.or, (x1 - hx - 0.11) / 2, yr, z1);
    }
    box(g, SX - 2 * t, 0.02, SZ - 2 * t, new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.8 }), 0, y0 + 0.01, 0);
    // luce interna
    {
      if (!viaggio && !gm) {
        const L = new THREE.PointLight(0xfff2dd, 6, 6, 1.5);
        L.position.set(0, yt - 0.3, 0);
        g.add(L);
      }
      box(g, 0.8, 0.04, 0.15, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1 }), 0, yt - 0.03, 0);
    }
    // ---- bancone dietro (verso la giostra) col quadro comandi Fabbri ----
    {
      const bz0 = -hz + t,
        bd = 0.6,
        bh = 0.72;
      box(g, SX - 2 * t, bh, bd, new THREE.MeshStandardMaterial({ color: 0xd9d8d4, roughness: 0.5 }), 0, y0 + bh / 2, bz0 + bd / 2);
      box(g, SX - 2 * t, 0.04, bd + 0.03, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.85 }), 0, y0 + bh + 0.02, bz0 + bd / 2);
      if (gm) return g; // nel gioco quadro, console, sedie e divanetto sono quelli della cassa
      const qc = quadroComandi(g);
      qc.position.set(-1.37, y0 + bh + 0.04, bz0 + 0.3); // nell'angolo del bancone
      // monitor del programma FunLED, sul bancone a destra del quadro, girato verso il manovratore
      {
        const mo = new THREE.Group();
        mo.position.set(0.05, y0 + bh + 0.04, bz0 + 0.22);
        mo.rotation.y = -0.35;
        g.add(mo);
        const nero = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.4 });
        box(mo, 0.24, 0.015, 0.16, nero, 0, 0.008, 0);
        box(mo, 0.04, 0.2, 0.03, nero, 0, 0.11, -0.03);
        const sc = new THREE.Group();
        sc.position.set(0, 0.36, -0.01);
        sc.rotation.x = -0.1;
        mo.add(sc);
        box(sc, 0.62, 0.38, 0.035, nero, 0, 0, -0.02);
        const tx = canvasTex(620, 360, (q, w, h) => {
          q.fillStyle = "#0b1020";
          q.fillRect(0, 0, w, h);
          q.fillStyle = "#16224a";
          q.fillRect(0, 0, w, 44);
          q.fillStyle = "#fff";
          q.font = "bold 28px Arial";
          q.fillText("FunLED", 14, 32);
          q.font = "18px Arial";
          q.fillText("Programma luci FRYSBEE", 140, 30);
          q.fillStyle = "#38e05a";
          q.fillText("● ON", 540, 30);
          const P = ["01 Arcobaleno", "02 Rincorsa", "03 Lampeggio", "04 Onda blu", "05 Musica", "06 Bianco fisso"];
          P.forEach((t, i) => {
            q.fillStyle = i == 4 ? "#f2a900" : "#1d2a55";
            q.fillRect(14, 58 + i * 48, 220, 40);
            q.fillStyle = i == 4 ? "#000" : "#dfe6ff";
            q.font = "bold 18px Arial";
            q.fillText(t, 26, 84 + i * 48);
          });
          // anteprima: il piatto con le lampadine e le aste
          const cx = 430, cy = 175;
          q.strokeStyle = "#3a4a80";
          q.lineWidth = 2;
          q.beginPath();
          q.arc(cx, cy, 105, 0, Math.PI * 2);
          q.stroke();
          const col = ["#ff2a2a", "#ffa000", "#ffe600", "#2bdc3a", "#1fb6ff", "#7a3cff"];
          for (let i = 0; i < 48; i++) {
            const a = (i / 48) * Math.PI * 2;
            q.fillStyle = col[Math.floor(i / 8) % 6];
            q.beginPath();
            q.arc(cx + Math.cos(a) * 105, cy + Math.sin(a) * 105, 5, 0, Math.PI * 2);
            q.fill();
          }
          for (let k = 0; k < 6; k++) {
            q.fillStyle = col[k];
            q.fillRect(cx - 80 + k * 28, cy - 12, 18, 24);
          }
          q.fillStyle = "#dfe6ff";
          q.font = "16px Arial";
          q.fillText("Velocita'", 262, 318);
          q.fillText("Luminosita'", 432, 318);
          q.fillStyle = "#2a3666";
          q.fillRect(262, 326, 150, 10);
          q.fillRect(432, 326, 150, 10);
          q.fillStyle = "#f2a900";
          q.fillRect(262, 326, 95, 10);
          q.fillRect(432, 326, 130, 10);
        });
        plane(sc, 0.58, 0.34, texMat(tx, { emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.9 }), 0, 0, 0.0);
      }
    }
    // sedia del manovratore
    {
      const ch = new THREE.Group();
      ch.position.set(-0.85, y0, -hz + 1.15);
      g.add(ch);
      cyl(ch, 0.025, 0.025, 0.5, m.dk, 0, 0.25, 0, 8);
      cyl(ch, 0.22, 0.22, 0.06, m.dk, 0, 0.53, 0, 18);
      box(ch, 0.42, 0.45, 0.05, m.dk, 0, 0.8, 0.2);
    }
    // sgabello della biglietteria, al banco davanti
    {
      const sg = new THREE.Group();
      sg.position.set(-0.85, y0, hz - 0.75);
      g.add(sg);
      for (const a of [0, 1, 2, 3]) {
        const an = (a * Math.PI) / 2 + Math.PI / 4;
        tube(sg, V(Math.cos(an) * 0.2, 0, Math.sin(an) * 0.2), V(Math.cos(an) * 0.08, 0.68, Math.sin(an) * 0.08), 0.015, m.st);
      }
      cyl(sg, 0.19, 0.19, 0.08, new THREE.MeshStandardMaterial({ color: 0xb0161a, roughness: 0.5 }), 0, 0.72, 0, 20);
      const rg = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), m.st);
      rg.rotation.x = Math.PI / 2;
      rg.position.y = 0.3;
      sg.add(rg);
    }
    // divanetto lungo la parete sinistra, sotto la finestra (non intralcia banco, bancone e porta)
    {
      const dv = new THREE.Group();
      dv.position.set(-hx + t + 0.33, y0, 0.05);
      g.add(dv);
      const pelle = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.45 });
      box(dv, 0.6, 0.22, 1.1, m.dk, 0, 0.11, 0);
      box(dv, 0.56, 0.16, 1.06, pelle, 0.02, 0.3, 0);
      box(dv, 0.16, 0.5, 1.1, pelle, -0.22, 0.55, 0);
      for (const s of [-1, 1]) box(dv, 0.6, 0.42, 0.12, pelle, 0, 0.32, s * 0.6);
    }
    return g;
  }
  /* serpentina (foto 58): ENTRATA in verde = inizia dalla pedana bassa (gradini all'inizio), pedana verso destra,
     scalinata fino al piatto e pianerottolo affacciato a un'entrata del piatto (13 cm dal bordo);
     USCITA in rosa = dal pianerottolo giu' a sinistra dietro la pedana bassa, poi fuori verso il pubblico.
     Sotto scalinate e pianerottolo il vuoto e' coperto con la scritta FRYSBEE */
  function serpentina(p) {
    /* foto 59 (vista dall'alto): ENTRATA (rosso) dall'inizio a destra della pedana davanti, la si percorre verso
       sinistra, si gira sulla pedana di mezzo verso il centro e si sale la corsia sinistra della scalinata al piatto;
       USCITA (verde) giu' dalla corsia destra della scalinata, la pedana di mezzo verso destra fino DIETRO LA CASSA.
       Pedane, corsie e scalinata larghe 1,5 m (due persone vicine). Pianerottolo affacciato a un'entrata del piatto. */
    const g = new THREE.Group();
    p.add(g);
    const Yd = FRY.PIV.y - FRY.ARM - 0.12,
      ZL0 = FRY.DISC_R + 0.22,
      ZL1 = ZL0 + 1.0,
      YP = 0.45,
      WL = 1.5,
      nR = Math.ceil((Yd - YP) / 0.175),
      rr = (Yd - YP) / nR,
      tr = 0.28,
      zS1 = ZL1 + (nR - 1) * tr,
      zB0 = zS1,
      zB1 = zB0 + WL,
      zC0 = zB1,
      zC1 = zC0 + WL,
      xL = -9.0,
      xCe = 7.0,
      xBe = 14.0,
      xE0 = xCe - WL,
      galv = m.st,
      green = new THREE.MeshStandardMaterial({ color: 0x2fae4a, roughness: 0.6 }),
      pink = new THREE.MeshStandardMaterial({ color: 0xe0559a, roughness: 0.6 });
    const deck = (x0, x1, z0, z1, y) => {
      box(g, x1 - x0, 0.08, z1 - z0, m.plate, (x0 + x1) / 2, y - 0.04, (z0 + z1) / 2);
      for (let x = x0 + 0.1; x <= x1 - 0.09; x += Math.max(0.5, Math.min(1.6, x1 - x0 - 0.2)))
        for (const z of [z0 + 0.1, z1 - 0.1]) {
          box(g, 0.08, y - 0.08, 0.08, m.dk, x, (y - 0.08) / 2, z);
          cugno(x, z);
        }
      for (const z of [z0, z1]) box(g, x1 - x0, Math.min(0.2, y - 0.05), 0.03, m.or, (x0 + x1) / 2, y - 0.14, z);
    };
    const rail = (a, b, h = 1.0) => {
      const L = a.distanceTo(b),
        k = Math.max(1, Math.round(L / 1.4));
      for (let i = 0; i <= k; i++) {
        const q = a.clone().lerp(b, i / k);
        tube(g, q, q.clone().setY(q.y + h), 0.025, galv);
      }
      for (const hh of [h * 0.5, h]) tube(g, a.clone().setY(a.y + hh), b.clone().setY(b.y + hh), 0.022, galv);
    };
    // piedi delle pedane cugnati coi legni (niente telo: i cugni si vedono)
    const cugno = (x, z) => {
      box(g, 0.3, 0.06, 0.3, m.wood, x, 0.03, z);
      box(g, 0.2, 0.05, 0.2, m.wood, x, 0.085, z);
    };
    // pianerottolo davanti all'entrata del piatto
    deck(-WL, WL, ZL0, ZL1, Yd);
    box(g, 2 * WL, 0.06, 0.06, m.ye, 0, Yd + 0.003, ZL0 + 0.03);
    for (const s of [-1, 1]) {
      rail(V(s * WL, Yd, ZL0), V(s * WL, Yd, ZL1));
    }
    // scalinata al piatto: corsia sinistra in salita (entrata), corsia destra in discesa (uscita)
    for (const [x0, x1, mat] of [[-WL, 0, green], [0, WL, pink]])
      for (let i = 0; i < nR - 1; i++) {
        const y = YP + rr * (i + 1),
          zc = zS1 - tr * (i + 0.5);
        box(g, x1 - x0, 0.05, tr + 0.02, m.plate, (x0 + x1) / 2, y - 0.025, zc);
        box(g, x1 - x0 - 0.04, 0.03, 0.06, mat, (x0 + x1) / 2, y + 0.003, zc + tr / 2 - 0.05);
        box(g, x1 - x0, rr, 0.04, m.dk, (x0 + x1) / 2, y - rr / 2, zc + tr / 2);
      }
    for (const x of [-WL, 0, WL]) {
      sq(g, V(x, YP - 0.1, zS1), V(x, Yd - 0.1, ZL1), 0.08, m.or);
      rail(V(x, YP, zS1), V(x, Yd, ZL1));
      for (const t of [0.35, 0.7]) {
        const zz = zS1 + (ZL1 - zS1) * t,
          yy = YP + (Yd - YP) * t - 0.15;
        box(g, 0.08, yy, 0.08, m.dk, x, yy / 2, zz);
        cugno(x, zz);
      }
    }
    // pedana di mezzo (entrata a sinistra, uscita a destra fino dietro la cassa) e pedana davanti (entrata)
    deck(xL, xBe, zB0, zB1, YP);
    deck(xL, xCe, zC0, zC1, YP);
    rail(V(xL, YP, zB0), V(-WL, YP, zB0));
    rail(V(WL, YP, zB0), V(xBe, YP, zB0));
    rail(V(0, YP, zB0), V(0, YP, zB1)); // divide entrata e uscita al piede della scala
    rail(V(xL + WL, YP, zB1), V(xBe, YP, zB1)); // fra la pedana di mezzo e quella davanti (si gira a sinistra)
    rail(V(xL, YP, zB0), V(xL, YP, zC1));
    rail(V(xL, YP, zC1), V(xE0, YP, zC1));
    rail(V(xCe, YP, zC0), V(xCe, YP, zC1));
    // entrata: gradini all'inizio a destra della pedana davanti
    for (let i = 0; i < 3; i++) box(g, WL, 0.05, 0.3, m.plate, xE0 + WL / 2, YP - (YP / 3) * (i + 1) + YP / 3 - 0.025, zC1 + 0.3 * (i + 0.5));
    box(g, WL - 0.04, 0.03, 0.06, green, xE0 + WL / 2, YP + 0.003, zC1 - 0.05);
    for (const x of [xE0, xCe]) rail(V(x, YP, zC1), V(x, 0.05, zC1 + 0.9));
    // uscita: gradini in fondo alla pedana di mezzo, dietro la cassa
    for (let i = 0; i < 3; i++) box(g, 0.3, 0.05, WL, m.plate, xBe + 0.3 * (i + 0.5), YP - (YP / 3) * (i + 1) + YP / 3 - 0.025, (zB0 + zB1) / 2);
    box(g, 0.06, 0.03, WL - 0.04, pink, xBe - 0.05, YP + 0.003, (zB0 + zB1) / 2);
    for (const z of [zB0, zB1]) rail(V(xBe, YP, z), V(xBe + 0.9, 0.05, z));
    const sign = (txt, col, x, z) => {
      const tx = canvasTex(512, 160, (q) => {
        q.fillStyle = col;
        q.fillRect(0, 0, 512, 160);
        q.fillStyle = "#fff";
        q.font = "bold 96px Arial";
        q.textAlign = "center";
        q.fillText(txt, 256, 118);
      });
      tube(g, V(x, 0, z), V(x, 2.3, z), 0.035, galv);
      plane(g, 1.0, 0.32, texMat(tx, { side: THREE.DoubleSide }), x, 2.1, z + 0.05);
    };
    sign("ENTRATA", "#2fae4a", xCe + 0.35, zC1 + 1.1);
    sign("USCITA", "#d0408a", xBe + 1.35, zB0 - 0.1);
    // (l'operaio fisso del modellino e' tolto: sul pianerottolo c'e' l'operaio vero che si muove, fr_crowd.js)
    F.serp = { Yd, ZL0, ZL1, zB0, zB1, zC0, zC1, xL, xCe, xBe, YP };
    return g;
  }
  /* fari (foto 58, in nero): agganciati alla pedana d'entrata (anche quello vicino all'uscita); per ogni asta
     2 fari LED e 1 faro FunLED, senza staffe */
  function fari(p) {
    const g = new THREE.Group();
    p.add(g);
    const blk = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.45, metalness: 0.5 });
    const led = F.ledM;
    F.poleList.length = 0;
    // pannelli a led come al Crazy Dance (stessa grafica)
    const ledPanel = (cols, rows, w, h) =>
      canvasTex(w, h, (q) => {
        q.fillStyle = "#6d6f72";
        q.fillRect(0, 0, w, h);
        const a = w / cols,
          b = h / rows;
        for (let y = 0; y < rows; y++)
          for (let x = 0; x < cols; x++) {
            const gr = q.createRadialGradient(x * a + a / 2, y * b + b / 2, 1, x * a + a / 2, y * b + b / 2, a * 0.46);
            gr.addColorStop(0, "#fff");
            gr.addColorStop(0.55, "#f2f2f2");
            gr.addColorStop(0.8, "#9a9ca0");
            gr.addColorStop(1, "#77797c");
            q.fillStyle = gr;
            q.fillRect(x * a, y * b, a, b);
          }
      });
    if (!led.map) {
      led.map = ledPanel(8, 6, 128, 96);
      led.needsUpdate = true;
    }
    const funTex = F._funTex || (F._funTex = ledPanel(8, 12, 256, 340));
    const { zC1, zB1, xBe } = F.serp,
      YP = 0.45,
      HP = 4.0;
    // [x, z, faccia della pedana a cui si aggancia (normale)]
    const pos = [
      [-8.3, zC1 + 0.09, V(0, 0, 1)],
      [-5.0, zC1 + 0.09, V(0, 0, 1)],
      [-1.7, zC1 + 0.09, V(0, 0, 1)],
      [1.6, zC1 + 0.09, V(0, 0, 1)],
      [4.8, zC1 + 0.09, V(0, 0, 1)],
    ]; // 5 aste (quella all'uscita non c'e' piu')
    for (const [x, z, nrm] of pos) {
      const a = new THREE.Group();
      a.position.set(x, 0, z);
      g.add(a);
      cyl(a, 0.05, 0.05, HP - 0.15, blk, 0, 0.15 + (HP - 0.15) / 2, 0, 12); // asta
      // aggancio alla pedana: due collari con piastra sul bordo
      for (const y of [0.18, YP - 0.08]) {
        cyl(a, 0.07, 0.07, 0.08, blk, 0, y, 0, 12);
        box(a, 0.06 + Math.abs(nrm.x) * 0.1, 0.07, 0.06 + Math.abs(nrm.z) * 0.1, blk, -nrm.x * 0.07, y, -nrm.z * 0.07);
      }
      // 2 fari LED su traversino, rivolti verso la giostra
      const cr = new THREE.Group();
      cr.position.y = HP - 0.1;
      cr.rotation.y = nrm.x ? Math.PI / 2 : 0;
      a.add(cr);
      box(cr, 1.0, 0.06, 0.06, blk, 0, 0, 0);
      for (const s of [-1, 1]) {
        const f = new THREE.Group();
        f.position.set(s * 0.42, 0, 0);
        f.rotation.x = 0.45;
        cr.add(f);
        box(f, 0.05, 0.2, 0.05, blk, 0, 0.1, 0);
        box(f, 0.4, 0.28, 0.06, blk, 0, 0.27, -0.02);
        for (let i = 0; i < 8; i++) box(f, 0.01, 0.24, 0.05, blk, -0.17 + i * 0.048, 0.27, 0.03); // alette dietro
        plane(f, 0.35, 0.23, led, 0, 0.27, -0.052, Math.PI);
      }
      /* faro FunLED in cima, come al Crazy Dance (Fun-Led Floodlight 96): verticale, 8x12 led, dissipatori sopra e
         sotto, staffa a U, inclinato verso la giostra (la faccia guarda -z) */
      const fun = new THREE.MeshBasicMaterial({ map: funTex, color: 0x101010, toneMapped: false }); // faro FunLED di quest'asta
      cyl(a, 0.04, 0.04, 0.55, blk, 0, HP + 0.22, 0, 12); // codolo sopra la traversa
      const fo = new THREE.Group();
      fo.position.set(0, HP + 0.78, -0.07);
      fo.rotation.y = Math.PI + (nrm.x ? Math.PI / 2 : 0);
      a.add(fo);
      const hd = new THREE.Group();
      hd.rotation.x = 0.46; // inclinato verso la giostra
      fo.add(hd);
      box(hd, 0.4, 0.5, 0.1, blk, 0, 0, 0);
      for (const sy of [-1, 1]) {
        box(hd, 0.38, 0.13, 0.03, blk, 0, sy * 0.315, -0.03);
        for (let k = 0; k < 22; k++) box(hd, 0.006, 0.13, 0.1, blk, -0.185 + k * 0.01762, sy * 0.315, 0);
      }
      for (const sx of [-1, 1]) {
        box(hd, 0.012, 0.34, 0.045, blk, sx * 0.225, -0.16, -0.01);
        const pv = cyl(hd, 0.035, 0.035, 0.03, blk, sx * 0.215, 0, -0.01, 16);
        pv.rotation.z = Math.PI / 2;
        const pn = cyl(hd, 0.016, 0.016, 0.02, m.st, sx * 0.237, 0, -0.01, 6);
        pn.rotation.z = Math.PI / 2;
      }
      box(hd, 0.46, 0.012, 0.05, blk, 0, -0.33, -0.01);
      box(hd, 0.345, 0.455, 0.006, blk, 0, 0, 0.049); // cornice
      plane(hd, 0.335, 0.445, fun, 0, 0, 0.0535);
      F.poleList.push({ p: V(x, HP + 0.78, z - 0.15), lm: fun, c: new THREE.Color() });
    }
    return g;
  }

  /* scritta FRYSBEE (foto 7): lettere gialle su telaio, 3 pezzi incernierati; chiusa = 3 pezzi ripiegati a pacco */
  const signTex = (() => {
    const c = document.createElement("canvas");
    c.width = 2048;
    c.height = 384;
    const x = c.getContext("2d");
    x.font = "bold 330px Arial Black, Arial, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineWidth = 22;
    x.strokeStyle = "#8a4a08";
    x.fillStyle = "#f4c21c";
    x.strokeText("FRYSBEE", 1024, 200);
    x.fillText("FRYSBEE", 1024, 200);
    // lampadine sulle lettere
    const d = x.getImageData(0, 0, 2048, 384).data;
    x.fillStyle = "#fff6c8";
    for (let yy = 30; yy < 370; yy += 34)
      for (let xx = 20; xx < 2030; xx += 34) {
        const i = (yy * 2048 + xx) * 4;
        if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 150) {
          x.beginPath();
          x.arc(xx, yy, 8, 0, Math.PI * 2);
          x.fill();
        }
      }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  function frysSign(chiusa, piega = false) {
    const g = new THREE.Group();
    const W = 1.45,
      H = 0.8;
    for (let i = 0; i < 3; i++) {
      const tx = signTex.clone();
      tx.needsUpdate = true;
      tx.repeat.set(1 / 3, 1);
      tx.offset.set(i / 3, 0);
      const mt = new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.3, side: THREE.FrontSide, roughness: 0.6, emissive: 0x3a2a00 });
      const pg = new THREE.Group();
      // telaio del pezzo: traversi e montanti
      for (const y of [0.04, H - 0.04]) box(pg, W, 0.06, 0.06, m.st, 0, y, 0);
      for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) box(pg, 0.06, H, 0.06, m.st, x, H / 2, 0);
      for (const z of [-0.04, 0.04]) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mt);
        pl.position.set(0, H / 2, z);
        if (z < 0) pl.rotation.y = Math.PI;
        pg.add(pl);
      }
      if (!chiusa) pg.position.x = (i - 1) * (W + 0.04);
      else pg.position.z = (i - 1) * 0.14;
      // un lato non aperto (quello verso il rimorchio, mentre si tira su): ripiegato dietro il pezzo di mezzo
      if (!chiusa && piega && i === 2) {
        pg.position.set(0, 0, -0.12);
        pg.rotation.y = Math.PI;
      }
      g.add(pg);
    }
    if (!chiusa) for (const x of [-W / 2 - 0.02, W / 2 + 0.02]) for (const y of [0.15, H - 0.15]) {
      const hp = cyl(g, 0.035, 0.035, 0.16, m.st, x, y, 0, 8);
    }
    return g;
  }

  /* ---------- braccio centrale (pendolo) ---------- */
  function pendulum(p, full) {
    const g = new THREE.Group();
    p.add(g);
    const L = FRY.ARM;
    // mozzo ottagonale sull'asse, largo quanto il braccio (foto 51)
    {
      const sh = new THREE.Shape();
      for (let i = 0; i <= 8; i++) {
        const an = Math.PI / 8 + (i / 8) * Math.PI * 2;
        const x = Math.cos(an) * 0.52,
          y = Math.sin(an) * 0.52;
        i ? sh.lineTo(x, y) : sh.moveTo(x, y);
      }
      const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.86, bevelEnabled: false }), m.bl);
      o.position.z = -0.43;
      g.add(o);
      // cappelli ottagonali bullonati sulle due testate del mozzo (si vedono di lato)
      for (const sx of [-1, 1]) {
        box(g, 0.06, 0.62, 0.7, m.bl2, sx * 0.5, -0.12, 0);
        const B = [];
        for (const yy of [-0.36, 0.12]) for (const zz of [-0.26, 0, 0.26]) B.push({ x: sx * 0.54, y: yy, z: zz, q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2) });
        bolts(g, B);
      }
    }
    // piattaforma di servizio attorno al braccio sotto la testa (foto 22)
    if (full) {
      const py = -2.6;
      box(g, 2.4, 0.06, 1.2, m.plate, 0, py, 0);
      for (const sx of [-1, 1]) seg(g, V(0, py - 0.05, 0), V(sx * 1.2, py - 0.05, 0), 0.12, 0.16, m.bl, V(0, 1, 0));
      for (const sx of [-1, 1]) seg(g, V(0, py - 1.1, 0), V(sx * 1.1, py - 0.1, 0), 0.08, 0.08, m.bl, V(0, 0, 1));
      for (const [a, b] of [
        [V(-1.2, 0, -0.75), V(1.2, 0, -0.75)],
        [V(-1.2, 0, 0.75), V(1.2, 0, 0.75)],
        [V(-1.2, 0, -0.75), V(-1.2, 0, 0.75)],
        [V(1.2, 0, -0.75), V(1.2, 0, 0.75)],
      ]) {
        for (const h of [0.55, 1.05]) tube(g, a.clone().setY(py + h), b.clone().setY(py + h), 0.025, m.st);
        box(g, Math.abs(b.x - a.x) + 0.02, 0.14, Math.abs(b.z - a.z) + 0.02, m.ye, (a.x + b.x) / 2, py + 0.1, (a.z + b.z) / 2);
      }
      for (const x of [-1.2, 0, 1.5]) for (const z of [-0.75, 0.75]) tube(g, V(x, py, z), V(x, py + 1.05, z), 0.03, m.st);
    }
    // braccio: cassone rastremato (alto blu, poi arancio, fondo giallo) con LED a frecce sulle due facce
    const arm = frame(g, V(0, -0.35, 0), V(0, -L + 1.55, 0), V(0, 0, 1));
    const AL = arm.userData.L,
      topW = 1.0,
      botW = 1.0,
      AD = 0.86,
      nseg = 6;
    for (let i = 0; i < nseg; i++) {
      const w = topW + (botW - topW) * ((i + 0.5) / nseg);
      sbeam(arm, (i / nseg) * AL, ((i + 1) / nseg) * AL, w, AD, i < 2 ? m.bl : i == nseg - 1 ? m.ye : m.or);
    }
    flange(arm, AL * (2 / nseg), topW - 0.08, AD, m.or2);
    // luci solo sul lato pubblico, da sotto la piattaforma di servizio fino in fondo
    chevrons(arm, AD / 2 + 0.03, 2.55, AL - 0.3, 0.9, ["b", "b", "y", "w", "y", "o", "o", "w"]);
    for (const t of [0.34, 0.68]) sbeam(arm, AL * t, AL * t + 0.22, 1.02, AD + 0.02, m.wh);
    {
      const x = 0.66;
      sbeam(arm, 0.3, AL - 0.3, 0.04, 0.04, m.st, x, 0.2);
      sbeam(arm, 0.3, AL - 0.3, 0.04, 0.04, m.st, x, -0.2);
      for (let z = 0.5; z < AL - 0.4; z += 0.33) box(arm, 0.03, 0.42, 0.03, m.st, x, 0, z);
      for (let z = 0.4; z < AL; z += 1.8) box(arm, 0.16, 0.08, 0.08, m.st, x - 0.08, 0.2, z);
    }
    // flangia bullonata in fondo verso il cono del disco
    flange(arm, AL, botW, AD, m.ye);
    const dk = disc(g, full);
    dk.position.y = -L;
    g.userData.disc = dk;
    return g;
  }

  // direzione verso terra nel piano della sezione del braccio e distanza della forcella dall'asse
  const clev = (fr, W = 0.86, H = 0.66) => {
    const d = V(0, -1, 0).applyQuaternion(fr.quaternion.clone().invert());
    d.z = 0;
    d.normalize();
    return { d, r: Math.abs(d.x) * (W / 2) + Math.abs(d.y) * (H / 2) + 0.22 };
  };
  const PIST_D = 3.0; // attacco del pistone sul braccio: 2,2 m sopra il perno
  // punto sotto il braccio (lato forcelle) alla distanza zl dalla testa, in coordinate del mondo
  const legPt = (lg, zl) => {
    const { d, r } = clev(lg);
    lg.updateMatrixWorld(true);
    return lg.localToWorld(d.clone().multiplyScalar(r - 0.02).setZ(zl));
  };
  /* ---------- braccio laterale (gamba) ---------- */
  function leg(p, a, b, out, opt = {}) {
    const g = frame(p, a, b, out);
    const L = g.userData.L;
    const HG = opt.hinge ?? FRY.HINGE;
    const main = L * HG + 0.55;
    const W = 0.86,
      H = 0.66;
    const T0 = opt.top ?? 0.12;
    sbeam(g, T0, main * 0.5, W, H, m.or);
    sbeam(g, main * 0.5, main, W - 0.04, H - 0.03, m.or);
    flange(g, T0, W, H, m.or2);
    flange(g, main * 0.5, W - 0.02, H - 0.02, m.or2);
    sbeam(g, main * 0.62, main * 0.9, W + 0.012, H + 0.012, m.ye);
    for (const t of [0.36, 0.6, 0.92]) sbeam(g, main * t, main * t + 0.28, W + 0.016, H + 0.016, m.wh);
    if (opt.lights !== false) chevrons(g, H / 2 + 0.035, T0 + 0.38, main - 0.35, W - 0.1, ["o", "o", "w", "y", "y", "w", "o", "b"]); // fino all'attacco col braccetto dello stabilizzatore
    if (opt.ladder) {
      // la scala sta sul lato del braccio che guarda in alto (ci si sale sopra)
      const up = V(0, 1, 0).applyQuaternion(g.quaternion.clone().invert());
      if (Math.abs(up.x) >= Math.abs(up.y)) {
        const sx = Math.sign(up.x) || 1,
          x = sx * (W / 2 + 0.2);
        sbeam(g, T0 + 0.28, main - 0.2, 0.045, 0.045, m.st, x, 0.21);
        sbeam(g, T0 + 0.28, main - 0.2, 0.045, 0.045, m.st, x, -0.21);
        for (let z = T0 + 0.48; z < main - 0.3; z += 0.32) box(g, 0.03, 0.42, 0.03, m.st, x, 0, z);
        for (let z = 0.8; z < main; z += 2.0) for (const y of [-0.21, 0.21]) box(g, 0.2, 0.06, 0.06, m.st, x - sx * 0.1, y, z);
      } else {
        const sy = Math.sign(up.y) || 1,
          y = sy * (H / 2 + 0.2);
        sbeam(g, T0 + 0.28, main - 0.2, 0.045, 0.045, m.st, 0.21, y);
        sbeam(g, T0 + 0.28, main - 0.2, 0.045, 0.045, m.st, -0.21, y);
        for (let z = T0 + 0.48; z < main - 0.3; z += 0.32) box(g, 0.42, 0.03, 0.03, m.st, 0, y, z);
        for (let z = 0.8; z < main; z += 2.0) for (const x of [-0.21, 0.21]) box(g, 0.06, 0.2, 0.06, m.st, x, y - sy * 0.1, z);
      }
    }
    // estremita' obliqua col perno (cerchietto): da qui escono i braccetti estendibili
    {
      const cap = box(g, W + 0.04, H + 0.1, 0.12, m.or2, 0, 0.06, main + 0.02);
      cap.rotation.x = -0.55;
      const pin = cyl(g, 0.1, 0.1, W + 0.16, m.st, 0, -0.05, main - 0.22, 14);
      pin.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        const rg = cyl(g, 0.16, 0.16, 0.04, m.dk, s * (W / 2 + 0.05), -0.05, main - 0.22, 18);
        rg.rotation.z = Math.PI / 2;
      }
    }
    // braccetto estendibile (esce poco dopo l'attacco dello stabilizzatore) fino a terra
    const ext = opt.ext ?? 1;
    const ez1 = main - 0.4 + (L - main + 0.4) * ext;
    sbeam(g, main - 0.6, ez1, W - 0.24, H - 0.2, m.or2);
    if (ext > 0.5) box(g, W, H, 0.08, m.dk, 0, 0, L - 0.05);
    // forcella dell'attacco allo stabilizzatore e attacco del pistone (sotto)
    const hz = L * HG;
    {
      // forcella sempre dal lato verso terra, qualunque sia l'orientamento del braccio
      const { d, r } = clev(g, W, H);
      const cg = new THREE.Group();
      cg.rotation.z = Math.atan2(d.y, d.x) + Math.PI / 2;
      g.add(cg);
      for (const s of [-1, 1]) box(cg, 0.05, 0.38, 0.55, m.or2, s * 0.36, -r + 0.06, hz);
      box(cg, 0.76, 0.12, 0.55, m.or2, 0, -r + 0.3, hz);
      const pn = cyl(cg, 0.07, 0.07, 0.84, m.st, 0, -r, hz, 10);
      pn.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) box(cg, 0.04, 0.3, 0.35, m.or2, s * 0.15, -r + 0.1, main * 0.55);
    }
    g.userData.main = main;
    // attacco fisso del pistone sul braccio (sotto, a PIST_D dal perno verso la testa): una forcella
    {
      const { d, r } = clev(g, W, H);
      const cg = new THREE.Group();
      cg.rotation.z = Math.atan2(d.y, d.x) + Math.PI / 2;
      g.add(cg);
      const z = L * HG - PIST_D;
      for (const s of [-1, 1]) box(cg, 0.05, 0.36, 0.4, m.or2, s * 0.17, -r + 0.12, z);
      const pn = cyl(cg, 0.05, 0.05, 0.42, m.st, 0, -r + 0.02, z, 10);
      pn.rotation.z = Math.PI / 2;
    }
    return g;
  }


  /* ---------- motrice (trattore stradale): ralla a x = 0, la cabina verso -x ---------- */
  function motrice(p) {
    const g = new THREE.Group();
    p.add(g);
    const cabM = new THREE.MeshStandardMaterial({ color: 0xf1f1f1, roughness: 0.35, metalness: 0.2 }),
      redM = new THREE.MeshStandardMaterial({ color: 0xb3121a, roughness: 0.4, metalness: 0.2 }),
      glassM = new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.1, metalness: 0.6 });
    for (const z of [-0.45, 0.45]) box(g, 6.8, 0.3, 0.12, m.dk, -2.7, 0.85, z);
    cyl(g, 0.45, 0.45, 0.08, m.dk, 0, 1.0, 0, 20);
    box(g, 1.6, 0.06, 1.2, m.st, -0.2, 0.98, 0);
    for (const [x, dual] of [[0.35, true], [-0.95, true], [-4.35, false]])
      for (const s of [-1, 1]) {
        for (const k of dual ? [0.72, 1.05] : [0.98]) {
          const w = cyl(g, 0.52, 0.52, 0.3, m.rub, x, 0.52, s * k, 26);
          w.rotation.x = Math.PI / 2;
          const r = cyl(g, 0.3, 0.3, 0.31, m.st, x, 0.52, s * k, 14);
          r.rotation.x = Math.PI / 2;
        }
        box(g, 1.0, 0.05, 0.55, m.dk, x, 1.12, s * 0.95);
      }
    // serbatoi e cassetta
    for (const s of [-1, 1]) {
      const t = cyl(g, 0.3, 0.3, 1.2, m.st, -2.6, 0.75, s * 0.85, 16);
      t.rotation.z = Math.PI / 2;
    }
    // cabina
    box(g, 2.25, 2.6, 2.45, cabM, -5.3, 2.45, 0);
    box(g, 2.25, 0.6, 2.47, redM, -5.3, 1.45, 0);
    box(g, 2.1, 0.5, 2.3, cabM, -5.25, 3.98, 0);
    box(g, 0.04, 1.05, 2.2, glassM, -6.44, 3.0, 0);
    for (const s of [-1, 1]) box(g, 1.0, 0.8, 0.04, glassM, -5.8, 3.0, s * 1.24);
    box(g, 0.3, 0.35, 2.5, m.dk, -6.5, 0.85, 0);
    box(g, 0.06, 0.5, 1.5, m.dk, -6.45, 1.5, 0);
    for (const s of [-1, 1]) box(g, 0.05, 0.18, 0.35, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d0, emissiveIntensity: 0.6 }), -6.5, 1.2, s * 0.95);
    for (const s of [-1, 1]) box(g, 0.08, 0.35, 0.06, m.dk, -6.2, 3.1, s * 1.38);
    return g;
  }
  /* ---------- secondo rimorchio: cassa (in viaggio), 4 gruppi sedili, pedana, gruppo elettrogeno ---------- */
  function secondoRimorchio(p, conCassa, conSedili = true, conPedana = true) {
    const T2 = new THREE.Group();
    p.add(T2);
    for (const s of [-1, 1]) iseg(T2, V(-6.5, 1.03, s * 0.9), V(6.5, 1.03, s * 0.9), 0.22, 0.45, m.dk, V(0, 1, 0));
    box(T2, 13.0, 0.05, 2.5, m.plate, 0, 1.28, 0);
    for (const x of [3.6, 4.9, 6.2]) {
      tube(T2, V(x, 0.5, -1), V(x, 0.5, 1), 0.07, m.dk);
      for (const s of [-1, 1]) {
        const w = cyl(T2, 0.5, 0.5, 0.3, m.rub, x, 0.5, s * 0.95, 28);
        w.rotation.x = Math.PI / 2;
        const r = cyl(T2, 0.3, 0.3, 0.31, m.st, x, 0.5, s * 0.95, 16);
        r.rotation.x = Math.PI / 2;
      }
    }
    for (const s of [-1, 1]) box(T2, 0.15, 0.9, 0.15, m.dk, -4.8, 0.55, s * 0.9);
    const cage = new THREE.MeshStandardMaterial({ color: 0x8a3b26, roughness: 0.6, metalness: 0.3 });
    const xc0 = -2.3;
    for (let x = xc0; x <= 6.31; x += 2.15) for (const s of [-1, 1]) sq(T2, V(x, 1.3, s * 1.2), V(x, 4.3, s * 1.2), 0.1, cage);
    for (const y of [2.6, 4.3]) for (const s of [-1, 1]) sq(T2, V(xc0, y, s * 1.2), V(6.3, y, s * 1.2), 0.1, cage);
    for (let x = xc0; x <= 6.31; x += 2.15) sq(T2, V(x, 4.3, -1.2), V(x, 4.3, 1.2), 0.08, cage);
    // ripiano: pacchi della pedana sopra i sedili
    box(T2, 5.8, 0.06, 2.3, m.plate, 0.6, 2.6, 0);
    if (conPedana) for (let i = 0; i < 6; i++) box(T2, 5.4, 0.07, 2.1, m.plate, 0.6, 2.7 + i * 0.11, 0);
    if (conSedili) for (let i = 0; i < 4; i++) {
      const u = seatUnit(T2);
      u.position.set(-1.6 + i * 1.1, 1.31, 0);
      u.rotation.y = -Math.PI / 2;
    }
    // gruppo elettrogeno
    box(T2, 2.3, 1.75, 2.15, m.wh, 5.3, 2.2, 0);
    box(T2, 2.32, 0.18, 2.17, m.or, 5.3, 1.42, 0);
    for (let i = 0; i < 6; i++) box(T2, 0.02, 1.2, 0.08, m.gr, 4.3 + i * 0.4, 2.3, 1.09);
    for (let i = 0; i < 6; i++) box(T2, 0.02, 1.2, 0.08, m.gr, 4.3 + i * 0.4, 2.3, -1.09);
    T2.userData.cassa = conCassa ? cassa(T2, -4.4, 0, true) : null;
    return T2;
  }
  /* ---------- persona (operaio) alta 1,75, guarda verso +z locale ---------- */
  function persona(p, giubbino = 0xff7a00) {
    const g = new THREE.Group();
    p.add(g);
    const pant = new THREE.MeshStandardMaterial({ color: 0x23324a, roughness: 0.8 }),
      vest = new THREE.MeshStandardMaterial({ color: giubbino, roughness: 0.6 }),
      skin = new THREE.MeshStandardMaterial({ color: 0xd9a27e, roughness: 0.7 }),
      refl = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.3, metalness: 0.4 });
    for (const s of [-1, 1]) {
      box(g, 0.15, 0.82, 0.17, pant, s * 0.1, 0.41, 0);
      box(g, 0.14, 0.09, 0.27, m.dk, s * 0.1, 0.045, 0.04);
      box(g, 0.11, 0.6, 0.12, vest, s * 0.27, 1.14, 0.0);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skin);
      h.position.set(s * 0.27, 0.8, 0.0);
      g.add(h);
    }
    box(g, 0.42, 0.62, 0.24, vest, 0, 1.13, 0);
    for (const y of [0.95, 1.15]) box(g, 0.43, 0.04, 0.25, refl, 0, y, 0);
    box(g, 0.1, 0.08, 0.1, skin, 0, 1.48, 0);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), skin);
    hd.position.set(0, 1.62, 0);
    g.add(hd);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.dk);
    cap.position.set(0, 1.65, 0);
    g.add(cap);
    box(g, 0.2, 0.02, 0.1, m.dk, 0, 1.66, 0.13);
    return g;
  }
  /* ---------- transenna da a a b (pannelli da 2 m, zincati, coi piedi) ---------- */
  function transenna(p, a, b, h = 1.1) {
    const L = a.distanceTo(b),
      n = Math.max(1, Math.round(L / 2.05)),
      d = b.clone().sub(a).normalize(),
      nz = V(-d.z, 0, d.x);
    for (let i = 0; i < n; i++) {
      const q0 = a.clone().lerp(b, i / n).add(d.clone().multiplyScalar(0.03)),
        q1 = a.clone().lerp(b, (i + 1) / n).add(d.clone().multiplyScalar(-0.03));
      for (const y of [0.18, h]) tube(p, q0.clone().setY(y), q1.clone().setY(y), 0.022, m.st, 8);
      for (const q of [q0, q1]) {
        tube(p, q.clone().setY(0.06), q.clone().setY(h), 0.022, m.st, 8);
        tube(p, q.clone().add(nz.clone().multiplyScalar(-0.3)).setY(0.03), q.clone().add(nz.clone().multiplyScalar(0.3)).setY(0.03), 0.02, m.st, 6);
      }
      const nb = Math.round(q0.distanceTo(q1) / 0.13);
      for (let k = 1; k < nb; k++) {
        const q = q0.clone().lerp(q1, k / nb);
        tube(p, q.clone().setY(0.18), q.clone().setY(h), 0.009, m.st, 5);
      }
    }
  }

  /* centro del piatto da viaggio sul ribassato, coi 4 gruppi di sedili piegati a cerchio, e sotto i sostegni smontati
     (foto 3): in viaggio e nel montaggio finche' non si allarga la gondola */
  function centroViaggio(G) {
    const dk = disc(G, false);
    dk.position.set(-0.1, 1.45, 0);
    for (const s of [-1, 1]) {
      for (const [dz, dy] of [[0, 0], [0.12, 0], [0.06, 0.1]]) tube(G, V(-3.6, 0.88 + dy, s * (1.28 - dz)), V(3.6, 0.88 + dy, s * (1.28 - dz)), 0.05, m.st, 10);
      seg(G, V(-3.3, 1.02, s * 1.05), V(3.3, 1.02, s * 1.05), 0.12, 0.14, m.ye, V(0, 1, 0));
    }
    return dk;
  }

  /* ================== MONTATO (e tutti i passaggi del montaggio) ==================
     F.setAsm(st) ricostruisce il montato nello stato st:
       stab 0..1  ante (travi stabilizzatori): chiuse lungo i fianchi -> aperte in diagonale fino al palo
       xo   0..1  X: 2X rovesciato sopra l'1X -> aperte (3 campate: una X, cerniera, due X)
       posts      pali telescopici a terra
       legs       bracci laterali; ext 0..1 braccetti estratti
       dx, sx     alzata dei due lati in gradi (dx = coda, sx = collo d'oca; null = posizione finale)
       tempX      X di montaggio sulle estremita' dei bracci dx (si toglie quando gli operai salgono a bullonare il motore)
       head, arm, disc, bolted
     Visto dal pubblico (+z): sx = collo d'oca (-x), dx = coda con le luci (+x). */
  const MON = new THREE.Group();
  root.add(MON);
  F.mon = MON;
  F.deckY = deckY;
  const FINAL = { stab: 1, xo: 1, posts: true, legs: true, ext: 1, dx: null, sx: null, tempX: false, head: true, arm: true, disc: true, bolted: true, pistons: true,
    // passaggi del montaggio (foto/elenco): motrice, secondo rimorchio, cassa, motore sui bracci sx, filo del braccio, gondola
    mot: null, t2: "retro", cassaAt: "finale", headOn: true, signFold: false, armRel: null, discSt: null, cugni: true, pedana: true, fari: true, gruppo: true };
  // geometria finale dei 4 bracci (perni sui pali)
  const LEGS = [];
  {
    /* i 4 pali (attacco stabilizzatore-braccio) stanno tutti alla STESSA distanza dal rimorchio (stabilizzatori uguali):
       x = +-PX, z = +-PZ. L'altezza no: lato sx (collo d'oca) basso = cima delle X + 10 cm, lato dx (coda) 90 cm piu' alto.
       Per ogni braccio si calcolano il piede a terra e il punto d'attacco perche' passi esattamente per il suo palo. */
    const PX = 6.55,
      PZ = 4.98,
      pyPin = FRY.LEG_TOP[1] - Math.sqrt(DLEG ** 2 - (PXof(1) - FRY.LEG_TOP[0]) ** 2 - (4.98 - FRY.LEG_TOP[2]) ** 2),
      PY = { "-1": pyPin - 0.9, 1: pyPin + 0.25 }; // attacchi stabilizzatore-braccio: lato sx 90 cm piu' basso del dx
    const [tx, ty, tz] = FRY.LEG_TOP,
      [fx, fy, fz] = FRY.LEG_FOOT;
    for (const sz of [-1, 1])
      for (const sx of [-1, 1]) {
        const a = V(sx * tx, ty, sz * tz),
          b = V(sx * fx, fy, sz * fz),
          out = V(0, 0, sz),
          T = V(sx * PXof(sx), PY[sx], sz * PZ);
        let hg = FRY.HINGE,
          fr,
          pin;
        for (let it = 0; it < 14; it++) {
          const tmp = new THREE.Group();
          fr = frame(tmp, a, b, out);
          fr.updateMatrixWorld(true);
          const cv = clev(fr);
          const pinAt = (h) => fr.localToWorld(cv.d.clone().multiplyScalar(cv.r).setZ(fr.userData.L * h));
          for (let k = 0; k < 6; k++) hg += (pinAt(hg).y - T.y) / Math.abs(b.y - a.y);
          pin = pinAt(hg);
          const k2 = b.distanceTo(a) / Math.max(1, pin.distanceTo(a));
          b.x += (T.x - pin.x) * k2;
          b.z += (T.z - pin.z) * k2;
        }
        const lift = (Math.atan2(a.y - pin.y, Math.abs(a.x - pin.x)) * 180) / Math.PI;
        LEGS.push({ sx, sz, a, b, out, hg, pin, lift, L: fr.userData.L });
      }
  }
  F.LEGS = LEGS;
  F.liftFinal = { sx: LEGS.find((l) => l.sx < 0).lift, dx: LEGS.find((l) => l.sx > 0).lift };
  // ruota un punto attorno all'asse z che passa per il perno (il braccio gira sul suo perno)
  const rotZ = (p, c, d) => {
    const x = p.x - c.x,
      y = p.y - c.y,
      cs = Math.cos(d),
      sn = Math.sin(d);
    return V(c.x + x * cs - y * sn, c.y + x * sn + y * cs, p.z);
  };
  // alzata: gradi, null = posizione finale, oppure {a, b, k} = a meta' fra due alzate (montaggio fluido)
  const liftOf = (v, l) => (v == null ? l.lift : typeof v === "object" ? liftOf(v.a, l) + (liftOf(v.b, l) - liftOf(v.a, l)) * v.k : v);
  const delta = (l, st) => {
    const lift = liftOf(l.sx < 0 ? st.sx : st.dx, l);
    const d = ((lift - l.lift) * Math.PI) / 180;
    return l.sx < 0 ? d : -d;
  };
  // traliccio piano: correnti sopra e sotto, montanti e UNA X per campata
  const flatTruss = (G, bot, top, s0 = 0.14) => {
    for (let i = 0; i < bot.length; i++) {
      sq(G, bot[i], top[i], s0 * 0.8, m.or);
      if (i < bot.length - 1) {
        sq(G, bot[i], bot[i + 1], s0, m.or);
        sq(G, top[i], top[i + 1], s0, m.or);
        sq(G, bot[i], top[i + 1], s0 * 0.55, m.or);
        sq(G, top[i], bot[i + 1], s0 * 0.55, m.or);
      }
    }
  };
  // pistone telescopico: un contenitore e 3 sezioni che si estraggono (foto 45, in giallo)
  const telePiston = (G, pa, pb, lungo = false) => {
    const d = pb.clone().sub(pa),
      Ln = d.length();
    const c0 = lungo ? Math.max(Ln * 0.4, Ln - 0.6) : Math.min(1.6, Ln * 0.4);
    const pts = [0, c0];
    const rest = Ln - c0;
    for (let i = 1; i <= 3; i++) pts.push(c0 + (rest * i) / 3 + 0.12);
    const at = (t) => pa.clone().addScaledVector(d, Math.min(Ln, t) / Ln);
    tube(G, at(0), at(c0), 0.15, m.or, 14); // contenitore arancione (foto 47)
    const R3 = [0.115, 0.09, 0.065];
    for (let i = 0; i < 3; i++) {
      tube(G, at(pts[i + 1] - 0.15), at(pts[i + 2]), R3[i], m.st, 12);
      const cl = new THREE.Mesh(new THREE.TorusGeometry(R3[i] + 0.012, 0.018, 6, 14), m.dk);
      cl.position.copy(at(pts[i + 1]));
      cl.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize());
      G.add(cl);
    }
    for (const q of [pa, pb]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m.or2);
      e.position.copy(q);
      G.add(e);
    }
  };
  /* stabilizzatore = anta (trave piena sotto, che segue il rimorchio) + X (sopra il piano) gia' collegate:
     - X a libro (foto 5, in blu): 1X incernierata in verticale sul bordo del rimorchio, 2X incernierata in verticale
       sull'1X; chiuse stanno ritte lungo il fianco, girate verso l'interno, col 2X ripiegato accanto all'1X
     - la punta del 2X e' incernierata sulla punta dell'anta: aprendo l'anta (si allunga, telescopica) si aprono le X
     k = 0 chiuso (viaggio) .. 1 aperto fino al palo */
  const PXs = 6.55,
    PZs = 4.98;
  const PP_D = 0.8; // dal punto (fisso) sull'anta: pezzo diagonale in cima al palo e pistone al braccio
  function stabX(G, sx, sz, k) {
    const TH = FRY.TR_H,
      x = sx * PXof(sx),
      yb = sx > 0 ? 1.32 : 1.55;
    // tre campate X uguali (foto 7): 1X sul bordo + 2X (due campate), ciascuna incernierata alla successiva
    const l = (PZs - 0.16 - RZ) / 3;
    const al = (k * Math.PI) / 2,
      ca = Math.cos(al),
      sa = Math.sin(al),
      off = -0.14 * (1 - k); // chiuse: le 3 X una dentro l'altra, tutte sul piano del rimorchio
    const E = V(x, yb, sz * RZ),
      H1 = V(E.x - sx * l * ca, yb, E.z + sz * l * sa),
      H1b = H1.clone().add(V(0, 0, sz * off)),
      H2 = V(H1b.x + sx * l * ca, yb, H1b.z + sz * l * sa),
      H2b = H2.clone().add(V(0, 0, sz * off)),
      T = V(H2b.x - sx * l * ca, yb, H2b.z + sz * l * sa);
    const up = (q) => q.clone().setY(q.y + TH);
    for (const [p0, p1] of [
      [E, H1],
      [H1b, H2],
      [H2b, T],
    ])
      flatTruss(G, [p0, p1], [up(p0), up(p1)]);
    for (const q of [E, H1, H1b, H2, H2b]) hingePin(G, V(q.x, yb + TH / 2, q.z), V(0, 1, 0), TH + 0.1);
    // lato sx: X fissa di mezzo fra le due, con le cerniere (resta sempre sul collo d'oca)
    if (sz > 0) {
      flatTruss(G, [V(x, yb, -RZ), V(x, yb, 0), V(x, yb, RZ)], [V(x, yb + TH, -RZ), V(x, yb + TH, 0), V(x, yb + TH, RZ)]);
      for (const kk of [-1, 1]) for (const y of [yb + 0.05, yb + TH - 0.05]) hingePin(G, V(x, y, kk * (RZ + 0.02)), V(0, 1, 0), 0.22);
    }
    box(G, 0.3, TH + 0.08, 0.1, m.or2, x, yb + TH / 2, sz * (RZ - 0.03));
    for (const kk of [-1, 1]) gusset(G, x + kk * 0.1, sz * (RZ - 0.23), sz * (RZ + 0.03), yb - 0.3, yb + TH, sz, m.or2);
    // anta (piu' larga): dalla cerniera nel ribassato alla punta dell'ultima X; chiusa lungo il fianco, aperta fino al palo
    const A = V(sx * 2.0, 0, sz * ZA),
      // chiusa (in viaggio) l'anta, telescopica, arriva fino alla fine del rimorchio
      xEnd = sx > 0 ? TRE - 0.25 : TFE + 0.25,
      AT = V(T.x + (xEnd - T.x) * (1 - k), 0, T.z + sz * (ZA - (RZ - 0.28)) * (1 - k));
    const dir = AT.clone().sub(A),
      Ls = dir.length();
    dir.normalize();
    const AW = 0.36,
      AH = 0.3,
      AY = (q) => deckY(q.x) - AH / 2 + 0.005;
    const Lout = Math.min(Ls, 5.3);
    const P = (t, L) => {
      const q = A.clone().addScaledVector(dir, L * t);
      return q.setY(AY(q));
    };
    const n = 8;
    for (let i = 0; i < n; i++) seg(G, P(i / n, Lout), P((i + 1) / n, Lout), AW, AH, m.or, V(0, 1, 0));
    // sfilo telescopico dell'anta fino alla punta
    if (Ls > Lout + 0.05) {
      const q0 = A.clone().addScaledVector(dir, Lout - 0.3);
      for (let i = 0; i < 4; i++) {
        const qa = q0.clone().lerp(AT, i / 4),
          qb = q0.clone().lerp(AT, (i + 1) / 4);
        seg(G, qa.setY(AY(qa)), qb.setY(AY(qb)), AW - 0.08, AH - 0.06, m.or2, V(0, 1, 0));
      }
    }
    box(G, 0.5, AH + 0.04, 0.5, m.or2, AT.x, AY(AT), AT.z);
    hingePin(G, V(T.x, yb + TH / 2, T.z), V(0, 1, 0), TH + 0.1);
    // braccetto che lega la punta dell'ultima X alla punta dell'anta (si accorcia fino a sparire ad anta aperta)
    if (AT.distanceTo(T) > 0.05) {
      sq(G, V(T.x, yb + 0.08, T.z), V(AT.x, yb + 0.08, AT.z), 0.12, m.or2);
      hingePin(G, V(AT.x, yb - 0.05, AT.z), V(0, 1, 0), 0.4);
    }
    cyl(G, 0.18, 0.18, 0.5, m.or2, A.x, AY(A), sz * ZA, 14);
    box(G, 0.5, 0.45, 0.1, m.or2, A.x, AY(A), sz * (ZA + 0.24));
    // punto fisso sull'anta (attacco di pezzo diagonale e pistone), sempre nello stesso posto
    const pp = AT.clone().addScaledVector(dir, -PP_D);
    pp.y = deckY(pp.x) + 0.18;
    {
      // (foto 66) staffa saldata sopra l'anta, girata come l'anta: piastra, due orecchie e i perni dove sono attaccati
      // il pezzo diagonale (verso la punta) e il pistone (verso la cerniera)
      const sg = new THREE.Group();
      sg.position.copy(pp);
      sg.rotation.y = Math.atan2(dir.x, dir.z);
      G.add(sg);
      const top = deckY(pp.x) + 0.005 - pp.y;
      box(sg, AW + 0.04, 0.05, 0.75, m.or2, 0, top + 0.025, 0);
      for (const k of [-1, 1]) box(sg, 0.04, 0.12 - top, 0.62, m.or2, k * 0.17, (top + 0.12) / 2, 0);
      for (const zz of [0.15, -0.12]) {
        const pn = cyl(sg, 0.045, 0.045, 0.44, m.st, 0, 0, zz, 10);
        pn.rotation.z = Math.PI / 2;
      }
    }
    return { pp, dir, AT, yb, T };
  }
  // asta che si rimette in posa senza ricostruirla: cilindro unitario girato e scalato fra due punti
  const ROD_G = new THREE.CylinderGeometry(1, 1, 1, 10);
  const rod = (G, r, mat) => {
    const o = new THREE.Mesh(ROD_G, mat);
    G.add(o);
    o.set = (a, b) => {
      const d = b.clone().sub(a),
        L = d.length();
      o.visible = L > 1e-3;
      if (!o.visible) return o;
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(L));
      o.scale.set(r, L, r);
      return o;
    };
    return o;
  };
  // pistone telescopico in posa (contenitore arancione e 3 sezioni che escono, come telePiston)
  const pistonObj = (G) => {
    const P = new THREE.Group();
    G.add(P);
    const R3 = [0.115, 0.09, 0.065];
    const c = rod(P, 0.15, m.or),
      s = R3.map((r) => rod(P, r, m.st)),
      tor = R3.map((r) => {
        const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.012, 0.018, 6, 14), m.dk);
        P.add(t);
        return t;
      }),
      e = [0, 1].map(() => {
        const q = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m.or2);
        P.add(q);
        return q;
      });
    P.set = (pa, pb) => {
      const u = pb.clone().sub(pa),
        Ln = u.length();
      u.normalize();
      const at = (t) => pa.clone().addScaledVector(u, Math.min(Ln, t));
      const c0 = Math.min(1.6, Ln * 0.4),
        rest = Ln - c0,
        pts = [0, c0];
      for (let i = 1; i <= 3; i++) pts.push(c0 + (rest * i) / 3 + (i < 3 ? 0.12 : 0));
      c.set(at(0), at(c0));
      for (let i = 0; i < 3; i++) {
        s[i].set(at(pts[i + 1] - 0.15), at(pts[i + 2]));
        tor[i].position.copy(at(pts[i + 1]));
        tor[i].quaternion.setFromUnitVectors(V(0, 0, 1), u);
      }
      e[0].position.copy(pa);
      e[1].position.copy(pb);
    };
    return P;
  };
  const _qz = new THREE.Quaternion();
  /* F.poseAsm(st): mette in posa quello che si muove nel montaggio (stabilizzatori che si aprono coi bracci e gli
     attacchi, bracci che girano sul perno, pistoni, X di montaggio, testa, braccio centrale con la fune) */
  F.poseAsm = (st) => {
    const PO = F._pose;
    if (!PO) return;
    const kOf = (v, i) => (Array.isArray(v) ? v[i] : v === true ? 1 : v || 0);
    const dxTop = {};
    for (const o of PO.L) {
      const l = o.l,
        sK = kOf(st.stab, o.li),
        pK = kOf(st.posts, o.li);
      const qk = Math.round(sK * 40) / 40,
        ck = pK >= 0.97 && qk >= 1;
      // X e anta: si ricostruiscono solo quando cambia l'apertura (a scatti di 1/40)
      if (qk !== o.sk || ck !== o.ck) {
        for (const c of [...o.stabG.children]) {
          o.stabG.remove(c);
          c.traverse((q) => q.geometry && q.geometry !== ROD_G && q.geometry.dispose());
        }
        o.S = stabX(o.stabG, l.sx, l.sz, qk);
        const { T, yb } = o.S;
        // attacco della X all'attacco del braccio: cerniere verticali, la X resta dritta e l'attacco segue l'anta
        for (const y of [yb + 0.04, yb + FRY.TR_H - 0.04]) box(o.stabG, 0.4, 0.1, 0.4, m.or2, T.x, y, T.z);
        hingePin(o.stabG, V(T.x, yb + FRY.TR_H / 2, T.z), V(0, 1, 0), FRY.TR_H + 0.16);
        // (foto 65) sotto le ante niente cugni
        // telo FRYSBEE sotto la X, solo ai due stabilizzatori davanti al pubblico e a X tutta aperta
        if (qk >= 1 && l.sz > 0) {
          const zA = l.sz * (RZ + 0.05),
            zB = T.z,
            h = yb - 0.02;
          frysSkirt(o.stabG, V(T.x, 0, zA), V(T.x, 0, zB), [[0, 0], [Math.abs(zB - zA), 0], [Math.abs(zB - zA), h], [0, h]], Math.abs(zB - zA)); // una scritta intera
        }
        o.sk = qk;
        o.ck = ck;
      }
      const S = o.S;
      // f: quanto e' andata avanti la punta della X (0 chiusa sul rimorchio, 1 al palo)
      const f = qk >= 1 ? 1 : Math.min(1, S.T.distanceTo(l.T0) / Math.max(1e-3, l.T1.distanceTo(l.T0)));
      const Ps = F.legSmo && F.legSmo[o.li];
      // attacco: segue la punta della X; parte da dove sta in viaggio (sul palo ritto sul rimorchio) e arriva al perno
      const att = S.T.clone()
        .add(l.pin.clone().sub(l.T1).multiplyScalar(f))
        .add((Ps ? Ps.pin.clone().sub(l.T0) : l.pin.clone().sub(l.T1)).multiplyScalar(1 - f));
      att.y = Ps ? Ps.pin.y + (l.pin.y - Ps.pin.y) * f : l.pin.y;
      o.att.position.copy(att);
      // (foto 67) attacco e palo storti come lo stabilizzatore; il perno del braccio resta dritto
      const yaw = Math.atan2(S.dir.x, S.dir.z);
      o.att.rotation.y = yaw;
      o.pn.rotation.y = -yaw;
      // palo: sotto l'attacco; a terra si abbassa la parte telescopica (pK) e si cugna coi legni
      {
        const top = att.y - 0.12,
          over = Math.abs(att.z) < RZ + 0.3,
          floor = over ? F.deckY(att.x) + 0.3 : 0.75,
          bot = Math.max(top - (l.pin.y - 0.87), floor),
          up = 0.7 * (1 - Math.min(1, pK / 0.85));
        o.outer.scale.y = Math.max(0.05, top - bot);
        o.outer.position.y = (top + bot) / 2 - att.y;
        o.bands[0].position.y = top - 0.25 - att.y;
        o.bands[1].position.y = bot + 0.25 - att.y;
        o.inner.visible = !over;
        o.inner.position.y = -att.y + up + (bot - 0.75);
        o.wood.position.y = -att.y;
        o.w1.visible = f >= 1 && pK > 0.92;
        o.w2.visible = f >= 1 && pK > 0.97;
      }
      if (!o.lg) continue;
      // braccio: gira sul perno (che resta nell'attacco); mentre si apre lo stabilizzatore va dalla posa di viaggio a quella sdraiata
      const d = delta(l, st);
      const qm = _qz.setFromAxisAngle(V(0, 0, 1), d).clone().multiply(o.Q0);
      const q = Ps && f < 1 ? Ps.q.clone().slerp(qm, f) : qm;
      const pos = att.clone().sub(o.pinL.clone().applyQuaternion(q));
      if (Ps && f < 1) pos.copy(Ps.pos.clone().lerp(pos, f));
      o.lg.quaternion.copy(q);
      o.lg.position.copy(pos);
      const W = (p) => p.clone().applyQuaternion(q).add(pos);
      if (o.cug) o.cug.visible = Math.abs(d) < 1e-3 && f >= 1;
      o.diag.set(S.pp.clone().addScaledVector(S.dir, 0.15), att.clone().add(V(0, -0.35, 0)));
      if (o.pist) o.pist.set(S.pp.clone().addScaledVector(S.dir, -0.12), W(o.pqL));
      if (l.sx > 0) dxTop[l.sz] = { a: pos.clone(), b: W(V(0, 0, o.lg.userData.L)) };
      o.d = d;
    }
    if (PO.tx && dxTop[1] && dxTop[-1]) {
      const P = (sz, t) => dxTop[sz].a.clone().lerp(dxTop[sz].b, t).add(V(0, -0.35, 0));
      PO.tx[0].set(P(-1, 0.04), P(1, 0.16));
      PO.tx[1].set(P(-1, 0.16), P(1, 0.04));
      PO.tx[2].set(P(-1, 0.04), P(1, 0.04));
      PO.tx[3].set(P(-1, 0.16), P(1, 0.16));
    }
    F._armRot = 0;
    if (PO.head) {
      const lsx = LEGS.find((l) => l.sx < 0),
        d = delta(lsx, st);
      let hp = rotZ(FRY.PIV, lsx.pin, d),
        hr = d;
      /* (foto 68) il corpo motore non si sposta: resta dove sta in viaggio, sui suoi sostegni, col braccio centrale
         disteso in avanti; i bracci sx si attaccano a lui (headK: lo si accosta di pochi cm sui sostegni) */
      const TH = F.trasp,
        hk = st.headK == null ? 1 : Math.min(1, Math.max(0, st.headK * 3));
      if (TH && hk < 1) {
        hp = V(TH.TX, TH.HY, 0).lerp(hp, hk);
        hr = TH.hrot + (d - TH.hrot) * hk;
      }
      PO.head.position.copy(hp);
      PO.head.rotation.z = hr;
      if (PO.sup) {
        PO.sup.visible = !st.disc && (st.armRel == null || st.armRel <= 0) && hp.y < TH.HY + 0.6;
        if (hk < 1 || PO.supX == null) PO.supX = hp.x - TH.TX;
        PO.sup.position.x = PO.supX;
        PO.asup.visible = PO.sup.visible;
      }
      if (PO.pend) {
        const pend = PO.pend;
        pend.position.copy(hp);
        let rz = 0;
        if (st.disc) rz = 0;
        else if (st.armRel != null && st.armRel < 1) {
          // in mezzo ai bracci sx, puntato verso i loro perni; la carrucola lo accompagna a piombo (armRel)
          const rz0 = Math.atan2(lsx.pin.x - hp.x, hp.y - lsx.pin.y);
          rz = rz0 * (1 - Math.max(0, st.armRel));
        } else {
          // senza piatto il braccio appoggia la punta sul rimorchio finche' la testa non e' abbastanza alta
          const c = (hp.y - 1.9) / (FRY.ARM - 1.0);
          rz = c >= 1 ? 0 : -Math.acos(Math.max(-1, c));
        }
        if (TH && hk < 1) rz = TH.prot + (rz - TH.prot) * hk; // in viaggio: disteso in avanti sul suo appoggio
        pend.rotation.z = rz;
        F._armRot = rz;
        if (PO.rope) {
          const on = st.armRel != null && st.armRel < 1;
          PO.rope.visible = PO.pulley.visible = on;
          if (on) {
            const tip = V(Math.sin(rz) * (FRY.ARM - 1.2), -Math.cos(rz) * (FRY.ARM - 1.2), 0).add(hp);
            PO.rope.set(PO.PL.clone().add(V(-0.2, 0, 0)), tip);
          }
        }
      }
    }
  };
  const POSE_K = ["dx", "sx", "armRel", "stab", "posts", "headK"];
  F.setAsm = (st0 = {}) => {
    const st = { ...FINAL, ...st0 };
    // se cambia solo cio' che si muove (alzata dei bracci, stabilizzatori, braccio centrale) si rimette in posa e basta
    const sk = JSON.stringify(Object.keys(st).filter((k) => !POSE_K.includes(k)).sort().map((k) => [k, st[k]]));
    if (sk === F._sk && F._pose) {
      F._pose.st = st;
      F.poseAsm(st);
      return false;
    }
    F._sk = sk;
    F._armRot = 0;
    for (const o of [...MON.children]) {
      MON.remove(o);
      o.traverse((q) => q.geometry && q.geometry.dispose());
    }
    F.bulbList = F.bulbList.filter((b) => { for (let q = b; q; q = q.parent) if (q === root) return true; return false; });
    F.seatLamps = F.seatLamps.filter((o) => { for (let q = o.g; q; q = q.parent) if (q === root) return true; return false; });
    trailer(MON, { jacks: true });
    const TH = FRY.TR_H;
    // ---------- 4 stabilizzatori, attacchi stabilizzatore-braccio e pali ----------
    /* stab e posts: un numero per tutti oppure uno per stabilizzatore (nell'ordine di LEGS). Qui si costruisce solo cio'
       che non si muove; X, ante, attacchi, pali, bracci, pistoni, testa e braccio centrale li mette in posa F.poseAsm,
       che gira ogni fotogramma del montaggio senza ricostruire il modello (montaggio fluido) */
    const PO = (F._pose = { L: [], st });
    for (const l of LEGS) {
      const o = { l, li: LEGS.indexOf(l), stabG: new THREE.Group(), sk: null, ck: null };
      MON.add(o.stabG);
      if (!l.T1) {
        const tmp = new THREE.Group();
        l.T0 = stabX(tmp, l.sx, l.sz, 0).T.clone();
        l.T1 = stabX(tmp, l.sx, l.sz, 1).T.clone();
        tmp.traverse((q) => q.geometry && q.geometry.dispose());
      }
      // attacco stabilizzatore-braccio (girato come l'anta) col palo telescopico sotto: coordinate locali, origine sul perno
      const g = new THREE.Group();
      MON.add(g);
      const r = new THREE.Group();
      g.add(r);
      for (const k of [-1, 1]) box(r, 0.05, 0.45, 0.45, m.or2, k * 0.28, 0, 0);
      box(r, 0.6, 0.06, 0.5, m.or2, 0, -0.2, 0);
      box(r, 0.42, 0.14, 0.42, m.or2, 0, -0.35, 0);
      box(r, 0.5, 0.3, 0.5, m.or, 0, -0.08, 0);
      const pn = cyl(r, 0.07, 0.07, 0.62, m.st, 0, 0, 0, 12);
      pn.rotation.order = "YXZ";
      pn.rotation.x = Math.PI / 2;
      o.pn = pn;
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1, 0.34), m.or);
      g.add(outer);
      const bands = [0, 1].map(() => box(g, 0.42, 0.12, 0.42, m.wh, 0, 0, 0));
      const inner = new THREE.Group();
      g.add(inner);
      box(inner, 0.3, 0.7, 0.3, m.st, 0, 0.5, 0);
      box(inner, 0.55, 0.05, 0.55, m.st, 0, 0.17, 0);
      for (let k = 0; k < 2; k++) {
        const c = cyl(inner, 0.04, 0.04, 0.34, m.st, 0, 1.0 + k * 0.45, l.sz * 0.21, 8);
        c.rotation.x = Math.PI / 2;
      }
      const wood = new THREE.Group();
      g.add(wood);
      const w1 = box(wood, 0.8, 0.08, 0.8, m.wood, 0, 0.1, 0),
        w2 = box(wood, 0.7, 0.06, 0.7, m.wood, 0, 0.03, 0);
      Object.assign(o, { att: g, attR: r, outer, bands, inner, wood, w1, w2 });
      PO.L.push(o);
    }
    // pompa idraulica sotto il collo d'oca, tubi al centro
    box(MON, 0.5, 0.3, 0.7, m.red, -5.0, 1.08, 0);
    box(MON, 0.4, 0.12, 0.5, m.gr, -5.0, 1.3, 0);
    for (const z of [-0.5, 0.5]) for (const y of [0.88, 0.95, 1.02]) tube(MON, V(-6.9, y, z), V(6.9, y, z), 0.025, y > 0.9 ? m.dk : m.or2);
    // quadro PLC sotto il telo, in coda
    box(MON, 0.9, 1.4, 1.5, new THREE.MeshStandardMaterial({ color: 0xe86a1c, roughness: 0.95, metalness: 0 }), PX0 + 0.6, 1.32 + 0.7, 0);
    // motrice ancora attaccata / che si allontana
    if (st.mot) {
      const mt = motrice(MON);
      mt.position.set(TFE + 1.3 - (st.mot === "via" ? 7 : 0), 0, 0);
    }
    // secondo rimorchio: davanti all'attrazione, avvicinato, poi parcheggiato dietro col gruppo elettrogeno
    const T2POS = { davanti: [-1.5, 15.5], vicino: [-1.5, 13.8], retro: [2.0, -16.5] };
    F.t2m = null;
    if (st.t2) {
      const vuoto = st.t2 === "retro";
      const t2 = secondoRimorchio(MON, st.cassaAt === "t2", !!st.discSt && !vuoto, !st.pedana && !vuoto);
      if (vuoto) {
        // montata: dietro all'attrazione, vuoto, solo il gruppo elettrogeno, col trattore stradale attaccato
        const mt = motrice(t2);
        mt.position.set(-5.4, 0, 0);
      }
      t2.position.set(T2POS[st.t2][0], 0, T2POS[st.t2][1]);
      F.t2m = t2;
      // messa a terra del gruppo e filo gruppo - quadro PLC
      if (st.gruppo && st.t2 === "retro") {
        const gx = T2POS.retro[0] + 5.3,
          gz = T2POS.retro[1];
        const yel = new THREE.MeshStandardMaterial({ color: 0x3a9a3a, roughness: 0.5 });
        tube(MON, V(gx + 1.3, 0.0, gz + 1.6), V(gx + 1.3, 0.35, gz + 1.6), 0.012, m.st, 6); // picchetto di terra
        tube(MON, V(gx + 1.15, 1.6, gz + 1.08), V(gx + 1.3, 0.3, gz + 1.6), 0.008, yel, 6);
        const cab = [V(gx + 0.6, 1.9, gz + 1.1), V(gx + 0.6, 0.02, gz + 1.5), V(PX0 + 0.75, 0.02, gz + 3.0), V(PX0 + 0.75, 0.02, -0.9), V(PX0 + 0.75, 1.1, -0.9), V(PX0 + 0.75, 1.8, -0.76)];
        for (let i = 0; i < cab.length - 1; i++) tube(MON, cab[i], cab[i + 1], 0.025, m.dk, 6);
        box(MON, 0.3, 0.3, 0.12, m.gr, gx + 0.6, 1.95, gz + 1.12);
      }
    }
    // cassa: sul secondo rimorchio, scaricata a terra davanti, poi in posizione al lato dx
    F.cassa = st.cassaAt === "finale" ? cassa(MON, 10.9, 11.0) : st.cassaAt === "terra" ? cassa(MON, 9.6, 15.6) : null;
    if (st.pedana) {
      serpentina(MON);
      // transenne al lato sx e al lato dx dell'attrazione, da un braccio esteso cugnato all'altro
      for (const sx of [-1, 1]) {
        const [b0, b1] = LEGS.filter((l) => l.sx === sx)
          .sort((a, b) => a.sz - b.sz)
          .map((l) => l.b.clone().setY(0));
        transenna(MON, b0.clone().add(V(0, 0, 0.8)), b1.clone().add(V(0, 0, -0.8)));
      }
    }
    if (st.pedana && st.fari) fari(MON);
    // ---------- bracci laterali: costruiti una volta nella posizione finale, poi girati sul loro perno da F.poseAsm ----------
    F.legs = [];
    if (st.legs)
      for (const o of PO.L) {
        const l = o.l;
        const lg = leg(MON, l.a, l.b, l.out, { ladder: true, lights: l.sz > 0, hinge: l.hg, ext: st.ext, top: LTOP });
        lg.userData.l = l;
        F.legs.push(lg);
        o.lg = lg;
        o.Q0 = lg.quaternion.clone();
        lg.updateMatrix();
        o.pinL = l.pin.clone().applyMatrix4(lg.matrix.clone().invert());
        {
          const { d, r } = clev(lg);
          o.pqL = d.clone().multiplyScalar(r - 0.02).setZ(lg.userData.L * l.hg - PIST_D); // attacco del pistone sotto il braccio
        }
        // braccetto a terra: piastra e cugni (solo a braccio in posizione e braccetto estratto)
        if (st.ext > 0.99 && st.cugni) {
          const c = (o.cug = new THREE.Group());
          MON.add(c);
          const b = l.b;
          box(c, 1.0, 0.06, 1.0, m.st, b.x, 0.33, b.z);
          box(c, 1.1, 0.12, 1.1, m.wood, b.x, 0.06, b.z);
          box(c, 1.0, 0.1, 1.0, m.wood, b.x, 0.17, b.z);
          box(c, 0.9, 0.08, 0.9, m.wood, b.x, 0.26, b.z);
        }
        // pezzo diagonale (dal punto fisso sull'anta in cima al palo) e pistone telescopico fin sotto il braccio
        o.diag = rod(MON, 0.09, m.or);
        if (st.pistons) o.pist = pistonObj(MON);
      }
    // X di montaggio sulle estremita' dei bracci dx (si toglie a motore bullonato)
    PO.tx = st.legs && st.tempX ? [0, 1, 2, 3].map((i) => rod(MON, i < 2 ? 0.07 : 0.06, m.ye)) : null;
    // ---------- testa e braccio centrale: la testa va su coi bracci sx ----------
    F.pend = null;
    F.disc = null;
    PO.head = null;
    PO.pend = null;
    if (st.head) {
      // bracci sx ancora sdraiati: il corpo motore resta sulla sua torretta in coda, col braccio centrale disteso in avanti
      const rest = st.legs && !st.headOn;
      PO.rest = rest;
      // (foto 2, 5) a riposo il corpo motore sta VICINO alle teste dei bracci sx ma non attaccato, sopra un sostegno
      // telescopico in coda; quando il motore e' montato su, il sostegno si abbassa
      // (foto 68) sostegni del viaggio sotto il corpo motore e appoggio della punta del braccio centrale
      PO.sup = PO.asup = null;
      PO.supX = null;
      const TH = F.trasp;
      if (TH && st.legs) {
        const sg = (PO.sup = new THREE.Group());
        MON.add(sg);
        const [lx, ly] = TH.headLo;
        for (const s of [-1, 1]) {
          const z = s * HD.AZ,
            y0 = F.deckY(lx);
          for (const dx of [-0.35, 0.35]) box(sg, 0.2, ly - y0, 0.2, m.or, lx + dx, (ly + y0) / 2, z);
          box(sg, 1.0, 0.08, 0.6, m.or2, lx, ly - 0.04, z);
        }
        const ag = (PO.asup = new THREE.Group());
        MON.add(ag);
        const [XA, lo] = TH.armSup,
          y0 = F.deckY(XA);
        for (const s of [-1, 1]) {
          box(ag, 0.2, lo - 0.1 - y0, 0.2, m.ye, XA, (lo - 0.1 + y0) / 2, s * 0.35);
          box(ag, 0.5, 0.04, 0.4, m.st, XA, y0 + 0.02, s * 0.35);
        }
        sq(ag, V(XA, y0 + 0.1, -0.35), V(XA, lo - 0.2, 0.35), 0.08, m.ye);
        box(ag, 0.6, 0.1, 0.95, m.or2, XA, lo - 0.05, 0);
        box(ag, 0.62, 0.04, 0.97, m.rub, XA, lo - 0.005, 0);
      }
      F._signFold = st.signFold;
      const head = headBody(MON, rest);
      F._signFold = false;
      PO.head = head;
      if (st.arm) {
        const pend = pendulum(MON, st.disc);
        pend.userData.disc.visible = st.disc;
        PO.pend = pend;
        F.pend = pend;
        F.disc = pend.userData.disc.userData.rot;
        /* (foto 62) il braccio centrale resta attaccato al motore, in mezzo ai bracci sx: lo tiene la fune della
           carrucola sulla X fissa del lato sx mentre si alza il motore; a motore bullonato e X dx tolte la carrucola
           lo accompagna giu' fino in posizione (armRel da 0 a 1) */
        if (!rest && !st.disc) {
          const PL = V(-PXof(-1), 1.55 + FRY.TR_H + 0.42, 0);
          PO.PL = PL;
          const pg = (PO.pulley = new THREE.Group());
          MON.add(pg);
          const wh = cyl(pg, 0.2, 0.2, 0.08, m.st, PL.x, PL.y, 0, 18);
          wh.rotation.x = Math.PI / 2;
          for (const s of [-1, 1]) box(pg, 0.06, 0.5, 0.04, m.or2, PL.x, PL.y - 0.2, s * 0.07);
          box(pg, 0.3, 0.06, 0.3, m.or2, PL.x, PL.y - 0.44, 0);
          box(pg, 0.36, 0.3, 0.26, m.red, PL.x + 0.45, PL.y - 0.3, 0); // argano a mano della carrucola
          PO.rope = rod(MON, 0.014, m.dk);
        }
      }
    }
    // la gondola da montare non scompare mai: prima e' il centro da viaggio sul ribassato coi suoi 4 gruppi di sedili;
    // poi si allarga sui sostegni, 50 cm sotto la sua posizione (il braccio la tira su quando si attacca)
    if (st.discSt === "chiuso") centroViaggio(MON);
    if (st.discSt === "aperto" || st.discSt === "sedili4") {
      const DROP = 0.5;
      const pg = pendulum(MON, true);
      pg.position.copy(FRY.PIV).add(V(0, -DROP, 0));
      F._pgAsm = pg;
      // sostegni (i tubi zincati del viaggio) sotto la struttura allargata
      const yU = FRY.PIV.y - FRY.ARM - DROP - 0.45;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8,
          x = Math.cos(a) * 2.9,
          z = Math.sin(a) * 2.9,
          y0 = Math.abs(z) < 1.45 ? F.deckY(x) : 0;
        box(MON, 0.12, yU - y0, 0.12, m.st, x, (y0 + yU) / 2, z);
        box(MON, 0.4, 0.04, 0.4, m.st, x, y0 + 0.02, z);
        box(MON, 0.3, 0.05, 0.3, m.ye, x, yU - 0.02, z);
      }
      // i 4 gruppi del centro da viaggio, appoggiati davanti finche' non si montano
      if (st.discSt === "aperto")
        for (let i = 0; i < 4; i++) {
          const u = seatUnit(MON);
          u.position.set(-4.2 + i * 2.8, 0, 6.2);
        }
    }
    if (st.discSt === "aperto" || st.discSt === "sedili4") {
      const pg = F._pgAsm;
      const dk = pg.userData.disc;
      pg.updateMatrixWorld(true);
      const inDisc = new Set();
      dk.traverse((o) => inDisc.add(o));
      pg.traverse((o) => {
        if (o.isMesh && !inDisc.has(o)) o.visible = false;
      });
      const units = dk.userData.units || [];
      units.forEach((u, i) => (u.visible = st.discSt === "sedili4" && (i % 4 === 1 || i % 4 === 2)));
    }
    F.poseAsm(st);
    MON.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = !o.isInstancedMesh || !o.userData.base; // le lampadine non fanno ombra
    });
    return true;
  };
  F.setAsm(FINAL);

  /* ================== SMONTATO ================== */
  const SMO = new THREE.Group();
  root.add(SMO);
  F.smo = SMO;
  {
    const TRS = trailer(SMO, { jacks: true });
    // torretta in coda col corpo motore (piu' alta: sotto passano i sedili sul centro del piatto)
    /* foto 45 (vista pubblico), 2 e 5: braccio centrale disteso in basso sopra i sedili, il rosone in fondo al braccio
       in coda sopra lo stabilizzatore dx, il motore verso la coda; sopra i bracci sx, sopra ancora i bracci dx */
    /* foto 45, 2, 5 + indicazioni: il braccio centrale disteso in basso sopra i sedili arriva a misura alla fine
       INTERNA delle X chiuse davanti (x = -6.55); il corpo motore in coda finisce vicino alla fine interna delle X
       chiuse dietro. I bracci restano attaccati al loro attacco stabilizzatore-braccio (palo): sx col perno davanti
       sul collo d'oca (allungato), teste vicine al motore; dx col perno in coda, sopra a tutto, passano sopra il motore. */
    const HY = 3.4;
    const lS = F.LEGS.find((l) => l.sx < 0 && l.sz > 0),
      dS = lS.b.clone().sub(lS.a).normalize();
    const HROT = -Math.PI - Math.atan2(dS.y, dS.x);
    // estremita' dell'attacco sx (rispetto all'asse) dopo la rotazione
    const eS = lS.a.clone().sub(FRY.PIV).addScaledVector(dS, 0.95).applyAxisAngle(V(0, 0, 1), HROT);
    // asse del corpo motore: i bracci sx (teste vicine agli attacchi sx) arrivano col perno sul palo a x = -PX0
    const TX = -PX0 + lS.L * lS.hg - eS.x + 0.24 - LTOP;
    F.trasp = { TX, HY, armEnd: TX - (FRY.ARM - 1.55), headEnd: TX + HD.TOP, prot: -Math.PI / 2 + 0.012 };
    const head = headBody(SMO, true);
    head.position.set(TX, HY, 0);
    /* foto 53, 55: il corpo motore e' girato col lato degli attacchi dei bracci in alto verso la coda (vicino ai
       pistoni dei bracci dx), il braccio centrale (che gira sull'asse) esce in avanti sopra i sedili */
    /* attacchi del lato sx girati in orizzontale verso le teste dei bracci sx (allineati, vicini ma staccati),
       quelli del lato dx scendono in avanti; il braccio centrale esce in mezzo ai bracci sx */
    head.rotation.z = HROT;
    F._thead = head;
    F._tpist = [];
    F.trasp.hrot = HROT;
    head.updateMatrixWorld(true);
    const HB = new THREE.Box3().setFromObject(head);
    // sostegno sotto l'attacco che scende (foto 56), dal piano del rimorchio
    {
      let lo = null;
      const v = V(0, 0, 0);
      head.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh) return;
        const pa = o.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i);
          o.localToWorld(v);
          if (!lo || v.y < lo.y) lo = v.clone();
        }
      });
      for (const s of [-1, 1]) {
        const z = s * HD.AZ;
        const y0 = F.deckY(lo.x);
        for (const dx of [-0.35, 0.35]) box(SMO, 0.2, lo.y - y0, 0.2, m.or, lo.x + dx, (lo.y + y0) / 2, z);
        box(SMO, 1.0, 0.08, 0.6, m.or2, lo.x, lo.y - 0.04, z);
      }
      F.trasp.headLo = lo.toArray().map((q) => +q.toFixed(2));
    }
    F.trasp.headBox = [HB.min.toArray(), HB.max.toArray()].map((v) => v.map((q) => +q.toFixed(2)));
    const pd = pendulum(SMO, false);
    pd.userData.disc.visible = false;
    pd.position.set(TX, HY, 0);
    const TILT = 0.012; // braccio leggermente riabbassato verso la punta
    pd.rotation.z = -Math.PI / 2 + TILT;
    // appoggio della punta del braccio sul collo d'oca, alla fine interna delle X davanti
    /* appoggio del braccio (si smonta al montaggio) all'inizio del rialzo del collo d'oca */
    {
      const XA = Math.max(-4.75, F.trasp.armEnd + 0.45);
      pd.updateMatrixWorld(true);
      let lo = 1e9;
      const v = V(0, 0, 0);
      pd.traverseVisible((o) => {
        if (!o.isMesh || o.isInstancedMesh) return;
        const pa = o.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i);
          o.localToWorld(v);
          if (Math.abs(v.x - XA) < 0.35) lo = Math.min(lo, v.y);
        }
      });
      const y0 = F.deckY(XA);
      for (const s of [-1, 1]) {
        box(SMO, 0.2, lo - 0.1 - y0, 0.2, m.ye, XA, (lo - 0.1 + y0) / 2, s * 0.35);
        box(SMO, 0.5, 0.04, 0.4, m.st, XA, y0 + 0.02, s * 0.35);
      }
      sq(SMO, V(XA, y0 + 0.1, -0.35), V(XA, lo - 0.2, 0.35), 0.08, m.ye);
      box(SMO, 0.6, 0.1, 0.95, m.or2, XA, lo - 0.05, 0);
      box(SMO, 0.62, 0.04, 0.97, m.rub, XA, lo - 0.005, 0);
      F.trasp.armSup = [XA, +lo.toFixed(2)];
    }
    /* bracci laterali sdraiati, braccetti rientrati, attaccati ai pali (attacco stabilizzatore-braccio):
       - lato sx: perno sul palo davanti (collo d'oca), teste verso il motore, vicine agli ovali ma staccate
       - lato dx sopra: perno sul palo in coda, teste verso il collo d'oca, passano sopra il motore */
    const posts = [],
      pistTo = [];
    {
      const lsx = F.LEGS.find((l) => l.sx < 0),
        ldx = F.LEGS.find((l) => l.sx > 0);
      /* bracci DRITTI (non obliqui), uno appoggiato sull'altro sopra lo stabilizzatore di ogni fianco (z = +-ZL):
         sotto i sx, sopra i dx; scale in alto, luci sulla faccia verso il pubblico (+z) */
      // teste dei bracci sx: staccate dal corpo motore ma poco (si misura il corpo motore all'altezza dei bracci sx)
      let hx = 1e9;
      {
        const v = V(0, 0, 0),
          y0 = HY + 1.04 - 0.5,
          y1 = HY + 1.04 + 0.5;
        head.traverse((o) => {
          if (!o.isMesh || o.isInstancedMesh) return;
          const pa = o.geometry.attributes.position;
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i);
            o.localToWorld(v);
            if (v.y > y0 && v.y < y1 && Math.abs(v.z) > 0.6 && Math.abs(v.z) < 1.4) hx = Math.min(hx, v.x);
          }
        });
      }
      // teste dei bracci sx allineate agli attacchi sx del corpo motore, vicine ma non attaccate
      const xTop = TX + eS.x - 0.24 + LTOP; // il braccio vero comincia a LTOP: 24 cm dall'attacco sx
      const ZL = ZA,
        YS = HY + eS.y, // asse bracci sx = asse degli attacchi sx girati
        YD = YS + 1.4; // bracci dx appoggiati sopra
      // out scelto perche' la scala (lato +x locale) venga in alto e le luci (lato out) verso il pubblico
      const outOf = (dirx, z, lad) => (lad ? V(0, 0, dirx < 0 ? -1 : 1) : V(0, 0, 1));
      for (const z of [-ZL, ZL]) {
        const lad = z < 0 ? 1 : 0;
        const lg = leg(SMO, V(xTop, YS, z), V(xTop - lsx.L, YS, z), outOf(-1, z, lad), { ext: 0, ladder: lad, lights: z > 0, hinge: lsx.hg, top: LTOP });
        posts.push(legPt(lg, lsx.L * lsx.hg));
        pistTo.push(legPt(lg, lsx.L * lsx.hg - PIST_D));
        (F.legSmo = F.legSmo || [])[z > 0 ? 2 : 0] = { q: lg.quaternion.clone(), pos: lg.position.clone(), pin: posts[posts.length - 1].clone() };
      }
      const xPin = PX0; // perno dei bracci dx sul palo in coda, ai lati del quadro PLC
      for (const z of [-ZL, ZL]) {
        const lad = z < 0 ? 1 : 0;
        const x0 = xPin - ldx.L * ldx.hg;
        const lg = leg(SMO, V(x0, YD, z), V(x0 + ldx.L, YD, z), outOf(1, z, lad), { ext: 0, ladder: lad, lights: z > 0, hinge: ldx.hg, top: LTOP });
        posts.push(legPt(lg, ldx.L * ldx.hg));
        pistTo.push(legPt(lg, ldx.L * ldx.hg - PIST_D));
        (F.legSmo = F.legSmo || [])[z > 0 ? 3 : 1] = { q: lg.quaternion.clone(), pos: lg.position.clone(), pin: posts[posts.length - 1].clone() };
      }
      // i dx appoggiati sopra i sx: tasselli fra i due (dove c'e' la scala passano ai suoi lati)
      for (const z of [-ZL, ZL]) for (let x = xTop - 1.2; x > xPin - ldx.L * ldx.hg + 0.4; x -= 3.0) {
        const yb = YS + 0.43,
          yt = YD - 0.43;
        for (const dz of z < 0 ? [-0.27, 0.27] : [0]) box(SMO, 0.3, yt - yb, z < 0 ? 0.1 : 0.5, m.wood, x, (yb + yt) / 2, z + dz);
      }
      F.trasp.sxTop = xTop;
      F.trasp.posts = posts.map((p) => p.toArray().map((v) => +v.toFixed(2)));
    }
    // nel ribassato: centro del piatto col rosone, il motore e 4 gruppi da 4 sedili
    centroViaggio(SMO);
    /* i 4 stabilizzatori chiusi (foto 5, in blu): ante lungo i fianchi e X ritte, girate verso l'interno,
       gia' collegate con le cerniere (si aprono insieme alle ante); la X fissa di mezzo resta sul collo d'oca */
    for (const s of [-1, 1])
      for (const sx of [-1, 1]) {
        const { pp, dir } = stabX(SMO, sx, s, 0);
        // il pezzo diagonale resta attaccato al loro punto fisso, coricati sull'anta verso il centro
        const back = (d, dz) => {
          const q = pp.clone().addScaledVector(dir, -d);
          q.z += dz;
          q.y = F.deckY(q.x) + 0.18;
          return q;
        };
      }
    // pali degli stabilizzatori ritti sotto i perni: il braccio resta attaccato al suo palo (attacco stabilizzatore-braccio)
    posts.forEach((P, ip) => {
      /* come da montato (foto 5): dal punto fisso sull'anta, PP_D verso il centro dal palo, il pezzo obliquo sale
         in cima al palo e il pistone sale fino al braccio, nello stesso punto del braccio */
      {
        const sgx = Math.sign(P.x),
          pp = V(P.x - sgx * PP_D, 0, P.z);
        pp.y = F.deckY(pp.x) + 0.18;
        box(SMO, 0.5, 0.12, 0.36, m.or2, pp.x, pp.y - 0.03, pp.z);
        const ptop = V(P.x, P.y - 0.35, P.z);
        sq(SMO, pp.clone().add(V(sgx * 0.15, 0, 0)), ptop, 0.16, m.or);
        box(SMO, 0.42, 0.14, 0.42, m.or2, ptop.x, ptop.y, ptop.z);
        telePiston(SMO, pp.clone().add(V(-sgx * 0.12, 0, 0)), pistTo[ip], true);
        (F._tpist = F._tpist || []).push([pp.clone().add(V(-sgx * 0.12, 0, 0)), pistTo[ip]]);
      }
      // l'attacco stabilizzatore-braccio resta SULLO stabilizzatore: la parte telescopica dell'anta arriva fino al palo
      {
        const xe = Math.sign(P.x) * PXof(Math.sign(P.x)),
          ya = F.deckY(P.x) + 0.15,
          z = Math.sign(P.z) * ZA;
        const L = Math.abs(P.x - xe) + 0.3;
        box(SMO, L, 0.26, 0.3, m.or, (P.x + xe) / 2 + Math.sign(P.x) * 0.15, ya, z);
        box(SMO, 0.08, 0.3, 0.34, m.or2, xe, ya, z);
        box(SMO, 0.5, 0.06, 0.5, m.or2, P.x, ya + 0.16, P.z);
      }
      const y0 = F.deckY(P.x) + 0.3,
        y1 = P.y - 0.12;
      box(SMO, 0.34, y1 - y0, 0.34, m.or, P.x, (y0 + y1) / 2, P.z);
      box(SMO, 0.36, 0.12, 0.36, m.wh, P.x, y1 - 0.5, P.z);
      box(SMO, 0.5, 0.05, 0.5, m.st, P.x, y0 + 0.03, P.z);
      // forcella in cima al palo e perno
      for (const k of [-1, 1]) box(SMO, 0.12, 0.42, 0.46, m.or2, P.x + k * 0.2, y1 + 0.12, P.z);
      const pn = cyl(SMO, 0.07, 0.07, 0.62, m.st, P.x, P.y, P.z, 12);
      pn.rotation.z = Math.PI / 2;
    });
    // scritta FRYSBEE smontata in 3 pezzi richiusi a pacco, ritta sul collo d'oca
    {
      const sg = frysSign(true);
      sg.position.set(-6.4, 1.58, 0);
      SMO.add(sg);
      for (const x of [-6.95, -5.85]) box(SMO, 0.12, 0.25, 0.5, m.or2, x, 1.68, 0);
    }
    // quadro PLC sotto il telo, in coda tra i due pali (foto 1 e 5)
    {
      const tarp = new THREE.MeshStandardMaterial({ color: 0xe86a1c, roughness: 0.95, metalness: 0 });
      box(SMO, 0.9, 1.4, 1.5, tarp, PX0 + 0.6, 1.32 + 0.7, 0); // grandezza solita, a fine rimorchio, i pali dx ai suoi lati
    }

    // secondo rimorchio, motrice e cassa (per i primi passaggi del montaggio)
    const T2 = secondoRimorchio(SMO, true);
    T2.position.set(1.5, 0, -8);
    F.t2 = T2;
    // un altro secondo rimorchio uguale, carico (cassa, sedili, pedana, gruppo), per il viaggio dietro al suo Scania
    F.buildT2 = (p) => secondoRimorchio(p, true);
    const MOT = motrice(SMO);
    F.smoMot = MOT;
    const CG = cassa(SMO, 9.6, 15.6);
    F.smoCassa = CG;
    F.setSmo = (o = {}) => {
      MOT.visible = !!o.mot;
      TRS.userData.jacks.visible = !!o.jacks; // rimorchio stabilizzato coi piedini
      MOT.position.set(TFE + 1.3 - (o.mot === "via" ? 7 : 0), 0, 0);
      T2.visible = !!o.t2;
      if (o.t2 === "davanti") T2.position.set(-1.5, 0, 15.5);
      else T2.position.set(1.5, 0, -8);
      T2.userData.cassa.visible = !o.cassaGiu && !o.noCassa;
      CG.visible = !!o.cassaGiu && !o.noCassa;
    };
    F.setSmo({});
  }

  F.setState = (s) => {
    MON.visible = s === "montato";
    SMO.visible = s === "smontato";
  };
  /* programma automatico (usato anche nel collaudo):
     - consenso (maniglioni chiusi, consenso motori); il piatto gira solo in cima alle salite (punto morto)
     - il dondolio aumenta regolarmente fino al massimo: 90 gradi per lato (180 in tutto)
     - a meta' giro il dondolio diminuisce e poi riprende fino a tornare a 180
     - finale progressivo, leggermente forzato ma non troppo: il dondolio si arresta man mano fino a fermarsi
     - a braccio fermo il piatto si riallinea con un'entrata davanti alla scalinata */
  F.programma = (() => {
    const T = 7.3, // periodo del pendolo (braccio 13,25 m)
      W = 0.65, // giri del piatto: rad/s a regime
      ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
    const fasi = [
      [0, 6, "Consenso"],
      [6, 56, "Dondolio che aumenta regolarmente"],
      [56, 76, "Massimo: 90 gradi per lato (180)"],
      [76, 88, "Meta' giro: il dondolio diminuisce"],
      [88, 100, "Riprende fino a 180"],
      [100, 118, "Massimo: 90 gradi per lato (180)"],
      [118, 148, "Finale: si arresta man mano (frenata leggermente forzata)"],
      [148, 152, "Fermo"],
    ];
    const durata = 152;
    const amp = (t) => {
      if (t < 6) return 0;
      if (t < 56) return 90 * ((t - 6) / 50);
      if (t < 76) return 90;
      if (t < 88) return 90 - 50 * ease((t - 76) / 12);
      if (t < 100) return 40 + 50 * ease((t - 88) / 12);
      if (t < 118) return 90;
      if (t < 148) return 90 * Math.pow(1 - (t - 118) / 30, 1.6);
      return 0;
    };
    /* il piatto gira solo in cima a ogni salita, l'attimo prima che il braccio torni indietro (dove non dondola):
       la spinta e' massima al punto morto e nulla in basso, dove il braccio corre */
    const omega = (t) => {
      if (t < 6 || t >= 148) return 0;
      const s = Math.sin((2 * Math.PI * (t - 6)) / T) ** 2;
      return W * 1.6 * s * s * s * Math.min(1, amp(t) / 30);
    };
    // angolo del piatto: integrale della velocita' (calcolato una volta sola, a passi di 0,05 s)
    const SPD = 0.05,
      SP = [0];
    for (let i = 1; i * SPD <= durata + 1; i++) SP.push(SP[i - 1] + omega((i - 1) * SPD) * SPD);
    const spinAt = (t) => {
      const u = Math.max(0, t) / SPD,
        i = Math.min(SP.length - 2, Math.floor(u));
      return SP[i] + (SP[i + 1] - SP[i]) * (u - i);
    };
    let ph = 0,
      lastT = 0;
    const stato = (t) => {
      const A = amp(t);
      const sw = ((A * Math.PI) / 180) * Math.sin((2 * Math.PI * Math.max(0, t - 6)) / T);
      const f = fasi.find((q) => t >= q[0] && t < q[1]) || fasi[fasi.length - 1];
      return { sw, spin: spinAt(t), amp: A, fase: f[2], consenso: t >= 2 };
    };
    return { durata, fasi, amp, omega, stato, T };
  })();
  F.setSwing = (a, spin = 0) => {
    // oscilla lungo il rimorchio (attorno all'asse z), fino a 90 gradi per parte
    if (F.pend) F.pend.rotation.z = a;
    if (F.disc) F.disc.rotation.y = spin;
  };
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.isInstancedMesh || !o.userData.base; // le lampadine non fanno ombra
      o.receiveShadow = true;
    }
  });
  F.setState("montato");
  return F;
}
