import * as THREE from "three";
import { V, surf, box, rbox as rboxH, merge, xf, lerp, noise, std, smooth, clamp, mergeGeometries } from "./util.js";

/* Persone: un solo corpo liscio per variante, articolato nello shader (anche, ginocchia, spalle, gomiti, busto, testa).
   parte: 0 colore fisso, 1 maglia, 2 pantaloni, 3 capelli, 4 pelle.  osso: 0 busto, 1/2 gambe, 3/4 braccia, 5 testa */
const ringRow = (y, rx, rz, cx = 0, cz = 0, n = 12, p = 2.3) => {
  const r = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    r.push([cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * rx, y, cz + Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * rz]);
  }
  return r;
};
const rbox = (w, h, d, r, ...t) => (Math.max(w, h, d) < 0.13 ? box(w, h, d, ...t) : rboxH(w, h, d, r, ...t));
const W = {
  0: (y) => [smooth(0.9, 1.15, y), 0],
  1: (y) => [1 - smooth(0.84, 0.985, y), 1 - smooth(0.43, 0.57, y)],
  3: (y) => [1 - smooth(1.34, 1.47, y), 1 - smooth(1.07, 1.19, y)],
  5: (y) => [smooth(1.44, 1.52, y), 0],
};
function tag(g, part, hex, bone) {
  const n = g.attributes.position.count,
    c = new THREE.Color(hex),
    col = new Float32Array(n * 3),
    as = new Float32Array(n * 4),
    f = W[bone === 2 ? 1 : bone === 4 ? 3 : bone];
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    const w = f(g.attributes.position.getY(i));
    as[i * 4] = part;
    as[i * 4 + 1] = bone;
    as[i * 4 + 2] = w[0];
    as[i * 4 + 3] = w[1];
  }
  g = g.index ? g : g;
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aS", new THREE.BufferAttribute(as, 4));
  return g;
}
function limb(pts, radii, N, n, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => V(...p)),
      false,
      "catmullrom",
      0.5,
    ),
    rows = [];
  for (let j = 0; j <= N; j++) {
    const t = j / N,
      c = curve.getPoint(t),
      f = t * (radii.length - 1),
      k = Math.min(Math.floor(f), radii.length - 2),
      r = lerp(radii[k], radii[k + 1], f - k),
      row = [];
    for (let i = 0; i < n; i++) {
      const a = (-i / n) * Math.PI * 2;
      row.push([c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r * flat]);
    }
    rows.push(row);
  }
  return surf(rows, n, Math.max(5, Math.round(N * 0.9)), { closedU: true });
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 8) =>
  xf(new THREE.SphereGeometry(r, seg, Math.max(6, (seg * 0.7) | 0)), x, y, z, 0, 0, 0, sx, sy, sz);

