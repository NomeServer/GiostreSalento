/* MINI QUADRO COMANDI (solo touch): dal drone o a bordo, un riquadro con la vista del quadro, e i comandi veri si toccano li'.
   Il tocco chiama lo STESSO press() del quadro vero (main.js): blocchi e regole identici. Salta solo la presenza fisica al quadro.
   Disegno: la scena va in una texture piccola (lineare, come il passaggio principale) solo ogni N fotogrammi secondo la grafica;
   a ogni fotogramma un quadrato la copia nel riquadro con viewport/scissor e la stessa curva di tono (post.blit).
   Chiuso = niente texture, niente render, niente aggiornamenti. */
import * as THREE from "three";

const CSS = `
#tcmd{display:none;position:fixed;right:calc(10px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));z-index:41;
 font:15px system-ui,sans-serif;color:#fff;background:rgba(20,20,22,.8);border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:8px 12px;min-height:40px;
 -webkit-tap-highlight-color:transparent;touch-action:manipulation}
#tcmd.vis{display:block} #tcmd.open{background:rgba(224,48,42,.85);border-color:#e0302a}
body.touch #ipadbar{right:calc(110px + env(safe-area-inset-right))}
#mini{display:none;position:fixed;z-index:38;pointer-events:none;outline:2px solid rgba(255,255,255,.55);box-shadow:0 4px 22px rgba(0,0,0,.6)}
#mini.show{display:block}
#mini .why{position:absolute;left:0;right:0;bottom:0;background:rgba(150,20,16,.86);font:13px system-ui,sans-serif;color:#fff;padding:4px 8px;display:none}
#mini .why.show{display:block}
#mini .blk{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border:3px solid #ff3a2a;border-radius:50%;background:rgba(255,58,42,.18);display:none}
#mini .cfr{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border:3px solid #ffd21e;border-radius:50%;background:rgba(255,210,30,.22);box-shadow:0 0 12px #ffd21e;display:none}
#mini .cfn{position:absolute;left:0;right:0;top:0;background:rgba(20,20,22,.88);font:bold 14px system-ui,sans-serif;color:#ffd21e;padding:5px 8px;display:none}
#mini .cfn.show{display:block}
#mini .blk::after{content:"";position:absolute;left:50%;top:50%;width:30px;height:3px;margin:-1.5px 0 0 -15px;background:#ff3a2a;transform:rotate(-45deg)}
body.touch:has(#mini.show) #mic{top:var(--mini-bot,62px);max-height:calc(100% - var(--mini-bot,62px) - 170px)}
@media (max-width:700px),(max-height:500px){#tcmd{min-height:40px;padding:4px 9px;font-size:13px} body.touch #ipadbar{right:calc(96px + env(safe-area-inset-right))}}`;

// frequenza (1 render ogni N fotogrammi) e risoluzione della texture, per grafica
const Q = { ultra: [2, 1], alta: [3, 0.75], media: [6, 0.5] };
// in cassa ma non sul quadro: sedili, porta, cassetti, console, schermetto delle luci (ha la sua visuale), gruppo elettrogeno
const SKIP = new Set(["stool", "sofa", "door", "sash", "drawer", "tkDrawer", "pouch", "rack", "extB", "cue", "play", "vol", "bassi", "alti", "fl", "genStart", "genStop", "van"]);
const SKIPT = new Set(["dj", "mic", "fader"]);
// per giostra: nel Frysbee il touchscreen (luci, funzioni) e' un monitor a parte, fuori dalla visuale 2: si usa da "3 Schermi"
const SKIPR = { frysbee: new Set(["screen", "fun", "led"]) };
// conferma al rilascio (dito impreciso sulle levette a 30 pt): solo dove la levetta sbagliata da' o toglie corrente o muove un asse.
// Generale e Motori, le due Alza croci del Crazy. Mai freni, velocita', luci, multimetro: scattano al tocco-giu'.
// MAI L'EMERGENZA: deve fermare tutto al tocco-giu', senza aspettare il rilascio. Sembra il primo candidato alla conferma: non lo e'.
// Freno Stelle accanto a Generale: il freno scatta subito; e' il taglio di corrente per sbaglio che va intercettato.
const CONFIRM = { crazy: new Set(["gen", "mot", "crociA", "crociB"]) };

