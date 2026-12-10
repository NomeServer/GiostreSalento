import * as THREE from "three";
import { funledColor } from "../../engine/funled.js";
import {
  V,
  box,
  cyl,
  rbox,
  beam,
  rod,
  tube,
  mesh,
  merge,
  xf,
  lerp,
  clamp,
  smooth,
  rng,
  std,
  phys,
  canvas,
  tex,
  pixels,
  ledMesh,
} from "../../engine/util.js";
import { M, textTex } from "../../engine/materials.js";
import { FX, PROGRAMS } from "../../engine/lightsfx.js";
import { buildScania } from "../../engine/fleet.js";

/* ===== FREE STYLE (Marsico) – braccio a 360 gradi con 4 gondole da 4 posti =====
   Rimorchio lungo x (collo d'oca a -x, ruote a +x), pubblico verso +z. Misure tutte qui sotto: PY perno, W2 mezza pedana, XR/XL telai delle ante. */
export const PY = 13.4,
  DUP = 2.08,
  DDN = 1.5,
  DTR = 1.0,
  XR = 6.2,
  XL = -7.42,
  HY = 4.35,
  HYL = 3.85,
  HD = 0,
  HYR = HY,
  TX = 6.35,
  GR = 2.85,
  GY = -10.25,
  AL = GY + 1.35,
  W2 = 4.5,
  WZ = 3.75,
  ZE = 1.06 + WZ,
  SX = W2 + 0.62,
  ZA = 1.9,
  ZB = 3.25,
  ZF = 6.25,
  ZP0 = 6.27,
  ZP1 = 7.67,
  ZPC = 6.97,
  KPX = -7.9,
  AXL = 3.8,
  HX = 1.2;
const LL = { dx: -XL - HX, dy: PY - 0.2 - HYL },
  LR = { dx: XR - HX, dy: PY - 0.2 - HY },
  lenL = Math.hypot(LL.dx, LL.dy),
  lenR = Math.hypot(LR.dx, LR.dy);
export const ANGL = Math.atan2(LL.dx, LL.dy),
  ANGR = Math.atan2(LR.dx, LR.dy);
const SEATX = [-0.81, -0.27, 0.27, 0.81],
  ZH = 1.03,
  ZWB = (x) => ZH,
  SZB = (x) => 1.4,
  ZTR = 1.66,
  YOS = (x) => 0; // ZWB: mezza larghezza di telaio rosso e base dell'anta (uguale ai due lati); SZB: cerniera degli stabilizzatori; ZTR: rimorchio allargato in coda per tenere dentro gli stabilizzatori destri chiusi