export function personGeo(v) {
  const female = v === 1 || v === 3,
    worker = v === 6,
    kid = v === 5,
    sleeve = v === 2 || v === 3 || v === 4,
    shorts = kid,
    o = [],
    A = (g, p, h, b) => {
      o.push(tag(g, p, h, b));
    };
  const w = female ? 0.132 : 0.158,
    sh = female ? 0.168 : 0.198,
    z0 = 0;
  // bacino e busto
  A(
    surf(
      [
        ringRow(0.8, 0.1, 0.085),
        ringRow(0.83, w * 0.96, 0.112),
        ringRow(0.9, w * 1.06, 0.124),
        ringRow(0.97, w * 0.99, 0.116),
        ringRow(1.02, w * 0.93, 0.108),
      ],
      18,
      5,
      { closedU: true, flip: true },
    ),
    2,
    0xffffff,
    0,
  );
  A(
    surf(
      [
        ringRow(0.965, w * 1.04, 0.124),
        ringRow(1.04, w * 1.0, 0.118),
        ringRow(1.14, w * 0.95, 0.11),
        ringRow(1.27, w * 1.12, 0.126, 0, female ? 0.018 : 0.01),
        ringRow(1.36, sh * 0.98, 0.116, 0, female ? 0.012 : 0.004),
        ringRow(1.425, sh * 0.95, 0.1, 0, -0.006),
        ringRow(1.46, sh * 0.62, 0.08, 0, -0.014),
        ringRow(1.485, 0.082, 0.066, 0, -0.014),
        ringRow(1.505, 0.06, 0.058, 0, -0.01),
      ],
      20,
      14,
      { closedU: true, flip: true },
    ),
    1,
    0xffffff,
    0,
  );
  if (v === 2) A(xf(new THREE.TorusGeometry(0.085, 0.03, 8, 20), 0, 1.475, -0.035, 1.25, 0, 0, 1.15, 1, 1), 1, 0xffffff, 0);
  if (v === 4 || v === 3) {
    A(xf(new THREE.CylinderGeometry(0.07, 0.088, 0.055, 20, 1, true, 0.5, 5.28), 0, 1.5, -0.012), 1, 0xffffff, 0);
    A(xf(new THREE.BoxGeometry(0.01, 0.44, 0.012), 0, 1.23, 0.121, -0.06), 0, 0x9a9a9a, 0);
  }
  if (worker) {
    A(
      surf(
        [
          ringRow(0.97, w * 1.12, 0.136),
          ringRow(1.06, w * 1.1, 0.134),
          ringRow(1.16, w * 1.08, 0.13),
          ringRow(1.27, w * 1.22, 0.146, 0, 0.01),
          ringRow(1.36, sh * 1.04, 0.134, 0, 0.003),
          ringRow(1.43, sh * 0.99, 0.114, 0, -0.006),
          ringRow(1.468, sh * 0.64, 0.092, 0, -0.012),
        ],
        20,
        10,
        { closedU: true, flip: true },
      ),
      0,
      0xff5a08,
      0,
    );
    for (const y of [1.1, 1.24])
      A(
        surf([ringRow(y, w * 1.2, 0.146, 0, 0.008), ringRow(y + 0.045, w * 1.22, 0.149, 0, 0.01)], 24, 2, {
          closedU: true,
          flip: true,
        }),
        0,
        0xd8dcd8,
        0,
      );
    A(rbox(0.2, 0.13, 0.07, 0.02, 0, 0.95, 0.135), 0, 0x111113, 0);
    A(xf(new THREE.TorusGeometry(w * 1.03, 0.014, 6, 24), 0, 1.0, 0, Math.PI / 2, 0, 0, 1, 0.8, 1), 0, 0x18181a, 0);
  }
  // collo e testa
  A(
    limb(
      [
        [0, 1.43, -0.012],
        [0, 1.5, -0.004],
        [0, 1.555, 0.006],
      ],
      [0.06, 0.053, 0.05],
      4,
      10,
    ),
    4,
    0xffffff,
    5,
  );
  const y = 1.608,
    S = (r) => r;
  A(
    surf(
      [
        ringRow(y - 0.112, 0.026, 0.026, 0, 0.05, 12, 2),
        ringRow(y - 0.104, 0.044, 0.048, 0, 0.036, 12, 2),
        ringRow(y - 0.08, 0.058, 0.072, 0, 0.018, 12, 2.1),
        ringRow(y - 0.045, 0.067, 0.087, 0, 0.006, 12, 2.1),
        ringRow(y + 0.01, 0.0745, 0.095, 0, 0.0, 12, 2.1),
        ringRow(y + 0.055, 0.0755, 0.097, 0, -0.005, 12, 2),
        ringRow(y + 0.09, 0.063, 0.082, 0, -0.008, 12, 2),
        ringRow(y + 0.114, 0.03, 0.04, 0, -0.008, 12, 2),
      ],
      20,
      13,
      { closedU: true, flip: true },
    ),
    4,
    0xffffff,
    5,
  );
  A(
    limb(
      [
        [0, y + 0.028, 0.09],
        [0, y - 0.002, 0.106],
        [0, y - 0.022, 0.108],
      ],
      [0.007, 0.012, 0.015],
      4,
      8,
      0.8,
    ),
    4,
    0xffffff,
    5,
  );
  for (const s of [-1, 1]) {
    A(ball(0.018, s * 0.076, y - 0.005, -0.006, 0.45, 1.55, 1), 4, 0xffffff, 5);
    A(ball(0.0125, s * 0.03, y + 0.022, 0.0865, 1.15, 0.62, 0.5), 0, 0xe9e4de, 5);
    A(ball(0.0062, s * 0.03, y + 0.022, 0.0925, 1, 1, 0.5), 0, 0x1a120c, 5);
    A(ball(0.017, s * 0.031, y + 0.043, 0.0885, 1, 0.2, 0.36, 12), 3, 0xffffff, 5);
  }
  A(ball(0.021, 0, y - 0.06, 0.0835, 1, 0.2, 0.3, 14), 0, 0x9a5148, 5);
  A(ball(0.017, 0, y - 0.0655, 0.0825, 1, 0.24, 0.3, 14), 0, 0xa9625a, 5);
  // capelli
  const cap = v === 4;
  {
    const g = new THREE.SphereGeometry(1, 22, 13, 0, Math.PI * 2, 0, Math.PI * (female ? 0.7 : 0.66)),
      p = g.attributes.position;
    const cur = v === 2 ? 0.17 : 0.06;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        yy = p.getY(i),
        zz = p.getZ(i);
      const nn = (noise(x * 7 + 9 + v, zz * 7 + yy * 6 + 9) - 0.5) * cur;
      let k = 1 + nn;
      const face = smooth(0.08, 0.42, zz) * (1 - smooth(0.3 + (1 - Math.abs(x)) * 0.1, 0.52, yy));
      k *= 1 - face * 0.27;
      const low = yy < 0 ? 1.25 : 1;
      p.setXYZ(
        i,
        x * (v === 2 ? 0.1 : 0.0925) * k,
        yy * low * (v === 2 ? 0.122 : 0.114) * (1 + nn),
        zz * (v === 2 ? 0.128 : 0.119) * k,
      );
    }
    g.computeVertexNormals();
    g.translate(0, y + 0.026, -0.012);
    A(g, 3, 0xffffff, 5);
  }
  if (v === 1)
    A(
      surf(
        [
          ringRow(y + 0.1, 0.062, 0.04, 0, -0.06),
          ringRow(y + 0.03, 0.09, 0.06, 0, -0.062),
          ringRow(y - 0.1, 0.1, 0.055, 0, -0.066),
          ringRow(y - 0.22, 0.092, 0.04, 0, -0.08),
          ringRow(y - 0.3, 0.06, 0.022, 0, -0.084),
        ],
        14,
        9,
        { closedU: true, flip: true },
      ),
      3,
      0xffffff,
      5,
    );
  if (v === 3)
    A(
      limb(
        [
          [0, y + 0.07, -0.1],
          [0, y + 0.03, -0.155],
          [0, y - 0.1, -0.15],
          [0, y - 0.22, -0.125],
        ],
        [0.028, 0.04, 0.034, 0.01],
        8,
        10,
      ),
      3,
      0xffffff,
      5,
    );
  if (cap || worker) {
    const g = new THREE.SphereGeometry(1, 26, 12, 0, 6.283, 0, 1.6);
    g.scale(0.092, 0.105, 0.112);
    g.translate(0, y + 0.046, -0.004);
    A(g, worker ? 0 : 1, 0x141416, 5);
    A(xf(rbox(0.14, 0.01, 0.11, 0.004), 0, y + 0.048, 0.125, 0.14), worker ? 0 : 1, 0x141416, 5);
  }
  // gambe
  for (const s of [-1, 1]) {
    const b = s < 0 ? 1 : 2,
      ra = female ? [0.094, 0.09, 0.078, 0.066, 0.06, 0.052, 0.046] : [0.096, 0.09, 0.08, 0.071, 0.067, 0.061, 0.058];
    if (shorts) {
      A(
        limb(
          [
            [s * 0.084, 0.93, 0],
            [s * 0.09, 0.74, 0.006],
            [s * 0.095, 0.5, 0.012],
          ],
          [0.096, 0.092, 0.092],
          6,
          12,
        ),
        2,
        0xffffff,
        b,
      );
      A(
        limb(
          [
            [s * 0.094, 0.58, 0.012],
            [s * 0.096, 0.46, 0.012],
            [s * 0.097, 0.28, -0.012],
            [s * 0.097, 0.07, -0.02],
          ],
          [0.06, 0.052, 0.052, 0.036],
          10,
          12,
        ),
        4,
        0xffffff,
        b,
      );
    } else
      A(
        limb(
          [
            [s * 0.082, 0.94, 0],
            [s * 0.088, 0.78, 0.005],
            [s * 0.094, 0.54, 0.012],
            [s * 0.096, 0.42, 0.004],
            [s * 0.097, 0.24, -0.012],
            [s * 0.098, 0.075, -0.016],
          ],
          ra,
          16,
          14,
        ),
        2,
        0xffffff,
        b,
      );
    A(
      xf(rbox(0.088, 0.075, 0.255, 0.032), s * 0.1, 0.042, 0.032),
      0,
      [0xe6e6e6, 0xf0f0f0, 0x1a1a1c, 0x151517, 0xb8b8ba, 0xd03020, 0x161618][v],
      b,
    );
    A(xf(rbox(0.092, 0.022, 0.262, 0.01), s * 0.1, 0.012, 0.032), 0, v === 2 ? 0xdddddd : 0xf4f4f4, b);
  }
  // braccia
  for (const s of [-1, 1]) {
    const b = s < 0 ? 3 : 4,
      X = sh - 0.02;
    A(ball(female ? 0.055 : 0.061, s * X, 1.405, -0.006, 1, 0.8, 1, 10), 1, 0xffffff, b);
    const pts = [
        [s * X, 1.42, -0.006],
        [s * (X + 0.022), 1.28, -0.01],
        [s * (X + 0.032), 1.13, -0.016],
        [s * (X + 0.036), 1.0, -0.006],
        [s * (X + 0.036), 0.875, 0.006],
      ],
      rs = female ? [0.054, 0.046, 0.039, 0.035, 0.026] : [0.06, 0.053, 0.045, 0.04, 0.031];
    if (sleeve)
      A(
        limb(
          pts,
          rs.map((r) => r + 0.006),
          14,
          12,
        ),
        1,
        0xffffff,
        b,
      );
    else {
      A(limb(pts, rs, 14, 12), 4, 0xffffff, b);
      A(
        limb([pts[0], pts[1], [s * (X + 0.028), 1.19, -0.013]], [rs[0] + 0.004, rs[1] + 0.008, rs[1] + 0.009], 6, 12),
        1,
        0xffffff,
        b,
      );
    }
    A(xf(rbox(0.034, 0.095, 0.072, 0.016), s * (X + 0.038), 0.815, 0.012), 4, 0xffffff, b);
    for (let k = 0; k < 4; k++)
      A(
        xf(rbox(0.016, 0.07, 0.015, 0.007), s * (X + 0.04), 0.752 + (k === 0 || k === 3 ? 0.008 : 0), -0.014 + k * 0.018),
        4,
        0xffffff,
        b,
      );
    A(xf(rbox(0.016, 0.055, 0.018, 0.007), s * (X + 0.022), 0.8, 0.052, -0.5), 4, 0xffffff, b);
  }
  const flat = o.map((g) => {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (!["position", "normal", "color", "aS"].includes(k)) q.deleteAttribute(k);
    return q;
  });
  return mergeGeometries(flat, false);
}

