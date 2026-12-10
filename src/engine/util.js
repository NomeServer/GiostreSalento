import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export { mergeGeometries, toCreasedNormals };

// ---------- matematica / rumore ----------
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const P = new Uint8Array(512);
{
  const r = rng(7);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
// value noise periodico (per = periodo intero)
export function noise(x, y, per = 256) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi;
  const m = (n) => ((n % per) + per) % per;
  const u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => P[P[m(a) & 255] + (m(b) & 255)] / 255;
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 5, per = 256) {
  let a = 0.5,
    s = 0,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, per);
    n += a;
    x *= 2;
    y *= 2;
    per = Math.min(per * 2, 256);
    a *= 0.5;
  }
  return s / n;
}

// ---------- texture ----------
export function canvas(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  fn && fn(g, w, h, c);
  return c;
}
export function tex(c, { srgb = false, repeat = null, aniso = 16 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}
export function pixels(w, h, fn) {
  return canvas(w, h, (g) => {
    const im = g.createImageData(w, h),
      d = im.data;
    let o = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = fn(x, y);
        d[o++] = c[0];
        d[o++] = c[1];
        d[o++] = c[2];
        d[o++] = c[3] === undefined ? 255 : c[3];
      }
    g.putImageData(im, 0, 0);
  });
}
export function heightToNormal(c, strength = 2) {
  const w = c.width,
    h = c.height,
    s = c.getContext("2d").getImageData(0, 0, w, h).data;
  const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return pixels(w, h, (x, y) => {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength,
      dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = 1 / Math.hypot(dx, dy, 1);
    return [(dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255];
  });
}

// ---------- luci custom (colonne LED = luci lineari, fari = proiettori) ----------
export const NL = 13,
  NF = 14;
const vecs = (n, x, y, z) => Array.from({ length: n }, () => new THREE.Vector3(x, y, z));
export const L = {
  uLA: { value: vecs(NL, 0, 0, 0) },
  uLB: { value: vecs(NL, 0, 1, 0) },
  uLC: { value: vecs(NL, 0, 0, 0) },
  uFP: { value: vecs(NF, 0, 5, 0) },
  uFD: { value: vecs(NF, 0, -1, 0) },
  uFC: { value: vecs(NF, 0, 0, 0) },
  uMacro: { value: null },
  uShut: { value: 0 },
  uOcc: { value: 0 },
};
const PARS = `
uniform vec3 uLA[${NL}]; uniform vec3 uLB[${NL}]; uniform vec3 uLC[${NL}];
uniform vec3 uFP[${NF}]; uniform vec3 uFD[${NF}]; uniform vec3 uFC[${NF}];
uniform sampler2D uMacro; uniform float uShut; uniform float uOcc;
float cdGGX(float a2,float nh){float d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
float cdOcc(vec3 p,vec3 l){ // ombra analitica del piatto e della cassa
 if(uOcc>.5)return 1.;
 vec3 n=vec3(0.,.99255,.12187); vec3 c=vec3(0.,1.70,0.); float dp=dot(p-c,n),dl=dot(l-c,n); if(dp<-.03&&dl>0.){vec3 h=mix(p,l,dp/(dp-dl)); if(length(h-c)<8.7)return 0.;}
 vec3 b=abs(p-vec3(-9.21,2.,8.65)); if(b.x<1.18&&b.y<1.24&&b.z<1.38){ return (l.y<3.?.5:.16)*(1.-uShut*.93); }
 return 1.;}
float cdVis(float a,float nl,float nv){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
`;
const LOOP = `
#ifndef CD_NOLIGHT
{
 vec3 N=geometryNormal, Vd=geometryViewDir, Po=geometryPosition; vec3 Wp=cameraPosition+Po*mat3(viewMatrix); float nv=max(dot(N,Vd),.001);
 float rg=max(material.roughness,.06); float a=rg*rg; vec3 Rr=reflect(-Vd,N);
 #ifdef USE_CLEARCOAT
 vec3 Nc=geometryClearcoatNormal; vec3 Rc=reflect(-Vd,Nc); float nvc=max(dot(Nc,Vd),.001); float ac=max(material.clearcoatRoughness,.07); ac*=ac;
 #endif
 for(int i=0;i<${NL};i++){
  vec3 C=uLC[i]; if(C.x+C.y+C.z<.004) continue;
  vec3 A=(viewMatrix*vec4(uLA[i],1.)).xyz-Po, AB=mat3(viewMatrix)*(uLB[i]-uLA[i]);
  float l2=dot(AB,AB)+1e-4; float t=clamp(-dot(A,AB)/l2,0.,1.); vec3 Lv=A+AB*t; float d2=dot(Lv,Lv);
  if(d2>400.) continue; float oc=cdOcc(Wp,uLA[i]+(uLB[i]-uLA[i])*t); if(oc<=0.) continue; C*=oc;
  float win=1.-d2/400.; win*=win; float at=win/(d2+.35); vec3 Ld=Lv/sqrt(d2);
  float wrap=max(dot(N,Ld)*.85+.15,0.);
  reflectedLight.directDiffuse+=material.diffuseContribution*C*at*wrap*.318;
  float rAB=dot(Rr,AB); float den=l2-rAB*rAB; float ts=clamp((dot(Rr,A)*rAB-dot(A,AB))/max(den,1e-4),0.,1.);
  vec3 Ls=A+AB*ts; float ds2=dot(Ls,Ls); vec3 Ln=Ls/sqrt(ds2); vec3 Hh=normalize(Ln+Vd); float nl=max(dot(N,Ln),0.);
  if(nl>0.){ vec3 F=material.specularColorBlended+(1.-material.specularColorBlended)*pow(1.-max(dot(Vd,Hh),0.),5.);
   float an=min(a+.06,1.); reflectedLight.directSpecular+=F*(cdGGX(an*an,max(dot(N,Hh),0.))*(a/an)*cdVis(a,nl,nv)*nl)*C*win/(ds2+.35);}
  #ifdef USE_CLEARCOAT
  {float rB=dot(Rc,AB); float dn=l2-rB*rB; float tc=clamp((dot(Rc,A)*rB-dot(A,AB))/max(dn,1e-4),0.,1.); vec3 Lc=A+AB*tc; float dc=dot(Lc,Lc); Lc/=sqrt(dc); vec3 Hc=normalize(Lc+Vd); float nlc=max(dot(Nc,Lc),0.);
  clearcoatSpecularDirect+=vec3((.04+.96*pow(1.-max(dot(Vd,Hc),0.),5.))*min(cdGGX(ac*ac+.0006,max(dot(Nc,Hc),0.)),60.)*cdVis(ac,nlc,nvc)*nlc)*C*win/(dc+.35);}
  #endif
 }
 for(int i=0;i<${NF};i++){
  vec3 C=uFC[i]; if(C.x+C.y+C.z<.004) continue;
  vec3 Lv=(viewMatrix*vec4(uFP[i],1.)).xyz-Po; float d2=dot(Lv,Lv); if(d2>900.) continue; float oc=cdOcc(Wp,uFP[i]); if(oc<=0.) continue; C*=oc; vec3 Ld=Lv/sqrt(d2);
  float sp=dot(-Ld,mat3(viewMatrix)*uFD[i]); sp=smoothstep(-.1,.75,sp); if(sp<=0.) continue;
  float nl=dot(N,Ld); float w=1.-d2/900.; vec3 E=C*sp*w*w/(d2+.5);
  reflectedLight.directDiffuse+=material.diffuseContribution*E*max(nl*.9+.1,0.)*.318;
  if(nl>0.){vec3 Hh=normalize(Ld+Vd); vec3 F=material.specularColorBlended+(1.-material.specularColorBlended)*pow(1.-max(dot(Vd,Hh),0.),5.);
   float an=min(a+.03,1.); reflectedLight.directSpecular+=F*(cdGGX(an*an,max(dot(N,Hh),0.))*cdVis(a,nl,nv)*nl)*E;
   #ifdef USE_CLEARCOAT
   clearcoatSpecularDirect+=vec3((.04+.96*pow(1.-max(dot(Vd,Hh),0.),5.))*min(cdGGX(ac*ac+.0008,max(dot(Nc,Hh),0.)),80.)*cdVis(ac,nl,nvc)*max(dot(Nc,Ld),0.))*E;
   #endif
  }
 }
}
#endif
`;
// opts.macro: sporco/usura a bassa frequenza; opts.frag / opts.vert: sostituzioni shader
export function patch(m, opts = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, L, opts.uniforms || {});
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\n" +
          (opts.nolight ? "#define CD_NOLIGHT\n" : "") +
          PARS +
          (opts.macro ? "varying vec3 vWp;\n" : "") +
          (opts.pars || ""),
      )
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + LOOP);
    if (opts.macro) {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWp;attribute vec3 aObj;")
        .replace("#include <project_vertex>", "#include <project_vertex>\n vWp=aObj;\n");
      const k = opts.macro,
        sc = k.scale || 0.11;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        vec3 mc=texture2D(uMacro,vWp.xz*${sc.toFixed(3)}+vWp.y*.13).rgb; vec3 mc2=texture2D(uMacro,vWp.xz*${(sc * 5.3).toFixed(3)}+vWp.yy*.4).rgb;
        float dirt=smoothstep(.35,.75,mc.r*.65+mc2.g*.35);
        roughnessFactor=clamp(roughnessFactor+(dirt-.4)*${(k.rough ?? 0.3).toFixed(3)},.05,1.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(${(k.tint || [0.6, 0.52, 0.45]).map((x) => x.toFixed(3)).join(",")}),dirt*${(k.amount ?? 0.6).toFixed(3)});
        ${k.extra || ""}`,
      );
    }
    if (opts.frag) for (const [a, b] of opts.frag) s.fragmentShader = s.fragmentShader.replace(a, b);
    if (opts.vert) for (const [a, b] of opts.vert) s.vertexShader = s.vertexShader.replace(a, b);
  };
  const key = JSON.stringify([opts.macro, opts.nolight, opts.frag, opts.vert, opts.pars]);
  m.customProgramCacheKey = () => key;
  // lo sporco dei metalli usa le coordinate proprie del pezzo: aObj (di solito e' la posizione stessa; nei pezzi uniti
  // sono le coordinate originali di ciascun pezzo, cosi' l'aspetto non cambia). Le deformazioni (vert) invece non si uniscono.
  if (opts.macro) {
    m.userData.macro = 1;
    m.onBeforeRender = (r, s, c, geo) => {
      if (!geo.attributes.aObj && geo.attributes.position) geo.setAttribute("aObj", geo.attributes.position);
    };
  }
  if (opts.vert) m.userData.objSpace = 1;
  return m;
}
export const std = (p, o) => patch(new THREE.MeshStandardMaterial(p), o);
export const phys = (p, o) => patch(new THREE.MeshPhysicalMaterial(p), o);

// ---------- geometria ----------
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler();
export function xf(g, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _q.setFromEuler(_e.set(rx, ry, rz, "YXZ"));
  _m.compose(V(px, py, pz), _q, V(sx, sy, sz));
  g.applyMatrix4(_m);
  return g;
}
export const box = (w, h, d, ...t) => xf(new THREE.BoxGeometry(w, h, d), ...t);
export const cyl = (r1, r2, h, n = 20, ...t) => xf(new THREE.CylinderGeometry(r1, r2, h, n), ...t);
export const sph = (r, n = 24, ...t) => xf(new THREE.SphereGeometry(r, n, Math.max(8, (n * 0.6) | 0)), ...t);
// scatola con bordi smussati su tutti i lati
export function rbox(w, h, d, r = 0.02, ...t) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const a = w / 2 - r,
    b = h / 2 - r,
    s = new THREE.Shape([new THREE.Vector2(-a, -b), new THREE.Vector2(a, -b), new THREE.Vector2(a, b), new THREE.Vector2(-a, b)]);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(1e-4, d - 2 * r),
    bevelEnabled: true,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return xf(g, ...t);
}
export function tube(pts, r = 0.02, seg = 24, rad = 8, closed = false, tension = 0.5) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      pts.map((p) => (p.isVector3 ? p : V(...p))),
      closed,
      "catmullrom",
      tension,
    ),
    seg,
    r,
    rad,
    closed,
  );
}
const v3 = (a) => (a.isVector3 ? a.clone() : V(...a));
export function beam(a, b, w = 0.06, h = w) {
  a = v3(a);
  b = v3(b);
  const d = b.clone().sub(a),
    len = d.length();
  const g = new THREE.BoxGeometry(w, h, len);
  const z = d.normalize(),
    up = Math.abs(z.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0),
    x = up.clone().cross(z).normalize(),
    y = z.clone().cross(x);
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  m.setPosition(a.add(b).multiplyScalar(0.5));
  g.applyMatrix4(m);
  return g;
}
export function rod(a, b, r = 0.02, n = 8) {
  a = v3(a);
  b = v3(b);
  const d = b.clone().sub(a),
    len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  const c = a.add(b).multiplyScalar(0.5);
  g.translate(c.x, c.y, c.z);
  return g;
}
export function paintG(g, hex) {
  const c = new THREE.Color(hex),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
export function partG(g, hex, part = 0) {
  paintG(g, hex);
  const n = g.attributes.position.count;
  g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  return g;
}
export function merge(list) {
  const out = list.filter(Boolean).map((g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes))
      if (!["position", "normal", "uv", "color", "aPart"].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv)
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    g.clearGroups && g.clearGroups();
    return g;
  });
  if (out.some((g) => g.attributes.color))
    out.forEach((g) => {
      if (!g.attributes.color) paintG(g, 0xffffff);
    });
  if (out.some((g) => g.attributes.aPart))
    out.forEach((g) => {
      if (!g.attributes.aPart)
        g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    });
  return mergeGeometries(out, false);
}
// superficie liscia da griglia di controllo (Catmull-Rom bicubica)
export function surf(ctrl, nu = 40, nv = 24, { closedU = false, flip = false } = {}) {
  const R = ctrl.length,
    C = ctrl[0].length;
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t,
      t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const at = (r, c, k) => {
    if (r < 0) return 2 * at(0, c, k) - at(1, c, k);
    if (r > R - 1) return 2 * at(R - 1, c, k) - at(R - 2, c, k);
    if (closedU) c = ((c % C) + C) % C;
    else {
      if (c < 0) return 2 * at(r, 0, k) - at(r, 1, k);
      if (c > C - 1) return 2 * at(r, C - 1, k) - at(r, C - 2, k);
    }
    return ctrl[r][c][k];
  };
  const pos = [],
    uv = [],
    idx = [],
    CC = closedU ? C : C - 1;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const fr = (j / nv) * (R - 1),
        fc = (i / nu) * CC,
        r = Math.min(Math.floor(fr), R - 2),
        c = Math.min(Math.floor(fc), CC - 1),
        tr = fr - r,
        tc = fc - c;
      for (let k = 0; k < 3; k++) {
        const q = [];
        for (let a = -1; a <= 2; a++)
          q.push(cr(at(r + a, c - 1, k), at(r + a, c, k), at(r + a, c + 1, k), at(r + a, c + 2, k), tc));
        pos.push(cr(q[0], q[1], q[2], q[3], tr));
      }
      uv.push(i / nu, j / nv);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + 1,
        c = a + nu + 1,
        d = c + 1;
      flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closedU) {
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1),
        b = a + nu;
      const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}
export function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(Array.isArray(g) ? merge(g) : g, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}
// disco/LED: istanze emissive con colore per-istanza
export function ledMesh(geo, n, boost = 1) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const im = new THREE.InstancedMesh(geo, m, n);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.02), 3);
  im.instanceColor.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  return im;
}
