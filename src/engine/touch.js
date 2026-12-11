/* COMANDI TOUCH (iPad, telefoni, schermi touch).
   Leve, manopole, interruttori e schermi del quadro NON sono qui: si toccano nel 3D (stesso raycast del mouse, main.js).
   Qui solo quello che non ha un oggetto da toccare: camminare, guidare, le azioni (F, salto...) e i tasti senza oggetto.
   Tutto passa dagli stessi tasti della tastiera (eventi keydown/keyup o l'oggetto keys): il resto del gioco non cambia.
   Compare al primo tocco (o subito se lo schermo e' touch) e cambia da solo: a piedi, alla guida, montaggio, cassa, mappa. */

const CSS = `
body.touch #ipadbar{display:flex}
body.touch #hud{opacity:.85}
#c{touch-action:none}
#tc{position:fixed;inset:0;pointer-events:none;z-index:36;display:none;font:15px system-ui,sans-serif;color:#fff;-webkit-user-select:none;user-select:none}
body.touch #tc{display:block}
#tc.off .tc-play{display:none}
#tc button{pointer-events:auto;touch-action:none;font:inherit;color:#fff;background:rgba(18,18,20,.62);border:1px solid rgba(255,255,255,.35);border-radius:12px;min-width:54px;min-height:48px;padding:6px 10px;-webkit-tap-highlight-color:transparent}
#tc button.giu{background:rgba(224,48,42,.75);border-color:#e0302a}
#tc .tc-joy{position:absolute;left:calc(26px + env(safe-area-inset-left));bottom:calc(84px + env(safe-area-inset-bottom));width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.3);pointer-events:auto;touch-action:none}
#tc .tc-joy.h{height:76px;width:230px;border-radius:38px}
#tc .tc-knob{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;background:rgba(255,255,255,.45);pointer-events:none}
#tc .tc-r{position:absolute;right:calc(18px + env(safe-area-inset-right));bottom:calc(84px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,auto);gap:10px;justify-items:end;align-items:end}
#tc .tc-r button{min-width:78px;min-height:64px;border-radius:16px}
#tc .tc-r button.ped{min-height:96px;min-width:90px}
#tc .tc-top{position:absolute;left:50%;transform:translateX(-50%);top:calc(112px + env(safe-area-inset-top));display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:92vw}
#tc .tc-altro{position:absolute;right:10px;top:58px;max-height:calc(100% - 200px);overflow:auto;display:none;flex-direction:column;gap:6px;pointer-events:auto;background:rgba(10,10,12,.85);border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:10px}
#tc .tc-altro.show{display:flex}
/* alla guida: il volante sopra la minimappa, i pedali sopra il tachimetro, i bottoni in alto (niente scritte li') */
#tc.drv .tc-joy{left:calc(330px + env(safe-area-inset-left));bottom:calc(18px + env(safe-area-inset-bottom))}
#tc.drv .tc-r{bottom:calc(120px + env(safe-area-inset-bottom))}
#tc.drv .tc-top{top:calc(64px + env(safe-area-inset-top))}
/* microfono: il pannello si tocca (frasi, spegni) e sta in alto a destra, lontano dai comandi */
#mic .tt{display:none}
body.touch #mic .tt{display:block} body.touch #mic .kb, body.touch #mic kbd{display:none}
body.touch #mic{pointer-events:auto;top:calc(62px + env(safe-area-inset-top));bottom:auto;right:10px;width:min(340px,58vw);max-height:calc(100% - 230px);overflow:auto;z-index:37}
body.touch #micp li{padding:7px 8px;margin:3px 0;border:1px solid rgba(255,255,255,.22);border-radius:8px;-webkit-user-select:none;user-select:none;touch-action:manipulation}
body.touch #micp li.giu{background:rgba(224,48,42,.6)}
body.touch #micoff{margin:8px 0 4px;width:100%;min-height:44px}
#ipadbar button.mon{background:rgba(224,48,42,.85);border-color:#e0302a}
/* menu aperto: la barra delle camere non ci va sopra */
body.touch:has(#menu.show) #hud{display:none}
/* menu: bottoni grandi abbastanza per il dito */
body.touch #menu button{min-height:44px}
#tc .tc-altro div{display:flex;gap:6px;flex-wrap:wrap}
@media (max-width:700px),(max-height:500px){
 #tc .tc-joy{width:118px;height:118px;left:14px;bottom:64px}
 #tc .tc-r{right:10px;bottom:64px}
 #tc.drv .tc-joy{left:auto;right:200px;bottom:12px}
 #tc.drv .tc-r{bottom:96px}
 #tc .tc-top{top:96px}
 #tc .tc-joy.h{width:180px;height:64px}
 #tc .tc-knob{width:50px;height:50px;margin:-25px 0 0 -25px}
 #tc .tc-r{gap:7px}
 #tc .tc-r button{min-width:62px;min-height:52px;font-size:13px}
 #tc .tc-r button.ped{min-height:78px;min-width:70px}
 #hud{flex-wrap:nowrap;overflow-x:auto;padding:6px 10px}
 #cams{flex-wrap:nowrap !important}
 #hud button{white-space:nowrap;padding:5px 8px;font-size:12px}
 #tc .tc-top button,#ipadbar button{min-height:40px;padding:4px 9px;font-size:13px}
 #tc .tc-top{flex-wrap:nowrap}
 #tc .tc-top button{white-space:nowrap}
 #tc.drv .tc-top{top:calc(54px + env(safe-area-inset-top));left:auto;right:8px;transform:none}
}`;

