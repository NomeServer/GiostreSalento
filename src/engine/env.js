import * as THREE from "three";
import {
  V,
  box,
  cyl,
  rbox,
  beam,
  rod,
  tube,
  merge,
  mesh,
  xf,
  lerp,
  rng,
  canvas,
  tex,
  std,
  smooth,
  paintG,
  partG,
} from "./util.js";
import { M, T, textTex } from "./materials.js";

const SKY_F = `
varying vec3 vD; uniform float uT; uniform vec3 uZen,uHor,uSun,uSunC,uCloud,uCloudD; uniform float uStars,uCov;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(y,.45));
 float sd=max(dot(d,uSun),0.); c+=uSunC*(pow(sd,6000.)*18.+pow(sd,24.)*.25+pow(sd,5.)*.10);
 if(uStars>0.&&d.y>0.){vec2 q=d.xz/(d.y+.35)*70.;vec2 id=floor(q);float r=h(id);vec2 o=fract(q)-vec2(h(id+7.),h(id+3.));c+=uStars*step(.965,r)*smoothstep(.10,.0,length(o))*(.5+r)*vec3(.9,.95,1.);}
 if(d.y>.005){vec2 p=d.xz/(d.y+.12)*1.15+uT*.004; float f=fb(p+fb(p*1.3)*.6); float k=smoothstep(uCov,uCov+.28,f); float lit=fb(p+uSun.xz*.22)-f; vec3 cc=mix(uCloudD,uCloud,clamp(.5+lit*2.2,0.,1.)); cc+=uSunC*pow(sd,6.)*.25; c=mix(c,cc,k*smoothstep(0.,.14,d.y));}
 c=mix(c,uHor*.6,smoothstep(.02,-.1,d.y)); gl_FragColor=vec4(c,1.); }`;
export const SKIES = {
  notte: {
    zen: [0.0035, 0.005, 0.012],
    hor: [0.018, 0.02, 0.036],
    sun: [-0.4, 0.55, -0.6],
    sunC: [0.1, 0.12, 0.17],
    cloud: [0.028, 0.03, 0.042],
    cloudD: [0.008, 0.009, 0.015],
    stars: 0.9,
    cov: 0.56,
    dir: [0.16, 0.2, 0.32],
    hemi: [0.035, 0.04, 0.06],
    exp: 1.0,
    fog: [0.012, 0.014, 0.022],
    envI: 1,
  },
  sera: {
    zen: [0.045, 0.06, 0.21],
    hor: [0.22, 0.2, 0.4],
    sun: [0.55, 0.06, -0.83],
    sunC: [0.9, 0.45, 0.25],
    cloud: [0.2, 0.17, 0.36],
    cloudD: [0.035, 0.035, 0.1],
    stars: 0.12,
    cov: 0.4,
    dir: [0.22, 0.22, 0.42],
    hemi: [0.12, 0.12, 0.26],
    exp: 1.0,
    fog: [0.08, 0.08, 0.16],
    envI: 1,
  },
  giorno: {
    zen: [0.05, 0.16, 0.56],
    hor: [0.5, 0.66, 0.92],
    sun: [0.5, 0.72, 0.45],
    sunC: [6, 5.4, 4.4],
    cloud: [2.2, 2.2, 2.2],
    cloudD: [0.42, 0.46, 0.55],
    stars: 0,
    cov: 0.5,
    dir: [9.5, 8.7, 7.4],
    hemi: [0.35, 0.42, 0.55],
    exp: 0.62,
    fog: [0.45, 0.55, 0.7],
    envI: 1,
  },
};