export function buildFreestyle(scene) {
  const F = { root: new THREE.Group(), col: [], on: false, gond: [], seats: [], lamps: [] };
  scene.add(F.root);
  const R = F.root;
  const B = phys(
      { color: 0x0a58c6, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 },
      { macro: { scale: 0.3, amount: 0.25, rough: 0.2, tint: [0.6, 0.6, 0.65] } },
    ),
    Wt = phys(
      { color: 0xd9dbdd, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 },
      { macro: { scale: 0.3, amount: 0.22, rough: 0.2, tint: [0.75, 0.72, 0.68] } },
    ),
    Rd = phys(
      { color: 0xc40c18, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15 },
      { macro: { scale: 0.3, amount: 0.22, rough: 0.2, tint: [0.6, 0.5, 0.5] } },
    ),
    Gz = M.galv,
    Ch = M.inox,
    Dk = std({ color: 0x15171a, roughness: 0.7 }),
    Gr = std({ color: 0x3a3d41, roughness: 0.6, metalness: 0.3 }),
    Tl = std(
      { color: 0x1b4c66, roughness: 0.9, side: THREE.DoubleSide },
      { macro: { scale: 0.5, amount: 0.4, rough: 0.1, tint: [0.55, 0.6, 0.62] } },
    ),
    Pk = std({ color: 0xd8207a, roughness: 0.5 }),
    Sk = std({ color: 0x0c0c0e, roughness: 0.62 });
  // lamiera forata zincata delle pedane
  const holes = canvas(512, 512, (g) => {
      g.fillStyle = "#9a9da0";
      g.fillRect(0, 0, 512, 512);
      const r = rng(4);
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          g.fillStyle = "#16181a";
          g.fillRect(x * 32 + 9 + (y & 1 ? 16 : 0), y * 32 + 10, 13, 11);
          g.fillStyle = "rgba(255,255,255,.35)";
          g.fillRect(x * 32 + 9 + (y & 1 ? 16 : 0), y * 32 + 21, 13, 3);
        }
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "40,40,40"},.10)`;
        g.fillRect(r() * 512, r() * 512, 3, 2);
      }
      g.fillStyle = "rgba(30,30,32,.8)";
      g.fillRect(0, 0, 512, 5);
    }),
    mStep = std(
      { color: 0x9a9da1, metalness: 0.6, roughness: 0.42 },
      { macro: { scale: 0.5, amount: 0.4, rough: 0.2, tint: [0.6, 0.57, 0.52] } },
    ),
    mTr = std({
      map: M.tread2.map,
      normalMap: M.tread2.normalMap,
      bumpMap: M.tread2.bumpMap,
      bumpScale: M.tread2.bumpScale,
      roughness: 0.38,
      metalness: 0.55,
      color: 0xeef2ff,
    }),
    mHole = std({ map: tex(holes, { srgb: true }), metalness: 0.55, roughness: 0.5, color: 0xd6d8da });
  const add = (p, list, m, sh = true) => {
    if (!list.length) return null;
    const o = mesh(list, m, sh);
    p.add(o);
    return o;
  };
  const G = (p, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  };
  const pr = (h0, h1, ch, h, dz = 1) => {
    const ring = (q, y) => {
        const k = Math.min(ch, q * 0.9);
        return [
          [q, q - k],
          [q - k, q],
          [-q + k, q],
          [-q, q - k],
          [-q, -q + k],
          [-q + k, -q],
          [q - k, -q],
          [q, -q + k],
        ].map(([x, z]) => [x, y, z * dz]);
      },
      a = ring(h0, h / 2),
      b = ring(h1, -h / 2),
      v = [];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      v.push(...a[i], ...a[j], ...b[i], ...b[i], ...a[j], ...b[j]);
      if (i > 0 && i < 7) {
        v.push(...a[0], ...a[i + 1], ...a[i], ...b[0], ...b[i], ...b[i + 1]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  };
  const floorG = (w, d, x, y, z, s = 1.1) => {
    const q = new THREE.PlaneGeometry(w, d),
      u = q.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * w) / s, (u.getY(i) * d) / s);
    q.rotateX(-Math.PI / 2);
    q.translate(x, y, z);
    return q;
  };

  /* ========== RIMORCHIO (rifatto da zero dalle foto) ==========
     semirimorchio blu: collo d'oca rialzato a sinistra (x < 0) dove si attacca la motrice, pianale basso in mezzo, 3 assi a destra (ruote).
     Alle due estremita' i telai rossi con la X: sopra ci sono le cerniere delle ante grandi (gambe), sui fianchi le cerniere degli stabilizzatori. */
  const mesh2 = (ge, m) => {
    const o = new THREE.Mesh(ge, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  // piastra sagomata: punti [x, y] nel piano XY, spessore t lungo z (centrata in z)
  const plXY = (pts, t, z = 0, holes = []) => {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    for (const h of holes) sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    const e = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 16 });
    e.translate(0, 0, z - t / 2);
    return e;
  };
  // piastra sagomata nel piano ZY: punti [z, y], spessore t lungo x (centrata in x)
  const plZY = (pts, t, x = 0, holes = []) => {
    const e = plXY(pts, t, 0, holes);
    e.rotateY(-Math.PI / 2);
    e.translate(x, 0, 0);
    return e;
  };
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
  const b = [],
    r = [],
    g = [],
    d = [],
    c = [],
    al = [],
    wt = [],
    dk = [];
  const TY = 0.8; // piano del rimorchio (sopra le travi)
  // due travi a doppio T lungo tutto il pianale, longheroni esterni con la riga bianca, traverse
  for (const s of [-1, 1]) {
    // pianale ribassato (dal collo d'oca alle ruote) e coda sopra gli assi
    b.push(
      box(7.05, 0.42, 0.09, -1.525, 0.43, s * 0.55),
      box(7.05, 0.05, 0.3, -1.525, 0.635, s * 0.55),
      box(7.05, 0.05, 0.3, -1.525, 0.225, s * 0.55),
    );
    b.push(
      box(4.35, 0.42, 0.09, 4.175, 0.58, s * 1.0),
      box(4.35, 0.05, 0.3, 4.175, 0.785, s * 1.0),
      box(4.35, 0.05, 0.3, 4.175, 0.375, s * 1.0),
      box(0.3, 0.6, 0.09, 2.05, 0.48, s * 0.55),
      beam([2.05, 0.58, s * 0.55], [2.7, 0.58, s * 1.0], 0.09, 0.42),
    );
    b.push(box(6.85, 0.26, 0.08, -1.625, 0.51, s * 1.2), box(6.85, 0.05, 0.16, -1.625, 0.63, s * 1.17));
    wt.push(box(6.85, 0.05, 0.012, -1.625, 0.45, s * 1.245));
    b.push(box(0.55, 0.26, 0.08, 6.08, 0.66, s * 1.2), box(0.55, 0.05, 0.16, 6.08, 0.78, s * 1.17));
    wt.push(box(0.55, 0.05, 0.012, 6.08, 0.6, s * 1.245));
    // collo d'oca: travi alte, fianchi chiusi e scalino verso il pianale basso
    b.push(
      box(3.5, 0.46, 0.09, -6.75, 1.07, s * 0.55),
      box(3.5, 0.05, 0.3, -6.75, 1.28, s * 0.55),
      box(3.5, 0.36, 0.08, -6.75, 1.12, s * 1.2),
    );
    wt.push(box(3.5, 0.05, 0.012, -6.75, 1.02, s * 1.245));
    b.push(box(0.6, 0.5, 0.08, -4.9, 0.92, s * 1.2));
    b.push(beam([-5.05, 1.28, s * 0.55], [-4.55, 0.65, s * 0.55], 0.09, 0.3));
    // ruote: 3 assi gemellati, cerchi zincati, mozzi, parafanghi
    for (const x of [AXL - 1.4, AXL, AXL + 1.4]) {
      for (const z of [1.2, 1.48]) {
        d.push(cyl(0.53, 0.53, 0.27, 36, x, 0.53, s * z, Math.PI / 2));
        c.push(cyl(0.33, 0.33, 0.275, 28, x, 0.53, s * z, Math.PI / 2));
      }
      c.push(cyl(0.15, 0.17, 0.12, 20, x, 0.53, s * 1.65, Math.PI / 2));
      for (let k = 0; k < 10; k++)
        c.push(
          cyl(0.018, 0.018, 0.04, 6, x + Math.cos(k * 0.628) * 0.23, 0.53 + Math.sin(k * 0.628) * 0.23, s * 1.615, Math.PI / 2),
        );
      dk.push(box(0.08, 0.08, 3.1, x, 0.53, 0));
    }
    dk.push(box(4.3, 0.03, 0.62, AXL, 1.12, s * 1.34), box(4.3, 0.16, 0.03, AXL, 1.05, s * 1.6));
    // coda allargata: longherone esterno, mensole e riga bianca; scivolo verso il pianale stretto
    b.push(
      box(5.0, 0.18, 0.08, 3.92, 1.15, s * ZTR),
      box(5.0, 0.04, 0.2, 3.92, 1.225, s * (ZTR - 0.06)),
      beam([1.42, 1.15, s * ZTR], [0.62, 0.51, s * 1.2], 0.08, 0.18),
    );
    wt.push(box(5.0, 0.04, 0.012, 3.92, 1.11, s * (ZTR + 0.045)));
    for (const x of [1.6, 5.78, 6.36])
      b.push(box(0.1, 0.14, ZTR - 1.0, x, 1.15, (s * (ZTR + 1.0)) / 2), box(0.1, 0.56, 0.1, x, 0.88, s * ZTR));
    for (const q of [-2.15, 2.15]) dk.push(box(0.03, 0.34, 0.62, AXL + q, 0.96, s * 1.34));
    // piedi d'appoggio del collo d'oca (manovella)
    b.push(
      box(0.15, 0.7, 0.15, -5.6, 0.55, s * 0.95),
      box(0.11, 0.45, 0.11, -5.6, 0.23, s * 0.95),
      box(0.36, 0.04, 0.3, -5.6, 0.02, s * 0.95),
    );
    dk.push(box(0.06, 0.06, 0.3, -5.6, 0.8, s * 1.1));
  }
  for (let x = -4.9; x < 6.3; x += 0.9) if (x < -4.4 || x > 1.3) b.push(box(0.1, 0.3, 2.3, x, x < 2 ? 0.47 : 0.62, 0));
  for (let x = -8.3; x < -5.1; x += 0.75) b.push(box(0.1, 0.32, 1.8, x, 1.08, 0));
  // piano del collo d'oca a mandorlato, ralla e perno per la motrice, testata davanti
  al.push(box(3.5, 0.03, 2.4, -6.75, 1.317, 0));
  b.push(box(0.22, 0.56, 2.44, -8.42, 1.03, 0), box(1.6, 0.04, 1.6, KPX, 0.84, 0));
  c.push(cyl(0.045, 0.045, 0.14, 14, KPX, 0.76, 0));
  dk.push(box(0.03, 0.3, 0.5, -8.54, 1.05, 0.7), box(0.03, 0.3, 0.5, -8.54, 1.05, -0.7));
  // piano basso fra le ruote e il telaio di coda
  al.push(box(1.0, 0.012, 0.9, 5.6, 0.845, 0.55), box(1.0, 0.012, 0.9, 5.6, 0.845, -0.55));
  // sensore a tocco del rialzo: ferma la pedana mobile quando sale (foto 52)
  dk.push(rbox(0.14, 0.12, 0.1, 0.02, -4.62, 0.92, 0.95));
  c.push(rod([-4.62, 0.98, 0.95], [-4.62, 1.22, 0.95], 0.012));
  g.push(cyl(0.03, 0.03, 0.03, 12, -4.62, 1.24, 0.95));
  // impianto idraulico sotto: pompa, serbatoio, bombole, tubi
  b.push(rbox(1.4, 0.48, 0.42, 0.03, -3.0, 0.52, 1.0), rbox(0.7, 0.4, 0.38, 0.03, -4.0, 0.55, -1.0));
  g.push(cyl(0.2, 0.2, 1.0, 24, 0.2, 0.52, -1.0, 0, 0, Math.PI / 2), cyl(0.2, 0.2, 1.0, 24, 1.5, 0.52, -1.0, 0, 0, Math.PI / 2));
  for (const z of [0.86, 0.94, 1.02])
    dk.push(
      tube(
        [
          [-3.6, 0.72, z],
          [-2.0, 0.86, z],
          [-0.5, 0.8, z],
          [1.0, 0.84, z],
        ],
        0.016,
        20,
        6,
      ),
    );
  // coda: paraurti in alluminio, targa, fanali, cartelli 80 e 70, catarifrangenti
  al.push(box(0.1, 0.22, 2 * ZTR + 0.06, 6.42, 0.6, 0));
  b.push(box(0.12, 0.4, 2 * ZTR, 6.3, 0.66, 0));
  const pl = textTex(512, 120, (q) => {
    q.fillStyle = "#f2b418";
    q.fillRect(0, 0, 512, 120);
    q.fillStyle = "#111";
    q.font = "bold 84px Arial";
    q.textAlign = "center";
    q.fillText("CH 254VK", 256, 90);
  });
  F.tlM = new THREE.MeshStandardMaterial({ color: 0xb01010, emissive: 0xb01010, emissiveIntensity: 0.2, roughness: 0.3 });
  add(R, [rbox(0.06, 0.14, 0.42, 0.02, 6.48, 0.62, 1.0), rbox(0.06, 0.14, 0.42, 0.02, 6.48, 0.62, -1.0)], F.tlM, false);
  add(
    R,
    [box(0.012, 0.2, 0.4, 6.48, 0.86, 0.8), box(0.012, 0.2, 0.4, 6.48, 0.86, -0.8)],
    std({ color: 0xe8b020, roughness: 0.5 }),
    false,
  );
  add(R, [box(0.01, 0.22, 0.44, 6.475, 0.86, 0.8), box(0.01, 0.22, 0.44, 6.475, 0.86, -0.8)], Rd, false);
  {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), std({ map: pl, roughness: 0.5 }));
    o.rotation.y = Math.PI / 2;
    o.position.set(6.48, 0.62, -0.1);
    R.add(o);
  }
  {
    const sg = (t, z) => {
      const tx = textTex(128, 128, (q) => {
          q.fillStyle = "#fff";
          q.beginPath();
          q.arc(64, 64, 62, 0, 7);
          q.fill();
          q.strokeStyle = "#d01018";
          q.lineWidth = 14;
          q.beginPath();
          q.arc(64, 64, 54, 0, 7);
          q.stroke();
          q.fillStyle = "#111";
          q.font = "bold 58px Arial";
          q.textAlign = "center";
          q.textBaseline = "middle";
          q.fillText(t, 64, 68);
        }),
        o = new THREE.Mesh(new THREE.CircleGeometry(0.11, 28), std({ map: tx, roughness: 0.5 }));
      o.rotation.y = Math.PI / 2;
      o.position.set(6.485, 1.04, z);
      R.add(o);
    };
    sg("80", 0.45);
    sg("70", -0.45);
  }
  // ---- telai rossi alle due estremita': due colonne, traversa alta e bassa, piastra con la X, puntoni inclinati verso il centro ----
  for (const [x, y0, HY] of [
    [XR, 0.8, HYR],
    [XL, 1.32, HYL],
  ]) {
    const ins = -Math.sign(x),
      yT = HY - 0.26,
      ZC = ZWB(x),
      ZS = SZB(x) - 0.32; // in alto le orecchie delle gambe; ZC colonne, ZS cerniere stabilizzatori
    for (const s of [-1, 1]) {
      r.push(rbox(0.44, yT - y0, 0.4, 0.03, x, (yT + y0) / 2, s * ZC));
      // puntone inclinato verso l'interno del rimorchio
      r.push(
        beam([x + ins * 0.16, yT - 0.55, s * ZC], [x + ins * 1.75, y0 + 0.1, s * ZC], 0.26, 0.34),
        rbox(0.5, 0.16, 0.44, 0.03, x + ins * 1.75, y0 + 0.06, s * ZC),
      );
      // cerniere degli stabilizzatori sul fianco della colonna: due bandelle e il perno verticale
      for (const y of [1.55, yT - 0.35]) {
        for (const q of [-0.17, 0.17]) r.push(box(0.3, 0.06, 0.4, x, y + q, s * (ZS + 0.26)));
        g.push(cyl(0.06, 0.06, 0.58, 16, x, y, s * (ZS + 0.34)), cyl(0.08, 0.08, 0.05, 16, x, y + 0.3, s * (ZS + 0.34)));
      }
      // orecchie blu dove si impernia la gamba, perno grosso
      for (const q of [-0.19, 0.19])
        b.push(
          plXY(
            [
              [-0.34, yT - 0.02],
              [0.34, yT - 0.02],
              [0.2, HY],
              [-0.2, HY],
            ],
            0.07,
            s * ZC + q,
          ).translate(x, 0, 0),
        );
      b.push(
        cyl(0.2, 0.2, 0.07, 28, x, HY, s * ZC - 0.19, Math.PI / 2),
        cyl(0.2, 0.2, 0.07, 28, x, HY, s * ZC + 0.19, Math.PI / 2),
      );
      g.push(cyl(0.09, 0.09, 0.62, 18, x, HY, s * ZC, Math.PI / 2));
      // fascio di tubi idraulici rossi sulla colonna, con fascette
      for (let k = 0; k < 4; k++)
        r.push(
          rod(
            [x + ins * 0.25, y0 + 0.3, s * (ZC - 0.12 + k * 0.05)],
            [x + ins * 0.25, yT - 0.25, s * (ZC - 0.12 + k * 0.05)],
            0.014,
            6,
          ),
        );
      for (const y of [y0 + 0.8, yT - 0.7]) g.push(box(0.04, 0.05, 0.26, x + ins * 0.25, y, s * (ZC - 0.05)));
    }
    r.push(rbox(0.46, 0.4, 2 * ZC + 0.44, 0.03, x, yT - 0.2, 0), rbox(0.46, 0.3, 2 * ZC + 0.44, 0.03, x, y0 + 0.15, 0));
    b.push(box(0.5, 0.04, 2 * ZC + 0.5, x, yT + 0.02, 0));
    // piastra rossa con la X traforata (4 finestre triangolari)
    {
      const z0 = ZC - 0.2,
        ya = y0 + 0.3,
        yb = yT - 0.4,
        ym = (ya + yb) / 2,
        w = 0.22,
        k = (w * (yb - ya)) / (2 * z0);
      const tri = (p) => p;
      const P = [
          [-z0, ya],
          [z0, ya],
          [z0, yb],
          [-z0, yb],
        ],
        H = [
          tri([
            [-z0 + w, ya + 0.08],
            [z0 - w, ya + 0.08],
            [0, ym - k],
          ]),
          tri([
            [-z0 + w, yb - 0.08],
            [0, ym + k],
            [z0 - w, yb - 0.08],
          ]),
          tri([
            [-z0 + 0.08, ya + w],
            [-z0 + 0.08, yb - w],
            [-k * 0.9, ym],
          ]),
          tri([
            [z0 - 0.08, ya + w],
            [k * 0.9, ym],
            [z0 - 0.08, yb - w],
          ]),
        ];
      r.push(plZY(P, 0.06, x, H), plZY(P, 0.06, x + ins * 0.3, H));
    }
    // lamiera blu di copertura in basso fra le colonne
    b.push(box(0.06, 0.3, 2 * ZC, x - ins * 0.05, y0 + 0.45, 0));
  }
  // telaio di coda: scaletta verso il pubblico, cassetta grigia in alto
  {
    const x = XR + 0.25;
    for (const q of [-0.18, 0.18]) g.push(box(0.03, HY - 1.0, 0.03, x, (HY + 0.9) / 2 - 0.1, 0.92 + q));
    for (let y = 1.0; y < HY - 0.45; y += 0.3) g.push(box(0.025, 0.025, 0.36, x, y, 0.92));
  }
  {
    const x = XR + 0.45;
    add(R, [rbox(0.4, 0.46, 0.86, 0.03, x, HY - 0.6, -0.62)], std({ color: 0xa7a9a6, roughness: 0.5, metalness: 0.35 }));
    add(
      R,
      (() => {
        const l = [];
        for (let k = 0; k < 8; k++) l.push(box(0.012, 0.34, 0.03, x + 0.205, HY - 0.6, -0.95 + k * 0.09));
        return l;
      })(),
      Dk,
    );
  }
  // quadro elettrico col telo blu dietro al telaio del collo d'oca
  add(R, [rbox(0.6, 1.6, 2.2, 0.03, XL - 0.62, 2.14, 0)], B);
  add(R, [rbox(0.66, 0.4, 2.3, 0.05, XL - 0.62, 2.96, 0)], Tl);
  F.cabPos = V(XL - 0.3, 2.0, 1.2);
  // martinetti a cono neri sui cugni di legno: dietro al centro, due sotto al contenitore del contrappeso, due al collo d'oca (foto 18, 19, 45)
  const cone = (x, z, y0, list) => {
    list.push(
      cyl(0.11, 0.27, 0.28, 28, x, y0 + 0.14, z),
      cyl(0.29, 0.29, 0.03, 28, x, y0 + 0.015, z),
      cyl(0.075, 0.075, 0.36, 16, x, y0 + 0.44, z),
      cyl(0.12, 0.12, 0.08, 6, x, y0 + 0.34, z),
    );
  };
  F.jacks = G(R);
  {
    const k = [],
      wd = [];
    for (const [x, z] of [
      [5.95, 0],
      [-0.6, 0.55],
      [-0.6, -0.55],
      [-5.3, 0.5],
      [-5.3, -0.5],
    ]) {
      cone(x, z, 0.14, k);
      for (let q = 0; q < 3; q++) wd.push(box(0.78 - q * 0.05, 0.045, 0.66 - q * 0.04, x + q * 0.02, 0.025 + q * 0.047, z));
    }
    add(F.jacks, k, Dk);
    add(F.jacks, wd, M.wood);
  }
  add(R, b, B);
  add(R, r, Rd);
  add(R, g, Gz);
  add(R, d, M.rubber);
  add(R, c, Ch);
  add(R, al, M.tread2);
  add(R, wt, Wt);
  add(R, dk, Dk);

  /* ========== 4 STABILIZZATORI (foto 1, 13, 27, 29) ==========
     telaio rosso ad "A" incernierato con due cerniere alla colonna del telaio: montante, diagonale a strisce bianche e rosse fino al piede blu,
     trave bassa a strisce, fazzoletto rosso fra montante e travi. Aperti: piede col martinetto sui cugni, asta grigia dal rimorchio, telo blu sotto. */
  F.out = [];
  const LST = 4.55,
    SZH = SZB,
    SL = (x) => 6.09 - SZB(x);
  for (const [x, sg] of [
    [XR, 1],
    [XL, -1],
  ])
    for (const s of [-1, 1]) {
      const YO = YOS(x),
        o = G(R, x, YO, s * SZH(x)),
        q = G(o);
      if (s < 0) q.rotation.y = Math.PI;
      const rr = [],
        ww = [],
        bb = [],
        kk = [],
        wd = [],
        cc = [],
        gz = [],
        L = SL(x);
      // misure legate all'altezza del telaio: YB trave bassa (sopra i parafanghi), H1/H2 cerniere sulla colonna, YD attacco della diagonale
      const yTs = (x > 0 ? HY : HYL) - 0.26,
        YB = 1.3,
        H1 = 1.55,
        H2 = yTs - 0.35,
        YD = H2 + 0.14;
      // montante con le due boccole della cerniera
      rr.push(rbox(0.34, H2 - YB + 0.5, 0.34, 0.03, 0, (H2 + YB) / 2 + 0.05, 0.3));
      for (const y of [H1, H2]) {
        rr.push(cyl(0.15, 0.15, 0.3, 26, 0, y, 0), box(0.3, 0.3, 0.3, 0, y, 0.16));
        cc.push(cyl(0.1, 0.1, 0.02, 20, 0, y + 0.16, 0));
      }
      // travi a strisce: rosso vicino al montante, poi bianco/rosso, punta blu
      const seg = (a, e, cols, w, h) => {
        const n = cols.length;
        for (let i = 0; i < n; i++) {
          const t0 = i / n,
            t1 = (i + 1) / n,
            p0 = [0, lerp(a[0], e[0], t0), lerp(a[1], e[1], t0)],
            p1 = [0, lerp(a[0], e[0], t1), lerp(a[1], e[1], t1)];
          (cols[i] === "r" ? rr : cols[i] === "w" ? ww : bb).push(beam(p0, p1, w, h));
        }
      };
      seg([YD, 0.42], [YB + 0.28, L - 0.42], "rrwrwrwb", 0.3, 0.34); // diagonale
      seg([YB, 0.42], [YB, L - 0.4], "rwrwrwrb", 0.3, 0.3); // trave bassa
      // fazzoletti rossi: in alto fra montante e diagonale, in basso fra montante e trave, puntone interno
      rr.push(
        plZY(
          [
            [0.44, H2 - 0.38],
            [0.44, H2 + 0.07],
            [1.1, H2 - 0.2],
          ],
          0.12,
          0,
        ),
        plZY(
          [
            [0.44, YB + 0.13],
            [0.44, YB + 0.73],
            [1.15, YB + 0.13],
          ],
          0.12,
          0,
        ),
        beam([0, H2 - 0.68, 0.45], [0, YB + 0.1, 1.75], 0.2, 0.22),
      );
      // piede blu: blocco che unisce le due travi
      bb.push(rbox(0.4, 0.62, 0.46, 0.04, 0, YB + 0.1, L - 0.25), box(0.46, 0.05, 0.52, 0, YB - 0.22, L - 0.25));
      for (const sx of [-0.21, 0.21])
        for (const [y, z] of [
          [YB + 0.3, L - 0.4],
          [YB + 0.3, L - 0.1],
          [YB - 0.08, L - 0.4],
          [YB - 0.08, L - 0.1],
        ])
          cc.push(cyl(0.025, 0.025, 0.04, 6, sx, y, z, 0, 0, Math.PI / 2));
      const foot = G(q);
      add(
        foot,
        [
          cyl(0.07, 0.07, YB - 0.64, 16, 0, (YB - 0.24 + 0.42) / 2, L - 0.25),
          cyl(0.11, 0.11, 0.06, 16, 0, YB - 0.25, L - 0.25),
          box(0.3, 0.03, 0.03, 0.14, YB - 0.31, L - 0.25),
        ],
        Ch,
      );
      cone(0, L - 0.25, 0.14, kk);
      for (let k = 0; k < 3; k++) wd.push(box(0.95 - k * 0.06, 0.045, 0.85 - k * 0.05, k * 0.02, 0.025 + k * 0.047, L - 0.25));
      add(q, cc, Ch);
      add(foot, kk, Dk);
      add(foot, wd, M.wood);
      add(q, rr, Rd);
      add(q, ww, Wt);
      add(q, bb, B);
      // telo blu appeso sotto la trave bassa
      const TH = YB - 0.18,
        tp = new THREE.PlaneGeometry(L - 0.9, TH, 20, 4);
      {
        const p = tp.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.3 + s + x) * 0.045 * (p.getY(i) < 0 ? 1 : 0.2));
        tp.computeVertexNormals();
      }
      tp.rotateY(Math.PI / 2);
      tp.translate(0.17, TH / 2 + 0.03, L / 2);
      const telo = new THREE.Mesh(tp, Tl);
      q.add(telo);
      // asta grigia: dal fianco del rimorchio (piu' verso il centro) alla trave bassa (foto 29, in giallo)
      const tie = G(q);
      {
        const ix = -sg * s * 1.05,
          za = L * 0.76,
          zt = -(SZH(x) - 1.22);
        add(
          tie,
          [
            beam([ix, 0.7, zt], [0.24, YB, za], 0.09, 0.09),
            box(0.12, 0.16, 0.26, ix, 0.7, zt + 0.06),
            box(0.1, 0.22, 0.26, 0.21, YB, za),
          ],
          Gz,
        );
        add(
          tie,
          [
            cyl(0.035, 0.035, 0.3, 10, ix, 0.7, zt + 0.06, Math.PI / 2),
            cyl(0.035, 0.035, 0.3, 10, 0.24, YB, za, 0, 0, Math.PI / 2),
          ],
          Ch,
        );
      }
      F.out.push({ o, sg, s, foot, telo, tie, ang: 0, yo: YO });
      F.col.push({ ax: x, az: s * 1.2, bx: x, bz: s * (SZH(x) + L), y0: 0, y1: 3.2, r: 0.26 });
    }
  F.outPose = (u) => {
    F.out.forEach((o, i) => {
      const k = typeof u === "number" ? u : u[i];
      o.o.rotation.y = ((-(1 - smooth(0, 1, k)) * Math.PI) / 2) * o.sg * o.s;
      o.o.position.y = o.yo || 0;
      o.foot.visible = k > 0.97;
      o.telo.visible = k > 0.97;
      o.tie.visible = k > 0.97;
    });
    if (F.poleP)
      F.poleP.forEach((p) => {
        const e = F.out.find((o) => o.s > 0 && Math.sign(o.o.position.x) === Math.sign(p.x));
        if (e) p.g.rotation.y = e.o.rotation.y;
      });
  };

  /* ========== ANTE GRANDI (gambe) e TESTA (foto 25, 40, 41, 42, 43, 49, 50, 51, 54) ==========
     ogni anta e' un telaio aperto: due longheroni che si stringono verso l'alto e traverse; blu in basso (cassone coi due fori tondi),
     bianco in mezzo, rosso in alto. Scala alla marinara da un lato, fascio di cavi dall'altro, fari neri e pedanina degli operai sotto la testa.
     In cima la fusione bianca che si imbullona al rosone dell'asta. */
  F.hubG = G(R, 0, PY, 0);
  const RAMT = 0.155,
    loft = (A0, B0, n0, n1, N = 10) => {
      const M0 = A0.length,
        v = [],
        ix = [];
      for (let j = 0; j <= N; j++) {
        const t = j / N,
          u = 1 - t;
        for (let i = 0; i < M0; i++) {
          const a = A0[i],
            e = B0[i],
            c1 = [0, 1, 2].map((k) => a[k] + n0[k] * 0.34),
            c2 = [0, 1, 2].map((k) => e[k] - n1[k] * 0.3);
          for (let k = 0; k < 3; k++) v.push(u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * e[k]);
        }
      }
      for (let j = 0; j < N; j++)
        for (let i = 0; i < M0; i++) {
          const a = j * M0 + i,
            e = j * M0 + ((i + 1) % M0);
          ix.push(a, a + M0, e, e, a + M0, e + M0);
        }
      const q = new THREE.BufferGeometry();
      q.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      q.setIndex(ix);
      q.computeVertexNormals();
      q.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
      return q;
    };
  function leg(len, side) {
    // lungo +y dalla cerniera; side = -1 collo d'oca (sinistra), +1 ruote (destra)
    const o = G(R, side < 0 ? XL : XR, side < 0 ? HYL : HY, 0),
      bl = [],
      wh = [],
      rd = [],
      gz = [],
      dk = [],
      ci = [];
    const ZL = ZWB(side),
      zAt = (t) => lerp(ZL, 0.3, t),
      col = (t) => (t < 0.36 ? bl : t < 0.64 ? wh : rd),
      T0 = 0.3 / len,
      WR = 0.4,
      HR = 0.36;
    // longheroni a cassone, spezzati nei tre colori
    for (const s of [-1, 1])
      for (const [t0, t1] of [
        [T0, 0.36],
        [0.36, 0.64],
        [0.64, 0.965],
      ])
        col((t0 + t1) / 2).push(beam([0, t0 * len, s * zAt(t0)], [0, t1 * len, s * zAt(t1)], WR, HR));
    // cassone blu in basso: lamiere sui due lati coi due fori tondi (dentro scuro)
    const tb = 0.14,
      hy = ((T0 + tb) / 2) * len,
      hl = [
        ring(28, (a) => [0.3 * Math.cos(a) - 0.44, hy + 0.3 * Math.sin(a)]),
        ring(28, (a) => [0.3 * Math.cos(a) + 0.44, hy + 0.3 * Math.sin(a)]),
      ];
    if (side < 0)
      for (const px of [-WR / 2 + 0.015, WR / 2 - 0.015])
        bl.push(
          plZY(
            [
              [-zAt(T0), T0 * len],
              [zAt(T0), T0 * len],
              [zAt(tb), tb * len],
              [-zAt(tb), tb * len],
            ],
            0.03,
            px,
            hl,
          ),
        );
    // traverse fra i longheroni (aperto in mezzo), colore del tratto
    col(tb - 0.001).push(box(0.12, 0.3, 2 * zAt(tb) - HR, 0, tb * len, 0));
    for (const t of side < 0 ? [0.45, 0.6] : [0.4, 0.53]) col(t - 0.001).push(box(0.14, 0.62, 2 * zAt(t) - HR, 0, t * len, 0)); // tavole larghe e piatte
    if (side > 0) {
      bl.push(box(0.3, 0.42, 2 * zAt(0.19) - HR, 0, 0.19 * len, 0));
      add(
        o,
        [rbox(0.3, 0.55, 2 * zAt(0.1) - 0.4, 0.03, -side * 0.26, 0.1 * len, 0)],
        std({ color: 0xa7a9a6, roughness: 0.5, metalness: 0.35 }),
      );
    } // anta destra: traversa grossa (foto 7, in blu) coi due pistoni e la cassetta grigia sotto
    // cerniera in basso: orecchie e boccola sul perno del telaio
    for (const s of [-1, 1]) {
      for (const q of [-0.13, 0.13])
        bl.push(
          plXY(
            [
              [-0.2, 0.02],
              [0.2, 0.02],
              [0.2, 0.4],
              [-0.2, 0.4],
            ],
            0.06,
            s * ZL + q,
          ),
        );
      bl.push(cyl(0.17, 0.17, 0.32, 26, 0, 0, s * ZL, Math.PI / 2));
      gz.push(cyl(0.1, 0.1, 0.4, 18, 0, 0, s * ZL, Math.PI / 2));
    }
    // attacco del pistone sulla prima traversa
    const RT = side < 0 ? (T0 + tb) / 2 : 0.19;
    {
      const zz = side < 0 ? [0] : [-0.5, 0.5];
      for (const z of zz)
        for (const q of [-0.12, 0.12])
          bl.push(
            plXY(
              [
                [side * 0.05, RT * len - 0.28],
                [-side * 0.5, RT * len - 0.14],
                [-side * 0.5, RT * len + 0.14],
                [side * 0.05, RT * len + 0.28],
              ],
              0.05,
              z + q,
            ),
          );
      if (side < 0) bl.push(box(0.3, 0.4, 0.16, -side * 0.1, RT * len, 0));
      else {
        bl.push(box(0.2, 0.3, 2 * zAt(tb) - HR, -side * 0.1, RT * len, 0));
        for (const z of zz) gz.push(cyl(0.06, 0.06, 0.4, 16, -side * 0.4, RT * len, z, Math.PI / 2));
      }
    }
    // piastra rossa in cima (si imbullona alla fusione bianca della testa)
    rd.push(box(0.82, 0.05, 0.86, 0, len - 0.38, 0), box(0.46, 0.3, 0.7, 0, len - 0.56, 0));
    // scala alla marinara sul longherone verso il pubblico, fascio di cavi sull'altro
    const ox = side * (WR / 2 + 0.08);
    for (const q of [-0.17, 0.17]) gz.push(beam([ox, 0.45, zAt(0.03) + q], [ox, len * 0.93, zAt(0.93) + q], 0.028));
    for (let k = 0; k < 40; k++) {
      const t = 0.04 + k * 0.0225;
      gz.push(box(0.022, 0.022, 0.34, ox, t * len, zAt(t)));
      for (const q of [-0.17, 0.17]) gz.push(box(0.1, 0.02, 0.02, ox - side * 0.05, t * len, zAt(t) + q));
    }
    for (let k = 0; k < 5; k++)
      ci.push(rod([ox, 0.6, -zAt(0.05) + 0.14 - k * 0.06], [ox, len * 0.94, -zAt(0.94) + 0.14 - k * 0.06], 0.02, 6));
    for (const t of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]) gz.push(box(0.05, 0.06, 0.36, ox - side * 0.02, t * len, -zAt(t)));
    add(o, bl, B);
    add(o, wh, Wt);
    add(o, rd, Rd);
    add(o, gz, Gz);
    add(o, dk, Dk);
    add(o, ci, std({ color: 0xcfc8b4, roughness: 0.6, metalness: 0.2 }));
    // ---- testa: fusione bianca dalla cima dell'anta al rosone coassiale all'asta ----
    const H = G(o, 0, len, 0),
      hub = G(F.hubG, side * HX, -0.2, 0),
      al = side < 0 ? ANGL : ANGR;
    F[side < 0 ? "hubL" : "hubR"] = hub;
    const dr = [Math.sin(al) * side, -Math.cos(al), 0],
      uo = [Math.cos(al) * side, Math.sin(al), 0],
      cB = dr.map((q) => q * 0.34),
      sq = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.4),
      xA = -side * (HX - 0.97),
      fl = [],
      hb = [],
      b20 = [];
    let lg = loft(
      ring(40, (a) => [xA, 0.2 + 0.56 * Math.cos(a), 0.56 * Math.sin(a)]),
      ring(40, (a) => [0, 1, 2].map((k) => cB[k] + uo[k] * 0.4 * sq(Math.cos(a)) + (k === 2 ? 0.42 * sq(Math.sin(a)) : 0))),
      [side, 0, 0],
      dr,
    );
    if (side > 0) {
      const ix = lg.index.array;
      for (let k = 0; k < ix.length; k += 3) {
        const t = ix[k];
        ix[k] = ix[k + 1];
        ix[k + 1] = t;
      }
      lg.computeVertexNormals();
    }
    fl.push(lg);
    const bs = new THREE.Matrix4().makeBasis(V(...uo), V(...dr), V(0, 0, -side)),
      at = (q, u, d0, z) => {
        const m = bs.clone();
        m.setPosition(cB[0] + uo[0] * u + dr[0] * d0, cB[1] + uo[1] * u + dr[1] * d0, z);
        q.applyMatrix4(m);
        return q;
      };
    fl.push(at(box(0.84, 0.05, 0.88), 0, 0.02, 0));
    for (const z of [-0.3, 0, 0.3])
      fl.push(at(box(0.05, 0.26, 0.22), 0.36, -0.13, z), at(box(0.05, 0.26, 0.22), -0.36, -0.13, z)); // nervature
    // rosone: flangia grande coi bulloni verso l'asta
    fl.push(
      cyl(0.66, 0.66, 0.08, 56, -side * (HX - 0.935), 0.2, 0, 0, 0, Math.PI / 2),
      cyl(0.6, 0.64, 0.12, 48, -side * (HX - 0.84), 0.2, 0, 0, 0, Math.PI / 2),
    );
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.283,
        y = 0.2 + Math.cos(a) * 0.6,
        z = Math.sin(a) * 0.6;
      hb.push(
        cyl(0.045, 0.045, 0.05, 6, -side * (HX - 0.99), y, z, 0, 0, Math.PI / 2),
        cyl(0.022, 0.022, 0.16, 8, -side * (HX - 1.02), y, z, 0, 0, Math.PI / 2),
      );
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283 + 0.26;
      fl.push(box(0.3, 0.06, 0.26, -side * (HX - 0.72), 0.2 + Math.cos(a) * 0.52, Math.sin(a) * 0.52).rotateX(0));
    }
    // 20 bulloni fra la piastra rossa dell'anta e la fusione (si mettono uno alla volta)
    for (let k = 0; k < 5; k++) {
      const q = -0.3 + k * 0.15;
      for (const e of [-0.37, 0.37]) {
        b20.push(
          at(cyl(0.036, 0.036, 0.07, 6), q, -0.06, e),
          at(cyl(0.036, 0.036, 0.06, 6), q, 0.16, e),
          at(cyl(0.02, 0.02, 0.3, 8), q, 0.05, e),
        );
        b20.push(
          at(cyl(0.036, 0.036, 0.07, 6), e * 0.98, -0.06, q * 1.1),
          at(cyl(0.036, 0.036, 0.06, 6), e * 0.98, 0.16, q * 1.1),
          at(cyl(0.02, 0.02, 0.3, 8), e * 0.98, 0.05, q * 1.1),
        );
      }
    }
    add(hub, fl, Wt);
    add(hub, hb, Gz, false);
    const bolts = G(hub);
    for (let i = 0; i < 20; i++) add(bolts, b20.slice(i * 3, i * 3 + 3), Gz, false);
    // catenelle di sicurezza
    for (const z of [-0.5, 0.5])
      add(
        hub,
        [
          tube(
            [
              [cB[0] + uo[0] * 0.45, cB[1] + uo[1] * 0.45 - 0.1, z],
              [cB[0] + uo[0] * 0.3 - 0.05 * side, cB[1] - 0.45, z * 1.05],
              [-side * (HX - 0.9), -0.3, z * 0.9],
            ],
            0.012,
            16,
            5,
          ),
        ],
        Dk,
        false,
      );
    // spina blu e cavo (lato ruote)
    if (side > 0) {
      const x = -side * (HX - 0.88),
        pg = (F.plug = G(hub));
      add(
        pg,
        [
          cyl(0.085, 0.085, 0.13, 20, x - 0.02, -0.18, 0.8, Math.PI / 2 - 0.5),
          cyl(0.075, 0.05, 0.26, 20, x + 0.02, -0.26, 0.68, Math.PI / 2 - 0.5),
        ],
        std({ color: 0x2a8ab0, roughness: 0.6, metalness: 0.3 }),
      );
      add(hub, [cyl(0.09, 0.09, 0.1, 20, x - 0.04, -0.13, 0.88, Math.PI / 2 - 0.5)], Dk);
      add(
        pg,
        [
          tube(
            [
              [x + 0.03, -0.32, 0.58],
              [x + 0.1, -0.36, 0.3],
              [x + 0.14, -0.4, -0.1],
              [x + 0.3, -0.3, -0.45],
            ],
            0.03,
            20,
            8,
          ),
        ],
        std({ color: 0xb8ae98, roughness: 0.8 }),
      );
    }
    if (side < 0) {
      const pn = [cB[0] - uo[0] * 0.62 + dr[0] * 0.07, cB[1] - uo[1] * 0.62 + dr[1] * 0.07];
      F.pinH = V(side * HX + pn[0], -0.2 + pn[1], 0);
      add(hub, [at(box(0.16, 0.16, 0.16), -0.62, 0.05, 0.34), at(box(0.16, 0.16, 0.16), -0.62, 0.05, -0.34)], Wt);
    }
    // pedanina nera degli operai sotto la testa (ribaltabile) con la ringhiera
    const pt = G(o, 0, len * 0.9, 0),
      pw = 1.25,
      pc = -side * 0.295,
      pp = [],
      rl = [];
    const PR = [
        [-1.0, 0],
        [-0.72, 0],
        [-0.5, -0.2],
        [0.5, -0.2],
        [0.72, 0],
        [1.0, 0],
      ],
      pr2 = (d) =>
        PR.concat(
          PR.slice()
            .reverse()
            .map(([z, y]) => [z, y - d]),
        );
    pp.push(plZY(pr2(0.04), pw, pc));
    for (const q of [-0.6, 0.6])
      pp.push(
        plZY(
          pr2(0.12).map(([z, y]) => [z, y - 0.02]),
          0.05,
          pc + q,
        ),
      );
    for (const z of [-0.98, 0.98]) {
      rl.push(beam([pc - 0.6, 1.0, z], [pc + 0.6, 1.0, z], 0.04), beam([pc - 0.6, 0.5, z], [pc + 0.6, 0.5, z], 0.03));
      for (const q of [-0.6, 0, 0.6]) rl.push(beam([pc + q, 0, z], [pc + q, 1.0, z], 0.035));
    }
    add(pt, pp, Dk);
    const prl = add(pt, rl, Gz);
    return { o, len, side, H, hub, bolts, pt, prl, dep: side < 0 ? ANGL : -ANGR, pc, zAt, ramT: RT };
  }
  F.ptPose = (k) => {
    F.ptK = k;
    for (const l of [F.legL, F.legR]) {
      {
        const w = smooth(0, 1, k);
        l.pt.rotation.z = lerp((l.side * Math.PI) / 2, l.dep, w);
        l.pt.position.x = lerp(-l.side * 0.42, 0, w);
      }
      l.prl.visible = k > 0.98;
    }
    F.ptOn = k > 0.98;
  };
  F.ptAt = (l) => {
    const a = l.o.rotation.z;
    return {
      x: l.o.position.x - Math.sin(a) * l.len * 0.9,
      y: l.o.position.y + Math.cos(a) * l.len * 0.9,
      side: l.side,
      pc: l.pc,
    };
  };
  F.climbPts = (l) => {
    const x0 = l.o.position.x,
      sd = l.side,
      y0 = sd < 0 ? 1.34 : 0.84,
      q = (x, y, z) => V(x, y, z).applyQuaternion(l.o.quaternion).add(l.o.position),
      p = F.ptAt(l);
    return [
      V(x0 + sd * 0.62, 0, 1.75),
      V(x0 + sd * 0.56, y0, 1.12),
      V(x0 + sd * 0.52, y0 + 0.1, 0.98),
      V(x0 + sd * 0.52, l.o.position.y - 0.3, 0.98),
      q(sd * 0.62, 0.75, l.zAt(0.06)),
      q(sd * 0.62, l.len * 0.86, l.zAt(0.86) + 0.05),
      V(p.x + sd * 0.1, p.y + 0.03, 0.8),
    ];
  };
  F.climbLen = (P) => {
    let t = 0;
    for (let i = 1; i < P.length; i++) t += P[i].distanceTo(P[i - 1]);
    return t;
  };
  F.climbAt = (P, s, out) => {
    for (let i = 1; i < P.length; i++) {
      const d = P[i].distanceTo(P[i - 1]);
      if (s <= d || i === P.length - 1) return out.copy(P[i - 1]).lerp(P[i], clamp(s / d));
      s -= d;
    }
    return out;
  };
  F.ladder = (m) => {
    if (!F.ptOn || F.st.auto || Math.abs(F.st.w) > 0.02) return null;
    for (const l of [F.legL, F.legR]) {
      const p = F.ptAt(l),
        g0 = F.climbPts(l)[0];
      if (m.y < 1.2 && Math.hypot(m.x - g0.x, m.z - g0.z) < 1.3) return { up: 1, l };
      if (m.y > 8 && Math.abs(m.x - p.x) < 1.3) return { up: 0, l };
    }
    return null;
  };
  // cordino dell'imbracatura
  F.cords = [0, 1].map(() => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), std({ color: 0xd8481a, roughness: 0.8 }));
    o.visible = false;
    R.add(o);
    const k = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 16), M.inox);
    o.add(k);
    k.position.y = 0.5;
    return o;
  });
  F.cord = (i, a, e) => {
    const o = F.cords[i];
    o.visible = !!a;
    if (!a) return;
    const d = e.clone().sub(a),
      L = d.length();
    o.position.copy(a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    o.scale.set(1, L, 1);
  };
  F.legL = leg(lenL, -1);
  F.legR = leg(lenR, 1);
  // ---- motore sulla testa lato destro (foto 31, 32): riduttore grigio, corona dentata grande, puleggia, motore nero con la fascia blu, scatola con la griglia ----
  {
    const gy = [],
      gr = [],
      bk = [],
      blu = [],
      mq = G(F.hubR),
      H = G(mq, 0.3, 0.66, 0);
    // punto dove si sta in piedi sopra il motore (ci si sale dalla pedanina a giostra ferma)
    F.motTop = G(H, 0, 0.25, 0.1);
    mq.rotation.z = ANGR;
    H.scale.setScalar(0.7);
    gy.push(
      rbox(0.62, 0.5, 0.56, 0.03, 0, -0.04, 0.1),
      box(0.68, 0.05, 0.6, 0, 0.22, 0.1),
      box(0.68, 0.05, 0.6, 0, -0.31, 0.1),
      rbox(0.42, 0.38, 0.34, 0.03, -0.1, 0.02, 0.58),
    );
    gr.push(
      cyl(0.38, 0.38, 0.05, 56, 0.38, -0.02, -0.02, 0, 0, Math.PI / 2),
      cyl(0.12, 0.12, 0.1, 20, 0.41, -0.02, -0.02, 0, 0, Math.PI / 2),
    );
    for (let q = 0; q < 44; q++)
      gr.push(
        box(0.05, 0.045, 0.03)
          .translate(0, 0.385, 0)
          .rotateX((q / 44) * Math.PI * 2)
          .translate(0.38, -0.02, -0.02),
      );
    for (let q = 0; q < 6; q++)
      gr.push(
        box(0.035, 0.24, 0.025)
          .translate(0, 0.14, 0)
          .rotateX((q / 6) * Math.PI * 2)
          .translate(0.395, -0.02, -0.02),
      );
    gr.push(
      cyl(0.2, 0.2, 0.06, 34, 0.36, 0.26, 0.34, 0, 0, Math.PI / 2),
      cyl(0.06, 0.06, 0.1, 14, 0.38, 0.26, 0.34, 0, 0, Math.PI / 2),
    );
    bk.push(
      cyl(0.17, 0.17, 0.2, 28, 0.06, 0.64, -0.26),
      cyl(0.19, 0.19, 0.05, 28, 0.06, 0.76, -0.26),
      cyl(0.14, 0.16, 0.1, 26, 0.06, 0.3, -0.26),
    );
    blu.push(cyl(0.175, 0.175, 0.16, 28, 0.06, 0.46, -0.26));
    for (let q = 0; q < 8; q++) bk.push(box(0.012, 0.28, 0.02, 0.17, 0.02, 0.44 + q * 0.035));
    bk.push(
      tube(
        [
          [-0.1, -0.14, 0.76],
          [-0.05, -0.45, 0.82],
          [0.2, -0.75, 0.62],
          [0.35, -1.1, 0.4],
        ],
        0.03,
        24,
        8,
      ),
      tube(
        [
          [0.15, 0.5, -0.42],
          [-0.05, 0.3, -0.56],
          [-0.25, -0.2, -0.46],
          [-0.3, -0.8, -0.2],
        ],
        0.028,
        24,
        8,
      ),
    );
    add(H, gy, std({ color: 0x8c9092, roughness: 0.5, metalness: 0.45 }));
    add(H, gr, Gr);
    add(H, bk, Dk);
    add(H, blu, std({ color: 0x1d4fb8, roughness: 0.5 }));
    add(H, [rbox(0.14, 0.15, 0.28, 0.02, -0.5, -0.64, 0.1, 0.3)], std({ color: 0x1a8a96, roughness: 0.45 }));
  }
  // ---- pistoni delle ante: uno grosso bianco a sinistra (foto 44), due a destra (foto 42); camicia bianca, stelo cromato ----
  F.hR0 = 2.5;
  F.rams = [];
  const ram = (x, y, z, l, zz, rad, h0, ox, mb = Wt) => {
    const A0 = G(R, x, y, z);
    add(
      A0,
      [
        cyl(rad, rad, h0, 32, 0, h0 / 2, 0),
        cyl(rad * 1.08, rad * 1.08, 0.1, 32, 0, h0 - 0.04, 0),
        cyl(rad * 1.05, rad * 1.05, 0.06, 32, 0, h0 * 0.45, 0),
      ],
      mb,
    );
    add(
      A0,
      [cyl(rad * 1.15, rad * 1.2, 0.26, 32, 0, 0.12, 0), cyl(rad * 0.5, rad * 0.5, rad * 2.8, 18, 0, 0, 0, Math.PI / 2)],
      B,
    );
    add(A0, [cyl(0.025, 0.025, h0 * 0.8, 8, rad + 0.03, h0 * 0.45, 0)], Dk);
    const B2 = G(R);
    const rod2 = add(B2, [cyl(rad * 0.62, rad * 0.62, 1, 28, 0, -0.5, 0)], M.chrome);
    add(
      B2,
      [cyl(rad * 0.78, rad * 0.78, rad * 1.7, 18, 0, 0, 0, Math.PI / 2), box(rad * 1.4, rad * 1.2, rad * 1.0, 0, -0.06, 0)],
      Ch,
    );
    F.rams.push({ A: A0, B: B2, rod: rod2, l, at: l.ramT || RAMT, zz, ox });
  };
  ram(-6.5, 1.36, 0, F.legL, 0, 0.28, 1.6, 0.4);
  ram(5.3, 0.84, 0.5, F.legR, 0.5, 0.19, F.hR0, -0.4, B);
  ram(5.3, 0.84, -0.5, F.legR, -0.5, 0.19, F.hR0, -0.4, B);
  const va = V(0, 0, 0),
    vb = V(0, 0, 0),
    UP = V(0, 1, 0);
  F.ramPose = () => {
    for (const q of F.rams) {
      const l = q.l;
      vb.set(q.ox || 0, l.len * q.at, q.zz)
        .applyQuaternion(l.o.quaternion)
        .add(l.o.position);
      va.copy(q.A.position);
      const dir = vb.clone().sub(va).normalize();
      q.A.quaternion.setFromUnitVectors(UP, dir);
      q.B.position.copy(vb);
      q.B.quaternion.copy(q.A.quaternion);
      q.rod.scale.y = Math.max(0.1, vb.distanceTo(va) - 0.25);
    }
  };
  // posizioni: 0 = coricata sul rimorchio, 1 = montata (inclinata verso il centro), v = in piedi dritta
  F.legPose = (which, ang) => {
    const l = which < 0 ? F.legL : F.legR;
    l.o.rotation.z = which < 0 ? -ang : ang;
  }; // ang = inclinazione dalla verticale verso il centro

  /* ========== ASTA, CONTRAPPESO, GIRELLA, BRACCETTI (foto 40, 41, 43, 47, 49) ==========
     asta bianca a sezione quadra con gli spigoli smussati; in cima il mozzo coi due rosoni imbullonati alle teste delle ante;
     sopra il contrappeso lungo e bianco col foro tondo (fino a 17,5 m da terra); in fondo la girella e i 4 braccetti sottili delle gondole. */
  const A = (F.arm = G(F.hubG));
  {
    const wh = [],
      gz = [],
      dk = [],
      LN = -AL - 0.55;
    // mozzo: tamburo lungo x con le due flange (rosoni) e la corona di bulloni
    wh.push(cyl(0.56, 0.56, 1.4, 48, 0, 0, 0, 0, 0, Math.PI / 2));
    for (const q of [-1, 1]) {
      wh.push(
        cyl(0.7, 0.7, 0.08, 60, q * 0.8, 0, 0, 0, 0, Math.PI / 2),
        cyl(0.62, 0.66, 0.07, 56, q * 0.68, 0, 0, 0, 0, Math.PI / 2),
      );
      dk.push(cyl(0.6, 0.6, 0.05, 48, q * 0.88, 0, 0, 0, 0, Math.PI / 2));
      for (let k = 0; k < 28; k++) {
        const a = ((k + 0.5) / 28) * 6.283;
        gz.push(
          cyl(0.045, 0.045, 0.06, 6, q * 0.66, Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0, 0, Math.PI / 2),
          cyl(0.022, 0.022, 0.22, 8, q * 0.62, Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0, 0, Math.PI / 2),
        );
      }
    }
    // fusione a "pantalone" fra il tamburo e l'asta, con le nervature
    for (const z of [-0.46, 0.46])
      wh.push(
        plXY(
          [
            [-0.6, 0.3],
            [0.6, 0.3],
            [0.66, -0.1],
            [0.44, -0.75],
            [0.42, -1.6],
            [-0.42, -1.6],
            [-0.44, -0.75],
            [-0.66, -0.1],
          ],
          0.08,
          z,
        ),
      );
    wh.push(rbox(1.2, 0.24, 0.96, 0.04, 0, 0.4, 0), box(0.86, 1.0, 0.86, 0, -1.1, 0));
    for (const x of [-0.5, 0.5]) wh.push(box(0.04, 0.7, 0.9, x, -0.45, 0));
    // asta: tubo quadro smussato
    wh.push(xf(pr(0.43, 0.43, 0.12, LN + 0.25), 0, -0.55 - (LN + 0.25) / 2 + 0.25, 0));
    add(A, wh, Wt);
    add(A, gz, Gz, false);
    add(A, dk, Dk);
  }
  // carrucola in cima per il contrappeso e le gondole
  F.sheave = G(A);
  {
    const l2 = [],
      w2 = [];
    for (const z of [-0.07, 0.07]) l2.push(rbox(0.3, 0.34, 0.03, 0.01, 0, 0.72, z));
    w2.push(xf(new THREE.TorusGeometry(0.17, 0.035, 10, 34), 0, 0.9, 0), cyl(0.15, 0.15, 0.05, 30, 0, 0.9, 0, Math.PI / 2));
    add(F.sheave, l2, Wt);
    add(F.sheave, w2, Gr);
  }
  // argano elettrico sull'anta sinistra (carrucola a motore)
  {
    const l = F.legL,
      k = -l.side,
      y1 = l.len * 0.19,
      y2 = l.len * 0.8,
      rd2 = [],
      gr2 = [],
      dk2 = [];
    add(l.o, [box(0.08, 0.62, 2 * l.zAt(0.19) - 0.3, k * 0.22, y1, 0)], B);
    rd2.push(box(0.12, 0.46, 0.5, k * 0.28, y1, 0), box(0.1, 0.26, 0.3, k * 0.28, y2, 0));
    gr2.push(
      cyl(0.15, 0.15, 0.34, 28, k * 0.42, y1, 0.02, Math.PI / 2),
      cyl(0.2, 0.2, 0.03, 28, k * 0.42, y1, 0.2, Math.PI / 2),
      cyl(0.2, 0.2, 0.03, 28, k * 0.42, y1, -0.16, Math.PI / 2),
      cyl(0.13, 0.13, 0.06, 26, k * 0.4, y2, 0, Math.PI / 2),
    );
    dk2.push(cyl(0.11, 0.11, 0.3, 22, k * 0.42, y1, -0.36, Math.PI / 2), rbox(0.18, 0.2, 0.16, 0.02, k * 0.42, y1 + 0.02, 0.34));
    for (const z of [-0.02, 0.03]) dk2.push(rod([k * 0.5, y1 + 0.1, z], [k * 0.5, y2 - 0.05, z], 0.008));
    add(l.o, rd2, Rd);
    add(l.o, gr2, Gr);
    add(l.o, dk2, Dk);
    F.winch = G(l.o, k * 0.53, y2, 0);
  }
  // contrappeso: colonna bianca lunga sopra la testa, foro tondo, flangia imbullonata
  F.cw = G(A);
  {
    const wh = [],
      dk = [],
      gz = [];
    wh.push(
      xf(pr(0.43, 0.42, 0.1, 4.55), 0, 2.95, 0),
      box(1.06, 0.14, 0.98, 0, 0.64, 0),
      xf(pr(0.45, 0.45, 0.1, 0.08), 0, 5.2, 0),
    );
    dk.push(cyl(0.15, 0.15, 0.87, 26, 0, 2.2, 0, 0, 0, Math.PI / 2), box(0.87, 0.02, 0.02, 0, 4.0, 0.43));
    for (const x of [-0.47, 0.47])
      for (const z of [-0.43, 0.43]) gz.push(cyl(0.055, 0.055, 0.1, 6, x, 0.74, z), cyl(0.03, 0.03, 0.34, 10, x, 0.62, z));
    add(F.cw, wh, Wt);
    add(F.cw, dk, Dk);
    const cwb = G(F.cw);
    for (let i = 0; i < 4; i++) add(cwb, gz.slice(i * 2, i * 2 + 2), Gz);
    F.cwBolts = (k) => {
      const x = clamp(k) * 4,
        q = Math.floor(x + 1e-6);
      cwb.children.forEach((m, i) => {
        m.visible = i < q || (i === q && x - q > 0.15);
        m.position.y = i < q ? 0 : (1 - (x - q)) * 0.08;
      });
    };
  }
  // girella, braccetti e gondole: rimessi come prima del rifacimento (backup60)
  // girella: il tubo quadro dell'asta continua fino ai braccetti (gira a quarti di giro)
  const GI = (F.gir = G(A, 0, AL, 0));
  {
    const oc = (r0, r1, h, y) => {
      const q = new THREE.CylinderGeometry(r0, r1, h, 8, 1);
      q.rotateY(Math.PI / 8);
      q.translate(0, y, 0);
      return q;
    };
    add(A, [cyl(0.56, 0.56, 0.08, 48, 0, AL + 0.03, 0), oc(0.62, 0.6, 0.1, AL + 0.12)], Wt);
    add(
      A,
      Array.from({ length: 24 }, (_, k) =>
        cyl(0.022, 0.022, 0.1, 6, Math.cos((k / 24) * 6.283) * 0.5, AL + 0.11, Math.sin((k / 24) * 6.283) * 0.5),
      ),
      Gz,
      false,
    );
    add(A, [rbox(0.26, 0.3, 0.24, 0.02, 0.62, AL + 0.22, -0.36), cyl(0.1, 0.1, 0.2, 18, 0.62, AL + 0.47, -0.36)], Gr);
    add(A, [cyl(0.08, 0.08, 0.1, 18, 0.56, AL - 0.06, -0.32)], Dk); // motoriduttore e pignone della girella
    add(GI, [cyl(0.53, 0.53, 0.1, 48, 0, -0.06, 0), cyl(0.46, 0.46, 0.03, 40, 0, -0.125, 0)], Gr);
    add(
      GI,
      Array.from({ length: 56 }, (_, k) => {
        const a = (k / 56) * 6.283,
          q = box(0.04, 0.09, 0.035);
        q.translate(0.545, -0.06, 0);
        q.rotateY(a);
        return q;
      }),
      Gr,
    );
    add(GI, [oc(0.5, 0.46, 0.5, -0.38), oc(0.3, 0.22, 0.1, -0.68)], Wt);
    add(
      GI,
      Array.from({ length: 16 }, (_, k) =>
        cyl(0.02, 0.02, 0.06, 6, Math.cos((k / 16) * 6.283) * 0.42, -0.14, Math.sin((k / 16) * 6.283) * 0.42),
      ),
      Gz,
      false,
    );
  }
  // quadretto elettrico inox sull'asta, lato sinistro, sopra la flangia della girella (foto 4)
  add(
    A,
    [
      rbox(0.26, 0.7, 0.52, 0.015, -0.62, AL + 1.0, 0),
      box(0.03, 0.06, 0.14, -0.76, AL + 1.18, 0.12),
      box(0.03, 0.06, 0.14, -0.76, AL + 1.18, -0.12),
    ],
    M.inox,
  );
  add(
    A,
    [
      box(0.24, 0.03, 0.44, -0.62, AL + 0.63, 0),
      ...Array.from({ length: 5 }, (_, k) =>
        tube(
          [
            [-0.62, AL + 0.64, -0.16 + k * 0.08],
            [-0.7, AL + 0.4, -0.18 + k * 0.09],
            [-0.56, AL + 0.14, -0.1 + k * 0.05],
            [-0.42, AL - 0.04, -0.06 + k * 0.03],
          ],
          0.012,
          16,
          6,
        ),
      ),
    ],
    Dk,
    false,
  );
  // 4 bracci diagonali con le forcelle: pannello bianco, zig zag rosso, punta blu
  const zig = textTex(512, 128, (q) => {
      const f = [
        [500, 0],
        [300, 48],
        [420, 64],
        [300, 80],
        [500, 128],
      ];
      q.fillStyle = "#0a58c6";
      q.fillRect(0, 0, 512, 128);
      q.beginPath();
      q.moveTo(0, 0);
      q.lineTo(330, 0);
      q.lineTo(215, 46);
      q.lineTo(345, 72);
      q.lineTo(275, 128);
      q.lineTo(0, 128);
      q.closePath();
      q.fillStyle = "#e8e8ea";
      q.fill();
      q.strokeStyle = "#d01018";
      q.lineWidth = 16;
      q.lineJoin = "miter";
      q.beginPath();
      q.moveTo(338, -10);
      q.lineTo(215, 46);
      q.lineTo(345, 72);
      q.lineTo(270, 136);
      q.stroke();
    }),
    mZ = phys({ map: zig, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  F.spk = [];
  for (let k = 0; k < 4; k++) {
    const s = G(GI, 0, -0.3, 0);
    s.rotation.y = -((k * Math.PI) / 2 + Math.PI / 4);
    const fold = G(s, 0.42, 0, 0),
      wh = [],
      dk = [];
    {
      const sh = new THREE.Shape();
      sh.moveTo(-0.3, 0.1);
      sh.lineTo(0.12, 0.1);
      sh.lineTo(1.62, -0.84);
      sh.lineTo(1.62, -1.3);
      sh.lineTo(1.4, -1.3);
      sh.lineTo(-0.1, -0.4);
      const e = new THREE.ExtrudeGeometry(sh, {
        depth: 0.28,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.02,
        bevelSegments: 1,
      });
      e.translate(0, 0, -0.14);
      wh.push(e);
      const t = new THREE.CylinderGeometry(0.29, 0.29, 0.56, 8, 1).toNonIndexed();
      t.rotateY(Math.PI / 8);
      t.computeVertexNormals();
      t.translate(1.72, -1.08, 0);
      wh.push(t);
    }
    for (const sd of [-1, 1]) {
      const ca = Math.cos(Math.PI / 4),
        px = 1.72 + ca * 0.37,
        pz = sd * ca * 0.37,
        ad = (g0, u, y) => {
          g0.rotateY((-sd * Math.PI) / 4);
          g0.translate(px - sd * 0 + 0 * u, y, pz);
          return g0;
        };
      wh.push(ad(box(0.06, 0.66, 0.46), 0, -1.08));
      for (const y of [-0.8, -1.36])
        for (const q of [-0.15, 0.15]) {
          const g0 = box(0.16, 0.14, 0.05);
          g0.translate(0.06, 0, q);
          wh.push(ad(g0, 0, y));
          const g1 = cyl(0.04, 0.04, 0.4, 12, 0, 0, 0, Math.PI / 2);
          g1.translate(0.09, 0, 0);
          if (q > 0) dk.push(ad(g1, 0, y));
        }
    }
    for (const [x, y, r0] of [
      [0.3, -0.12, 0.08],
      [0.72, -0.42, 0.09],
      [1.12, -0.68, 0.08],
    ])
      dk.push(cyl(r0 * 0.85, r0 * 0.85, 0.32, 18, x, y, 0, Math.PI / 2));
    const ed = [];
    for (const z of [-0.16, 0.16])
      ed.push(beam([0.12, 0.1, z], [1.62, -0.84, z], 0.045, 0.05), beam([-0.1, -0.4, z], [1.4, -1.3, z], 0.045, 0.05));
    for (const z of [-0.24, 0.24])
      for (const [x, y] of [
        [1.45, -0.92],
        [1.45, -1.24],
        [1.62, -1.08],
      ])
        ed.push(cyl(0.032, 0.032, 0.03, 6, x, y, z, Math.PI / 2));
    add(fold, ed, Gr);
    add(fold, wh, Wt);
    add(fold, dk, Dk);
    fold.scale.z = 1.0;
    F.spk.push({ s, fold, a: s.rotation.y });
  }
  F.spkFold = 0.6; // da chiusi: aperti a cono attorno al pistone bianco dell'anta sinistra
  F.spkSt = (k) => ({
    p: V(-6.95 + (k & 1) * 0.25, 1.52 + k * 0.16, 0.62),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
  });
  F.spkOne = (k, u) => {
    const sp = F.spk[k],
      s = sp.s,
      q = sp.fold,
      w = smooth(0, 1, u);
    q.rotation.z = -(1 - w) * F.spkFold;
    q.scale.x = lerp(0.62, 0.86, w);
    if (u >= 0) {
      if (s.parent !== GI) GI.add(s);
      s.position.set(0, -0.3, 0);
      s.rotation.set(0, sp.a, 0);
      return;
    }
    const st = F.spkSt(k);
    if (s.parent !== R) R.add(s);
    if (u <= 0) {
      s.position.copy(st.p);
      s.quaternion.copy(st.q);
      return;
    }
    R.updateWorldMatrix(true, false);
    GI.updateWorldMatrix(true, false);
    const tp = R.worldToLocal(GI.localToWorld(V(0, -0.3, 0))),
      qR = new THREE.Quaternion();
    R.getWorldQuaternion(qR);
    const qG = new THREE.Quaternion();
    GI.getWorldQuaternion(qG);
    const qt = qR
      .invert()
      .multiply(qG)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sp.a, 0)));
    const t = smooth(0, 0.6, u);
    s.position.copy(st.p).lerp(tp, t);
    s.position.y += Math.sin(t * Math.PI) * 1.2;
    s.quaternion.copy(st.q).slerp(qt, t);
  };
  /* 0 = chiuso sotto all'asta (da smontato passa a cavallo del pistone bianco), 1 = aperto */ F.spkPose = (u) =>
    F.spk.forEach((q, k) => F.spkOne(k, u));

  /* ---------- gondole ---------- */
  const seatG = (() => {
    const bk = [],
      wt = [];
    for (const x of SEATX) {
      bk.push(
        xf(rbox(0.4, 0.82, 0.14, 0.06), x, 0.42, -0.2, -0.2),
        xf(rbox(0.4, 0.12, 0.46, 0.05), x, -0.02, 0.06, 0.12),
        xf(rbox(0.22, 0.26, 0.12, 0.05), x, 0.86, -0.27, -0.2),
        rbox(0.34, 0.34, 0.08, 0.03, x, -0.24, 0.3),
      );
      for (const s of [-1, 1])
        wt.push(
          xf(rbox(0.05, 0.5, 0.26, 0.02), x + s * 0.235, 0.2, -0.06, -0.15),
          xf(rbox(0.05, 0.18, 0.46, 0.02), x + s * 0.235, 0.0, 0.1, 0.1),
          xf(rbox(0.07, 0.22, 0.3, 0.03), x + s * 0.22, 0.62, -0.2, -0.2),
        );
    }
    return { bk: merge(bk), wt: merge(wt) };
  })();
  const barG = (() => {
    const k = [],
      st = [];
    for (const s of [-1, 1])
      k.push(
        tube(
          [
            [s * 0.12, 0.0, -0.02],
            [s * 0.15, 0.1, 0.16],
            [s * 0.165, -0.12, 0.3],
            [s * 0.15, -0.46, 0.34],
            [s * 0.1, -0.72, 0.34],
          ],
          0.052,
          26,
          10,
        ),
      );
    k.push(
      tube(
        [
          [-0.1, -0.72, 0.34],
          [0, -0.76, 0.36],
          [0.1, -0.72, 0.34],
        ],
        0.045,
        10,
        8,
      ),
    );
    st.push(box(0.1, 0.12, 0.05, 0, -0.8, 0.33), cyl(0.03, 0.03, 0.44, 12, 0, 0, -0.02, 0, 0, Math.PI / 2));
    return { k: merge(k), st: merge(st) };
  })();
  const net = canvas(256, 256, (q) => {
      q.clearRect(0, 0, 256, 256);
      q.strokeStyle = "#c9ccd0";
      q.lineWidth = 5;
      for (let i = 0; i <= 8; i++) {
        q.beginPath();
        q.moveTo(i * 32, 0);
        q.lineTo(i * 32, 256);
        q.moveTo(0, i * 32);
        q.lineTo(256, i * 32);
        q.stroke();
      }
    }),
    mNet = std({
      map: tex(net, { srgb: true, repeat: [1, 1] }),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      metalness: 0.6,
      roughness: 0.4,
    });
  mNet.map.wrapS = mNet.map.wrapT = THREE.RepeatWrapping;
  const guard = (() => {
    const R0 = 1.02,
      fr = [],
      sh = new THREE.Shape();
    sh.absarc(0, 0, R0, -Math.PI * 0.42, Math.PI * 0.62, false);
    sh.lineTo(0, -0.2);
    const p = new THREE.ShapeGeometry(sh, 24),
      u = p.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.attributes.position.getX(i) * 2.0, p.attributes.position.getY(i) * 2.0);
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const a = lerp(-Math.PI * 0.42, Math.PI * 0.62, k / 24);
      pts.push([Math.cos(a) * R0, Math.sin(a) * R0, 0]);
    }
    fr.push(
      tube(pts, 0.024, 60, 7),
      tube(
        pts.map((q) => [q[0] * 1.0, q[1] * 1.0, 0.11]),
        0.02,
        60,
        7,
      ),
    );
    for (let k = 0; k <= 24; k += 4) fr.push(rod(pts[k], [pts[k][0], pts[k][1], 0.11], 0.016, 5));
    for (const a of [-0.3, 0.3, 0.9, 1.5]) fr.push(rod([0, 0, 0], [Math.cos(a) * R0, Math.sin(a) * R0, 0], 0.016, 5));
    return { p, fr: merge(fr) };
  })();
  F.gLens = [];
  for (let k = 0; k < 4; k++) {
    // 0 davanti (+z), 1 destra (+x), 2 dietro, 3 sinistra
    const a = (k * Math.PI) / 2,
      pos = G(GI, Math.sin(a) * GR, GY - AL, Math.cos(a) * GR);
    pos.rotation.y = a;
    const st = [],
      wh = [],
      bl = [],
      dk = [];
    for (const s of [-1, 1]) {
      bl.push(cyl(0.19, 0.19, 0.32, 30, s * 1.42, 0, 0, 0, 0, Math.PI / 2));
      dk.push(cyl(0.06, 0.06, 0.5, 14, s * 1.3, 0, 0, 0, 0, Math.PI / 2));
    }
    st.push(
      cyl(0.235, 0.235, 0.44, 34, -1.82, 0, 0, 0, 0, Math.PI / 2),
      cyl(0.34, 0.34, 0.035, 40, -1.48, 0, 0, 0, 0, Math.PI / 2),
    );
    dk.push(box(0.1, 0.22, 0.26, -1.48, -0.3, 0));
    st.push(cyl(0.19, 0.19, 0.02, 30, -2.04, 0, 0, 0, 0, Math.PI / 2));
    const fix = G(pos);
    {
      const bw = [],
        bd = [];
      for (const sd of [-1, 1]) {
        const L0 = 0.9,
          q = new THREE.BoxGeometry(L0, 0.3, 0.2),
          ps = q.attributes.position,
          u = q.attributes.uv;
        for (let i2 = 0; i2 < u.count; i2++)
          u.setXY(i2, ps.getX(i2) / L0 + 0.5, i2 < 8 ? 0.5 : i2 < 16 ? ps.getZ(i2) / 0.2 + 0.5 : ps.getY(i2) / 0.3 + 0.5);
        q.rotateY(-Math.PI / 2);
        q.translate(sd * 1.513, 0, -0.49);
        add(fix, [q], mZ);
        bw.push(box(0.34, 0.48, 0.05, sd * 1.513, 0, -0.96));
        for (const y of [-0.28, 0.28]) {
          bw.push(box(0.36, 0.12, 0.16, sd * 1.513, y, -0.92));
          bd.push(cyl(0.045, 0.045, 0.46, 12, sd * 1.513, y, -1.07, 0, 0, Math.PI / 2));
        }
        bd.push(cyl(0.04, 0.04, 0.05, 12, sd * (1.513 + 0.18), -0.05, -0.3, 0, 0, Math.PI / 2));
      }
      add(fix, bw, Wt);
      add(fix, bd, Dk);
    }
    add(fix, bl, B);
    add(fix, st, M.inox);
    add(fix, dk, Dk);
    const rot = G(pos),
      body = G(rot, 0, -0.34, 0);
    body.add(mesh2(seatG.bk, Sk), mesh2(seatG.wt, Wt));
    wh.push(
      rbox(2.36, 0.2, 0.46, 0.03, 0, -0.22, -0.04),
      box(0.1, 0.95, 0.34, -1.16, 0.05, -0.04),
      box(0.1, 0.95, 0.34, 1.16, 0.05, -0.04),
      xf(box(2.3, 0.5, 0.03), 0, 0.3, -0.36, -0.2),
    );
    add(body, wh, Wt);
    const ln = [];
    for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const z of [-0.15, 0.08]) ln.push(cyl(0.06, 0.06, 0.02, 18, x, -0.325, z));
    const lm = new THREE.MeshBasicMaterial({ color: 0x222222 });
    F.gLens.push(lm);
    const lo = new THREE.Mesh(merge(ln), lm);
    body.add(lo);
    const lf = [];
    for (const x of [-0.95, -0.32, 0.32, 0.95]) lf.push(cyl(0.055, 0.055, 0.02, 16, x, -0.2, 0.2, Math.PI / 2));
    const lo2 = new THREE.Mesh(merge(lf), lm);
    body.add(lo2);
    const gds = [];
    for (const s of [-1, 1]) {
      const q = G(body, s * 1.25, 0.3, 0.02);
      q.rotation.y = -Math.PI / 2;
      q.userData.sg = s > 0 ? -1 : 1;
      if (s > 0) q.scale.z = -1;
      gds.push(q);
      q.add(mesh2(guard.p, mNet), mesh2(guard.fr, M.inox));
    }
    const bars = SEATX.map((x) => {
      const q = G(body, x, 0.8, -0.16);
      q.add(mesh2(barG.k, Sk), mesh2(barG.st, M.inox));
      return q;
    });
    add(
      body,
      SEATX.slice(0, 3).map((x, i) =>
        tube(
          [
            [x + 0.27, -0.12, 0.28],
            [x + 0.27, 0.16, 0.34],
            [x + 0.27, 0.3, 0.2],
            [x + 0.27, 0.26, 0.02],
          ],
          0.016,
          16,
          6,
        ),
      ),
      M.inox,
    );
    const tarp = null;
    F.gond.push({ pos, gd: gds, fix, rot, body, bars, g: 0, w: 0, open: 0, bar: 0, lock: 1, tight: 0 });
    for (let q = 0; q < 4; q++) F.seats.push({ car: k, q, agent: null, x: SEATX[q] });
  }
  F.gPack = (k, u) =>
    F.gond[k].gd.forEach((q) => {
      const s = 1 - 0.5 * u;
      q.scale.set(s, s, s * q.userData.sg);
    });
  F.bolts = (l, k) => {
    l.bk = k;
    const q = Math.floor(clamp(k) * 20 + 1e-6);
    l.bolts.visible = q > 0;
    l.bolts.children.forEach((m, i) => {
      m.visible = i < q;
    });
  };
  F.seatM = (s, out, sc) => {
    const gd = F.gond[s.car];
    out.makeTranslation(s.x, 0.12 - 0.93 * sc, -0.02);
    return out.premultiply(gd.body.matrixWorld);
  };

  /* ========== PEDANA MOBILE (foto 9, 10, 11, 15, 38, 46, 53) ==========
     piano in lamiera forata zincata su telaio zincato; in mezzo la botola sopra al contrappeso; due ali che si alzano;
     ringhiere inox a barre; sotto 4 pistoni doppi (camicia blu nel rimorchio, steli cromati) e 2 diagonali per lato per le ali. */
  const D = (F.deck = G(R, 0, DUP, 0));
  {
    const gz = [],
      bt = [],
      ti = [];
    const CW = W2 - 1.3,
      CX = (W2 + 1.3) / 2;
    D.add(mesh2(floorG(CW, 2.1, -CX, 0, 0), mHole), mesh2(floorG(CW, 2.1, CX, 0, 0), mHole));
    F.flaps = [1, -1].map((s) => {
      const h = G(D, 0, 0, s * 1.05);
      h.add(mesh2(floorG(2.6, 1.04, 0, 0, -s * 0.52), mHole));
      add(
        h,
        [
          box(2.58, 0.06, 0.05, 0, -0.04, -s * 0.05),
          box(2.58, 0.06, 0.05, 0, -0.04, -s * 0.99),
          box(0.05, 0.06, 1.0, -1.27, -0.04, -s * 0.52),
          box(0.05, 0.06, 1.0, 1.27, -0.04, -s * 0.52),
        ],
        Gz,
      );
      add(h, [cyl(0.035, 0.035, 0.1, 10, -1.0, 0.02, -s * 0.9), cyl(0.035, 0.035, 0.1, 10, 1.0, 0.02, -s * 0.9)], Ch);
      return { h, s };
    });
    F.hatch = (u) =>
      F.flaps.forEach((q) => {
        q.h.rotation.x = q.s * smooth(0, 1, u) * 1.5;
      });
    // telaio: longheroni a C, traverse, cerniere delle ali, tamponi
    gz.push(
      box(W2 * 2, 0.2, 0.1, 0, -0.11, 1.03),
      box(W2 * 2, 0.2, 0.1, 0, -0.11, -1.03),
      box(0.16, 0.2, 2.16, -W2, -0.11, 0),
      box(0.16, 0.2, 2.16, W2, -0.11, 0),
    );
    for (let x = -4.1; x < 4.2; x += 1.025) if (Math.abs(x) > 1.35) gz.push(box(0.08, 0.14, 2.06, x, -0.08, 0));
    gz.push(box(0.1, 0.14, 2.06, -1.32, -0.08, 0), box(0.1, 0.14, 2.06, 1.32, -0.08, 0));
    for (const sx of [-1, 1])
      for (const z of [-0.95, 0.95]) {
        gz.push(
          rbox(0.8, 0.14, 0.26, 0.02, sx * (W2 + 0.4), -0.12, z),
          cyl(0.05, 0.05, 0.42, 14, sx * (W2 + 0.06), -0.02, z, Math.PI / 2),
        );
        bt.push(box(0.14, 0.14, 0.26, sx * (W2 + 0.82), -0.12, z));
      }
    ti.push(box(CW, 0.012, 2.1, -CX, -0.022, 0), box(CW, 0.012, 2.1, CX, -0.022, 0));
    add(D, gz, Gz);
    add(D, bt, B);
    add(D, ti, M.under, false);
  }
  F.wings = [1, -1].map((s) => {
    const h = G(D, 0, 0, s * 1.06),
      gz = [],
      rlL = [],
      XF = 1.5,
      pv = G(h, XF, 0, 0),
      hr = G(pv, -XF, 0, 0),
      gzR = [],
      rlR = [];
    h.add(mesh2(floorG(W2 + XF, WZ, (XF - W2) / 2, 0, (s * WZ) / 2), mHole));
    hr.add(mesh2(floorG(W2 - XF, WZ, (XF + W2) / 2, 0, (s * WZ) / 2), mHole));
    gz.push(
      box(W2 + XF, 0.2, 0.1, (XF - W2) / 2, -0.11, s * (WZ - 0.04)),
      box(0.16, 0.2, WZ, -W2, -0.11, (s * WZ) / 2),
      box(0.08, 0.2, WZ, XF - 0.05, -0.11, (s * WZ) / 2),
    );
    gzR.push(
      box(W2 - XF, 0.2, 0.1, (XF + W2) / 2, -0.11, s * (WZ - 0.04)),
      box(0.16, 0.2, WZ, W2, -0.11, (s * WZ) / 2),
      box(0.08, 0.2, WZ, XF + 0.05, -0.11, (s * WZ) / 2),
    );
    for (let x = -4.1; x < 4.2; x += 1.025)
      (x < XF ? gz : gzR).push(beam([x, -0.09, s * 0.06], [x, -0.09, s * (WZ - 0.06)], 0.07, 0.14));
    for (const z of [0.9, 1.8, 2.7, 3.4]) {
      gz.push(box(W2 + XF - 0.1, 0.08, 0.06, (XF - W2) / 2, -0.07, s * z));
      gzR.push(box(W2 - XF - 0.1, 0.08, 0.06, (XF + W2) / 2, -0.07, s * z));
    }
    for (const sx of [-1, 1])
      for (const z of [0.9, 2.6]) (sx > 0 ? gzR : gz).push(cyl(0.05, 0.05, 0.4, 14, sx * (W2 + 0.05), -0.03, s * z, Math.PI / 2));
    add(h, gz, Gz);
    add(hr, gzR, Gz);
    for (const [w0, x0, g0] of [
      [W2 + XF - 0.04, (XF - W2) / 2, h],
      [W2 - XF - 0.04, (XF + W2) / 2, hr],
    ]) {
      const o = floorG(w0, WZ - 0.04, 0, 0, 0);
      o.rotateX(Math.PI);
      o.translate(x0, -0.03, (s * WZ) / 2);
      g0.add(mesh2(o, mHole));
    }
    // pedane per salire in gondola (davanti)
    if (s > 0) {
      const bl = (x) => {
        const sh = new THREE.Shape();
        sh.moveTo(-0.85, 0);
        sh.lineTo(0.85, 0);
        sh.lineTo(0.85, 0.09);
        sh.lineTo(0.64, 0.17);
        sh.lineTo(-0.64, 0.17);
        sh.lineTo(-0.85, 0.09);
        const e = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false });
        e.translate(x, 0, 1.95);
        return e;
      };
      add(h, [bl(-1.9)], mStep);
      add(hr, [bl(1.9)], mStep);
    }
    // ringhiere inox a barre: davanti e dietro inclinate in fuori, ai lati dritte (aperte davanti ai pianerottoli)
    const rg = G(h),
      rgR = G(hr),
      rail = (a, e, oz, rl = rlL) => {
        const n = Math.max(2, Math.round(Math.hypot(e[0] - a[0], e[1] - a[1]) / 0.13)),
          top = (p, y) => [p[0], y, p[1] + oz * y];
        rl.push(
          beam(top(a, 1.1), top(e, 1.1), 0.05, 0.05),
          beam(top(a, 0.55), top(e, 0.55), 0.03),
          beam(top(a, 0.04), top(e, 0.04), 0.05, 0.04),
        );
        const m = Math.max(1, Math.round(n / 9));
        for (let i = 0; i <= n; i++) {
          const q = [lerp(a[0], e[0], i / n), lerp(a[1], e[1], i / n)],
            P = i % m === 0 || i === n;
          rl.push(beam(top(q, 0.04), top(q, 1.1), P ? 0.045 : 0.02, P ? 0.045 : 0.02));
        }
      };
    rail([-W2 + 0.04, s * (WZ - 0.04)], [XF, s * (WZ - 0.04)], s * 0.2);
    rail([XF, s * (WZ - 0.04)], [W2 - 0.04, s * (WZ - 0.04)], s * 0.2, rlR);
    for (const sx of [-1, 1]) {
      const x = sx * (W2 - 0.04),
        L2 = sx > 0 ? rlR : rlL;
      if (s > 0) {
        rail([x, 0.03], [x, ZA - 1.06], 0, L2);
        rail([x, ZB - 1.06], [x, WZ - 0.04], 0, L2);
      } else rail([x, -0.03], [x, -WZ + 0.04], 0, L2);
    }
    add(rg, rlL, Ch);
    add(rgR, rlR, Ch);
    return { h, s, rg, pv, hr, rgR };
  });
  {
    const rl = [],
      gp = (F.midRail = G(D));
    for (const sx of [-1, 1]) {
      const x = sx * (W2 - 0.04);
      for (const [y, w] of [
        [1.1, 0.05],
        [0.55, 0.03],
        [0.04, 0.05],
      ])
        rl.push(beam([x, y, -1.03], [x, y, 1.03], w));
      for (let i = 0; i <= 16; i++) {
        const z = -1.03 + (i * 2.06) / 16,
          P2 = i % 8 === 0;
        rl.push(beam([x, 0.04, z], [x, 1.1, z], P2 ? 0.045 : 0.02));
      }
    }
    add(gp, rl, Ch);
  }
  // pistoni doppi verticali: camicia blu dentro al rimorchio, due steli cromati con i collari gialli (foto 9, 15)
  F.vr = [];
  for (const x of [-3.6, 1.5])
    for (const z of [-0.6, 0.6]) {
      const A2 = G(R, x, 0, z);
      add(
        A2,
        [cyl(0.13, 0.13, 0.72, 28, 0, 0.44, 0), cyl(0.15, 0.15, 0.06, 28, 0, 0.8, 0), rbox(0.4, 0.14, 0.4, 0.02, 0, 0.12, 0)],
        B,
      );
      const p2 = G(R, x, 0, z),
        p3 = G(R, x, 0, z);
      add(p2, [cyl(0.092, 0.092, 0.66, 24, 0, -0.33, 0)], M.chrome);
      add(p2, [cyl(0.1, 0.1, 0.04, 24, 0, -0.02, 0)], std({ color: 0xe8c020, roughness: 0.5 }));
      add(p3, [cyl(0.066, 0.066, 0.66, 22, 0, -0.33, 0)], M.chrome);
      add(p3, [rbox(0.26, 0.06, 0.26, 0.01, 0, 0, 0)], Gz);
      F.vr.push({ p2, p3 });
    }
  F.dr = [];
  for (const x of [-2.4, 1.0])
    for (const s of [-1, 1]) {
      const A2 = G(R, x, 0.62, s * 0.85),
        A3 = G(R),
        p = G(R);
      add(A2, [cyl(0.085, 0.085, 1.15, 20, 0, 0.575, 0), cyl(0.096, 0.096, 0.05, 20, 0, 1.13, 0)], B);
      add(A3, [cyl(0.064, 0.064, 0.95, 18, 0, -0.475, 0)], M.chrome);
      add(p, [cyl(0.045, 0.045, 1.0, 16, 0, -0.5, 0), cyl(0.07, 0.07, 0.14, 14, 0, 0, 0, 0, 0, Math.PI / 2)], M.chrome);
      F.dr.push({ A: A2, A3, p, x, s });
    }
  F.deckU = 1;
  F.wingU = 1;
  F.deckPose = (u, wing0 = F.wingU) => {
    const WA = Array.isArray(wing0) ? wing0 : [wing0, wing0],
      wing = Math.min(WA[0], WA[1]);
    F.deckU = u;
    F.wingU = wing;
    const lo = lerp(DTR, DDN, smooth(0, 1, wing)),
      y = lerp(lo, DUP, smooth(0, 1, u));
    D.position.y = y;
    if (F.tarpPose && Math.abs(y - (F.tarpY || 0)) > 0.004) {
      F.tarpY = y;
      F.tarpPose(y, (1 - smooth(0, 1, u)) * 0.085);
    }
    for (const q of F.wings) {
      const wg = WA[q.s > 0 ? 0 : 1],
        dn = (1 - smooth(0, 1, u)) * 0.085 * wg,
        up = ((1 - smooth(0, 1, wg)) * Math.PI) / 2;
      q.h.rotation.x = q.s * (dn - up);
      q.rg.visible = wg > 0.98 && F.rails > 0.01;
      q.rg.scale.y = Math.max(0.001, Math.min(1, F.rails || 0));
    }
    {
      const w0 = F.wings[0].h.rotation.x,
        ye = y - 0.12 - Math.sin(w0) * (WZ + 0.02);
      WP.rotation.x = -w0 - (ye < 1.52 && WA[0] > 0.6 ? Math.acos(clamp(ye / 1.52, 0, 1)) : 0);
    }
    F.midRail.visible = wing > 0.98 && F.rails !== 0;
    F.vr.forEach((q) => {
      const top = y - 0.1,
        e = Math.max(0, top - 0.8);
      q.p3.position.y = top;
      q.p2.position.y = 0.8 + e * 0.52;
    });
    for (const q of F.dr) {
      q.A.visible = q.A3.visible = q.p.visible = WA[q.s > 0 ? 0 : 1] > 0.6;
      const wz = q.s * 1.06,
        a = F.wings[q.s > 0 ? 0 : 1].h.rotation.x;
      vb.set(q.x, y - 0.12 - Math.sin(a) * 1.9 * q.s, wz + q.s * 1.9 * Math.cos(a));
      va.copy(q.A.position);
      const dir = vb.clone().sub(va).normalize();
      q.A.quaternion.setFromUnitVectors(UP, dir);
      q.p.position.copy(vb);
      q.p.quaternion.copy(q.A.quaternion);
      const dl = vb.distanceTo(va);
      q.A3.quaternion.copy(q.A.quaternion);
      q.A3.position.copy(va).addScaledVector(dir, Math.max(1.16, 1.15 + (dl - 1.15) * 0.55));
    }
  };

  /* ========== SCALE, PIANEROTTOLI, PASSERELLA, PANNELLO BIANCO (foto 7, 23, 40, 44) ==========
     scale zincate con gradini a mandorlato e fiancata rosa, corrimano inox; passerella davanti in lamiera forata con ringhiera inox. */
  const E = (F.entry = G(R)),
    EX = (F.exit = G(R)),
    PA = (F.pass = G(R)),
    WP = (F.white = G(R)),
    TE = (F.teli = G(R));
  const iRail = (l, a, e, y0, y1, n0 = 0.14) => {
    const L = Math.hypot(e[0] - a[0], e[2] - a[2]),
      n = Math.max(2, Math.round(L / n0));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = lerp(a[0], e[0], t),
        y = lerp(a[1], e[1], t),
        z = lerp(a[2], e[2], t),
        P = i === 0 || i === n || i % 6 === 0;
      l.push(beam([x, y + y0, z], [x, y + y1, z], P ? 0.045 : 0.02));
    }
    l.push(
      beam([a[0], a[1] + y1, a[2]], [e[0], e[1] + y1, e[2]], 0.05),
      beam([a[0], a[1] + y1 * 0.5, a[2]], [e[0], e[1] + y1 * 0.5, e[2]], 0.03),
      beam([a[0], a[1] + y0 + 0.03, a[2]], [e[0], e[1] + y0 + 0.03, e[2]], 0.035),
    );
  };
  const stairs = (P, sx) => {
    const tr = [],
      gz = [],
      rl = [],
      pk = [],
      x = sx * SX,
      N = 6,
      RUN = (ZF - ZB) / N,
      zc = (ZA + ZB) / 2;
    // pianerottolo all'altezza della pedana, su quattro gambe zincate
    P.add(mesh2(floorG(1.2, ZB - ZA, x, DUP, zc, 1.6), mTr));
    gz.push(box(1.24, 0.16, ZB - ZA + 0.04, x, DUP - 0.085, zc));
    for (const s of [-1, 1])
      for (const z of [ZA + 0.08, ZB - 0.08]) {
        gz.push(box(0.08, DUP - 0.17, 0.08, x + s * 0.54, (DUP - 0.17) / 2, z), box(0.26, 0.03, 0.26, x + s * 0.54, 0.015, z));
      }
    gz.push(
      beam([x - 0.54, 0.5, ZA + 0.08], [x + 0.54, DUP - 0.3, ZB - 0.08], 0.05),
      beam([x + 0.54, 0.5, ZA + 0.08], [x - 0.54, DUP - 0.3, ZB - 0.08], 0.05),
    );
    // gradini a mandorlato con l'alzata, due fiancate zincate
    for (let k = 0; k < N; k++)
      tr.push(
        rbox(1.04, 0.05, RUN + 0.03, 0.012, x, DUP - (k + 1) * 0.3 - 0.025, ZB + (k + 0.5) * RUN),
        box(1.04, 0.25, 0.012, x, DUP - k * 0.3 - 0.17, ZB + k * RUN + 0.006),
      );
    for (const s of [-1, 1]) gz.push(beam([x + s * 0.55, DUP - 0.12, ZB - 0.02], [x + s * 0.55, 0.12, ZF], 0.06, 0.3));
    // fiancata rosa lato esterno (foto 7)
    pk.push(beam([x + sx * 0.59, DUP - 0.16, ZB + 0.1], [x + sx * 0.59, 0.3, ZF - 0.25], 0.02, 0.42));
    // corrimano inox su tutti e due i lati della scala, ringhiera del pianerottolo
    for (const s of [-1, 1]) iRail(rl, [x + s * 0.56, DUP - 0.06, ZB], [x + s * 0.56, 0.22, ZF], 0, 1.0);
    iRail(rl, [x + sx * 0.58, DUP, ZA + 0.03], [x + sx * 0.58, DUP, ZB], 0, 1.1);
    iRail(rl, [x - sx * 0.5, DUP, ZA + 0.03], [x + sx * 0.58, DUP, ZA + 0.03], 0, 1.1);
    add(P, tr, mStep);
    add(P, gz, Gz);
    add(P, rl, Ch);
    add(P, pk, Pk);
  };
  stairs(E, 1);
  stairs(EX, -1);
  // passerella d'entrata e piazzola d'uscita separata da una ringhiera
  {
    const gz = [],
      rl = [],
      wd = [],
      X0 = -4.82,
      X1 = 6.35,
      EX0 = -SX - 0.66,
      n = 5,
      w = (X1 - X0) / n;
    for (let k = 0; k < n; k++) PA.add(mesh2(floorG(w - 0.015, ZP1 - ZP0, X0 + (k + 0.5) * w, 0.27, ZPC), mHole));
    EX.add(mesh2(floorG(X0 - 0.06 - EX0, ZP1 - ZP0, (EX0 + X0 - 0.06) / 2, 0.27, ZPC), mHole));
    gz.push(
      box(X1 - X0, 0.22, 0.07, (X0 + X1) / 2, 0.16, ZP1 - 0.02),
      box(X1 - X0, 0.22, 0.07, (X0 + X1) / 2, 0.16, ZP0 + 0.03),
      box(0.07, 0.22, ZP1 - ZP0, X0 + 0.03, 0.16, ZPC),
      box(0.07, 0.22, ZP1 - ZP0, X1 - 0.03, 0.16, ZPC),
    );
    for (let x = X0 + w; x < X1 - 0.1; x += w) gz.push(box(0.06, 0.16, ZP1 - ZP0, x, 0.17, ZPC));
    for (let x = X0 + 0.4; x < X1; x += 1.8)
      wd.push(rbox(0.5, 0.07, 0.3, 0.01, x, 0.035, ZP1 - 0.25), rbox(0.5, 0.07, 0.3, 0.01, x, 0.035, ZP0 + 0.25));
    const gx = [
        box(X0 - 0.06 - EX0, 0.22, 0.07, (EX0 + X0 - 0.06) / 2, 0.16, ZP1 - 0.02),
        box(X0 - 0.06 - EX0, 0.22, 0.07, (EX0 + X0 - 0.06) / 2, 0.16, ZP0 + 0.03),
        box(0.07, 0.22, ZP1 - ZP0, EX0 + 0.03, 0.16, ZPC),
      ],
      rx = [];
    add(PA, [rbox(1.3, 0.13, 0.34, 0.01, -4.08, 0.065, ZP1 + 0.18)], mStep);
    const rail = (a, e, l = rl) => iRail(l, [a[0], 0.27, a[1]], [e[0], 0.27, e[1]], 0, 1.1, 0.13);
    rail([X0 + 0.05, ZP0 + 0.05], [SX - 0.62, ZP0 + 0.05]);
    rail([-3.4, ZP1 - 0.05], [X1 - 0.04, ZP1 - 0.05]);
    rail([X1 - 0.04, ZP1 - 0.05], [X1 - 0.04, ZP0 + 0.05]);
    F.gate2 = G(PA, SX + 0.58, 0.27, ZP0 + 0.05);
    {
      const gr = [];
      for (let i = 0; i <= 8; i++) gr.push(beam([(-i * 1.14) / 8, 0.06, 0], [(-i * 1.14) / 8, 1.0, 0], i % 8 ? 0.02 : 0.04));
      gr.push(
        beam([0, 1.02, 0], [-1.14, 1.02, 0], 0.045),
        beam([0, 0.08, 0], [-1.14, 0.08, 0], 0.035),
        beam([-1.14, 0.8, 0.03], [-1.02, 0.8, 0.03], 0.03),
      );
      add(F.gate2, gr, Ch);
    }
    rail([X0 + 0.04, ZP0 + 0.05], [X0 + 0.04, ZP1 - 0.05]);
    rail([EX0 + 0.04, ZP0 + 0.05], [EX0 + 0.04, ZP1 - 0.05], rx);
    rail([-SX + 0.62, ZP0 + 0.05], [X0 - 0.1, ZP0 + 0.05], rx);
    add(PA, gz, Gz);
    add(PA, wd, M.wood);
    add(PA, rl, Ch);
    add(EX, gx, Gz);
    add(EX, rx, Ch);
    const sT = textTex(512, 512, (q) => {
        q.fillStyle = "#fff";
        q.fillRect(0, 0, 512, 512);
        q.strokeStyle = "#111";
        q.lineWidth = 18;
        q.beginPath();
        q.arc(256, 170, 105, 0, 7);
        q.stroke();
        q.fillStyle = "#111";
        q.beginPath();
        q.arc(256, 110, 22, 0, 7);
        q.fill();
        q.fillRect(236, 134, 40, 78);
        q.fillRect(236, 205, 16, 48);
        q.fillRect(260, 205, 16, 48);
        q.strokeStyle = "#d01018";
        q.lineWidth = 18;
        q.beginPath();
        q.moveTo(180, 95);
        q.lineTo(332, 245);
        q.stroke();
        q.fillStyle = "#d01018";
        q.fillRect(30, 310, 452, 170);
        q.fillStyle = "#fff";
        q.font = "bold 62px Arial";
        q.textAlign = "center";
        q.fillText("VIETATO", 256, 380);
        q.fillText("ENTRARE", 256, 450);
      }),
      gT = textTex(512, 400, (q) => {
        q.fillStyle = "#fff";
        q.fillRect(0, 0, 512, 400);
        q.fillStyle = "#d01018";
        q.fillRect(0, 0, 512, 80);
        q.fillStyle = "#fff";
        q.font = "bold 42px Arial";
        q.textAlign = "center";
        q.fillText("GIOSTRA FREESTYLE", 256, 56);
        q.fillStyle = "#333";
        q.font = "17px Arial";
        q.textAlign = "left";
        [
          "È vietato salire sotto 1,40 m di altezza",
          "Vietato a donne in gravidanza e cardiopatici",
          "Tenere sempre le mani sui maniglioni",
          "Togliere occhiali, cappelli e oggetti dalle tasche",
          "Non scendere prima dell’apertura dei maniglioni",
          "Seguire sempre le indicazioni del personale",
          "La direzione non risponde degli oggetti smarriti",
        ].forEach((t, i) => q.fillText("• " + t, 22, 122 + i * 38));
      });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.78), std({ map: gT, roughness: 0.5, side: THREE.DoubleSide }));
    o.position.set(-2.0, 0.85, ZP1 - 0.005);
    PA.add(o);
    F.gate = G(EX, EX0 + 0.08, 0.27, ZP1 - 0.05);
    const gl = X0 - 0.12 - EX0 - 0.08,
      gr = [];
    for (let i = 0; i <= 9; i++) gr.push(beam([(i * gl) / 9, 0.06, 0], [(i * gl) / 9, 1.05, 0], i % 9 ? 0.02 : 0.04));
    gr.push(beam([0, 1.06, 0], [gl, 1.06, 0], 0.045), beam([0, 0.06, 0], [gl, 0.06, 0], 0.035));
    add(F.gate, gr, Ch);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), std({ map: sT, roughness: 0.5, side: THREE.DoubleSide }));
    s2.position.set(gl / 2, 0.62, 0.03);
    F.gate.add(s2);
    F.gateO = 0;
  }
  // pannello bianco a trapezio sotto al bordo davanti della pedana (foto 40)
  {
    const sh = new THREE.Shape();
    sh.moveTo(-W2 + 0.05, 0);
    sh.lineTo(W2 - 0.05, 0);
    sh.lineTo(W2 - 1.05, -1.5);
    sh.lineTo(-W2 + 1.05, -1.5);
    const q = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false });
    const mw = phys({ color: 0xeceef0, roughness: 0.22, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    WP.position.set(0, -0.21, WZ + 0.02);
    F.wings[0].h.add(WP);
    add(WP, [q], mw);
    add(WP, [box(W2 * 2 - 0.1, 0.06, 0.05, 0, 0.02, 0.02), box(W2 * 2 - 2.1, 0.04, 0.04, 0, -1.48, 0.02)], Ch);
  }
  // teli: ogni vertice segue il bordo della pedana; quando scende il telo si ammucchia in pieghe verso terra
  F.tarps = [
    [0, -ZE - 0.07, W2 * 2, 0],
    [W2 + 0.1, -2.9, 3.4, 1],
    [-W2 - 0.1, -2.9, 3.4, 1],
  ].map(([x, z, L, side]) => {
    const NX = 60,
      NY = 14,
      q = new THREE.PlaneGeometry(L, 1, NX, NY),
      o = new THREE.Mesh(q, Tl);
    o.castShadow = true;
    o.frustumCulled = false;
    TE.add(o);
    return { x, z, L, side, NX, NY, q };
  });
  F.tarpPose = (y, dn) => {
    for (const t of F.tarps) {
      const p = t.q.attributes.position,
        e = y - 0.12;
      for (let j = 0; j <= t.NY; j++)
        for (let i = 0; i <= t.NX; i++) {
          const k = j * (t.NX + 1) + i,
            a = (i / t.NX - 0.5) * t.L,
            f = j / t.NY,
            zz = t.side ? t.z + a : t.z,
            top = e - Math.sin(dn) * Math.max(0, Math.abs(zz) - 1.06),
            sl = clamp((1.95 - top) / 1.2),
            yy = lerp(top, 0.03, f),
            w =
              f * (Math.sin(a * 2.7 + t.x) * 0.06 + Math.sin(a * 7.1) * 0.025) +
              sl * (Math.sin(f * Math.PI * 5 + Math.sin(a * 1.9) * 0.5) * 0.075 * f + Math.sin(a * 5.3 + f * 4) * 0.05 * f),
            out = 0.01 + 0.1 * sl * f * f + w;
          if (t.side) p.setXYZ(k, t.x + Math.sign(t.x) * out, yy, zz);
          else p.setXYZ(k, a, yy, t.z - out);
        }
      p.needsUpdate = true;
      t.q.computeVertexNormals();
    }
  };
  // pali dei fari sul piede degli stabilizzatori davanti (foto 2 e 7): palo zincato con l'argano a manovella, due fari Fun-Led in cima e due gruppi di fari bianchi; casse davanti al lato uscita
  F.poleHeads = [];
  F.poles = [];
  F.poleG = G(R);
  F.spkG = G(R);
  F.poleP = [];
  F.floodM = new THREE.MeshBasicMaterial({ color: 0x777a7c });
  {
    for (const hx of [XR, XL]) {
      const sgx = Math.sign(hx),
        hz = SZH(hx),
        pg = G(F.poleG, hx, 0, hz);
      F.poleP.push({ g: pg, x: hx });
      const px = hx + sgx * 0.38,
        pz = hz + SL(hx) - 0.25,
        gz = [],
        dk = [],
        gyb = [],
        fl = [],
        ch = [];
      gz.push(
        box(0.1, 3.7, 0.1, px, 2.75, pz),
        box(0.3, 0.08, 0.62, px - sgx * 0.14, 0.9, pz),
        box(0.16, 0.12, 0.16, px, 4.62, pz),
      );
      ch.push(
        rbox(0.14, 0.22, 0.18, 0.02, px + sgx * 0.1, 1.55, pz),
        cyl(0.07, 0.07, 0.14, 16, px + sgx * 0.1, 1.55, pz + 0.14, Math.PI / 2),
        rod([px + sgx * 0.1, 1.55, pz + 0.2], [px + sgx * 0.1, 1.38, pz + 0.28], 0.012),
        cyl(0.02, 0.02, 0.14, 8, px + sgx * 0.1, 1.36, pz + 0.32),
        rod([px + sgx * 0.05, 1.6, pz], [px, 4.55, pz + 0.02], 0.006),
      );
      const t = V(-px, 0, -pz)
          .normalize()
          .setY(-Math.tan(0.46))
          .normalize(), // verso la giostra, inclinati in giu' come al Crazy Dance
        q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), t),
        rt = V(0, 1, 0).cross(t).normalize(),
        put = (g0, o, up, f) => {
          g0.translate(0, 0, f);
          g0.applyQuaternion(q);
          g0.translate(px + rt.x * o, 4.3 + up, pz + rt.z * o);
          return g0;
        };
      dk.push(
        put(box(1.0, 0.06, 0.06), 0, 0.4, -0.12),
        put(box(1.1, 0.06, 0.06), 0, -0.95, -0.12),
        put(box(1.1, 0.06, 0.06), 0, -1.55, -0.12),
      );
      for (const o of [-0.25, 0.25]) {
        // Fun-Led come al Crazy Dance: corpo verticale, dissipatori sopra e sotto, staffa a U
        dk.push(put(rbox(0.4, 0.5, 0.1, 0.01), o, 0.5, 0));
        for (const sy of [-1, 1]) {
          dk.push(put(box(0.38, 0.13, 0.03).translate(0, sy * 0.315, -0.03), o, 0.5, 0));
          for (let k2 = 0; k2 < 12; k2++) dk.push(put(box(0.008, 0.13, 0.1).translate(-0.18 + k2 * 0.0327, sy * 0.315, 0), o, 0.5, 0));
        }
        for (const sx of [-1, 1]) dk.push(put(box(0.012, 0.34, 0.045).translate(sx * 0.225, -0.16, -0.01), o, 0.5, 0));
        const ln = put(new THREE.PlaneGeometry(0.335, 0.445), o, 0.5, 0.054),
          m = new THREE.MeshBasicMaterial({ color: 0x111111 });
        (F.lnQ = F.lnQ || []).push([pg, ln, m, hx, hz]);
        F.poles.push({ p: V(px + rt.x * o + t.x * 0.2, 4.8, pz + rt.z * o + t.z * 0.2), m });
      }
      for (const o of [-0.28, 0.28])
        for (const up of [-1.25, -1.85]) {
          gyb.push(put(rbox(0.48, 0.38, 0.1, 0.02), o, up, 0));
          fl.push(put(new THREE.PlaneGeometry(0.42, 0.32), o, up, 0.052));
        }
      const hd = G(pg, px - hx, 4.3, pz - hz),
        sh = (A0) => A0.map((g0) => g0.translate(-hx, 0, -hz)),
        sh2 = (A0) => A0.map((g0) => g0.translate(-px, -4.3, -pz));
      F.poleHeads.push(hd);
      for (const [pg0, ln0, m0] of (F.lnQ || []).splice(0)) hd.add(new THREE.Mesh(ln0.translate(-px, -4.3, -pz), m0));
      hd.add(new THREE.Mesh(merge(sh2(fl)), F.floodM));
      add(hd, sh2(gyb), Gr);
      add(hd, sh2(dk), Dk);
      add(pg, sh(gz), Gz);
      add(pg, sh(ch), M.chrome);
    }
    const sp = [];
    for (const [x, z, y] of [
      [-9.0, 5.2, 0],
      [-9.0, 5.2, 0.95],
      [-10.0, 5.0, 0],
      [-10.0, 5.0, 0.95],
    ])
      sp.push(rbox(0.95, 0.92, 0.9, 0.02, x, y + 0.48, z));
    add(F.spkG, sp, M.black);
    add(
      F.spkG,
      [
        [-9.0, 0.5],
        [-10.0, 0.5],
        [-9.0, 1.45],
        [-10.0, 1.45],
      ].map(([x, y]) => cyl(0.32, 0.32, 0.02, 30, x, y, x > -9.5 ? 5.66 : 5.46, Math.PI / 2)),
      M.shutter,
    );
  }
  // corda della carrucola per contrappeso e gondole
  F.rope = add(G(R), [cyl(0.014, 0.014, 1, 6, 0, 0, 0)], Dk, false);
  F.rope.visible = false;
  const hook = add(
    G(R),
    [xf(new THREE.TorusGeometry(0.06, 0.018, 8, 18, 4.6), 0, 0, 0), cyl(0.05, 0.05, 0.12, 12, 0, 0.12, 0)],
    M.redPaint,
  );
  hook.visible = false;
  F.setRope = (p, from) => {
    F.rope.visible = hook.visible = !!p;
    if (!p) return;
    R.updateMatrixWorld(true);
    const a = from === "cw" ? V(0, 0.9, 0).applyMatrix4(A.matrixWorld) : V(0, 0, 0).applyMatrix4(F.winch.matrixWorld);
    R.worldToLocal(a);
    const d = p.clone().sub(a),
      l = d.length();
    F.rope.position.copy(a).addScaledVector(d, 0.5);
    F.rope.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    F.rope.scale.y = l;
    hook.position.copy(p);
  };

  /* ---------- stato e fisica ---------- */
  const st = (F.st = {
    phi: 0,
    w: 0,
    mot: 0,
    power: false,
    emerg: false,
    lever: 0,
    man: false,
    auto: 0,
    step: "",
    cnt: 0,
    deckT: 1,
    rot: true,
    free: false,
    t: 0,
    vett: [1, 1, 1, 1],
    alarm: "",
  });
  const W0 = 0.92;
  F.W0 = W0; // pulsazione del pendolo col contrappeso
  F.gondRot = [1, 1, 1, 1];
  F.still = true;
  F.allClosed = () => F.gond.every((q) => q.open < 0.5);
  const E0 = () => 0.5 * st.w * st.w + W0 * W0 * (1 - Math.cos(st.phi)),
    EA = (a) => W0 * W0 * (1 - Math.cos(a));
  let lastSign = 0,
    peaks = 0,
    turns = 0,
    prevPhi = 0,
    tm = 0;
  const DEG = Math.PI / 180,
    setStep = (s) => {
      st.step = s;
      peaks = 0;
      turns = 0;
      tm = 0;
      st.cnt = 0;
    };
  F.start = () => {
    if (st.auto) return "gia";
    if (!st.power || st.emerg) return "corrente";
    if (st.man) return "manuale";
    if (!F.allClosed()) return "sicure";
    if (Math.abs(st.phi) > 0.06 || Math.abs(st.w) > 0.05) return "braccio";
    st.auto = 1;
    F.full = false;
    setStep("forma");
    return "ok";
  };
  /* guida manuale a passi (MAN sullo schermo): START -> i maniglioni prendono forma -> la pedana scende ->
     "guida": il giocatore muove il braccio con la levetta e sgancia le vetture col suo pulsante -> braccio fermo,
     pedana su -> si aprono i maniglioni. st.mstep = "" | "forma" | "scendi" | "guida" | "risali" */
  const manStep = (s) => {
    st.mstep = s;
    tm = 0;
    if (F.onMan) F.onMan(s);
  };
  F.manStart = () => {
    if (!st.man || st.mstep) return "gia";
    if (!st.power || st.emerg) return "corrente";
    if (!F.allClosed()) return "sicure";
    if (Math.abs(st.phi) > 0.06 || Math.abs(st.w) > 0.05) return "braccio";
    F.full = false;
    turns = 0;
    manStep("forma");
    return "ok";
  };
  F.manUp = () => {
    if (st.mstep !== "guida") return "passo";
    if (st.free) return "libere";
    if (Math.abs(st.phi) > 0.03 || Math.abs(st.w) > 0.03 || F.gond.some((q) => Math.abs(q.w) > 0.02)) return "braccio";
    st.deckT = 1;
    manStep("risali");
    return "ok";
  };
  // freni delle vetture: in manuale li sgancia e li reinserisce il giocatore
  F.setFree = (v) => {
    if (!st.man || st.mstep !== "guida" || !!v === !!st.free) return false;
    st.free = !!v;
    if (v)
      F.gond.forEach((q, k) => {
        if (F.gondRot[k] && st.rot) q.w = k & 1 ? (k === 1 ? 1 : -1) * 1.3 : 0.4;
      });
    if (F.onFree) F.onFree(!!v);
    return true;
  };
  F.manOff = () => {
    if (st.mstep === "forma") F.gond.forEach((q) => (q.tight = 0));
    st.mstep = "";
    st.free = false;
  };
  F.stop = () => {
    if (st.auto && !["risali", "apri"].includes(st.step)) {
      st.hard = 1;
      setStep("frena");
      st.free = false;
    }
  };
  // pompa l'energia fino all'ampiezza voluta
  const pump = (Et, dt, k = 1) => {
    const e = Et - E0(),
      s = Math.abs(st.w) > 0.02 ? Math.sign(st.w) : Math.abs(st.phi) < 0.04 ? -1 : 0;
    return s * clamp(e * 1.6, -0.6, 0.3) * k;
  };
  // girella: gira a braccio fermo e si ferma sempre allineata (a quarti di giro)
  F.giV = 0.8;
  F.giD = 1;
  F.giA = 0;
  F.giN = 0;
  let giW = 0,
    giT = null;
  const Q4 = Math.PI / 2,
    spin = (t, dt) => {
      giW += clamp(t - giW, -dt * 0.35, dt * 0.35);
      F.giA += giW * dt;
      F.giM = 1;
      giT = null;
    },
    align = (dt) => {
      if (!F.giM) return true;
      const s = giW < 0 ? -1 : 1,
        v = Math.abs(giW),
        x = F.giA * s;
      if (giT === null) giT = Math.ceil((x + (v * v) / 1.4 - 1e-3) / Q4) * Q4;
      const tgt = giT,
        rem = tgt - x;
      if (rem < 0.012) {
        F.giA = tgt * s;
        F.giA = ((F.giA % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        F.giN = Math.round(F.giA / Q4) % 4;
        giW = 0;
        F.giM = 0;
        giT = null;
        return true;
      }
      const want = Math.max(0.12, Math.min(v > 0.12 ? v : 0.12, Math.sqrt(1.4 * Math.max(0, rem))));
      giW = s * want;
      F.giA += giW * dt;
      return false;
    };
  F.giReset = () => {
    F.giA = F.giN = giW = 0;
    F.giM = 0;
    giT = null;
    F.gir.rotation.y = 0;
  };
  {
    const r3 = (v) => Math.round(v * 1000) / 1000,
      cp = (o) => {
        const q = {};
        for (const k in o) {
          const v = o[k];
          q[k] =
            typeof v === "number"
              ? r3(v)
              : Array.isArray(v) || ArrayBuffer.isView(v)
                ? Array.from(v, (x) => (typeof x === "number" ? r3(x) : x))
                : v;
        }
        return q;
      },
      put2 = (o, q) => {
        for (const k in q) {
          const v = q[k];
          if (Array.isArray(v) && (Array.isArray(o[k]) || ArrayBuffer.isView(o[k])))
            v.forEach((x, i) => {
              o[k][i] = x;
            });
          else o[k] = v;
        }
      };
    F.netGet = () => ({
      st: cp(st),
      g: F.gond.map((q) => [r3(q.g), r3(q.w), r3(q.open), r3(q.bar), q.lock, r3(q.tight)]),
      d: [r3(F.deckU), r3(F.wingU)],
      rot: F.gondRot.slice(),
    });
    F.netSet = (o) => {
      put2(st, o.st);
      o.g.forEach((a, i) => {
        Object.assign(F.gond[i], { g: a[0], w: a[1], open: a[2], bar: a[3], lock: a[4], tight: a[5] });
      });
      o.rot.forEach((v, i) => {
        F.gondRot[i] = v;
      });
      if (Math.abs(o.d[0] - F.deckU) > 0.002 || Math.abs(o.d[1] - F.wingU) > 0.002) F.deckPose(o.d[0], o.d[1]);
    };
  }
  F.setLoad = (u) => {
    if (!F.rig2Load) return;
    F.rig2Load.scale.y = Math.max(0.001, u);
    F.rig2Load.visible = u > 0.01;
  };
  F.update = (dt, time) => {
    tm += dt;
    let tq = 0,
      brake = 0;
    const down = F.deckU < 0.03;
    if (st.auto && st.power && !st.emerg) {
      const s = st.step;
      if (s === "forma") {
        F.gond.forEach((q) => {
          q.tight = Math.min(1, q.tight + dt * 0.6);
        });
        if (tm > 2.2) {
          st.deckT = 0;
          setStep("scendi");
        }
      } else if (s === "scendi") {
        if (down) setStep("45");
      } else if (s === "45") {
        tq = pump(EA(42 * DEG), dt);
        if (E0() < EA(34 * DEG)) peaks = 0;
        if (peaks >= 10) setStep("90");
      } else if (s === "90") {
        tq = pump(EA(91 * DEG), dt);
        if (E0() < EA(85 * DEG)) peaks = 0;
        if (peaks >= 10) setStep("270");
      } else if (s === "270") {
        tq = pump(EA(136 * DEG), dt);
        if (E0() < EA(130 * DEG)) peaks = 0;
        if (peaks >= 4 && st.w > 0) setStep("360");
      } else if (s === "360") {
        tq = st.w > 0 || (Math.abs(st.phi) < 2.4 && st.w > -0.2) ? pump(EA(Math.PI) + 0.34, dt, 1.4) : pump(EA(150 * DEG), dt);
        if (turns >= 3) setStep("a90");
      } else if (s === "a90") {
        tq = pump(EA(91 * DEG), dt, 0.5);
        if ((E0() < EA(99 * DEG) && st.phi > 70 * DEG && Math.abs(st.w) < 0.5) || tm > 40) {
          st.free = true;
          F.gond.forEach((q, k) => {
            if (F.gondRot[k] && st.rot) q.w = k & 1 ? (k === 1 ? 1 : -1) * 1.3 : 0.4;
          });
          F.full = true;
          if (F.onFree) F.onFree(true);
          setStep("flip");
        }
      } else if (s === "flip") {
        tq = pump(EA(90 * DEG), dt, 0.9);
        if (tm > 15) {
          st.free = false;
          if (F.onFree) F.onFree(false);
          setStep("assesta");
        }
      } else if (s === "assesta") {
        tq = -st.w * 0.165;
        if (Math.abs(st.phi) < 0.05 && E0() < EA(4.5 * DEG)) setStep("frena");
      } // si lascia dondolare: rallenta piano, come da solo
      else if (s === "frena") {
        const E = E0();
        if (E > 0.02 && st.hard) tq = -Math.sign(st.w) * Math.min(1.1, 0.25 + Math.abs(st.w) * 0.55);
        else if (E > 0.006) tq = -st.w * 0.45;
        else brake = 1;
        if (Math.abs(st.phi) < 0.01 && Math.abs(st.w) < 0.01 && F.gond.every((q) => Math.abs(q.w) < 0.02)) {
          st.phi = st.w = 0;
          if (!F.giM) {
            st.deckT = 1;
            st.hard = 0;
            setStep("risali");
          }
        }
      } else if (s === "risali") {
        if (F.deckU > 0.99) {
          F.gond.forEach((q) => {
            q.tight = 0;
            q.open = 1;
          });
          setStep("apri");
          st.auto = 0;
          st.step = "";
          if (F.onEnd) F.onEnd();
        }
      }
      st.cnt = s === "360" ? turns : Math.floor(peaks / 2);
    } else if (st.man && st.power && !st.emerg && F.ready) {
      const ms = st.mstep || "";
      if (ms === "forma") {
        F.gond.forEach((q) => {
          q.tight = Math.min(1, q.tight + dt * 0.6);
        });
        if (tm > 2.2) {
          st.deckT = 0;
          manStep("scendi");
        }
      } else if (ms === "scendi") {
        if (down) manStep("guida");
      } else if (ms === "risali") {
        if (F.deckU > 0.99) {
          F.gond.forEach((q) => {
            q.tight = 0;
            q.open = 1;
          });
          st.mstep = "";
          if (F.onEnd) F.onEnd();
        }
      }
      if (ms === "guida" && down) {
        tq = st.lever ? st.lever * 0.34 : -clamp(st.w * 0.35, -0.3, 0.3);
        if (!st.lever && !st.free && Math.abs(st.phi) < 0.25 && Math.abs(st.w) < 0.25) brake = 1;
        if (Math.abs(st.phi) > 2.0 || turns > 0) F.full = true; // giro vero: oltre 115 gradi o un giro completo
      } else if (Math.abs(st.phi) < 0.25 && Math.abs(st.w) < 0.25) brake = 1;
    }
    if (st.emerg || (!st.power && F.ready)) {
      tq = -clamp(st.w * 1.2, -0.9, 0.9);
      if (Math.abs(st.phi) < 0.3 && Math.abs(st.w) < 0.3) brake = 1;
      if (st.auto && st.emerg && st.step !== "frena") {
        st.free = false;
        st.hard = 1;
        setStep("frena");
      }
    }
    {
      const mov = E0() > EA(9 * DEG),
        run = st.auto ? ["45", "90", "270", "360", "a90", "flip"].includes(st.step) : st.man && st.mstep === "guida";
      if (!F.hold && st.power && !st.emerg && run && mov && F.giV > 0.05) spin(F.giD * F.giV, dt);
      else align(dt);
    }
    F.gir.rotation.y = F.giA;
    st.mot = lerp(st.mot, tq, 1 - Math.exp(-dt * 6));
    if (!F.hold) {
      const n = 4,
        h = dt / n;
      for (let i = 0; i < n; i++) {
        const p0 = st.phi,
          w0 = st.w;
        let a = -W0 * W0 * Math.sin(st.phi) + st.mot - st.w * 0.012 - (brake ? st.w * 3.2 + st.phi * 3 : 0);
        st.w += a * h;
        st.phi += st.w * h;
        if (w0 * st.w < 0 && Math.abs(st.phi) > 0.02) peaks++;
        if (p0 < Math.PI && st.phi >= Math.PI) {
          st.phi -= Math.PI * 2;
          turns++;
        } else if (p0 > -Math.PI && st.phi <= -Math.PI) {
          st.phi += Math.PI * 2;
          turns++;
        }
      }
      if (brake && Math.abs(st.w) < 0.003 && Math.abs(st.phi) < 0.003) st.phi = st.w = 0;
    }
    if (!F.hold) A.rotation.x = -st.phi;
    if (F.ready && st.power && !st.emerg && F.deckU !== st.deckT && (st.auto || Math.abs(st.phi) < 0.03))
      F.deckPose(clamp(F.deckU + Math.sign(st.deckT - F.deckU) * Math.min(dt / 8, Math.abs(st.deckT - F.deckU)), 0, 1));
    // gondole: libere coi freni sganciati, altrimenti ferme alla posizione di partenza
    const sn = Math.sin(st.phi),
      cs = Math.cos(st.phi),
      al = st.mot - W0 * W0 * Math.sin(st.phi);
    F.gond.forEach((q, k) => {
      const ax = (k * Math.PI) / 2 + F.giA,
        oz = Math.cos(ax) * GR,
        ry = GY,
        gy = 9.81 * cs - st.w * st.w * ry,
        gz = -9.81 * sn - st.w * st.w * oz; // gravita' apparente nel sistema del braccio (y lungo il braccio, z avanti)
      const ay = -gy - al * oz * -1,
        azv = gz + al * ry * -1,
        oy = ay,
        o = azv * Math.cos(ax),
        ot = o;
      if (st.free && F.gondRot[k] && st.rot) {
        const cgy = -Math.cos(q.g),
          cgz = -Math.sin(q.g) * 1;
        const T = (oy * Math.sin(q.g) * -1 + ot * Math.cos(q.g)) * 0.34;
        q.w +=
          (clamp(-T, -14, 14) +
            Math.abs(Math.sin(ax)) * Math.sign(q.w || k - 1.5) * Math.min(0.9, Math.abs(st.w) * 0.7) -
            q.w * 0.1) *
          dt;
        q.w = clamp(q.w, -5.2, 5.2);
        q.lock = 0;
        q.g += q.w * dt;
      } else if (Math.abs(q.g) > 0.0005 || Math.abs(q.w) > 0.002) {
        let e = ((((q.g + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
        q.g = e;
        q.w += (-e * 5.5 - q.w * 3.4) * dt;
        q.g += q.w * dt;
        if (Math.abs(e) < 0.003 && Math.abs(q.w) < 0.01) q.g = q.w = 0;
      }
      q.rot.rotation.x = q.g;
      q.bar += clamp(q.open - q.bar, -dt * 1.6, dt * 1.2);
      const bt = q.bar * -2.45 + (q.tight ? 0.1 * q.tight : 0);
      q.bars.forEach((b2) => {
        b2.rotation.x = bt;
      });
    });
    F.gateA = lerp(F.gateA || 0, F.gateO ? -1.5 : 0, 1 - Math.exp(-dt * 4));
    F.gate.rotation.y = -F.gateA;
    F.gate2A = lerp(F.gate2A || 0, F.gate2O || F.gate2N ? 1 : 0, 1 - Math.exp(-dt * 4));
    F.gate2.rotation.y = F.gate2A * 1.5;
    F.still = !st.auto && !F.giM && Math.abs(st.w) < 0.01 && Math.abs(st.phi) < 0.02;
    R.updateMatrixWorld(true);
  };
  // ---- pose chiuse: gambe coricate, asta ripiegata lungo la gamba lato trattore, contrappeso nel telaio
  const offL = new THREE.Vector3(HX, 0.2, 0).applyAxisAngle(V(0, 0, 1), ANGL);
  F.FOLD = { L: (89.2 * Math.PI) / 180, R: (89.4 * Math.PI) / 180 };
  const HF = -(ANGL + (1.6 * Math.PI) / 180);
  const Z1 = V(0, 0, 1),
    pinL = F.pinH
      .clone()
      .add(V(0, PY, 0))
      .sub(F.legL.o.position)
      .applyAxisAngle(Z1, ANGL);
  add(
    F.legL.o,
    [
      cyl(0.06, 0.06, 1.16, 20, pinL.x, pinL.y, 0, Math.PI / 2),
      box(0.16, 0.2, 0.14, pinL.x - 0.02, pinL.y - 0.08, 0.14),
      box(0.16, 0.2, 0.14, pinL.x - 0.02, pinL.y - 0.08, -0.14),
    ],
    Rd,
  );
  F.armFold = (h) => {
    const l = F.legL,
      lr = l.o.rotation.z,
      th = lr + ANGL + h * (HF + (F.foldX || 0)),
      pw = pinL.clone().applyAxisAngle(Z1, lr).add(l.o.position);
    F.hubG.position.copy(pw).sub(F.pinH.clone().applyAxisAngle(Z1, th));
    F.hubG.rotation.set(0, 0, th);
  };
  F.cwStore = { p: V(-1.1, 0.56, 0), y: 0.56, r: Math.PI / 2 };
  F.cwTray = G(R);
  add(
    F.cwTray,
    [
      box(5.5, 0.04, 1.1, -1.55, 0.1, 0),
      box(5.5, 0.86, 0.03, -1.55, 0.52, 0.55),
      box(5.5, 0.86, 0.03, -1.55, 0.52, -0.55),
      box(0.03, 0.86, 1.1, -4.3, 0.52, 0),
      box(0.03, 0.86, 1.1, 1.2, 0.52, 0),
    ],
    B,
  );
  for (let k = 0; k < 6; k++)
    add(F.cwTray, [box(0.05, 0.8, 0.035, -4.0 + k * 1.05, 0.52, 0.57), box(0.05, 0.8, 0.035, -4.0 + k * 1.05, 0.52, -0.57)], Gr);
  // pedane della passerella e pezzi delle scale smontati: in viaggio stanno sotto alle ante, alle due estremita' del rimorchio
  // pedane della passerella e pezzi delle scale: in viaggio stanno SOPRA la pedana che si alza e si abbassa (4 pile, una sotto ogni gondola)
  F.pile = G(D);
  {
    const pl = [],
      st = [],
      rd = [],
      PH = 0.45;
    F.pileH = PH;
    for (const [cx, cz] of [
      [-2.35, 0.5],
      [2.7, 0.5],
      [-2.7, -0.5],
      [2.35, -0.5],
    ]) {
      const n = 9,
        w = 1.15,
        d = 0.95,
        y0 = 0.2;
      for (let k = 0; k < n; k++)
        pl.push(box(w - (k % 2) * 0.03, 0.035, d - (k % 3) * 0.02, cx + ((k % 3) - 1) * 0.01, y0 + 0.02 + k * 0.042, cz));
      for (let k = 0; k < 2; k++) {
        const y = y0 + n * 0.042 + 0.02 + k * 0.05;
        st.push(box(1.05, 0.045, 0.05, cx, y, cz + 0.3), box(1.05, 0.045, 0.05, cx, y, cz - 0.3));
        for (let q = 0; q < 4; q++) st.push(box(0.16, 0.02, 0.62, cx - 0.4 + q * 0.27, y + 0.03, cz));
      }
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) rd.push(box(0.04, PH, 0.04, cx + sx * (w / 2 + 0.02), y0 + PH / 2, cz + sz * (d / 2 + 0.02)));
    }
    add(F.pile, pl, M.tread2);
    add(F.pile, st, Gz);
    add(F.pile, rd, std({ color: 0xd8481a, roughness: 0.8 }));
    F.pile.children.forEach((m) => {
      m.visible = false;
    });
  }
  // cassaforte sul collo d'oca: ci si lascia la pochette (al posto del furgone)
  F.safe = G(R);
  add(F.safe, [rbox(0.52, 0.56, 0.46, 0.02, -6.45, 1.62, -0.95)], std({ color: 0x4a4e53, roughness: 0.45, metalness: 0.6 }));
  add(
    F.safe,
    [
      cyl(0.05, 0.05, 0.03, 20, -6.45, 1.66, -0.71, Math.PI / 2),
      box(0.08, 0.02, 0.02, -6.32, 1.66, -0.71),
      box(0.4, 0.03, 0.01, -6.45, 1.86, -0.715),
    ],
    Ch,
  );
  F.GST = [{ p: V(-2.85, 1.52, 0), a: 0 }, { p: V(2.95, 1.52, 0), a: 0 }, null, null];
  F.mounted = () => {
    if (F.earthPose) F.earthPose(1);
    if (F.setLoad) F.setLoad(0);
    if (F.cwBolts) F.cwBolts(1);
    if (F.poleHeads)
      F.poleHeads.forEach((h) => {
        h.rotation.y = 0;
      });
    F.outPose(1);
    F.legPose(-1, ANGL);
    F.legPose(1, ANGR);
    F.hubG.position.set(0, PY, 0);
    F.hubG.rotation.set(0, 0, 0);
    F.arm.rotation.set(0, 0, 0);
    F.rails = 1;
    F.sheave.visible = false;
    F.cw.position.set(0, 0, 0);
    F.cw.rotation.set(0, 0, 0);
    F.spkPose(1);
    F.gond.forEach((q, k) => {
      const a = (k * Math.PI) / 2;
      q.pos.visible = true;
      q.pos.position.set(Math.sin(a) * GR, GY - AL, Math.cos(a) * GR);
      q.pos.rotation.set(0, a, 0);
    });
    for (const q of [E, EX, PA, WP, TE, F.poleG, F.spkG, F.jacks, F.cw]) q.visible = true;
    if (F.pile) F.pile.visible = false;
    F.deckPose(1, 1);
    F.ramPose();
    for (const l of [F.legL, F.legR]) F.bolts(l, 1);
    if (F.plug) F.plug.visible = true;
    for (let k = 0; k < 4; k++) F.gPack(k, 0);
    F.ptPose(1);
    F.giReset();
    F.gate2O = F.gate2N = 0;
    F.hold = false;
    F.ready = true;
    F.setRope(null);
    F.hatch(0);
    Object.assign(st, { phi: 0, w: 0, mot: 0, auto: 0, step: "", deckT: 1, lever: 0, free: false });
    F.gond.forEach((q) => {
      q.g = q.w = q.tight = 0;
    });
    R.updateMatrixWorld(true);
  };
  {
    const o = { r: 0, g: 0, b: 0 },
      wz = F.poles.map((p, i) => ({ type: "wash", id: 200 + i, seg: i, u: i / 4, v: 0.5, rnd: i * 0.23 })),
      gz = F.gond.map((p, i) => ({ type: "dome", id: 220 + i, seg: i, u: i / 4, v: 0.3, rnd: i * 0.37 })),
      c = new THREE.Color(),
      ctx = { thP: 0 };
    F.lit = (t, fun, flood, gl, prog, sw, beat) => {
      F.floodM.color.setScalar(flood ? 6 : 0.28);
      const ev = (p, on) => {
        if (!on) o.r = o.g = o.b = 0;
        else funledColor(o, prog, p, t, sw, ctx); // effetti Fun-Led comuni a tutte le giostre
      };
      wz.forEach((p, i) => {
        ev(p, fun);
        const q = F.poles[i];
        q.c = q.c || new THREE.Color();
        c.setRGB(o.r, o.g, o.b);
        q.c.lerp(c, 0.55);
        q.m.color.setRGB(0.03 + q.c.r * 11, 0.03 + q.c.g * 11, 0.03 + q.c.b * 11);
      });
      gz.forEach((p, i) => {
        ev(p, gl);
        F.gLens[i].color.setRGB(0.06 + o.r * 4, 0.06 + o.g * 4, 0.06 + o.b * 4);
      });
    };
  }
  // da chiusa (come nelle foto): la meta' alta delle ali della pedana e' un pannello bianco che copre l'asta, coi due fari Fun-Led appoggiati
  F.covers = F.wings.map((q) => {
    const sg = q.s,
      g = new THREE.Group();
    q.h.add(g);
    const ZC = WZ * 0.7 + 0.12,
      LZ = WZ * 0.64 + 0.3;
    add(g, [box(W2 + 1.5 + 0.15, 0.05, LZ, (1.5 - W2 - 0.15) / 2, -0.32, sg * ZC)], Wt);
    const gR = (g.userData.r = new THREE.Group());
    q.hr.add(gR);
    add(gR, [box(W2 - 1.5 + 0.15, 0.05, LZ, (1.5 + W2 + 0.15) / 2, -0.32, sg * ZC)], Wt);
    gR.visible = false;
    const dk = [],
      gl = [];
    for (const x of []) {
      dk.push(
        box(0.09, 0.09, 1.5, x, -0.39, sg * (WZ * 0.55 + 0.6)),
        box(0.42, 0.2, 0.62, x - 0.26, -0.42, sg * (WZ + 1.35)),
        box(0.42, 0.2, 0.62, x + 0.26, -0.42, sg * (WZ + 1.35)),
      );
      for (const [dx, dz] of [
        [-0.13, 0],
        [0.13, 0],
        [-0.13, -0.26],
        [0.13, -0.26],
      ])
        gl.push(box(0.3, 0.12, 0.3, x + dx * 1.3, -0.43, sg * (WZ * 0.86 + 0.25 + dz * 1.25)));
    }
    add(g, dk, Dk);
    add(g, gl, Gr);
    g.visible = false;
    return g;
  });
  {
    const dp0 = F.deckPose;
    F.deckPose = (u, w0 = F.wingU) => {
      dp0(u, w0);
      const WA = Array.isArray(w0) ? w0 : [w0, w0];
      F.wings.forEach((q, i) => {
        const wv = WA[q.s > 0 ? 0 : 1];
        F.covers[i].visible = wv < 0.35;
        F.covers[i].userData.r.visible = false;
        q.pv.rotation.z = 0;
        q.rgR.visible = true;
      });
      if (F.genG) {
        const pk = F.covers.every((c) => c.visible) && (F.deckU || 0) < 0.02;
        F.genG.visible = F.genCable.visible = !pk;
      }
      {
        const pk2 = F.covers.every((c) => c.visible);
        if (F.cwTray) F.cwTray.visible = true;
        if (F.cw && F.cw.parent !== F.arm) F.cw.visible = true;
        void pk2;
      }
    };
  }
  // cassette sotto al pianale (blu e bianca) e ruota di scorta sul telaio rosso di coda
  add(R, [rbox(1.0, 0.5, 0.46, 0.02, -2.6, 0.56, 1.08)], B);
  add(R, [rbox(1.15, 0.46, 0.46, 0.02, 1.7, 0.56, 1.08)], Wt);
  add(R, [box(0.05, 0.06, 0.3, -2.1, 0.62, 1.32), box(0.05, 0.06, 0.3, 2.25, 0.6, 1.32)], Ch);
  add(R, [xf(new THREE.TorusGeometry(0.34, 0.13, 12, 28), XR + 0.36, 1.45, 0, 0, Math.PI / 2)], M.rubber);
  add(R, [cyl(0.22, 0.22, 0.2, 22, XR + 0.36, 1.45, 0, 0, 0, Math.PI / 2), box(0.06, 0.5, 0.1, XR + 0.22, 2.25, 0.55)], Ch);

  /* ========== SECONDO RIMORCHIO (foto 42): trattore Scania rosso, collo d'oca col gruppo elettrogeno,
     pianale ribassato con le 4 gondole su due livelli, cassone dietro con pedane e cugni di legno. Parcheggiato dietro la giostra. ========== */
  {
    const Z0 = -9.6,
      g2 = (F.rig2 = new THREE.Group());
    R.add(g2);
    F.rig2Z = Z0;
    const bl = [],
      wt = [],
      gz = [],
      dk = [],
      rb = [],
      ch = [],
      wd = [],
      gr = [],
      gw = [];
    const YL = 0.55,
      YG = 1.35,
      YR = 1.25,
      X0 = -7.3,
      XG = -3.8,
      XR2 = 3.0,
      X1 = 7.3;
    for (const s of [-1, 1]) {
      bl.push(
        box(XG - X0, 0.4, 0.1, (X0 + XG) / 2, YG - 0.22, Z0 + s * 0.55),
        box(XG - X0, 0.3, 0.08, (X0 + XG) / 2, YG - 0.17, Z0 + s * 1.2),
      ); // collo d'oca
      bl.push(
        box(XR2 - XG, 0.36, 0.1, (XG + XR2) / 2, YL - 0.2, Z0 + s * 0.55),
        box(XR2 - XG, 0.24, 0.08, (XG + XR2) / 2, YL - 0.14, Z0 + s * 1.2),
      ); // pianale ribassato
      bl.push(
        box(X1 - XR2, 0.4, 0.1, (XR2 + X1) / 2, YR - 0.22, Z0 + s * 0.55),
        box(X1 - XR2, 0.3, 0.08, (XR2 + X1) / 2, YR - 0.17, Z0 + s * 1.2),
      ); // coda
      for (const [xa, ya, xb, yb] of [
        [XG, YG, XG + 0.5, YL],
        [XR2 - 0.5, YL, XR2, YR],
      ])
        bl.push(
          beam([xa, ya - 0.2, Z0 + s * 0.55], [xb, yb - 0.2, Z0 + s * 0.55], 0.1, 0.36),
          beam([xa, ya - 0.15, Z0 + s * 1.2], [xb, yb - 0.12, Z0 + s * 1.2], 0.08, 0.26),
        );
      for (const [xa, xb, y] of [
        [X0, XG, YG - 0.22],
        [XG, XR2, YL - 0.16],
        [XR2, X1, YR - 0.22],
      ])
        wt.push(box(xb - xa, 0.05, 0.012, (xa + xb) / 2, y, Z0 + s * 1.245));
    }
    gz.push(
      box(XG - X0, 0.03, 2.44, (X0 + XG) / 2, YG + 0.0, Z0),
      box(XR2 - XG, 0.03, 2.44, (XG + XR2) / 2, YL, Z0),
      box(X1 - XR2, 0.03, 2.44, (XR2 + X1) / 2, YR, Z0),
    );
    for (let x = X0 + 0.3; x < X1; x += 0.9) bl.push(box(0.1, 0.2, 2.3, x, (x < XG ? YG : x < XR2 ? YL : YR) - 0.14, Z0));
    // ruote: 2 assi sotto la coda, perno di ralla sotto il collo d'oca
    for (const x of [4.9, 6.25]) {
      dk.push(box(0.08, 0.08, 2.3, x, 0.5, Z0));
      for (const s of [-1, 1])
        for (const z of [0.8, 1.08]) {
          rb.push(cyl(0.5, 0.5, 0.27, 34, x, 0.5, Z0 + s * z, Math.PI / 2));
          ch.push(cyl(0.31, 0.31, 0.275, 26, x, 0.5, Z0 + s * z, Math.PI / 2));
        }
    }
    for (const s of [-1, 1]) dk.push(box(3.0, 0.03, 0.62, 5.57, 1.06, Z0 + s * 0.97));
    ch.push(cyl(0.05, 0.05, 0.14, 14, -6.6, YG - 0.45, Z0));
    bl.push(box(1.4, 0.04, 1.4, -6.6, YG - 0.4, Z0));
    // gruppo elettrogeno sul collo d'oca
    {
      const gx = -5.55;
      gw.push(rbox(3.1, 2.15, 2.25, 0.05, gx, YG + 1.08, Z0));
      dk.push(box(3.12, 0.1, 2.27, gx, YG + 0.05, Z0));
      for (let k = 0; k < 9; k++) dk.push(box(0.06, 0.9, 0.02, gx - 1.1 + k * 0.12, YG + 1.25, Z0 + 1.13));
      for (const xd of [0.35, 1.05]) dk.push(box(0.6, 1.6, 0.02, gx + xd, YG + 1.05, Z0 + 1.13));
      gz.push(cyl(0.07, 0.07, 0.7, 14, gx + 1.1, YG + 2.5, Z0 - 0.5), cyl(0.09, 0.09, 0.1, 14, gx + 1.1, YG + 2.85, Z0 - 0.5));
      dk.push(rbox(0.5, 0.35, 0.1, 0.02, gx - 0.5, YG + 1.6, Z0 + 1.15));
    }
    // messa a terra vicino al secondo rimorchio: puntazza piantata profonda, filo giallo-verde dal telaio del gruppo
    {
      const ex = -4.4,
        ez = Z0 + 1.75,
        eg = (F.earth = new THREE.Group()),
        rod = (F.earthRod = new THREE.Group()),
        gx = -5.55;
      rod.add(
        mesh([cyl(0.014, 0.014, 1.75, 12, 0, -0.72, 0), cyl(0.024, 0.022, 0.04, 12, 0, 0.165, 0)], M.inox),
        mesh([box(0.06, 0.035, 0.05, 0, 0.1, 0)], std({ color: 0x8a8f93, metalness: 0.5, roughness: 0.4 })),
      );
      rod.position.set(ex, 0, ez);
      eg.add(rod);
      const w = [
        [gx + 1.2, YG + 0.1, Z0 + 1.14],
        [gx + 1.3, YG - 0.4, Z0 + 1.3],
        [gx + 1.25, 0.15, Z0 + 1.5],
        [ex - 0.1, 0.04, ez - 0.05],
        [ex, 0.1, ez + 0.02],
      ];
      F.earthWire = [
        new THREE.Mesh(tube(w, 0.011, 40, 7), std({ color: 0x2f9a3a, roughness: 0.5 })),
        new THREE.Mesh(tube(w.map((q) => [q[0] + 0.004, q[1] + 0.004, q[2] + 0.004]), 0.0095, 40, 7), std({ color: 0xe8c81c, roughness: 0.5 })),
      ];
      eg.add(...F.earthWire);
      g2.add(eg);
      F.earthPose = (k) => {
        eg.visible = k > 0;
        rod.position.y = (1 - Math.min(1, Math.floor(k * 11) / 11)) * 1.42;
        for (const o of F.earthWire) o.visible = k >= 0.999;
      };
    }
    // rastrelliera a due livelli per le 4 gondole
    {
      const xs = [-3.55, -0.6, 2.75],
        YS = 2.12;
      for (const x of xs) for (const s of [-1, 1]) gz.push(box(0.1, YS - YL + 0.05, 0.1, x, (YS + YL) / 2, Z0 + s * 1.15));
      for (const s of [-1, 1]) gz.push(box(6.4, 0.12, 0.1, -0.4, YS - 0.04, Z0 + s * 1.15));
      for (const x of [-3.0, -1.6, -0.2, 1.2, 2.4]) gz.push(box(0.08, 0.08, 2.3, x, YS - 0.04, Z0));
      gr.push(box(6.3, 0.03, 2.3, -0.4, YS + 0.02, Z0));
      F.rig2Y = [YL, YS + 0.03];
    }
    // cassone dietro: pedane e cugni di legno (porte aperte)
    {
      const xa = 3.15,
        xb = 7.2,
        h = 2.55;
      bl.push(
        box(xb - xa, h, 0.05, (xa + xb) / 2, YR + h / 2, Z0 - 1.25),
        box(xb - xa, h, 0.05, (xa + xb) / 2, YR + h / 2, Z0 + 1.25),
        box(0.05, h, 2.5, xa, YR + h / 2, Z0),
        box(xb - xa + 0.1, 0.06, 2.56, (xa + xb) / 2, YR + h + 0.03, Z0),
      );
      for (const s of [-1, 1]) {
        wt.push(box(xb - xa, 0.1, 0.01, (xa + xb) / 2, YR + h - 0.25, Z0 + s * 1.28));
        const d = new THREE.BoxGeometry(0.04, h - 0.1, 1.24);
        d.translate(0, 0, s * 0.62);
        d.rotateY(s * 1.35);
        d.translate(xb, YR + h / 2, Z0 + s * 1.25);
        bl.push(d);
      }
      const LG = (F.rig2Load = new THREE.Group());
      g2.add(LG);
      const ldg = [],
        ldw = [];
      for (let k = 0; k < 12; k++) ldg.push(box(2.4, 0.045, 1.0, 4.55, YR + 0.05 + k * 0.06, Z0 - 0.6));
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 3; j++)
          ldw.push(box(0.9 - (k % 2) * 0.1, 0.14, 0.45, 6.4 - (j % 2) * 0.1, YR + 0.08 + k * 0.15, Z0 + 0.7 - j * 0.5));
      for (let k = 0; k < 5; k++) ldw.push(box(1.0, 0.05, 0.95 - k * 0.03, 5.0, YR + 0.03 + k * 0.052, Z0 + 0.65));
      add(LG, ldg, M.tread2);
      add(LG, ldw, M.wood);
    }
    // paraurti e fanali
    gz.push(box(0.1, 0.22, 2.46, X1 + 0.05, 0.62, Z0));
    for (const s of [-1, 1]) rb.push(box(0.05, 0.14, 0.4, X1 + 0.1, 0.66, Z0 + s * 1.0));
    add(g2, bl, B);
    add(g2, wt, Wt);
    add(g2, gz, Gz);
    add(g2, dk, Dk);
    add(g2, rb, M.rubber);
    add(g2, ch, Ch);
    add(g2, wd, M.wood);
    add(g2, gr, M.tread2);
    add(g2, gw, std({ color: 0xe9e6dc, roughness: 0.5, metalness: 0.2 }));
    const T3 = (F.tr2 = buildScania(0xb3141c, true, "F.lli Marsico", "FS 255 VK"));
    g2.add(T3.g);
    T3.g.position.set(-6.6, 0, Z0);
    T3.g.rotation.y = Math.PI / 2;
    F.col.push(
      { ax: -7.4, az: Z0, bx: 7.3, bz: Z0, y0: 0, y1: 3.9, r: 1.35 },
      { ax: -13.2, az: Z0, bx: -7.4, bz: Z0, y0: 0, y1: 3.4, r: 1.3 },
    );
    // posti delle gondole sul secondo rimorchio: due sotto, due sopra
    F.gSlot = (k) => ({ p: V([-2.25, 1.2, -2.25, 1.2][k], (k < 2 ? F.rig2Y[0] : F.rig2Y[1]) + 0.8, Z0), a: 0.45 }); // gondole messe in diagonale
  }
  F.mounted();
  return F;
}
// pavimento calpestabile
export function fsFloor(F, x, z, cur) {
  if (cur > 8 && F.ptOn)
    for (const l of [F.legL, F.legR]) {
      const p = F.ptAt(l);
      if (Math.abs(x - p.x - p.pc) < 0.64 && Math.abs(z) < 1.0 && cur > p.y - 0.4) return p.y + 0.025;
    }
  const c = [0];
  if (F.deck && F.wingU > 0.9 && Math.abs(x) < W2 + 0.03 && Math.abs(z) < ZE) {
    let y = F.deck.position.y;
    if (Math.abs(z) > 1.06) {
      const a = Math.abs(F.wings[z > 0 ? 0 : 1].h.rotation.x);
      y -= Math.sin(a) * (Math.abs(z) - 1.06);
    }
    c.push(y);
    if (F.deckU > 0.95 && z > 3.02 && z < 3.9 && Math.abs(Math.abs(x) - 1.9) < 0.8) c.push(y + 0.16);
  }
  for (const [g, sx] of [
    [F.entry, 1],
    [F.exit, -1],
  ])
    if (g.visible && Math.abs(x - sx * SX) < 0.62) {
      if (z > ZA && z <= ZB + 0.02) c.push(DUP);
      else if (z > ZB + 0.02 && z < ZF) c.push(DUP - 0.3 * (1 + Math.min(5, Math.floor((z - ZB - 0.02) / ((ZF - ZB) / 6)))));
    }
  if (
    ((F.pass.visible && x > -4.82 && x < 6.35) || (F.exit.visible && x > -SX - 0.66 && x <= -4.82)) &&
    z > ZP0 - 0.05 &&
    z < ZP1
  )
    c.push(0.27);
  if (F.pass.visible && Math.abs(x + 4.08) < 0.65 && z >= ZP1 && z < ZP1 + 0.36) c.push(0.13);
  let b = 0;
  for (const y of c) if (y <= cur + 0.42 && y > b) b = y;
  return b;
}