export function buildTouch(G) {
  // G: { keys, mode(), J(), asm, menuOpen(), till, mic(), mouseOff(), cfg, save }
  const $ = (s, r = document) => r.querySelector(s);
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
  const root = document.createElement("div");
  root.id = "tc";
  root.innerHTML = `
    <div class="tc-joy tc-play"><div class="tc-knob"></div></div>
    <div class="tc-top tc-play"></div>
    <div class="tc-r tc-play"></div>
    <div class="tc-altro"></div>`;
  document.body.appendChild(root);
  const joy = $(".tc-joy", root),
    knob = $(".tc-knob", root),
    right = $(".tc-r", root),
    top = $(".tc-top", root),
    altro = $(".tc-altro", root);
  // il bottone "Altro" accanto a Menu e Operai (la barra in alto che c'e' gia')
  const bar = $("#ipadbar");
  const bAltro = document.createElement("button");
  bAltro.textContent = "Altro…";
  bar.appendChild(bAltro);
  bAltro.onclick = () => altro.classList.toggle("show");


  // ---------- quando: da impostazione (menu "Comandi touch"), MAI dall'user agent ----------
  // Auto (predefinito) = schermo touch, o al primo tocco vero; Si'/No = forzati a mano (portatili touch, iPad in "sito desktop")
  let seen = matchMedia("(pointer: coarse)").matches;
  const pref = () => G.cfg.touch || "auto";
  const apply = () => {
    document.body.classList.toggle("touch", pref() === "si" || (pref() === "auto" && seen));
    document.querySelectorAll("[data-tc]").forEach((b) => b.classList.toggle("on", b.dataset.tc === pref()));
  };
  apply();
  addEventListener("pointerdown", (e) => e.pointerType === "touch" && !seen && ((seen = true), apply()), true);
  document.querySelectorAll("[data-tc]").forEach(
    (b) =>
      (b.onclick = () => {
        G.cfg.touch = b.dataset.tc;
        G.save();
        apply();
      }),
  );

  // ---------- tasti ----------
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, key: code, bubbles: true }));
  const tap = (code) => (key(code, true), key(code, false));
  // i nostri tocchi non arrivano alla finestra: il "pointerup" generale del gioco chiude la visuale e la F tenuta
  const stop = (el) => {
    for (const ev of ["pointerdown", "pointerup", "pointercancel", "pointermove"]) el.addEventListener(ev, (e) => e.stopPropagation());
  };
  stop(root);
  stop(bar);
  // un bottone: tap = premi e lascia; hold = giu' finche' tieni il dito (codice o funzione set(true/false))
  function btn(label, act, o = {}) {
    const b = document.createElement("button");
    b.textContent = label;
    if (o.cls) b.className = o.cls;
    const set = (v) => {
      b.classList.toggle("giu", v);
      if (typeof act === "function") act(v);
      else if (o.hold) key(act, v);
      else if (v) tap(act);
    };
    let held = false;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture && b.setPointerCapture(e.pointerId);
      held = true;
      set(true);
    });
    const up = () => {
      if (!held) return;
      held = false;
      set(false);
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
    return b;
  }
  const direct = (code) => (v) => (G.keys[code] = v); // senza evento (Q = abbassati, che come tasto accende anche la palla)

  // microfono: acceso/spento dal bottone (click: il permesso del microfono vuole un gesto vero)
  const bMic = document.createElement("button");
  bMic.textContent = "🎤 Microfono";
  bar.insertBefore(bMic, bAltro);
  bMic.onclick = () => G.micSet(!G.mic());
  setInterval(() => bMic.classList.toggle("mon", G.mic()), 300);
  // pannello del microfono: tocca una frase = la dici; tienila premuta = la insegni con la tua voce
  const micBox = $("#mic");
  stop(micBox);
  $("#micoff").onclick = () => G.micSet(false);
  let lpT = 0,
    lpDone = false;
  const frase = (e) => {
    const li = e.target.closest && e.target.closest("#micp li");
    return li ? [...li.parentNode.children].indexOf(li) : -1;
  };
  micBox.addEventListener("pointerdown", (e) => {
    const i = frase(e);
    if (i < 0) return;
    const li = e.target.closest("li");
    li.classList.add("giu");
    lpDone = false;
    clearTimeout(lpT);
    lpT = setTimeout(() => {
      lpDone = true;
      G.voice.teach(i);
    }, 650);
  });
  const fine = (e, dici) => {
    clearTimeout(lpT);
    for (const l of micBox.querySelectorAll("li.giu")) l.classList.remove("giu");
    const i = frase(e);
    if (dici && i >= 0 && !lpDone) G.voice.phrase(i);
  };
  micBox.addEventListener("pointerup", (e) => fine(e, true));
  micBox.addEventListener("pointercancel", (e) => fine(e, false));

  // ---------- joystick: a piedi = WASD (+ corsa in fondo); alla guida = sterzo analogico ----------
  let jx = 0,
    jy = 0,
    jid = null;
  const R = () => joy.getBoundingClientRect();
  function joyMove(e) {
    const r = R(),
      h = joy.classList.contains("h"),
      rad = (h ? r.width : r.width) / 2 - 20;
    let dx = (e.clientX - (r.left + r.width / 2)) / rad,
      dy = h ? 0 : (e.clientY - (r.top + r.height / 2)) / rad;
    const m = Math.hypot(dx, dy);
    if (m > 1) (dx /= m), (dy /= m);
    jx = dx;
    jy = dy;
    knob.style.transform = `translate(${dx * rad}px,${dy * rad}px)`;
    joyKeys();
  }
  function joyKeys() {
    const k = G.keys;
    if (joy.classList.contains("h")) {
      k.__steer = -jx; // sterzo: + = sinistra (come A)
      return;
    }
    k.__steer = 0;
    k.KeyW = jy < -0.35;
    k.KeyS = jy > 0.35;
    k.KeyA = jx < -0.35;
    k.KeyD = jx > 0.35;
    k.ShiftLeft = Math.hypot(jx, jy) > 0.93;
  }
  function joyEnd() {
    jid = null;
    jx = jy = 0;
    knob.style.transform = "";
    const k = G.keys;
    k.__steer = 0;
    // alla guida gas e freno sono altri dita: si lascia solo lo sterzo
    if (!joy.classList.contains("h")) k.KeyW = k.KeyS = k.KeyA = k.KeyD = k.ShiftLeft = false;
  }
  joy.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    jid = e.pointerId;
    joy.setPointerCapture && joy.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joy.addEventListener("pointermove", (e) => e.pointerId === jid && joyMove(e));
  joy.addEventListener("pointerup", joyEnd);
  joy.addEventListener("pointercancel", joyEnd);
  joy.addEventListener("lostpointercapture", () => jid !== null && joyEnd());

  // ---------- pannello "Altro": i tasti senza oggetto da toccare ----------
  function drawAltro() {
    const J = G.J(),
      inJ = !!(J && J.on),
      rows = [
        [["Cassiere auto", "KeyI"], ["Torcia", "KeyO"], ["Orario", "KeyT"]],
        [["Musica ▶/❚❚", "KeyP"], ["◀ Brano", "BracketLeft"], ["Brano ▶", "BracketRight"]],
        [["◀ Luci", "Comma"], ["Luci ▶", "Period"]],
        inJ ? [["Mappa", "KeyM"], ["Ditta", "F1"], ["Fine piazza", "KeyJ"]] : [],
        [["Aiuto", "KeyH"], ["Nascondi scritte", "KeyL"]],
      ];
    altro.innerHTML = "";
    for (const r of rows) {
      if (!r.length) continue;
      const d = document.createElement("div");
      for (const [l, c] of r) d.appendChild(btn(l, c));
      altro.appendChild(d);
    }
  }
  bAltro.addEventListener("click", drawAltro);

  // ---------- i bottoni giusti per quello che stai facendo ----------
  let sig = "";
  function layout() {
    const J = G.J(),
      inJ = !!(J && J.on),
      ui = G.menuOpen() || G.till.isOpen() || (inJ && J.isOpen()),
      drv = inJ && J.drv,
      piedi = G.mode() === "io",
      asm = G.asm.on,
      tip = (inJ && J.tip && J.tip()) || "",
      conf = /^Invio/.test(tip),
      s = [ui ? (G.till.isOpen() ? "till" : G.menuOpen() ? "menu" : "map") : drv ? "drv" : piedi ? "io" : "cam", asm, conf, drv && J.auto, G.mic()].join();
    if (s === sig) return;
    sig = s;
    if (jid !== null) joyEnd();
    const k = G.keys;
    k.KeyW = k.KeyS = k.KeyA = k.KeyD = k.ShiftLeft = k.KeyQ = false;
    k.__steer = 0;
    right.innerHTML = top.innerHTML = "";
    root.classList.toggle("off", G.menuOpen());
    root.classList.toggle("drv", !!drv);
    joy.style.display = !ui && (drv || piedi) ? "" : "none";
    joy.classList.toggle("h", !!drv);
    if (G.menuOpen()) altro.classList.remove("show");
    if (ui) {
      if (G.till.isOpen()) top.append(btn("Dai i biglietti", "Enter"), btn("Esci dalla cassa", "Escape"));
      else if (!G.menuOpen()) top.append(btn("Chiudi", "Escape"));
      return;
    }
    if (conf) top.append(btn("Conferma: " + tip.replace(/^Invio:\s*/, ""), "Enter"));
    if (drv) {
      top.append(btn("Esci", "KeyF"), btn("Vista", "KeyC"), btn("Aggancia", "KeyH"), btn("Clacson", "KeyK", { hold: false }), btn(J.auto ? "Guida tu" : "Guida da solo", "KeyN"), btn("Mappa", "KeyM"));
      if (J.auto) right.append(btn("Veloce", direct("ShiftLeft"), { cls: "ped" }));
      right.append(btn("Freno / retro", direct("KeyS"), { cls: "ped" }), btn("Gas", direct("KeyW"), { cls: "ped" }));
      return;
    }
    if (piedi) {
      if (asm) top.append(btn("Operai", "KeyN"), btn("Salta fase", "KeyB"));
      right.append(btn("Giù", direct("KeyQ")), btn("Salto", "Space"), btn("Azione", "KeyF", { hold: true }));
    }
  }
  setInterval(layout, 150);

  // ---------- niente hover: la descrizione di una leva resta 2 s dopo averla toccata, poi sparisce ----------
  let offT = 0;
  addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch") return;
    clearTimeout(offT);
    offT = setTimeout(() => G.mouseOff(), 2000);
  });
  return { layout };
}