function foliageTex() {
  const r = rng(21);
  return tex(
    canvas(512, 512, (g) => {
      for (let k = 0; k < 120; k++) {
        const a = r() * 6.28,
          rr = Math.sqrt(r()) * 200,
          cx = 256 + Math.cos(a) * rr,
          cy = 256 + Math.sin(a) * rr,
          ba = r() * 6.28;
        const sh = 0.45 + r() * 0.55;
        for (let i = 0; i < 40; i++) {
          const b = ba + (r() - 0.5) * 2.6,
            L = 18 + r() * 34;
          const v = sh * (0.7 + r() * 0.5);
          g.strokeStyle = `rgb(${(70 * v) | 0},${(96 * v) | 0},${(36 * v) | 0})`;
          g.lineWidth = 1.3 + r() * 1.1;
          g.beginPath();
          g.moveTo(cx, cy);
          g.quadraticCurveTo(
            cx + Math.cos(b) * L * 0.5,
            cy + Math.sin(b) * L * 0.5 - 3,
            cx + Math.cos(b) * L,
            cy + Math.sin(b) * L,
          );
          g.stroke();
        }
        g.strokeStyle = `rgb(${(60 * sh) | 0},${(45 * sh) | 0},${(28 * sh) | 0})`;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx - Math.cos(ba) * 26, cy - Math.sin(ba) * 26);
        g.stroke();
      }
    }),
    { srgb: true },
  );
}
function crown(seed, kind) {
  const r = rng(seed),
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  let n = 0;
  const blobs = [];
  if (kind === "pino") {
    for (let i = 0; i < 15; i++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * 3.1;
      blobs.push([Math.cos(a) * d, 5.6 + r() * 3.2 - d * 0.25, Math.sin(a) * d, 1.2 + r() * 0.9]);
    }
  } else
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      blobs.push([(r() - 0.5) * 0.3, 0.8 + t * 8, (r() - 0.5) * 0.3, lerp(1.15, 0.3, t * t)]);
    }
  const per = kind === "pino" ? 78 : 30;
  for (const [bx, by, bz, br] of blobs)
    for (let i = 0; i < per; i++) {
      const d = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
        k = 0.55 + r() * 0.5,
        c = V(bx + d.x * br * k, by + d.y * br * k * 0.75, bz + d.z * br * k),
        sz = (kind === "pino" ? 0.4 : 0.34) * (0.7 + r() * 0.6);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)),
        x = V(sz, 0, 0).applyQuaternion(q),
        y = V(0, sz, 0).applyQuaternion(q);
      const nn = d
        .clone()
        .multiplyScalar(0.75)
        .add(V(0, 0.45, 0))
        .add(
          V(c.x, (c.y - 6.5) * 0.4, c.z)
            .normalize()
            .multiplyScalar(0.4),
        )
        .normalize();
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        pos.push(c.x + x.x * sx + y.x * sy, c.y + x.y * sx + y.y * sy, c.z + x.z * sx + y.z * sy);
        nor.push(nn.x, nn.y, nn.z);
        uv.push((sx + 1) / 2, (sy + 1) / 2);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      n += 4;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function buildEnv(scene, WD = 0, L = null, CORSIA = null) {
  const E = { mode: "notte" };
  const g = new THREE.Group();
  scene.add(g);
  const su = {
    uT: { value: 0 },
    uZen: { value: V() },
    uHor: { value: V() },
    uSun: { value: V(0, 1, 0) },
    uSunC: { value: V() },
    uCloud: { value: V() },
    uCloudD: { value: V() },
    uStars: { value: 0 },
    uCov: { value: 0.5 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: su,
    vertexShader:
      "varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}",
    fragmentShader: SKY_F,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  E.sky = sky;
  E.sun = new THREE.DirectionalLight(0xffffff, 1);
  E.sun.castShadow = true;
  E.sun.shadow.mapSize.set(2048, 2048);
  Object.assign(E.sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 90 });
  E.sun.shadow.bias = -0.0004;
  E.sun.shadow.normalBias = 0.03;
  scene.add(E.sun, E.sun.target);
  E.hemi = new THREE.HemisphereLight(0xffffff, 0x221f1c, 1);
  scene.add(E.hemi);
  scene.fog = new THREE.FogExp2(0x000000, 0.0055);
  E.sunDir = V(0, 1, 0);
  E.lotOn = true;
  E.lot = (v) => {
    g.visible = v;
    E.lotOn = v;
  };
  E.setMode = (m) => {
    E.mode = m;
    const s = SKIES[m];
    su.uZen.value.set(...s.zen);
    su.uHor.value.set(...s.hor);
    su.uSun.value.set(...s.sun).normalize();
    su.uSunC.value.set(...s.sunC);
    su.uCloud.value.set(...s.cloud);
    su.uCloudD.value.set(...s.cloudD);
    su.uStars.value = s.stars;
    su.uCov.value = s.cov;
    E.sun.color.setRGB(...s.dir);
    E.sun.position.copy(su.uSun.value).multiplyScalar(45);
    if (E.sun.position.y < 14) E.sun.position.y = 22;
    E.sunDir.copy(E.sun.position).normalize();
    E.hemi.color.setRGB(...s.hemi);
    scene.fog.color.setRGB(...s.fog);
    E.exposure = s.exp;
    E.sun.castShadow = true; // sempre (di notte e' la luna): se cambia, il browser ricompila tutti i materiali (scatto di secondi)
    E.night = m === "notte" ? 1 : m === "sera" ? 0.85 : 0;
    E.dirty = true;
  };

  // il terreno: nel PIAZZALE (la mia giostra da sola) quello di sempre; nella PIAZZA (le giostre insieme) il terreno
  // grande con muri, ingresso dei camion e marciapiedi
  let LZ1 = 46, LW = 60, LD = 160, LCX = 0, LZ0 = -26;
  let lg = null; // il gruppo del terreno della piazza (null nel piazzale)
  // muri: (w, h, x, z, ry) con le uv in metri
  const wl = (w, h, x, z, ry) => {
    const b = new THREE.BoxGeometry(w, h, 0.4);
    const uv = b.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 4, (uv.getY(i) * h) / 2);
    xf(b, x, h / 2, z, 0, ry);
    return b;
  };
  if (!L) {
    // terreno
    const gp = new THREE.PlaneGeometry(160, 160, 1, 1);
    {
      const uv = gp.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 64, uv.getY(i) * 64);
    }
    gp.rotateX(-Math.PI / 2);
    const gm = mesh(gp, M.asphalt, false);
    g.add(gm);
    // marciapiedi / aiuole
    const kerb = [box(0.3, 0.16, 39, 12.2 + WD, 0.08, -6.5), box(16, 0.16, 0.3, 20 + WD, 0.08, 13)];
    g.add(mesh(kerb, M.plaster));
    const grass = std({ color: 0x2a3516, roughness: 1 }, { macro: { scale: 0.25, amount: 0.7, rough: 0, tint: [0.6, 0.5, 0.4] } });
    const gr = new THREE.PlaneGeometry(40, 40);
    gr.rotateX(-Math.PI / 2);
    gr.translate(32.4 + WD, 0.12, -7);
    g.add(mesh(gr, grass, false));
    const gl = new THREE.PlaneGeometry(40, 60);
    gl.rotateX(-Math.PI / 2);
    gl.translate(-33 - WD, 1.15, 0);
    g.add(mesh(gl, grass, false));
    // muro dietro e muretto a sinistra
    g.add(mesh([wl(60 + WD * 2, 3.0, 0, -26.2, 0), wl(59, 1.3, -13 - WD, 3.5, Math.PI / 2)], M.wall));
    g.add(mesh([box(60 + WD * 2, 0.12, 0.55, 0, 3.05, -26.2)], M.plaster));
    // edifici bassi sullo sfondo
    g.add(
      mesh(
        [box(9, 4.5, 7, -22 - WD, 3.2, -18), box(14, 6, 8, 9, 3, -38), box(10, 5, 8, 30, 2.5, -34), box(20, 4, 8, -42 - WD, 3, 14)],
        M.plaster,
      ),
    );
  } else {
    /* ---- la PIAZZA (piazzale.js LOTTO e CORSIA): il terreno grande, uguale per tutte le giostre ----
       Asfalto dentro i muri; fuori, tutt'intorno, l'erba. Muro alto 3 m dietro (-z), muretti da 1,3 m sugli altri tre
       lati; nel muretto di sinistra (x0) l'INGRESSO dei camion, largo quanto la corsia piu' 1 m per parte. Lungo i muri,
       dentro, il marciapiede (1,2 m). Fuori, edifici bassi. Davanti, l'insegna LUNA PARK. Gli urti dei muri sono il
       recinto del giocatore (main.js) e l'okGuida dei camion (piazzale.js). */
    // tutto il terreno della piazza in un gruppo: se nella riunione sposto la mia giostra, si sposta lui (E.sposta)
    lg = new THREE.Group();
    lg.name = "terreno piazza";
    g.add(lg);
    const LX0 = L.x0,
      LX1 = L.x1;
    LZ0 = L.z0;
    LZ1 = L.z1;
    LW = LX1 - LX0;
    LD = LZ1 - LZ0;
    LCX = (LX0 + LX1) / 2;
    const LCZ = (LZ0 + LZ1) / 2,
      IZ0 = CORSIA.fascia.z0 - 1,
      IZ1 = CORSIA.fascia.z1 + 1;
    const gp = new THREE.PlaneGeometry(LW, LD, 1, 1);
    {
      const uv = gp.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * LW) / 2.5, (uv.getY(i) * LD) / 2.5);
    }
    gp.rotateX(-Math.PI / 2);
    gp.translate(LCX, 0, LCZ);
    const gm = mesh(gp, M.asphalt, false);
    lg.add(gm);
    // la strada che entra dall'ingresso (asfalto fino a 30 m fuori)
    const gs = new THREE.PlaneGeometry(30, IZ1 - IZ0 + 4, 1, 1);
    {
      const uv = gs.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * 30) / 2.5, (uv.getY(i) * (IZ1 - IZ0 + 4)) / 2.5);
    }
    gs.rotateX(-Math.PI / 2);
    gs.translate(LX0 - 15, 0.005, (IZ0 + IZ1) / 2);
    lg.add(mesh(gs, M.asphalt, false));
    // erba fuori dai muri (quattro fasce da 60 m)
    const grass = std({ color: 0x2a3516, roughness: 1 }, { macro: { scale: 0.25, amount: 0.7, rough: 0, tint: [0.6, 0.5, 0.4] } });
    const GF = 60,
      gr = [
        [LW + 2 * GF, GF, LCX, LZ0 - GF / 2],
        [LW + 2 * GF, GF, LCX, LZ1 + GF / 2],
        [GF, LD, LX0 - GF / 2, LCZ],
        [GF, LD, LX1 + GF / 2, LCZ],
      ].map(([w, d, x, z]) => {
        const q = new THREE.PlaneGeometry(w, d);
        q.rotateX(-Math.PI / 2);
        q.translate(x, -0.01, z);
        return q;
      });
    lg.add(mesh(merge(gr), grass, false));
    const LH = 1.3;
    lg.add(
      mesh(
        [
          wl(LW + 0.4, 3.0, LCX, LZ0 - 0.2, 0), // dietro
          wl(LW + 0.4, LH, LCX, LZ1 + 0.2, 0), // davanti
          wl(LD, LH, LX1 + 0.2, LCZ, Math.PI / 2), // destra
          wl(IZ0 - LZ0, LH, LX0 - 0.2, (LZ0 + IZ0) / 2, Math.PI / 2), // sinistra, fino all'ingresso
          wl(LZ1 - IZ1, LH, LX0 - 0.2, (IZ1 + LZ1) / 2, Math.PI / 2), // sinistra, dopo l'ingresso
        ],
        M.wall,
      ),
    );
    lg.add(
      mesh(
        [
          box(LW + 0.8, 0.12, 0.55, LCX, 3.05, LZ0 - 0.2),
          box(LW + 0.8, 0.1, 0.5, LCX, LH + 0.05, LZ1 + 0.2),
          box(0.5, 0.1, LD, LX1 + 0.2, LH + 0.05, LCZ),
          box(0.5, 0.1, IZ0 - LZ0, LX0 - 0.2, LH + 0.05, (LZ0 + IZ0) / 2),
          box(0.5, 0.1, LZ1 - IZ1, LX0 - 0.2, LH + 0.05, (IZ1 + LZ1) / 2),
          // pilastri dell'ingresso
          box(0.7, 1.9, 0.7, LX0 - 0.2, 0.95, IZ0),
          box(0.7, 1.9, 0.7, LX0 - 0.2, 0.95, IZ1),
        ],
        M.plaster,
      ),
    );
    // marciapiede lungo i muri, dentro (1,2 m, alto 0,16; aperto all'ingresso)
    const MW = 1.2;
    lg.add(
      mesh(
        [
          box(LW, 0.16, MW, LCX, 0.08, LZ0 + MW / 2),
          box(LW, 0.16, MW, LCX, 0.08, LZ1 - MW / 2),
          box(MW, 0.16, LD - 2 * MW, LX1 - MW / 2, 0.08, LCZ),
          box(MW, 0.16, IZ0 - LZ0 - MW, LX0 + MW / 2, 0.08, (LZ0 + MW + IZ0) / 2),
          box(MW, 0.16, LZ1 - MW - IZ1, LX0 + MW / 2, 0.08, (IZ1 + LZ1 - MW) / 2),
        ],
        M.plaster,
      ),
    );
    // edifici bassi fuori dai muri (sfondo)
    lg.add(
      mesh(
        [
          box(14, 6, 8, LCX - 20, 3, LZ0 - 12),
          box(10, 5, 8, LCX + 18, 2.5, LZ0 - 10),
          box(20, 4, 8, LX0 - 16, 2, LZ1 - 25),
          box(9, 4.5, 7, LX1 + 12, 2.25, LCZ + 10),
          box(16, 5, 8, LX1 + 14, 2.5, LZ0 + 20),
        ],
        M.plaster,
      ),
    );
  }

  // ---- alberi: tolti (ottimizzazione), il blocco resta spento ----
  const TREES = false;
  const ft = TREES ? foliageTex() : null;
  const fm = std(
    { map: ft, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, color: 0xe8ecd2, envMapIntensity: 0.5 },
    {
      frag: [
        [
          "#include <normal_fragment_begin>",
          `float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;`,
        ],
      ],
    },
  );
  fm.alphaToCoverage = true;
  const pines = [
    [-13.5, -6, 1.25, 1.1],
    [-17, 2, 1.1, 1.15],
    [-16, 10, 1.2, 1.15],
    [-21, -12, 1.4, 1.1],
    [15, -4, 1.15, 0.12],
    [17.5, 3, 1.3, 0.12],
    [14.5, 9.5, 1.05, 0.12],
    [21, -10, 1.4, 0.12],
    [6, -30, 1.25, 0],
    [-6, -31, 1.3, 0],
    [24, 7, 1.2, 0.12],
    [-24, 8, 1.3, 1.1],
    [15, -19, 1.5, 0],
  ].map(([x, z, s, y]) => [Math.abs(x) > 12 ? x + Math.sign(x) * WD : x, z, s, y]);
  if (TREES) {
    const kinds = [crown(1, "pino"), crown(2, "pino"), crown(3, "pino")],
      cyp = crown(9, "cip");
    const tr = [];
    kinds.forEach((geo, k) => {
      const set = pines.filter((_, i) => i % 3 === k);
      const im = new THREE.InstancedMesh(geo, fm, set.length);
      set.forEach(([x, z, s, y], i) => {
        im.setMatrixAt(
          i,
          new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 2.1 + k), V(s, s, s)),
        );
      });
      im.castShadow = false;
      im.receiveShadow = true;
      g.add(im);
    });
    pines.forEach(([x, z, s, y], i) => {
      const lean = (((i * 37) % 10) - 5) * 0.06;
      tr.push(
        tube(
          [
            [x, y - 0.2, z],
            [x + lean * 0.4, y + 2.4 * s, z + lean * 0.2],
            [x + lean, y + 6.4 * s, z],
          ],
          0.22 * s,
          12,
          10,
        ),
      );
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3 + i;
        tr.push(
          tube(
            [
              [x + lean * 0.8, y + (4.2 + k * 0.35) * s, z],
              [x + Math.cos(a) * 1.2 * s, y + (5.4 + k * 0.2) * s, z + Math.sin(a) * 1.2 * s],
              [x + Math.cos(a) * 2.2 * s, y + (6.2 + k * 0.2) * s, z + Math.sin(a) * 2.2 * s],
            ],
            0.07 * s,
            8,
            6,
          ),
        );
      }
    });
    const cyps = [
      [-12.5, -28.5, 1],
      [-10, -30, 1.1],
      [-15, -29, 0.9],
      [11, -29.5, 1],
    ];
    const ci = new THREE.InstancedMesh(cyp, fm, cyps.length);
    cyps.forEach(([x, z, s], i) =>
      ci.setMatrixAt(
        i,
        new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i), V(s, s, s)),
      ),
    );
    g.add(ci);
    const bark = std({ map: M.wood.map, color: 0x6b5a4c, roughness: 1 });
    g.add(mesh(tr, bark));
  }

  // ---- lampioni stradali: tolti dal piazzale (richiesta) ----
  E.lampPos = [];
  E.lampHeads = [];

  // ---- luna park sullo sfondo ----
  E.fair = [];
  const addPanel = (w, h, x, y, z, ry, fn, k = 1.2) => {
    const t = textTex(1024, Math.max(64, ((1024 * h) / w) | 0), fn);
    const mt = new THREE.MeshBasicMaterial({ map: t });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    g.add(p);
    E.fair.push({ mt, k });
    return p;
  };
  const facade = (a, b, txt) => (q, w, h) => {
    const gd = q.createLinearGradient(0, 0, 0, h);
    gd.addColorStop(0, a);
    gd.addColorStop(1, b);
    q.fillStyle = gd;
    q.fillRect(0, 0, w, h);
    const r = rng(w + h + txt.length);
    for (let i = 0; i < 40; i++) {
      q.globalAlpha = 0.25;
      q.fillStyle = ["#fff", "#ffd23c", "#ff6a2a", "#2ad0ff"][(r() * 4) | 0];
      q.beginPath();
      q.ellipse(r() * w, r() * h, 20 + r() * 90, 10 + r() * 40, r() * 3, 0, 7);
      q.fill();
    }
    q.globalAlpha = 1;
    q.font = `italic 900 ${h * 0.36}px Impact,Arial Black`;
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.lineWidth = h * 0.05;
    q.strokeStyle = "#3a0a50";
    q.strokeText(txt, w / 2, h * 0.5);
    q.fillStyle = "#ffe640";
    q.fillText(txt, w / 2, h * 0.5);
  };
  E.fairZ = L ? LZ1 + 1.5 : 46;
  const lp = addPanel(13, 4.2, 8, 3.6, E.fairZ, Math.PI, facade("#2a7fe0", "#f2a320", "LUNA PARK"));
  if (lg) lg.add(lp);
  // finte attrazioni tolte (tappa 1 del sistema piazza, 2026-12-12): pannelli AUTOSCONTRO, TIRO A SEGNO,
  // ZUCCHERO FILATO, PESCA e tre dei quattro blocchi neri dietro. Resta LUNA PARK, l'insegna del posto, col suo
  // blocco nero dietro (14 x 5,4 m): e' il supporto dell'insegna, senza galleggerebbe a 1,5 m da terra.
  (lg || g).add(mesh([box(14, 5.4, 5, 8, 2.7, E.fairZ + 2.7)], M.black));
  // ruota panoramica e catenarie di lampadine: tolte dal piazzale (richiesta)

  // ---- scena proxy per riflessi ----
  const px = new THREE.Scene();
  px.add(new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), skyMat));
  const gd = new THREE.Mesh(
    new THREE.CircleGeometry(L ? Math.hypot(LW, LD) / 2 + 10 : 80, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0c0c0d }),
  );
  px.add(gd);
  const deckP = new THREE.Mesh(
    new THREE.CircleGeometry(9.45, 32).rotateX(-Math.PI / 2).translate(0, 1.6, 0),
    new THREE.MeshBasicMaterial({ color: 0x222222 }),
  );
  px.add(deckP);
  const tp = new THREE.Mesh(
    TREES
      ? merge(
          pines.map(([x, z, s, y]) =>
            xf(new THREE.SphereGeometry(3.4 * s, 10, 6), x * 1.2, 6.6 * s + y, z * 1.2, 0, 0, 0, 1, 0.6, 1),
          ),
        )
      : new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ color: 0x020302 }),
  );
  if (TREES) px.add(tp);
  const pxWall = new THREE.Mesh(merge([L ? wl(LW, 3, LCX, LZ0 - 0.2, 0) : wl(60, 3, 0, -26.2, 0)]), tp.material);
  px.add(pxWall);
  // la piazza: il terreno (muri, ingresso, insegna) spostato di (dx, dz) rispetto alla mia giostra
  E.sposta = (dx, dz) => {
    if (!lg) return;
    lg.position.set(dx, 0, dz);
    lg.updateMatrixWorld(true);
    pxWall.position.set(dx, 0, dz);
    pxWall.updateMatrixWorld(true);
  };
  E.proxy = px;
  E.proxyGround = gd.material;
  E.proxyDeck = deckP.material;
  E.proxyTrees = tp.material;

  E.update = (dt, time, level) => {
    su.uT.value = time;
    sky.position.set(0, 0, 0);
    const N = E.night,
      on = N > 0 ? 1 : 0.25;
    E.fair.forEach((f, i) => f.mt.color.setScalar(f.k * on * (N ? 1 : 0.9) * (1 + 0.06 * Math.sin(time * 3 + i))));

  };
  E.setMode("notte");
  return E;
}