export function buildMini(G) {
  // G: { renderer, scene, post, ride, booth(), spot(), controls, quality(), avail(), blocked(), fire(p) }
  // (il tocco lo gira main.js a press(); quelli con conferma li aziona fire(p) = lo stesso press(), al rilascio)
  const conf = CONFIRM[G.ride] || new Set();
  let hold = null;
  const skipR = SKIPR[G.ride] || new Set(),
    skip = (c) => SKIP.has(c.id) || SKIPT.has(c.type) || skipR.has(c.id);
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
  const btn = document.createElement("button");
  btn.id = "tcmd";
  btn.textContent = "comandi";
  document.body.appendChild(btn);
  const el = document.createElement("div");
  el.id = "mini";
  el.innerHTML = `<div class="why"></div><div class="cfr"></div><div class="cfn"></div>`;
  document.body.appendChild(el);
  const why = el.querySelector(".why"),
    cfR = el.querySelector(".cfr"),
    cfN = el.querySelector(".cfn");
  const cv = G.renderer.domElement;
  const cam = new THREE.PerspectiveCamera(40, 1.6, 0.05, 3);
  const ray = new THREE.Raycaster();
  const v = new THREE.Vector3(),
    ndc = new THREE.Vector2();
  let open = false,
    rt = null,
    rtRes = 0,
    n = 0,
    force = false,
    fitT = 0,
    aspect = 1.6,
    eatClick = 0,
    pinned = 0, // per le prove: riquadro messo a mano (aspetto)
    ctls = [],
    badges = new Map();

  function worldVis(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }
  const box = new THREE.Box3(),
    ob = new THREE.Box3();
  // i comandi del quadro: quelli che inquadra la telecamera fissa del quadro (visuale 2), entro 1,8 m.
  // (booth.panel non basta: nel Free Style la pulsantiera di marcia e' fuori, nel Frysbee e' vuoto)
  const qc = new THREE.PerspectiveCamera(58, 1.6, 0.05, 1.8),
    fr = new THREE.Frustum(),
    pm = new THREE.Matrix4();
  function quadroCtls(pos, tgt) {
    qc.aspect = Math.max(1.3, innerWidth / innerHeight);
    qc.position.copy(pos);
    qc.lookAt(tgt);
    qc.updateMatrixWorld(true);
    qc.updateProjectionMatrix();
    fr.setFromProjectionMatrix(pm.multiplyMatrices(qc.projectionMatrix, qc.matrixWorldInverse));
    return G.controls.filter((o) => {
      const c = o.userData.ctl;
      if (!c || skip(c) || !worldVis(o)) return false;
      ob.setFromObject(o).getCenter(v);
      return fr.containsPoint(v);
    });
  }
  // controllo (una volta per quadro): ogni comando della giostra o e' inquadrato o e' escluso per nome.
  // L'insieme lo decide la geometria: se un comando esce dall'inquadratura, lo si dice in console invece di perderlo zitti.
  let audited = null,
    auditT = 0;
  function audit() {
    const B = G.booth();
    if (!B) return null;
    const [pos, tgt] = G.spot();
    const inQ = new Set(quadroCtls(pos, tgt).map((o) => o.userData.ctl.id));
    if (!inQ.size) return null; // quadro non montato (smontato, in viaggio): si riprova dopo
    audited = B;
    const out = new Set();
    for (const o of G.controls) {
      const c = o.userData.ctl;
      if (c && worldVis(o) && !skip(c) && !inQ.has(c.id)) out.add(c.id);
    }
    for (const id of out) console.error(`[mini quadro] comando "${id}" fuori dall'inquadratura del quadro e non escluso (SKIP/SKIPR in minipanel.js)`);
    return [...out];
  }
  function fit() {
    const B = G.booth();
    if (!B) return false;
    const [pos, tgt] = G.spot();
    ctls = quadroCtls(pos, tgt);
    if (!ctls.length) return false;
    box.makeEmpty();
    for (const o of ctls) box.union(ob.setFromObject(o));
    cam.position.copy(pos);
    cam.lookAt(box.getCenter(v));
    cam.updateMatrixWorld(true);
    // estensione del quadro vista dalla telecamera: tangenti massime in x e y, profondita' min/max
    const inv = cam.matrixWorldInverse;
    let tx = 0,
      ty = 0,
      zn = 1e9,
      zf = 0;
    const pts = ctls.map((o) => ob.setFromObject(o).clone());
    for (const b of pts)
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(inv);
        const z = -v.z;
        if (z <= 0.01) continue;
        tx = Math.max(tx, Math.abs(v.x / z));
        ty = Math.max(ty, Math.abs(v.y / z));
        zn = Math.min(zn, z);
        zf = Math.max(zf, z);
      }
    if (!tx || !ty) return false;
    tx *= 1.1; // un po' di margine intorno ai comandi
    ty *= 1.12;
    aspect = Math.min(2.4, Math.max(1, tx / ty));
    cam.near = Math.max(0.02, zn * 0.5);
    cam.far = zf + 0.5; // pochi decimetri oltre il quadro: il piazzale non c'e'
    cam.userData.t = [tx, ty];
    if (pinned) setCamAspect(pinned);
    else place();
    return true;
  }
  // il riquadro: in alto a destra sotto il bottone, grande quanto si puo' senza coprire mezzo schermo
  function place() {
    const W = innerWidth,
      H = innerHeight,
      land = W >= H;
    let w = land ? Math.min(W * 0.5, 640) : Math.min(W * 0.92, 640),
      h = w / aspect;
    const hMax = H * (land ? 0.6 : 0.42);
    if (h > hMax) (h = hMax), (w = h * aspect);
    w = Math.round(w);
    h = Math.round(h);
    const top = 62;
    Object.assign(el.style, { width: w + "px", height: h + "px", top: `calc(${top}px + env(safe-area-inset-top))`, right: "calc(10px + env(safe-area-inset-right))", left: "auto" });
    setCamAspect(w / h);
    document.body.style.setProperty("--mini-bot", `calc(${top + h + 10}px + env(safe-area-inset-top))`);
  }
  function setCamAspect(a) {
    const [tx, ty] = cam.userData.t || [0.5, 0.3];
    cam.aspect = a;
    cam.fov = (2 * Math.atan(Math.max(ty, tx / a)) * 180) / Math.PI;
    cam.updateProjectionMatrix();
  }
  function setOpen(o) {
    if (o === open) return;
    if (o && !fit()) return;
    open = o;
    el.classList.toggle("show", o);
    btn.classList.toggle("open", o);
    if (o) {
      n = 0;
      force = true;
      fitT = 0;
      const a = document.querySelector("#tc .tc-altro");
      if (a) a.classList.remove("show");
    } else {
      endCf();
      if (rt) rt.dispose();
      rt = null;
      for (const b of badges.values()) b.remove();
      badges.clear();
      why.classList.remove("show");
    }
  }
  // il bottone: proprio lui non chiude-e-mangia; i suoi eventi non arrivano al gioco
  for (const ev of ["pointerdown", "pointerup", "pointercancel", "pointermove"]) btn.addEventListener(ev, (e) => e.stopPropagation());
  btn.addEventListener("click", () => setOpen(!open));
  const inside = (e) => {
    const r = el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  };
  // tocco fuori dal riquadro (e non sul bottone): chiude e basta, il tocco non arriva a niente (neanche il click che lo segue)
  addEventListener(
    "pointerdown",
    (e) => {
      if (!open || e.target === btn || inside(e)) return;
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
      eatClick = performance.now() + 800;
    },
    true,
  );
  addEventListener(
    "click",
    (e) => {
      if (eatClick && performance.now() < eatClick && e.target !== btn) {
        e.stopPropagation();
        e.preventDefault();
      }
      eatClick = 0;
    },
    true,
  );

  // dentro il riquadro: il tocco si mappa nel riquadro (non nello schermo intero) e si guarda con la telecamera del quadro
  function cast(cx, cy, r, os) {
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, cam);
    ray.far = cam.far;
    return ray.intersectObjects(os, false).find((q) => q.object.userData.ctl);
  }
  // aree di tocco allargate (solo per il dito, il disegno non cambia): ogni comando ha almeno MIN x MIN pt intorno al suo centro;
  // dove due aree si toccano vince il centro piu' vicino al dito. Lo schermo (punto esatto, uv) resta al raggio esatto.
  const MIN = 44,
    EXACT = new Set(["screen"]);
  let wide = true, // per le prove: false = solo il raggio esatto (com'era prima)
    qTest = null; // per le prove: [ogni N fotogrammi, risoluzione] al posto di quelli della grafica
  function hitAt(cx, cy) {
    const r = el.getBoundingClientRect(),
      h = cast(cx, cy, r, ctls),
      hc = h && h.object.userData.ctl;
    if (!wide || (hc && EXACT.has(hc.type))) return h ? { c: hc, h } : null;
    const per = new Map();
    for (const o of ctls) {
      const c = o.userData.ctl;
      if (EXACT.has(c.type)) continue;
      if (!per.has(c.id)) per.set(c.id, { c, os: [], b: new THREE.Box3() });
      const q = per.get(c.id);
      q.os.push(o);
      q.b.union(ob.setFromObject(o));
    }
    let best = null,
      bd = Infinity;
    for (const q of per.values()) {
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? q.b.max.x : q.b.min.x, i & 2 ? q.b.max.y : q.b.min.y, i & 4 ? q.b.max.z : q.b.min.z).project(cam);
        const x = r.left + ((v.x + 1) / 2) * r.width,
          y = r.top + ((1 - v.y) / 2) * r.height;
        (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
      }
      q.b.getCenter(v).project(cam);
      const mx = r.left + ((v.x + 1) / 2) * r.width,
        my = r.top + ((1 - v.y) / 2) * r.height;
      x0 = Math.min(x0, mx - MIN / 2);
      x1 = Math.max(x1, mx + MIN / 2);
      y0 = Math.min(y0, my - MIN / 2);
      y1 = Math.max(y1, my + MIN / 2);
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
      const d = Math.hypot(cx - mx, cy - my);
      if (d < bd) (bd = d), (best = { q, mx, my });
    }
    if (!best) return h ? { c: hc, h } : null;
    if (hc && hc.id === best.q.c.id) return { c: hc, h };
    // dito sull'area allargata: il punto del comando e' quello del raggio verso il suo centro
    const hh = cast(cx, cy, r, best.q.os) || cast(best.mx, best.my, r, best.q.os) || { object: best.q.os[0], point: best.q.b.getCenter(new THREE.Vector3()), distance: 0 };
    return { c: best.q.c, h: hh };
  }
  // per main.js (pointerdown del canvas): null = non e' affar mio; "none" = nel riquadro ma su niente; {c,h} = comando toccato
  //   "hold" = comando con conferma al rilascio: lo aziona minipanel stesso (G.fire) quando il dito si stacca
  function down(e) {
    if (!open || !inside(e)) return null;
    force = true; // il comando si muove: ridisegno al prossimo fotogramma
    const p = hitAt(e.clientX, e.clientY);
    if (p && conf.has(p.c.id)) {
      hold = { id: e.pointerId, p };
      showCf();
      return "hold";
    }
    return p || "none";
  }
  // conferma al rilascio: il tocco-giu' accende un anello sul comando sotto il dito e ne scrive il nome; si scorre senza staccare
  // (l'anello segue il dito, solo fra i comandi con conferma); si aziona al rilascio. Rilascio su altro o fuori = annullato.
  function showCf() {
    const p = hold && hold.p;
    cfR.style.display = p ? "block" : "none";
    cfN.classList.add("show");
    cfN.textContent = p ? `${p.c.label || p.c.id} · rilascia per azionare` : "Nessun comando: rilascia per annullare";
    if (!p) return;
    const r = el.getBoundingClientRect(),
      bb = new THREE.Box3();
    for (const o of ctls) if (o.userData.ctl.id === p.c.id) bb.union(ob.setFromObject(o));
    bb.getCenter(v).project(cam);
    cfR.style.left = ((v.x + 1) / 2) * r.width + "px";
    cfR.style.top = ((1 - v.y) / 2) * r.height + "px";
  }
  function endCf() {
    hold = null;
    cfR.style.display = "none";
    cfN.classList.remove("show");
  }
  addEventListener("pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const p = inside(e) ? hitAt(e.clientX, e.clientY) : null;
    hold.p = p && conf.has(p.c.id) ? p : null;
    showCf();
  });
  addEventListener("pointerup", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const p = inside(e) ? hold.p : null;
    endCf();
    force = true;
    if (p) G.fire(p);
  });
  addEventListener("pointercancel", (e) => hold && e.pointerId === hold.id && endCf());

  // ogni fotogramma, dopo l'immagine principale
  const tex = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true };
  function frame(dt) {
    if (audited !== G.booth() && (auditT -= dt) <= 0) (auditT = 2), audit();
    const ok = G.avail();
    btn.classList.toggle("vis", ok);
    if (!ok && open) setOpen(false);
    if (!open) return;
    if ((fitT -= dt) <= 0) {
      fitT = 2;
      if (!fit()) return setOpen(false);
    }
    const [every, res] = qTest || Q[G.quality()] || Q.alta;
    const r = el.getBoundingClientRect(),
      cr = cv.getBoundingClientRect(),
      sx = cv.width / cr.width,
      sy = cv.height / cr.height;
    const tw = Math.max(16, Math.round(r.width * sx * res)),
      th = Math.max(16, Math.round(r.height * sy * res));
    if (!rt) rt = new THREE.WebGLRenderTarget(tw, th, tex);
    else if (rt.width !== tw || rt.height !== th) rt.setSize(tw, th);
    if (rtRes !== res) (rtRes = res), (force = true);
    if (force || n++ % every === 0) {
      force = false;
      draw3D();
      marks(r);
    }
    G.post.blit(rt.texture, Math.round((r.left - cr.left) * sx), Math.round((cr.bottom - r.bottom) * sy), Math.round(r.width * sx), Math.round(r.height * sy));
  }
  // il sotto-render: ombre e matrici sono gia' aggiornate dal passaggio principale di questo fotogramma.
  // Si salvano gli interruttori, si spengono, si rimettono COM'ERANO (anche se c'e' un errore)
  function draw3D() {
    const R = G.renderer,
      S = G.scene,
      sm = R.shadowMap,
      a = sm.autoUpdate,
      nu = sm.needsUpdate,
      mw = S.matrixWorldAutoUpdate,
      ac = R.autoClear,
      rt0 = R.getRenderTarget();
    try {
      sm.autoUpdate = false;
      sm.needsUpdate = false;
      S.matrixWorldAutoUpdate = false;
      R.autoClear = true;
      R.setRenderTarget(rt);
      R.render(S, cam);
    } finally {
      sm.autoUpdate = a;
      sm.needsUpdate = nu;
      S.matrixWorldAutoUpdate = mw;
      R.autoClear = ac;
      R.setRenderTarget(rt0);
    }
  }
  // comandi bloccati: un cerchio barrato sopra, e sotto il perche' (lo stesso testo che darebbe il quadro)
  function marks(r) {
    const b = G.blocked();
    why.textContent = b.why ? "Bloccato: " + b.why : "";
    why.classList.toggle("show", !!b.why);
    const on = new Set();
    if (b.why) {
      // un cerchio per comando (un comando puo' avere piu' pezzi): al centro dei suoi pezzi
      const per = new Map();
      for (const o of ctls) {
        const c = o.userData.ctl;
        if (!b.ids.includes(c.id) && !(b.types || []).includes(c.type)) continue;
        if (!per.has(c.id)) per.set(c.id, new THREE.Box3());
        per.get(c.id).union(ob.setFromObject(o));
      }
      for (const [id, bb] of per) {
        on.add(id);
        let d = badges.get(id);
        if (!d) {
          d = document.createElement("div");
          d.className = "blk";
          el.appendChild(d);
          badges.set(id, d);
        }
        bb.getCenter(v).project(cam);
        d.style.left = ((v.x + 1) / 2) * r.width + "px";
        d.style.top = ((1 - v.y) / 2) * r.height + "px";
        d.style.display = v.z < 1 ? "block" : "none";
      }
    }
    for (const [id, d] of badges)
      if (!on.has(id)) {
        d.remove();
        badges.delete(id);
      }
  }
  addEventListener("resize", () => open && !pinned && place());

  // per le prove (__cds.mini): dove sta un comando sullo schermo, e il riquadro in una posizione/dimensione precisa
  const test = {
    get open() {
      return open;
    },
    setOpen,
    ctls: () => [...new Set(ctls.map((o) => o.userData.ctl.id))],
    meshes: (id) => ctls.filter((q) => q.userData.ctl.id === id),
    // centro di un comando (tutti i suoi pezzi) in coordinate dello schermo (client) attraverso la telecamera del riquadro
    at(id) {
      const os = ctls.filter((q) => q.userData.ctl.id === id);
      if (!os.length) return null;
      const r = el.getBoundingClientRect(),
        bb = new THREE.Box3();
      for (const o of os) bb.union(ob.setFromObject(o));
      bb.getCenter(v).project(cam);
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
    hitAt,
    conf: () => [...conf],
    get hold() {
      return hold ? (hold.p ? hold.p.c.id : "") : null;
    },
    cfText: () => (cfN.classList.contains("show") ? cfN.textContent : ""),
    set wide(w) {
      wide = !!w;
    },
    set q(v) {
      qTest = v;
    },
    get rtSize() {
      return rt ? [rt.width, rt.height] : null;
    },
    audit,
    get audited() {
      return !!audited;
    },
    place(x, y, w, h) {
      Object.assign(el.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", right: "auto" });
      pinned = w / h;
      setCamAspect(pinned);
      force = true;
    },
    unpin() {
      pinned = 0;
      place();
      force = true;
    },
    redraw: () => (force = true),
    rect: () => el.getBoundingClientRect().toJSON(),
    cam,
  };
  return { frame, down, test };
}
