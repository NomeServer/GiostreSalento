import * as THREE from "three";
import { L, NL, NF } from "./util.js";

const VS = "varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}";
const REC = `uniform sampler2D tD;uniform mat4 uIP;uniform vec2 uNF;
float rawD(vec2 u){return texture2D(tD,u).x;}
vec3 vpos(vec2 u){float d=rawD(u);vec4 p=uIP*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}`;

// curva di tono dell'immagine finale (una sola: la usano il passaggio finale e il mini quadro del touch)
const TONE = `   vec3 aces(vec3 v){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=a*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(b*v,0.,1.);}
   vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 mi=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);v=m*max(v,vec3(0.));v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
    float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,vec3(0.)),vec3(1.22));v=l+1.38*(v-l);v=mi*v;return pow(clamp(v,0.,1.),vec3(2.2));}
   bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}
   vec3 ok3(vec3 v){return vec3(bad(v.x)?0.:v.x,bad(v.y)?0.:v.y,bad(v.z)?0.:v.z);}
   vec3 grade(vec3 c,float sat,out float g){vec3 t=mix(aces(c*.66),agx(c*.95),.38);t=pow(t,vec3(1./2.2));g=dot(t,vec3(.3,.59,.11));t=mix(vec3(g),t,sat);return mix(t,t*t*(3.-2.*t),.28);}`;

