// Giostre Salento Simulatore: server per giocare in due.
// npm run dev  ->  il gioco su http://localhost:8080 e la "stanza" per l'amico (WebSocket /ws).
// In VS Code: scheda PORTE -> inoltra la porta 8080 -> visibilita' Pubblica -> manda il link all'amico.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 8080;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css",
};
// si servono solo i file del gioco
// rides/<giostra>.js = i pacchetti delle giostre (il motore carica solo quello che serve)
// viaggio/... = la cartella esterna ..\Viaggio (codice del viaggio e mappe), se c'e': vedi viaggio.config.locale.js
const VIAGGIO = path.resolve(DIR, "..", "Viaggio");
const OK = (rel) => rel === "index.html" || rel === "game.js" || rel === "viaggio.config.js" || rel === "multi.config.js" || rel === "viaggio.config.locale.js" || rel === "LEGGIMI.txt" || /^rides\/[a-z0-9_]+\.js$/.test(rel) || /^(audio|img|musica)\//.test(rel) || rel === "viaggio/viaggio.js" || /^viaggio\/dati\//.test(rel);

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
  if (rel.includes("..") || !OK(rel)) {
    res.writeHead(404);
    return res.end("non trovato");
  }
  // questo server ha la stanza: la configurazione multigiocatore la dichiara lui (il file pubblicato dice "da soli")
  if (rel === "multi.config.js") {
    res.writeHead(200, { "Content-Type": TYPES[".js"], "Cache-Control": "no-cache" });
    return res.end('// SCRITTO DA server.mjs: qui ci sono la stanza e il WebSocket /ws\nwindow.MULTI = { server: "auto" };\n');
  }
  const f = rel.startsWith("viaggio/") ? path.join(VIAGGIO, rel.slice(8)) : path.join(DIR, rel);
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) {
      res.writeHead(404);
      return res.end("non trovato");
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": rel.startsWith("viaggio/dati/") ? "max-age=86400" : "no-cache",
    });
    fs.createReadStream(f).pipe(res);
  });
});

/* ---------- la stanza: un host, gli ospiti entrano solo se l'host accetta ---------- */
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 96 << 20 });
let host = null,
  nid = 1;
const guests = new Map(),
  okNames = new Set();
const send = (ws, o) => {
  if (ws && ws.readyState === 1) ws.send(typeof o === "string" ? o : JSON.stringify(o));
};
const toGuests = (o, but) => {
  const s = JSON.stringify(o);
  for (const [, g] of guests) if (g.ok && g.ws !== but) send(g.ws, s);
};
const list = () => [...guests.values()].filter((g) => g.ok).map((g) => ({ id: g.id, name: g.name }));
wss.on("connection", (ws) => {
  let me = null;
  ws.on("message", (buf, isBinary) => {
    // specchio della giostra in binario: dall'host a tutti gli ospiti, da un ospite all'host
    if (isBinary) {
      if (!me) return;
      if (me.host) {
        for (const [, g] of guests) if (g.ok && g.ws.readyState === 1) g.ws.send(buf, { binary: true });
      } else if (me.ok && host && host.readyState === 1) host.send(buf, { binary: true });
      return;
    }
    let m;
    try {
      m = JSON.parse(buf);
    } catch (e) {
      return;
    }
    if (m.t === "host") {
      if (host && host !== ws) send(host, { t: "bye", why: "Un altro host ha preso la stanza" });
      host = ws;
      me = { host: 1 };
      send(ws, { t: "hosting", players: list(), bin: 1 });
      for (const [, g] of guests)
        if (!g.ok) send(ws, { t: "req", id: g.id, name: g.name });
        else send(ws, { t: "joined", id: g.id, name: g.name, players: list() });
      toGuests({ t: "hostback" });
      console.log("Host collegato");
      return;
    }
    if (m.t === "join") {
      const name =
        String(m.name || "")
          .trim()
          .slice(0, 24) || "Ospite";
      me = { id: nid++, name, ws, ok: false };
      guests.set(me.id, me);
      if (!host) return send(ws, { t: "nohost" });
      if (okNames.has(name)) return accept(me.id);
      send(host, { t: "req", id: me.id, name });
      send(ws, { t: "wait" });
      console.log("Richiesta di", name);
      return;
    }
    if (!me) return;
    if (me.host) {
      if (m.t === "accept") return accept(m.id);
      if (m.t === "reject") {
        const g = guests.get(m.id);
        if (g) {
          send(g.ws, { t: "rejected" });
          guests.delete(m.id);
          g.ws.close();
        }
        return;
      }
      if (m.t === "to") {
        const g = guests.get(m.id);
        if (g && g.ok) send(g.ws, m.m);
        return;
      }
      return toGuests(m); // stato del gioco, posizione dell'host
    }
    if (!me.ok) return;
    m.from = me.id;
    m.name = me.name;
    send(host, m);
    if (m.t === "pose") toGuests(m, ws); // gli ospiti si vedono anche fra loro
  });
  ws.on("close", () => {
    if (me && me.host && host === ws) {
      host = null;
      toGuests({ t: "hostleft" });
      console.log("Host uscito");
    } else if (me && me.id) {
      guests.delete(me.id);
      if (me.ok) {
        send(host, { t: "left", id: me.id, name: me.name });
        toGuests({ t: "left", id: me.id, name: me.name });
      }
    }
  });
});
function accept(id) {
  const g = guests.get(id);
  if (!g) return;
  g.ok = true;
  okNames.add(g.name);
  send(g.ws, { t: "accepted", id, bin: 1 });
  send(host, { t: "joined", id, name: g.name, players: list() });
  console.log("Entrato", g.name);
}

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.log(
      `\n  La porta ${PORT} e' gia' occupata: il server e' gia' acceso in un'altra finestra.\n  Chiudi l'altro terminale (o premi Ctrl+C li') e riprova con: npm run dev\n`,
    );
    process.exit(1);
  }
  throw e;
});
wss.on("error", () => {
  /* gestito dal server */
});
server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  Giostre Salento Simulatore - gioco in due`);
  console.log(`  Tu (host): apri http://localhost:${PORT}`);
  console.log(`            nel menu premi «Ospita un amico».`);
  console.log(`  Amico:    VS Code -> scheda PORTE -> porta ${PORT} -> visibilita' Pubblica -> copia il link e mandalo.\n`);
  // iPad (o altro dispositivo) sulla stessa rete di casa: l'indirizzo di questo PC, da solo (?solo), con il viaggio
  const rete = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
  for (const ip of rete) console.log(`  iPad sulla rete di casa: http://${ip}:${PORT}/?solo`);
  if (rete.length) console.log("");
});