const POSE = `
attribute vec4 aS; attribute vec4 aP0,aP1,aP2; attribute vec3 aC2; attribute vec2 aLook;
void cdRx(inout vec3 p,inout vec3 n,vec3 c,float a){float s=sin(a),k=cos(a);vec3 q=p-c;p=c+vec3(q.x,q.y*k-q.z*s,q.y*s+q.z*k);n=vec3(n.x,n.y*k-n.z*s,n.y*s+n.z*k);}
void cdRz(inout vec3 p,inout vec3 n,vec3 c,float a){float s=sin(a),k=cos(a);vec3 q=p-c;p=c+vec3(q.x*k-q.y*s,q.x*s+q.y*k,q.z);n=vec3(n.x*k-n.y*s,n.x*s+n.y*k,n.z);}
void cdRy(inout vec3 p,inout vec3 n,float a){float s=sin(a),k=cos(a);p=vec3(p.x*k+p.z*s,p.y,-p.x*s+p.z*k);n=vec3(n.x*k+n.z*s,n.y,-n.x*s+n.z*k);}
#define aPart aS.x
#define aBone aS.y
#define aW aS.zw
void cdPose(inout vec3 p,inout vec3 n){
 if(aBone>.5&&aBone<2.5){ bool L=aBone<1.5; float th=L?aP0.x:aP0.z,kn=L?aP0.y:aP0.w; float sx=L?-.09:.09;
  cdRx(p,n,vec3(0.,.50,-.005),kn*aW.y); cdRx(p,n,vec3(0.,.93,0.),-th*aW.x); }
 else {
  if(aBone>2.5&&aBone<4.5){ bool L=aBone<3.5; float ar=L?aP1.x:aP1.z,el=L?aP1.y:aP1.w,ro=L?aP2.x:aP2.y; float sg=L?-1.:1.;
   cdRx(p,n,vec3(0.,1.13,-.014),-el*aW.y); cdRx(p,n,vec3(0.,1.41,-.006),-ar*aW.x); cdRz(p,n,vec3(sg*.17,1.41,0.),sg*ro*aW.x); }
  if(aBone>4.5) cdRy(p,n,aP2.z*aW.x);
  float lw=aBone<.5?aW.x:1.; cdRx(p,n,vec3(0.,.95,0.),aP2.w*lw); }
}
`;
export function peopleMaterial() {
  const m = std(
    { vertexColors: true, roughness: 0.78 },
    {
      vert: [
        ["#include <common>", "#include <common>\n" + POSE],
        ["#include <beginnormal_vertex>", "vec3 cdP=position; vec3 objectNormal=normal; cdPose(cdP,objectNormal);"],
        ["#include <begin_vertex>", "vec3 transformed=cdP;"],
        [
          "#include <color_vertex>",
          `
      vColor=vec4(color,1.);
      #ifdef USE_INSTANCING_COLOR
       if(aPart>.5&&aPart<1.5) vColor.rgb=instanceColor.rgb;
      #endif
      if(aPart>1.5&&aPart<2.5) vColor.rgb=aC2;
      else if(aPart>2.5&&aPart<3.5) vColor.rgb=aLook.y<.5?vec3(.008,.006,.005):aLook.y<1.5?vec3(.028,.014,.007):aLook.y<2.5?vec3(.075,.036,.014):aLook.y<3.5?vec3(.26,.16,.06):vec3(.12,.12,.12);
      else if(aPart>3.5) vColor.rgb=aLook.x<.5?vec3(.58,.33,.22):aLook.x<1.5?vec3(.66,.40,.28):aLook.x<2.5?vec3(.44,.24,.15):vec3(.17,.085,.05);`,
        ],
      ],
    },
  );
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + POSE)
      .replace("#include <begin_vertex>", "vec3 transformed=position; vec3 cdN=vec3(0.,1.,0.); cdPose(transformed,cdN);");
  };
  d.customProgramCacheKey = () => "cdpeople";
  return { m, d };
}
export class PeopleSet {
  constructor(scene, cap) {
    const { m, d } = peopleMaterial();
    this.sets = cap.map((n, v) => {
      const g = personGeo(v),
        im = new THREE.InstancedMesh(g, m, n);
      im.customDepthMaterial = d;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const at = (k, s) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(k, a);
        return a;
      };
      im.setColorAt(0, new THREE.Color(1, 1, 1));
      scene.add(im);
      im.count = 0;
      return { im, n, P0: at("aP0", 4), P1: at("aP1", 4), P2: at("aP2", 4), C2: at("aC2", 3), LK: at("aLook", 2), used: 0 };
    });
  }
  begin() {
    this.sets.forEach((s) => (s.used = 0));
  }
  add(v, mat, shirt, pants, look, p) {
    const s = this.sets[v];
    if (s.used >= s.n) return;
    const i = s.used++;
    s.im.setMatrixAt(i, mat);
    s.im.setColorAt(i, shirt);
    s.C2.setXYZ(i, pants.r, pants.g, pants.b);
    s.LK.setXY(i, look[0], look[1]);
    s.P0.setXYZW(i, p.tl, p.kl, p.tr, p.kr);
    s.P1.setXYZW(i, p.al, p.el, p.ar, p.er);
    s.P2.setXYZW(i, p.rl, p.rr, p.hy, p.ln);
  }
  end() {
    for (const s of this.sets) {
      s.im.count = s.used;
      s.im.instanceMatrix.needsUpdate =
        s.im.instanceColor.needsUpdate =
        s.P0.needsUpdate =
        s.P1.needsUpdate =
        s.P2.needsUpdate =
        s.C2.needsUpdate =
        s.LK.needsUpdate =
          true;
    }
  }
}