export function buildPost(renderer, scene, camera) {
  const P = { ao: true, bloom: true, scatter: true, samples: 4, exposure: 1, bloomK: 0.085, haze: 0.35, grain: 1 };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qs = new THREE.Scene();
  qs.add(quad);
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const HF = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
  };
  let main,
    ao1,
    ao2,
    sc1,
    mips = [],
    W = 2,
    H = 2;
  const mat = (fs, u) =>
    new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const U = (v) => ({ value: v });
  const aoM = mat(
    `varying vec2 vU;${REC}uniform vec2 uR;uniform mat4 uPr;uniform float uF;
   float ign(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}
   void main(){float d0=rawD(vU);if(d0>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vpos(vU);vec2 e=1./uR;
    vec3 px1=vpos(vU+vec2(e.x,0.))-p,px2=p-vpos(vU-vec2(e.x,0.));vec3 py1=vpos(vU+vec2(0.,e.y))-p,py2=p-vpos(vU-vec2(0.,e.y));
    vec3 dx=abs(px1.z)<abs(px2.z)?px1:px2,dy=abs(py1.z)<abs(py2.z)?py1:py2;vec3 n=normalize(cross(dx,dy));
    float rad=.55;float ps=clamp(rad*uPr[1][1]*.5*uR.y/-p.z,4.,110.);float a0=ign(gl_FragCoord.xy)*6.283,j=ign(gl_FragCoord.yx+17.);float occ=0.;
    for(int i=0;i<14;i++){float t=(float(i)+j)/14.;float a=a0+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*t*ps;vec3 s=vpos(vU+o*e)-p;float l2=dot(s,s);float nd=max(dot(n,s)-.012+p.z*.0011,0.);occ+=nd/(sqrt(l2)+.02)*max(0.,1.-l2/(rad*rad));}
    float ao=clamp(1.-occ/14.*2.1,0.,1.);gl_FragColor=vec4(ao,-p.z,0.,1.);}`,
    {
      tD: U(null),
      uIP: U(new THREE.Matrix4()),
      uNF: U(new THREE.Vector2()),
      uR: U(new THREE.Vector2()),
      uPr: U(new THREE.Matrix4()),
      uF: U(0),
    },
  );
  const blM = mat(
    `varying vec2 vU;uniform sampler2D tA;uniform vec2 uS;void main(){vec4 c=texture2D(tA,vU);float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(tA,vU+uS*float(i));float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.y-c.y)*(4./max(c.y*.4,1.)));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`,
    { tA: U(null), uS: U(new THREE.Vector2()) },
  );
  const scM = mat(
    `varying vec2 vU;${REC}uniform mat4 uVW;uniform vec3 uCam;uniform vec3 uLA[${NL}];uniform vec3 uLB[${NL}];uniform vec3 uLC[${NL}];uniform vec3 uFP[${NF}];uniform vec3 uFC[${NF}];uniform vec3 uFD[${NF}];uniform float uK;
   float ins(vec3 ro,vec3 rd,vec3 l,float m){vec3 q=ro-l;float b=dot(rd,q),c=dot(q,q);float s=1./sqrt(max(c-b*b,.02));return s*(atan((m+b)*s)-atan(b*s));}
   void main(){vec3 vp=vpos(vU);float m=min(length(vp),60.);vec3 rd=normalize(mat3(uVW)*vp);vec3 c=vec3(0.);
    for(int i=0;i<${NL};i++){if(i==12)continue;vec3 C=uLC[i];if(C.x+C.y+C.z<.01)continue;c+=C*.34*(ins(uCam,rd,mix(uLA[i],uLB[i],.2),m)+ins(uCam,rd,mix(uLA[i],uLB[i],.8),m));}
    for(int i=0;i<${NF};i++){vec3 C=uFC[i];if(C.x+C.y+C.z<.01)continue;float k=ins(uCam,rd,uFP[i],m);vec3 q=uCam-uFP[i];float b=max(-dot(q,rd),0.);vec3 cp=uCam+rd*min(b,m)-uFP[i];float dn=dot(normalize(cp+1e-4),uFD[i]);c+=C*.05*k*(.25+.75*smoothstep(-.2,.8,dn));}
    c*=uK;float q=c.x+c.y+c.z;gl_FragColor=vec4((floatBitsToUint(q)&0x7f800000u)==0x7f800000u?vec3(0.):c,1.);}`,
    {
      tD: U(null),
      uIP: U(new THREE.Matrix4()),
      uNF: U(new THREE.Vector2()),
      uVW: U(new THREE.Matrix4()),
      uCam: U(new THREE.Vector3()),
      uLA: L.uLA,
      uLB: L.uLB,
      uLC: L.uLC,
      uFP: L.uFP,
      uFC: L.uFC,
      uFD: L.uFD,
      uK: U(0.006),
    },
  );
  const dnM = mat(
    `varying vec2 vU;uniform sampler2D tA;uniform vec2 uT;uniform float uFirst;bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}vec3 s(vec2 o){vec3 v=texture2D(tA,vU+o*uT).rgb;v=vec3(bad(v.x)?0.:v.x,bad(v.y)?0.:v.y,bad(v.z)?0.:v.z);return min(v,vec3(60.));}
   float kw(vec3 c){return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.25):1.;}
   void main(){vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(0)),f=s(vec2(-2,0)),g=s(vec2(2,0)),h=s(vec2(0,-2)),i=s(vec2(0,2)),j=s(vec2(-2,-2)),k=s(vec2(2,-2)),l=s(vec2(-2,2)),m=s(vec2(2,2));
   vec3 g0=(a+b+c+d)*.25,g1=(j+f+h+e)*.25,g2=(k+g+h+e)*.25,g3=(l+f+i+e)*.25,g4=(m+g+i+e)*.25;float w0=kw(g0)*.5,w1=kw(g1)*.125,w2=kw(g2)*.125,w3=kw(g3)*.125,w4=kw(g4)*.125;gl_FragColor=vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),1.);}`,
    { tA: U(null), uT: U(new THREE.Vector2()), uFirst: U(0) },
  );
  const upM = mat(
    `varying vec2 vU;uniform sampler2D tA;uniform vec2 uT;uniform float uK;void main(){vec3 c=texture2D(tA,vU).rgb*4.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){if(x==0&&y==0)continue;c+=texture2D(tA,vU+vec2(x,y)*uT).rgb*((x==0||y==0)?2.:1.);}gl_FragColor=vec4(c/16.*uK,1.);}`,
    { tA: U(null), uT: U(new THREE.Vector2()), uK: U(1) },
  );
  upM.blending = THREE.AdditiveBlending;
  upM.transparent = true;
  const fin = mat(
    `varying vec2 vU;uniform sampler2D tC,tA,tB,tS;uniform float uE,uB,uAO,uSc,uTm,uGr,uSat;uniform vec2 uR;
   float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTm)*43758.5453);}
   ${TONE}
   void main(){vec2 d=vU-.5;float r2=dot(d,d);vec2 ca=d*r2*.006;vec3 c;c.r=texture2D(tC,vU+ca).r;c.g=texture2D(tC,vU).g;c.b=texture2D(tC,vU-ca).b;c=ok3(c);
    float lum=dot(c,vec3(.3,.6,.1));float ao=mix(1.,texture2D(tA,vU).x,uAO);c*=mix(ao,1.,smoothstep(.6,2.5,lum));
    c+=ok3(texture2D(tS,vU).rgb)*uSc;c=mix(c,ok3(texture2D(tB,vU).rgb),uB);c*=uE;c*=1.-r2*.62;
    float g;vec3 t=grade(c,uSat,g);t+=(h(gl_FragCoord.xy)-.5)*.022*uGr*(1.-g*.7);gl_FragColor=vec4(t,1.);}`,
    {
      tC: U(null),
      tA: U(null),
      tB: U(null),
      tS: U(null),
      uE: U(1),
      uB: U(0.08),
      uAO: U(0.85),
      uSc: U(1),
      uTm: U(0),
      uGr: U(1),
      uSat: U(1.12),
      uR: U(new THREE.Vector2()),
    },
  );
  function draw(m, rt) {
    quad.material = m;
    renderer.setRenderTarget(rt);
    renderer.render(qs, qc);
  }
  P.resize = (w, h) => {
    W = Math.max(2, w | 0);
    H = Math.max(2, h | 0);
    [main, ao1, ao2, sc1, ...mips].forEach((r) => {
      if (r) {
        r.depthTexture && r.depthTexture.dispose();
        r.dispose();
      }
    });
    main = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: true, samples: P.samples });
    main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const hw = Math.ceil(W / 2),
      hh = Math.ceil(H / 2);
    ao1 = new THREE.WebGLRenderTarget(hw, hh, HF);
    ao2 = ao1.clone();
    sc1 = new THREE.WebGLRenderTarget(Math.ceil(W / 4), Math.ceil(H / 4), HF);
    mips = [];
    let a = hw,
      b = hh;
    for (let i = 0; i < 7 && a > 4 && b > 4; i++) {
      mips.push(new THREE.WebGLRenderTarget(a, b, HF));
      a >>= 1;
      b >>= 1;
    }
  };
  const ipm = new THREE.Matrix4();
  P.render = (time) => {
    renderer.setRenderTarget(main);
    renderer.clear();
    renderer.render(scene, camera);
    const dt = main.depthTexture;
    ipm.copy(camera.projectionMatrix).invert();
    if (P.ao) {
      aoM.uniforms.tD.value = dt;
      aoM.uniforms.uIP.value.copy(ipm);
      aoM.uniforms.uPr.value.copy(camera.projectionMatrix);
      aoM.uniforms.uR.value.set(ao1.width, ao1.height);
      draw(aoM, ao1);
      blM.uniforms.tA.value = ao1.texture;
      blM.uniforms.uS.value.set(1 / ao1.width, 0);
      draw(blM, ao2);
      blM.uniforms.tA.value = ao2.texture;
      blM.uniforms.uS.value.set(0, 1 / ao1.height);
      draw(blM, ao1);
    }
    if (P.scatter) {
      scM.uniforms.tD.value = dt;
      scM.uniforms.uIP.value.copy(ipm);
      scM.uniforms.uVW.value.copy(camera.matrixWorld);
      scM.uniforms.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      scM.uniforms.uK.value = 0.0019 * (0.35 + P.haze * 1.6);
      draw(scM, sc1);
    }
    let src = main.texture,
      sw = W,
      sh = H;
    mips.forEach((m, i) => {
      dnM.uniforms.tA.value = src;
      dnM.uniforms.uT.value.set(1 / sw, 1 / sh);
      dnM.uniforms.uFirst.value = i === 0 ? 1 : 0;
      draw(dnM, m);
      src = m.texture;
      sw = m.width;
      sh = m.height;
    });
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      upM.uniforms.tA.value = mips[i].texture;
      upM.uniforms.uT.value.set(1 / mips[i].width, 1 / mips[i].height);
      upM.uniforms.uK.value = 0.82;
      draw(upM, mips[i - 1]);
    }
    renderer.autoClear = ac;
    const u = fin.uniforms;
    u.tC.value = main.texture;
    u.tA.value = ao1.texture;
    u.tB.value = mips[0].texture;
    u.tS.value = sc1.texture;
    if (!isFinite(P.exposure) || P.exposure <= 0) P.exposure = 1; // (un valore rotto non deve restare per sempre)
    u.uE.value = P.exposure;
    u.uB.value = P.bloomK / 2.6;
    u.uAO.value = P.ao ? 0.85 : 0;
    u.uSc.value = P.scatter ? 1 : 0;
    u.uTm.value = time % 10;
    u.uGr.value = P.grain;
    draw(fin, null);
  };
  // un'immagine della scena (lineare, come main) disegnata sullo schermo in un riquadro, con la stessa curva di tono
  // (x, y, w, h in pixel del canvas, y dal basso come in WebGL)
  const panM = mat(`varying vec2 vU;uniform sampler2D tC;uniform float uE,uSat;${TONE}
   void main(){float g;gl_FragColor=vec4(grade(ok3(texture2D(tC,vU).rgb)*uE,uSat,g),1.);}`, { tC: U(null), uE: U(1), uSat: fin.uniforms.uSat });
  const vp0 = new THREE.Vector4(),
    sc0 = new THREE.Vector4();
  P.blit = (tex, x, y, w, h) => {
    panM.uniforms.tC.value = tex;
    panM.uniforms.uE.value = P.exposure;
    renderer.getViewport(vp0);
    renderer.getScissor(sc0);
    const st = renderer.getScissorTest();
    try {
      renderer.setRenderTarget(null);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      draw(panM, null);
    } finally {
      renderer.setViewport(vp0);
      renderer.setScissor(sc0);
      renderer.setScissorTest(st);
    }
  };
  return P;
}
