// I miei brani: mp3 e m4a scelti dal giocatore col selettore di file (menu -> Musica), conservati nel browser (IndexedDB).
//
// MAI CARICARLI DA NESSUNA PARTE. Sono tracce commerciali, ed e' il motivo per cui musica/ e' fuori dal repo:
// questi file non vanno su GitHub, ne' su un server, ne' all'altro giocatore in multiplayer (multi.js non manda
// piu' file audio: l'altro vede al massimo il titolo). Restano sul dispositivo di chi li ha scelti.
//
// Convivono con la cartella musica/ (elenco.js, percorso del PC): la console suona l'unione delle due fonti.
// Elenco (titoli, dimensioni) in localStorage, file in IndexedDB: se il browser svuota i file (iOS lo fa quando
// manca spazio, o dopo 7 giorni senza visite se il gioco non e' sulla schermata Home) il brano resta in elenco
// segnato "da ricaricare"; si riprende scegliendo di nuovo lo stesso file.

const DB = "cds_brani",
  ST = "file",
  IDX = "cds_brani";
export const TETTO = 500 * 1024 * 1024, // spazio massimo di tutti i brani insieme
  MAXF = 40 * 1024 * 1024; // un brano solo
const MB = (b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + " MB";

function apri() {
  return new Promise((ok, ko) => {
    if (!window.indexedDB) return ko(new Error("IndexedDB assente"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
function tx(db, modo, fn) {
  return new Promise((ok, ko) => {
    const t = db.transaction(ST, modo),
      s = t.objectStore(ST);
    let out;
    const r = fn(s);
    if (r) r.onsuccess = () => (out = r.result);
    t.oncomplete = () => ok(out);
    t.onerror = t.onabort = () => ko(t.error || new Error("transazione"));
  });
}

// titolo e artista dai tag ID3v2.3/2.4 (TIT2, TPE1); se mancano, dal nome del file ("Artista - Titolo.mp3")
async function id3(f) {
  try {
    const h = new Uint8Array(await f.slice(0, 10).arrayBuffer());
    if (h[0] !== 73 || h[1] !== 68 || h[2] !== 51 || h[3] < 3 || h[5] & 0xc0) return {};
    const v = h[3],
      n = (h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9],
      b = new Uint8Array(await f.slice(10, 10 + Math.min(n, 1 << 20)).arrayBuffer()),
      o = {};
    for (let i = 0; i + 10 < b.length && b[i]; ) {
      const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]),
        s = v === 4 ? (b[i + 4] << 21) | (b[i + 5] << 14) | (b[i + 6] << 7) | b[i + 7] : ((b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7]) >>> 0;
      if (id === "TIT2" || id === "TPE1") {
        const e = b[i + 10];
        let d = b.subarray(i + 11, i + 10 + s),
          enc = e === 3 ? "utf-8" : e === 2 ? "utf-16be" : e === 1 ? "utf-16le" : "latin1";
        if (e === 1 && d[0] === 0xfe) (enc = "utf-16be"), (d = d.subarray(2));
        else if (e === 1 && d[0] === 0xff) d = d.subarray(2);
        o[id] = new TextDecoder(enc).decode(d).replace(/\0/g, " ").trim();
      }
      i += 10 + s;
    }
    return { n: o.TIT2 || "", a: o.TPE1 || "" };
  } catch (e) {
    return {};
  }
}
function dalNome(f) {
  const base = f.name.replace(/\.[^.]+$/, "").trim(),
    m = base.match(/^(.+?)\s+[-–]\s+(.+)$/);
  return m ? { a: m[1], n: m[2] } : { a: "", n: base };
}

// formati: solo mp3 e m4a, e solo se questo browser li sa suonare
const FMT = { mp3: ["audio/mpeg", "MP3"], m4a: ["audio/mp4", "M4A"] };
function formato(f) {
  const ext = (f.name.match(/\.([^.]+)$/) || [, ""])[1].toLowerCase();
  if (!FMT[ext]) return { no: ext ? "il formato ." + ext + " non è supportato (solo mp3 e m4a)" : "non ha estensione (solo mp3 e m4a)" };
  const [mime, nome] = FMT[ext];
  if (!new Audio().canPlayType(mime)) return { no: "questo browser non sa suonare i file " + nome };
  return { mime };
}

export function buildBrani({ audio, toast, $, cambia = () => {} }) {
  let db = null,
    L = []; // [{id, n, a, size, type, miss}]
  const salvaIdx = () => {
    try {
      localStorage.setItem(IDX, JSON.stringify(L.map(({ id, n, a, size, type }) => ({ id, n, a, size, type }))));
    } catch (e) {}
  };
  const usato = () => L.reduce((s, b) => s + (b.miss ? 0 : b.size), 0);
  const etichetta = (b) => (b.a ? b.a + " – " : "") + b.n;
  let persiste = null;

  // all'avvio: elenco + file rimasti. Un elenco senza file = "da ricaricare"; file senza elenco = rimessi in elenco
  async function carica() {
    try {
      L = JSON.parse(localStorage.getItem(IDX) || "[]");
    } catch (e) {
      L = [];
    }
    let recs = [];
    try {
      db = await apri();
      recs = (await tx(db, "readonly", (s) => s.getAll())) || [];
    } catch (e) {
      db = null;
    }
    const per = new Map(recs.map((r) => [r.id, r]));
    for (const r of recs) if (!L.some((b) => b.id === r.id)) L.push({ id: r.id, n: r.n, a: r.a, size: r.size, type: r.type });
    for (const b of L) {
      const r = per.get(b.id);
      b.miss = !r || !r.blob;
      if (!b.miss) audio.addMine(b.id, etichetta(b), URL.createObjectURL(r.blob));
    }
    salvaIdx();
    if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((p) => ((persiste = p), disegna()));
    disegna();
    return L.filter((b) => !b.miss).length;
  }

  // file scelti col selettore (o trascinati sul PC): letti in locale e salvati qui, nient'altro
  async function aggiungi(files) {
    audio.init(); // tocco vero: sblocca l'audio su iOS
    const scarti = [],
      presi = [];
    if (!db)
      try {
        db = await apri();
      } catch (e) {
        db = null;
      }
    if (navigator.storage && navigator.storage.persist && !persiste)
      navigator.storage.persist().then((p) => ((persiste = p), disegna()), () => {});
    for (const f of files) {
      const fm = formato(f);
      if (fm.no) {
        scarti.push(f.name + ": " + fm.no);
        continue;
      }
      if (f.size > MAXF) {
        scarti.push(f.name + ": " + MB(f.size) + ", oltre il massimo di " + MB(MAXF) + " per brano");
        continue;
      }
      const id = f.name + ":" + f.size,
        vecchio = L.find((b) => b.id === id);
      if (vecchio && !vecchio.miss) {
        scarti.push(f.name + ": c'è già");
        continue;
      }
      if (usato() + f.size > TETTO) {
        scarti.push(f.name + ": spazio dei brani pieno (" + MB(usato()) + " di " + MB(TETTO) + "), cancellane qualcuno");
        continue;
      }
      const t = await id3(f),
        nm = dalNome(f),
        b = vecchio || { id, size: f.size, type: fm.mime };
      b.n = t.n || nm.n;
      b.a = t.a || nm.a;
      // titolo dei tag che ripete l'artista ("Artista - Titolo"): resta solo il titolo
      if (b.a && b.n.toLowerCase().startsWith(b.a.toLowerCase())) b.n = b.n.slice(b.a.length).replace(/^\s*[-–:]\s*/, "") || b.n;
      b.miss = false;
      if (db)
        try {
          await tx(db, "readwrite", (s) => s.put({ id, n: b.n, a: b.a, size: b.size, type: b.type, blob: f }));
        } catch (e) {
          // spazio del browser finito: il brano suona per questa visita ma non resta
          scarti.push(f.name + ": il browser non ha più spazio, suona solo finché non ricarichi la pagina");
        }
      if (!vecchio) L.push(b);
      presi.push(audio.addMine(id, etichetta(b), URL.createObjectURL(f)));
    }
    salvaIdx();
    if (scarti.length) mostraScarti(scarti);
    disegna();
    // prova a farlo partire; su iOS di solito no (dopo le letture non si e' piu' dentro il tocco): allora compare ▶ Musica
    if (presi.length) audio.select(presi[0], true);
    const no = scarti.length ? scarti.length + " non aggiunt" + (scarti.length > 1 ? "i" : "o") + ", il motivo è nel menu (Musica)" : "";
    if (presi.length) toast("♪ " + presi.length + (presi.length > 1 ? " brani aggiunti" : " brano aggiunto") + (no ? " · " + no : ": " + audio.title()), no ? 7 : 4);
    else if (no) toast(no, 7);
    return presi.length;
  }

  async function togli(id) {
    const i = L.findIndex((b) => b.id === id);
    if (i < 0) return;
    L.splice(i, 1);
    audio.removeMine(id);
    if (db)
      try {
        await tx(db, "readwrite", (s) => s.delete(id));
      } catch (e) {}
    salvaIdx();
    disegna();
  }
  async function togliTutti() {
    for (const b of L) audio.removeMine(b.id);
    L = [];
    if (db)
      try {
        await tx(db, "readwrite", (s) => s.clear());
      } catch (e) {}
    salvaIdx();
    disegna();
  }

  /* ---------- schermata nel menu ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function mostraScarti(s) {
    const el = $("#mbscarti");
    if (!el) return;
    el.innerHTML = "<b>Non aggiunti:</b><br>" + s.map(esc).join("<br>");
    el.hidden = false;
    $("#brani").hidden = false;
  }
  async function disegna() {
    cambia();
    const n = L.filter((b) => !b.miss).length,
      m = L.length - n,
      u = usato();
    const bt = $("#mblist");
    if (bt) bt.textContent = "I miei brani (" + n + (m ? " + " + m + " da ricaricare" : "") + " · " + MB(u) + ")";
    const box = $("#brani");
    if (!box || box.hidden) return;
    $("#mbbar").style.width = Math.min(100, (u / TETTO) * 100) + "%";
    let est = "";
    if (navigator.storage && navigator.storage.estimate)
      try {
        const e = await navigator.storage.estimate();
        est = " · il browser per questo sito: " + MB(e.usage || 0) + " usati" + (e.quota ? ", " + MB(e.quota) + " concessi" : "");
      } catch (e) {}
    $("#mbspazio").textContent =
      "Brani: " + MB(u) + " di " + MB(TETTO) + " (tetto del gioco, max " + MB(MAXF) + " a brano)" + est +
      (persiste === true ? " · salvataggio permanente: sì" : persiste === false ? " · salvataggio permanente: no, il browser può svuotarlo" : "") +
      (db ? "" : " · IndexedDB non disponibile: i brani durano solo questa visita");
    $("#mbol").innerHTML = L.length
      ? L.map(
          (b) =>
            '<li data-id="' + esc(b.id) + '"' + (b.miss ? ' class="miss"' : "") + "><span>" + esc(etichetta(b)) + "</span><small>" +
            MB(b.size) + (b.miss ? " · da ricaricare: sceglilo di nuovo con Aggiungi musica" : "") +
            '</small><button class="mbx" title="Cancella">×</button></li>',
        ).join("")
      : "<li><small>Nessun brano tuo. Aggiungi musica: mp3 o m4a dal dispositivo.</small></li>";
  }
  function ui() {
    const inp = $("#mfile");
    inp.onchange = async () => {
      const f = [...inp.files];
      inp.value = "";
      if (f.length) await aggiungi(f);
    };
    $("#mblist").onclick = () => {
      $("#brani").hidden = !$("#brani").hidden;
      $("#mbscarti").hidden = true;
      disegna();
    };
    $("#mbol").onclick = (e) => {
      const x = e.target.closest(".mbx");
      if (x) togli(x.parentElement.dataset.id);
    };
    $("#mball").onclick = () => {
      if (L.length && confirm("Cancellare tutti i " + L.length + " brani da questo dispositivo?")) togliTutti();
    };
  }
  ui();
  return { carica, aggiungi, togli, togliTutti, lista: () => L, usato, disegna };
}
