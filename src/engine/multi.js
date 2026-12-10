import * as THREE from "three";
import { store } from "./profile.js";
import { packMirror, unpackMirror, isMirrorPack } from "./netpack.js";

/* ===== GIOCO IN DUE (o piu') =====
   Il server (npm run dev) fa da stanza. L'host ospita: tutto il gioco gira da lui e manda lo stato agli ospiti.
   L'ospite entra col nome, l'host accetta; poi l'ospite segue l'host (menu, montaggio, smontaggio, viaggio),
   cammina per conto suo, vede gli altri e puo' usare i comandi (arrivano all'host). */
const $ = (q) => document.querySelector(q),
  PORT = 8080;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function buildMulti(X) {
  const N = {
    known: new Set(),
    wantOwn: new URLSearchParams(location.search).get("own") === "1",
    guest: false,
    host: false,
    on: false,
    inKey: 0,
    remote: 0,
    peers: new Map(),
    lastFull: null,
    myMode: null,
  };
  // server multigiocatore: lo dice la configurazione (multi.config.js), non il nome del sito.
  //  ""      = si gioca da soli (sito pubblicato, anteprime, domini propri): niente stanza, niente WebSocket
  //  "auto"  = lo stesso indirizzo della pagina (server.mjs lo dichiara da se'); da file: ws://localhost:PORT/ws
  //  "wss://.../ws" = un server preciso
  const SRV = String((window.MULTI && window.MULTI.server) || "").trim();
  const solo = !SRV;
  // con il server: chi lo apre in locale ospita, chi apre il link dell'amico entra come ospite
  // (?solo = da soli anche da un altro dispositivo, es. iPad con AVVIA PER IPAD.bat; ?ospite = forza ospite)
  const local =
    solo ||
    ((/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:" || new URLSearchParams(location.search).has("solo")) &&
      !new URLSearchParams(location.search).has("ospite"));
  const wsURL = () =>
    SRV !== "auto"
      ? SRV
      : location.protocol === "file:"
      ? `ws://localhost:${PORT}/ws`
      : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  let ws = null;
  const send = (o) => {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
  };
  // specchio della giostra in binario (se il server lo sa inoltrare: lo dice lui con bin)
  const sendBin = (b) => {
    if (ws && ws.readyState === 1) ws.send(b);
  };
  const onMsg = (h) => (e) => {
    if (typeof e.data === "string") return h(JSON.parse(e.data));
    if (!(e.data instanceof ArrayBuffer) || !isMirrorPack(e.data)) return;
    const m = unpackMirror(e.data);
    if (!m) return;
    N.rxB = (N.rxB || 0) + e.data.byteLength;
    if (N.host) X.mirrorIn(m);
    else if (N.own) X.mirrorIn(m);
  };

  /* ---------- interfaccia ---------- */
  const css = document.createElement("style");
  css.textContent = `
  #netbox{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:#000c}
  #netbox.show{display:flex} #netbox .in{background:#111214;border:1px solid #2c2d30;padding:24px 28px;width:min(460px,92vw);font-size:16px}
  #netbox h2{margin:0 0 10px;font-size:22px} #netbox input{width:100%;box-sizing:border-box;font-size:18px;padding:10px;margin:10px 0;background:#1c1d20;color:#fff;border:1px solid #3a3b3e}
  #netreq{position:fixed;right:18px;top:18px;z-index:79;display:flex;flex-direction:column;gap:8px}
  #netreq .r{background:#111214;border:1px solid #e0302a;padding:12px 14px;font-size:15px;min-width:260px}
  #netreq .r div{display:flex;gap:8px;margin-top:8px} #netlist{position:fixed;right:18px;bottom:60px;z-index:30;font-size:13px;text-align:right;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none}
  .netrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:-14px 0 24px} .netrow small{opacity:.8;max-width:520px}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "netbox";
  box.innerHTML = '<div class="in"></div>';
  document.body.appendChild(box);
  const req = document.createElement("div");
  req.id = "netreq";
  document.body.appendChild(req);
  const lst = document.createElement("div");
  lst.id = "netlist";
  document.body.appendChild(lst);
  const dlg = (h, on = {}) => {
    box.querySelector(".in").innerHTML = h;
    box.classList.add("show");
    for (const id in on) {
      const b = box.querySelector("#" + id);
      if (b) b.onclick = on[id];
    }
    const i = box.querySelector("input");
    if (i) {
      i.focus();
      i.onkeydown = (e) => {
        e.stopPropagation();
        if (e.code === "Enter" && on.nok) on.nok();
      };
    }
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const shut = () => box.classList.remove("show");
  const names = () => {
    lst.innerHTML = N.on
      ? (N.host ? "🎪 Ospiti: " : "🎪 In partita con: ") +
        ([...N.peers.values()].map((p) => esc(p.name)).join(", ") || "<i>nessuno</i>")
      : "";
  };

  // riga nel menu: solo per chi ospita (il gioco aperto sul suo computer)
  const row = document.createElement("div");
  row.className = "netrow";
  const start = $("#menu .start");
  if (start) start.after(row);
  const rowDraw = (t) => {
    row.innerHTML = N.guest
      ? `<small>Sei ospite: segui la partita dell’host.</small>`
      : `<button id="nethost">${N.host ? "Chiudi la stanza" : "Ospita un amico"}</button><small>${t || (N.host ? "Stanza aperta: manda al tuo amico il link della porta " + PORT + " (VS Code → PORTE, visibilità Pubblica)." : "Gioca in due: prima avvia il server con <b>npm run dev</b> nella cartella del gioco.")}</small>`;
    const b = row.querySelector("#nethost");
    if (b) b.onclick = () => (N.host ? stopHost() : startHost());
  };
  if (local && !solo) rowDraw();
  else row.remove();

  /* ---------- host ---------- */
  function startHost(force) {
    rowDraw("Mi collego al server…");
    try {
      ws = new WebSocket(wsURL());
    } catch (e) {
      return rowDraw("Server non trovato: avvia <b>npm run dev</b>.");
    }
    ws.binaryType = "arraybuffer";
    ws.onopen = () => send({ t: "host" });
    ws.onerror = () => rowDraw("Server non trovato: nella cartella del gioco avvia <b>npm run dev</b> (VS Code, Terminale).");
    ws.onclose = () => {
      if (N.host) X.toast("Stanza chiusa: il server si è fermato", 4);
      N.host = N.on = false;
      N.peers.forEach((p) => drop(p));
      N.peers.clear();
      names();
      rowDraw();
    };
    ws.onmessage = onMsg(onHost);
  }
  function stopHost() {
    N.host = N.on = false;
    if (ws) ws.close();
    ws = null;
    rowDraw();
    names();
  }
  function onHost(m) {
    if (m.t === "hosting") {
      N.host = N.on = true;
      N.bin = !!m.bin;
      rowDraw();
      names();
      X.toast("Stanza aperta: aspetto il tuo amico", 4);
    } else if (m.t === "bye") {
      X.toast(m.why, 4);
      stopHost();
    } else if (m.t === "req") ask(m.id, m.name);
    else if (m.t === "joined") {
      for (const [id, p] of [...N.peers])
        if (id !== m.id && p.name === m.name) {
          drop(p);
          N.peers.delete(id);
          N.known.delete(id);
        }
      N.known.add(m.id);
      peer(m.id, m.name);
      X.toast(`${m.name} è entrato`, 3);
      sendFull();
      sent.clear();
    } else if (m.t === "left") {
      if (N.ownPeer === m.id) N.ownPeer = null;
      N.known.delete(m.id);
      const p = N.peers.get(m.id);
      if (p) {
        drop(p);
        N.peers.delete(m.id);
      }
      names();
      X.toast(`${m.name} è uscito`, 3);
      X.ownLeft(m.id);
    } else if (m.t === "pose") {
      if (N.known.has(m.from)) pose(m.from, m.name, m);
    } else if (m.t === "in") input(m);
  }
  function ask(id, name) {
    const d = document.createElement("div");
    d.className = "r";
    d.innerHTML = `<b>${esc(name)}</b> vuole entrare nella tua partita<div><button class="go">Accetta</button><button>Rifiuta</button></div>`;
    req.appendChild(d);
    if (document.pointerLockElement) document.exitPointerLock();
    const [a, b] = d.querySelectorAll("button");
    a.onclick = () => {
      send({ t: "accept", id });
      d.remove();
    };
    b.onclick = () => {
      send({ t: "reject", id });
      d.remove();
    };
    X.audio && X.audio.click && X.audio.click(1);
  }
  // comandi arrivati dagli ospiti: li esegue l'host come se li avesse fatti lui
  function input(m) {
    N.remote = 1;
    try {
      if (m.k === "ctl") {
        const c = X.ctl[m.id];
        if (c) {
          if (c.type === "pot" || c.type === "fader") X.setPot(m.id, m.v);
          else X.toggle(m.id, !!m.on);
        }
      } else if (m.k === "key") X.cmdKey(m.c);
      else if (/^swap/.test(m.k)) swapIn(m);
      else if (m.k === "press") X.pressId(m.id);
      else if (m.k === "asm") X.asm.netDo && X.asm.netDo(m.id);
      else if (m.k === "scr") X.scrHit(m.hit, m.fl);
      else if (m.k === "dj") X.djHit && X.djHit(m.q);
      else if (m.k === "mp3add")
        X.mp3Add &&
          X.mp3Add(m.n, m.type, URL.createObjectURL(new Blob([Uint8Array.from(atob(m.d), (c) => c.charCodeAt(0))], { type: m.type })));
      else if (m.k === "act") X.act(m.a, m.id, m.b, (N.peers.get(m.from) || {}).name);
      else if (m.k === "own") {
        N.ownPeer = m.from;
        X.ownIn(m.from, m.name, m.ride, m.d);
      } else if (m.k === "mir") X.mirrorIn(m);
      else if (m.k === "mirfull") N.mirFull = 1;
      else if (m.k === "vc") {
        X.voiceIn && X.voiceIn(m.d, m.from);
        send({ t: "vc", d: m.d, from: m.from });
      } else if (m.k === "mp3")
        X.remoteMp3(
          m.id,
          m.n,
          URL.createObjectURL(new Blob([Uint8Array.from(atob(m.d), (c) => c.charCodeAt(0))], { type: m.type })),
        );
    } finally {
      N.remote = 0;
    }
  }

  /* ---------- ospite ---------- */
  function joinUI(msg) {
    const nm = store.getItem("netName") || "";
    dlg(
      `<h2>Entra nella partita</h2><p>${msg || "Scrivi il tuo nome: l’host deve accettarti."}</p><input id="nname" maxlength="24" placeholder="Il tuo nome" value="${esc(nm)}"><div class="act"><button id="nok" class="go">Chiedi di entrare</button></div>`,
      {
        nok: () => {
          const v = box.querySelector("#nname").value.trim();
          if (!v) return;
          store.setItem("netName", v);
          X.audio && X.audio.init && X.audio.init();
          join(v);
        },
      },
    );
  }
  function join(name) {
    N.guest = true;
    N.myName = name;
    try {
      store.setItem("netName", name);
    } catch (e) {
      /* niente */
    }
    dlg(`<h2>Entra nella partita</h2><p>Mi collego…</p>`);
    ws = new WebSocket(wsURL());
    ws.binaryType = "arraybuffer";
    ws.onopen = () => send({ t: "join", name });
    ws.onerror = () => joinUI("Non riesco a collegarmi al server dell’host. Riprova.");
    ws.onclose = () => {
      if (N.on) {
        X.toast("Collegamento perso con l’host", 5);
        joinUI("Collegamento perso. Vuoi rientrare?");
      }
      N.on = false;
      N.peers.forEach((p) => drop(p));
      N.peers.clear();
      names();
    };
    ws.onmessage = onMsg(onGuest);
  }
  function onGuest(m) {
    if (m.t === "wait") dlg(`<h2>Entra nella partita</h2><p>Aspetto che l’host accetti…</p>`);
    else if (m.t === "nohost") {
      ws.onclose = null;
      ws.close();
      const w = +(sessionStorage.getItem("netWaitHost") || 0);
      if (w && w < 40) {
        sessionStorage.setItem("netWaitHost", String(w + 1));
        X.toast("Aspetto che l’host riapra la partita…", 2);
        setTimeout(() => join(N.myName), 2500);
        return;
      }
      sessionStorage.removeItem("netWaitHost");
      joinUI("Nessuna partita aperta: l’host deve premere «Ospita un amico» nel menu.");
    } else if (m.t === "rejected") {
      ws.onclose = null;
      joinUI("L’host non ti ha fatto entrare.");
    } else if (m.t === "accepted") {
      sessionStorage.removeItem("netWaitHost");
      N.on = true;
      N.me = m.id;
      N.bin = !!m.bin;
      shut();
      N.own = N.wantOwn;
      X.toast(
        N.own
          ? `Sei dentro col tuo ${X.RC.name}: segui le piazze dell’host e guida il tuo convoglio`
          : "Sei dentro! Segui l’host",
        5,
      );
      names();
      X.guestUI();
    } else if (m.t === "hostleft") {
      N.hostAway = 1;
      X.toast("L’host sta cambiando giostra o modalità: resto collegato e aspetto…", 6);
    } else if (m.t === "hostback") {
      N.hostAway = 0;
      X.toast("L’host è tornato", 3);
    } else if (m.t === "left") {
      const p = N.peers.get(m.id);
      if (p) {
        drop(p);
        N.peers.delete(m.id);
      }
      names();
    } else if (m.t === "pose") pose(m.from || "host", m.name || "Host", m);
    else if (m.t === "full") {
      N.lastFull = m;
    } else if (m.t === "mir") {
      if (N.own) X.mirrorIn(m);
    } else if (m.t === "mirfull") {
      N.mirFull = 1;
    } else if (m.t === "vc") {
      if (m.from !== N.me) X.voiceIn && X.voiceIn(m.d, m.from);
    } else if (m.t === "cmd") {
      input(m);
    } else if (m.t === "mp3") {
      const b = Uint8Array.from(atob(m.d), (c) => c.charCodeAt(0)),
        url = URL.createObjectURL(new Blob([b], { type: m.type }));
      if (N.own) X.remoteMp3(m.id, m.n, url);
      else {
        X.audio.addRemote(m.id, m.n, url);
        X.toast("♪ " + m.n, 2.5);
      }
    } else if (m.t === "st") guestState(m);
  }
  N.ctl = (id) => {
    if (!N.on || N.inKey || N.applying) return;
    const c = X.ctl[id];
    if (!c) return;
    N.touched[id] = performance.now();
    send({ t: "in", k: "ctl", id, on: !!c.on, v: c.v });
  };
  N.key = (c) => {
    if (N.on) send({ t: "in", k: "key", c });
  };
  N.keyTo = (c) => {
    if (!N.on) return;
    if (N.guest) send({ t: "in", k: "key", c });
    else if (N.ownPeer) send({ t: "to", id: N.ownPeer, m: { t: "cmd", k: "key", c } });
  };
  // scambio di giostra fra host e ospite: uno chiede, l'altro accetta, l'host prepara il viaggio per tutti e due e si riparte
  const toOther = (m) => {
    if (N.guest) send({ t: "in", ...m });
    else if (N.ownPeer) send({ t: "to", id: N.ownPeer, m: { t: "cmd", ...m } });
  };
  N.swapAsk = () => {
    if (!N.on) return;
    toOther({ k: "swapAsk" });
    X.toast("Ho chiesto lo scambio: aspetto la risposta", 4);
  };
  function swapGo() {
    const J = X.J();
    const q = J && J.swapCan && J.swapCan(true);
    if (!q || !q.c) {
      toOther({ k: "swapNo", why: q ? q.why : "Non si può" });
      return X.toast(q ? q.why : "Non si può", 5);
    }
    const before = J.netFull(),
      n = J.swapState(q);
    toOther({ k: "swapGo", ride: X.RC.id, inj: q.mode === "piazza" ? before : null });
    try {
      store.setItem(J.keyFor(q.B), JSON.stringify(n));
    } catch (e) {
      /* pieno */
    }
    X.toast(`Scambio: ora comandi il ${q.c.name}`, 4);
    setTimeout(() => J.switchRide(q.B), 900);
  }
  function swapIn(m) {
    const J = X.J();
    if (m.k === "swapAsk") {
      const other = N.guest ? "L’host" : m.name || "L’ospite";
      dlg(
        `<h2>Scambio di giostra</h2><p>${esc(other)} propone di scambiare le giostre: tu prendi la sua, lui prende la tua. Stesso giorno, stessa piazza.</p><div class="act"><button id="swok" class="go">Accetta</button><button id="swko">Rifiuta</button></div>`,
        {
          swok: () => {
            shut();
            if (N.host) swapGo();
            else toOther({ k: "swapYes" });
          },
          swko: () => {
            shut();
            toOther({ k: "swapNo", why: "ha rifiutato" });
          },
        },
      );
    } else if (m.k === "swapYes") {
      if (N.host) swapGo();
    } else if (m.k === "swapNo") X.toast("Scambio: " + (m.why || "no"), 5);
    else if (m.k === "swapGo" && N.guest) {
      if (m.inj) sessionStorage.setItem("swapInj", JSON.stringify(m.inj));
      sessionStorage.setItem("netWaitHost", "1");
      X.toast("Scambio: si riparte con l’altra giostra…", 4);
      setTimeout(() => reloadAs(m.ride, true), 1500);
    }
  }
  N.press = (id) => {
    if (N.on) send({ t: "in", k: "press", id });
  };
  N.scr = (hit, fl) => {
    if (N.on) send({ t: "in", k: "scr", hit, fl });
  };
  // comandi sulla giostra dell'altro: vanno al proprietario
  N.remotePress = (c) => {
    if (!N.on) return;
    if (N.guest) send({ t: "in", k: "press", id: c.id });
    else if (N.ownPeer) send({ t: "to", id: N.ownPeer, m: { t: "cmd", k: "press", id: c.id } });
    X.toast("Comando inviato alla giostra dell’altro", 1.2);
  };
  // console dell'altro: tocchi dello schermo e mp3 messi da me vanno a lui
  N.djTo = (q) => {
    if (!N.on) return;
    if (N.guest) send({ t: "in", k: "dj", q });
    else if (N.ownPeer) send({ t: "to", id: N.ownPeer, m: { t: "cmd", k: "dj", q } });
  };
  N.mp3To = async (f) => {
    if (!N.on) return;
    const b = new Uint8Array(await f.arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    const m = { k: "mp3add", n: f.name.replace(/\.[^.]+$/, ""), type: f.type || "audio/mpeg", d: btoa(s) };
    if (N.guest) send({ t: "in", ...m });
    else if (N.ownPeer) send({ t: "to", id: N.ownPeer, m: { t: "cmd", ...m } });
  };
  // voce in diretta: pezzi da ~170 ms, 16 bit a 16 kHz
  let vbuf = [],
    vn = 0;
  N.voiceOut = (f) => {
    if (!N.on) return;
    vbuf.push(f);
    vn += f.length;
    if (vn < 2600) return;
    const a = new Int16Array(vn);
    let o = 0;
    for (const q of vbuf) {
      for (let i = 0; i < q.length; i++) a[o++] = Math.max(-32767, Math.min(32767, q[i] * 32767));
    }
    vbuf = [];
    vn = 0;
    const u8 = new Uint8Array(a.buffer);
    let bs = "";
    for (let i = 0; i < u8.length; i += 8192) bs += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    const d = btoa(bs);
    if (N.guest) send({ t: "in", k: "vc", d });
    else send({ t: "vc", d, from: "host" });
  };
  N.askFull = () => {
    if (N.guest) send({ t: "in", k: "mirfull" });
    else send({ t: "mirfull" });
  };
  N.act = (a, id, b) => {
    if (N.on) send({ t: "in", k: "act", a, id, b });
  };
  N.touched = {};
  X.asm.onDone = (id) => {
    if (N.guest && N.on) send({ t: "in", k: "asm", id });
  };

  // l'ospite segue l'host: cambio schermata e copia dello stato
  let busy = false;
  async function guestState(m) {
    if (N.own) return ownState(m);
    N.hostRide = m.ride;
    if (m.mode !== "viaggio") N.asked = false;
    if (m.mode === "viaggio" && !N.asked) {
      N.asked = true;
      if (X.rides().some((r) => r.id !== m.ride)) askOwn(m.ride);
    }
    if (N.choosing) return;
    if (m.ride !== X.RC.id) {
      if (!busy) {
        busy = true;
        X.toast("L’host ha cambiato giostra: la carico…", 4);
        X.switchRide(m.ride);
      }
      return;
    }
    if (busy) return;
    const J = X.J(),
      jk = m.jk || "";
    if (m.mode !== N.myMode || (m.mode === "viaggio" && jk !== N.jk)) {
      if (m.mode === "viaggio" && !N.lastFull) return;
      busy = true;
      try {
        N.jk = jk;
        N.myMode = m.mode;
        await X.follow(m.mode, N.lastFull && N.lastFull.s);
      } finally {
        busy = false;
      }
      return;
    }
    N.applying = 1;
    try {
      const now = performance.now();
      for (const id in m.ctl) {
        if (now - (N.touched[id] || 0) < 1200) continue;
        const c = X.ctl[id],
          q = m.ctl[id];
        if (!c) continue;
        c.on = !!q[0];
        if (q[1] !== null) c.v = q[1];
      }
      if (m.ride0) X.rideSet(m.ride0);
      if (m.G) X.gSet(m.G);
      if (m.asm) X.asm.netApply && X.asm.netApply(m.asm);
      if (m.J && J && J.on && J.netSet) J.netSet(m.J);
    } finally {
      N.applying = 0;
    }
  }

  // ospite: seguire l'host o portare la propria giostra (solo nel viaggio)
  function reloadAs(ride, own) {
    const q = new URLSearchParams(location.search);
    q.set("ride", ride);
    if (own) q.set("own", "1");
    else q.delete("own");
    q.set("nome", N.myName || store.getItem("netName") || "Ospite");
    q.set("ospite", "1");
    location.search = q.toString();
  }
  N.change = () => {
    const hr = N.hostRide;
    if (!hr) return X.toast("Aspetta che l’host scelga cosa fare", 3);
    const others = X.rides().filter((r) => r.id !== hr);
    dlg(
      `<h2>Cambia attrazione</h2><p>L’host ha il ${hr === "crazy" ? "Crazy Dance" : "Free Style"}. Nel viaggio puoi seguirlo o portare un’altra giostra.</p><div class="act"><button id="nseg">Seguo l’host</button>${others.map((r) => `<button id="own_${r.id}" class="go">Porto il mio ${esc(r.name)}</button>`).join("")}<button id="nno">Annulla</button></div>`,
      {
        nseg: () => {
          shut();
          if (N.own || X.RC.id !== hr) reloadAs(hr, false);
        },
        nno: shut,
        ...Object.fromEntries(
          others.map((r) => [
            `own_${r.id}`,
            () => {
              shut();
              if (!(N.own && X.RC.id === r.id)) reloadAs(r.id, true);
            },
          ]),
        ),
      },
    );
  };
  function askOwn(hostRide) {
    N.choosing = true;
    const others = X.rides().filter((r) => r.id !== hostRide);
    dlg(
      `<h2>Viaggio nel Salento</h2><p>L’host parte col suo ${hostRide === "crazy" ? "Crazy Dance" : "Free Style"}. Ti porto al deposito: quale attrazione porti? La piazza e la disposizione le decide l’host.</p><div class="act">${others.map((r) => `<button id="own_${r.id}" class="go">Porto il ${esc(r.name)}</button>`).join("")}<button id="nseg">Salgo sul camion dell’host</button></div>`,
      {
        nseg: () => {
          N.choosing = false;
          shut();
        },
        ...Object.fromEntries(
          others.map((r) => [
            `own_${r.id}`,
            () => {
              shut();
              reloadAs(r.id, true);
            },
          ]),
        ),
      },
    );
  }
  let ownBusy = false;
  function ownState(m) {
    N.hostRide = m.ride;
    if (m.mode !== "viaggio" && m.mode !== "menu" && !N.leaving) {
      N.leaving = 1;
      X.toast("L’host ha lasciato il viaggio: lo segui", 4);
      setTimeout(() => reloadAs(m.ride, false), 1200);
      return;
    }
    if (m.ride === X.RC.id && !N.swapping) {
      const o = X.otherRide(m.ride);
      if (o) {
        N.swapping = 1;
        X.toast(`L’host ha preso il ${X.RC.name}: passi al ${o.name}`, 5);
        setTimeout(() => reloadAs(o.id, true), 1500);
      }
      return;
    }
    if (m.mode !== "viaggio") {
      if (!N.warn) {
        N.warn = 1;
        X.toast("L’host non è nel viaggio: aspetta che ci torni", 4);
      }
      return;
    }
    N.warn = 0;
    const J = X.J();
    if (!J || !J.on) {
      if (!ownBusy) {
        ownBusy = true;
        X.ownStart().finally(() => {
          ownBusy = false;
        });
      }
      return;
    }
    if (J.ownSync) J.ownSync(m.J, N.lastFull && N.lastFull.s, m.jp, m.ride, m.G && m.G.cr);
    misPanel(m.mis);
  }
  // misure dell'host: l'ospite vede la pianta e sposta la sua giostra
  const mp = document.createElement("div");
  mp.id = "netmis";
  mp.style.cssText =
    "position:fixed;left:18px;top:120px;z-index:40;background:#111214e8;border:1px solid #2c2d30;padding:10px 12px;font-size:14px;display:none;color:#fff";
  document.body.appendChild(mp);
  function misPanel(L) {
    if (!L || !N.own) {
      mp.style.display = "none";
      return;
    }
    const myId = "c_" + X.RC.id,
      me = L.find((q) => q[0] === myId);
    if (!me) {
      mp.style.display = "none";
      return;
    }
    if (mp.style.display === "none") {
      mp.style.display = "block";
      mp.innerHTML = `<b>Misure della piazza</b><br><span style="opacity:.75">Piazza e disposizione le decide l’host</span><br><canvas width="240" height="240" style="background:#1d1f22;margin:6px 0"></canvas><p id="nmok"></p>`;
      mp.querySelectorAll("[data-m]").forEach(
        (b) =>
          (b.onclick = () => {
            const [dx, dz, dth] = b.dataset.m.split(",").map(Number);
            send({ t: "in", k: "mis", dx, dz, dth });
          }),
      );
    }
    const cv = mp.querySelector("canvas"),
      g = cv.getContext("2d"),
      c0 = L[0],
      S = 2.6;
    g.clearRect(0, 0, 240, 240);
    for (const q of L) {
      g.save();
      g.translate(120 + (q[2] - c0[2]) * S, 120 + (q[3] - c0[3]) * S);
      g.rotate(q[4]);
      g.fillStyle = q[0] === myId ? (q[5] ? "#c0392b" : "#2ecc71") : q[5] ? "#c0392b88" : "#4a6fa5";
      g.fillRect(-q[6] * S, -q[7] * S, q[6] * 2 * S, q[7] * 2 * S);
      g.restore();
      g.fillStyle = "#fff";
      g.font = "11px Arial";
      g.fillText(q[1].slice(0, 18), 120 + (q[2] - c0[2]) * S - 20, 120 + (q[3] - c0[3]) * S);
    }
    mp.querySelector("#nmok").textContent = "In verde la tua giostra";
  }
  /* ---------- l'host manda lo stato 10 volte al secondo ---------- */
  let tS = 0,
    tP = 0,
    tF = 0;
  const sent = new Set();
  async function sendMp3() {
    const u = X.audio.curUser && X.audio.curUser();
    if (!u || !u.f || sent.has(u.id)) return;
    sent.add(u.id);
    const b = new Uint8Array(await u.f.arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    const mm = { id: u.id, n: u.n, type: u.f.type || "audio/mpeg", d: btoa(s) };
    if (N.guest) send({ t: "in", k: "mp3", ...mm });
    else send({ t: "mp3", ...mm });
  }
  N.resendMp3 = () => {
    sent.clear();
  };
  function sendFull() {
    const J = X.J();
    if (J && J.on && J.netFull) send({ t: "full", s: J.netFull() });
    tF = 5;
  }
  N.update = (dt, time) => {
    if (!N.on) {
      return;
    }
    if ((tP -= dt) < 0) {
      tP = 0.066;
      const p = X.myPose();
      if (p) send({ t: "pose", ...p });
    }
    // specchio della giostra: 20 volte al secondo quando qualcosa si muove o cambia, 2 volte quando e' tutto fermo
    if ((N.tM = (N.tM || 0) - dt) < 0 && ((N.guest && N.own) || (N.host && N.ownPeer))) {
      N.tM = 0.05;
      const o = X.mirrorOut(N.mirFull);
      N.mirIdle = (N.mirIdle || 0) + 0.05;
      const meta = o ? JSON.stringify([o.fxs, o.mu, o.org, o.li]) : "",
        moved = o && (o.full || o.n.length || o.m.length || o.ic.length || o.im.length || meta !== N.mirMeta);
      if (o && (moved || N.mirIdle >= 0.5)) {
        N.mirFull = 0;
        N.mirIdle = 0;
        N.mirMeta = meta;
        N.txN = (N.txN || 0) + 1;
      }
      if (o && N.mirIdle === 0 && N.bin) {
        const b = packMirror(o);
        N.txB = (N.txB || 0) + b.byteLength;
        sendBin(b);
      } else if (o && N.mirIdle === 0) {
        const parts = [];
        for (let i = 0; i < o.n.length || !parts.length; i += 300) parts.push(o.n.slice(i, i + 300));
        parts.forEach((n, i) => {
          const q = {
            ...o,
            n,
            m: i ? [] : o.m,
            ic: i ? [] : o.ic,
            im: i ? [] : o.im,
            li: i ? [] : o.li,
            lx: i ? null : o.lx,
            full: o.full,
          };
          if (N.guest) send({ t: "in", k: "mir", ...q });
          else send({ t: "mir", ...q });
        });
      }
    }
    if (N.guest && N.own && X.audio.curUser && X.audio.curUser()) sendMp3();
    if (N.guest && N.own && (N.tO = (N.tO || 0) - dt) < 0) {
      N.tO = 0.1;
      const d = X.ownState();
      if (d) send({ t: "in", k: "own", ride: X.RC.id, d });
    }
    if (N.host && X.audio.curUser && X.audio.curUser()) sendMp3();
    if (N.host && (tS -= dt) < 0) {
      tS = 0.1;
      const J = X.J(),
        ctl = {};
      for (const id in X.ctl) {
        const c = X.ctl[id];
        ctl[id] = [c.on ? 1 : 0, typeof c.v === "number" ? Math.round(c.v * 1000) / 1000 : null];
      }
      const mode = X.mode(),
        jk = J && J.on && J.netKey ? J.netKey() : "";
      if (jk !== N.hjk) {
        N.hjk = jk;
        sendFull();
      } else if (mode === "viaggio" && (tF -= dt * 10) < 0) sendFull();
      send({
        t: "st",
        ride: X.RC.id,
        mode,
        jk,
        jp: X.myProg(),
        mis: X.misGet(),
        ctl,
        ride0: X.rideGet(),
        G: X.gGet(),
        asm: X.asm.netState ? X.asm.netState() : null,
        J: J && J.on && J.netGet ? J.netGet() : null,
      });
    }
    for (const [, p] of N.peers) movePeer(p, dt);
  };

  /* ---------- gli altri giocatori: omino col nome ---------- */
  function peer(id, name) {
    let p = N.peers.get(id);
    if (!p) {
      p = { id, name, a: null, tag: null, t: null };
      N.peers.set(id, p);
      names();
    }
    return p;
  }
  function tagOf(name) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(10,10,12,.7)";
    g.beginPath();
    g.roundRect(4, 8, 248, 48, 14);
    g.fill();
    g.fillStyle = "#ffd23c";
    g.font = "bold 30px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name.slice(0, 16), 128, 33);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
    s.scale.set(1.1, 0.275, 1);
    s.renderOrder = 9;
    return s;
  }
  function pose(id, name, m) {
    const p = peer(id, name);
    if (m.name && p.name !== m.name) {
      p.name = m.name;
      names();
    }
    const q = X.fromPose(m);
    p.t = q;
    p.hide = !q || m.drv || m.mode !== X.mode();
    if (!p.a && q) {
      p.a = X.crowd().mkExtra({
        who: name,
        x: q.x,
        z: q.z,
        y: q.y,
        ang: q.yaw + Math.PI,
        shirt: 0xf05a18,
        f: 0,
        i: id === "host" ? 3 : +id || 1,
      });
      p.a.mv = 0;
      p.a.isNet = 1;
      X.crowd().net.push(p.a);
      p.tag = tagOf(name);
      X.scene.add(p.tag);
    }
  }
  function movePeer(p, dt) {
    const a = p.a;
    if (!a) return;
    const C = X.crowd();
    if (!C.net.includes(a)) C.net.push(a);
    const t = p.t;
    const vis = !!t && !p.hide;
    if (!vis) {
      a.y = -50;
      p.tag.visible = false;
      return;
    }
    const k = 1 - Math.exp(-dt * 10),
      dx = t.x - a.x,
      dz = t.z - a.z,
      d = Math.hypot(dx, dz);
    if (d > 6) {
      a.x = t.x;
      a.z = t.z;
    } else {
      a.x += dx * k;
      a.z += dz * k;
    }
    a.y = t.y;
    a.mv = d > 0.03 ? Math.min(3.5, d * 6) : a.mv * Math.exp(-dt * 8);
    a.ph = (a.ph || 0) + dt * a.mv * 3.4;
    let da = t.yaw + Math.PI - a.ang;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    a.ang += da * k;
    p.tag.visible = true;
    p.tag.position.set(a.x, a.y + 2.15, a.z);
  }
  function drop(p) {
    const C = X.crowd();
    if (p.a) {
      const i = C.net.indexOf(p.a);
      if (i >= 0) C.net.splice(i, 1);
    }
    if (p.tag) {
      X.scene.remove(p.tag);
      p.tag.material.map.dispose();
      p.tag.material.dispose();
    }
    p.a = p.tag = null;
  }
  N.dropAll = () => {
    N.peers.forEach((p) => {
      if (p.a) {
        p.a = null;
      }
    });
  };

  // chi apre il link dell'amico (non e' il suo computer) entra come ospite
  N.autoJoin = () => {
    if (local) {
      if (sessionStorage.getItem("netRehost")) {
        sessionStorage.removeItem("netRehost");
        setTimeout(() => startHost(true), 500);
      }
      return false;
    }
    const q = new URLSearchParams(location.search).get("nome");
    if (q) join(q);
    else joinUI();
    return true;
  };
  return N;
}
