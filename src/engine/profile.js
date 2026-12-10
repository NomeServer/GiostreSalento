// Profilo del giocatore: l'UNICO posto che sa dove finiscono i dati persistenti.
// Oggi e' localStorage; domani carica/salva parleranno con un server e il resto del gioco non cambia.
// Profilo: { v, id, nome, soldi, progressi: { <sezione>: valore } }
const V = 1,
  PREFIX = "salentoProfilo:",
  BACKUP = "salentoProfilo:backup",
  // vecchie chiavi sparse: si COPIANO nel profilo al primo avvio e si lasciano dove sono (recuperabili)
  OLD = (k) => /^(cds|fsCassa|cdsAsm|cdsAsmLib|fsAsm2|fsAsm2Lib|kzAsm1|frAsm1)$|^giostreSalento/.test(k);

let P = null,
  chiuso = false, // dopo un'importazione: nessuna scrittura finche' la pagina non si ricarica
  slot = "principale";

const token = () => {
  const a = new Uint8Array(16);
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = (Math.random() * 256) | 0));
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
};
const nuovo = () => ({ v: V, id: token(), nome: "", soldi: null, progressi: {} });

function migra() {
  const p = nuovo();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === "netName") p.nome = localStorage.getItem(k) || "";
      else if (OLD(k)) put(p, k, localStorage.getItem(k));
    }
  } catch (e) {}
  return p;
}

export function carica(profilo = slot) {
  slot = profilo;
  let p = null;
  try {
    p = JSON.parse(localStorage.getItem(PREFIX + slot) || "null");
  } catch (e) {}
  if (!p || p.v !== V || !p.id) {
    p = migra();
    P = p;
    salva(p);
  }
  P = p;
  return P;
}

export function salva(profilo = P) {
  if (chiuso) return false;
  P = profilo;
  try {
    localStorage.setItem(PREFIX + slot, JSON.stringify(P));
    return true;
  } catch (e) {
    return false; // pieno o bloccato: il gioco continua
  }
}

const prof = () => P || carica();

// i valori si tengono come JSON vero dentro il profilo; i testi non-JSON come { $s }
function put(p, k, s) {
  let v;
  try {
    v = JSON.parse(s);
    if (typeof v === "string") throw 0;
  } catch (e) {
    v = { $s: String(s) };
  }
  const prev = p.progressi[k],
    soldi0 = p.soldi;
  p.progressi[k] = v;
  // i soldi stanno nel salvataggio del viaggio: il profilo ne tiene l'ultimo valore
  if (/^giostreSalento/.test(k) && v && typeof v.money === "number") p.soldi = v.money;
  // conta subito: soldi cambiati, sezione nuova, cambio di scena (montaggio <-> smontaggio, stato del viaggio)
  return (
    p.soldi !== soldi0 ||
    prev === undefined ||
    (v && prev && (v.mode !== prev.mode || v.stato !== prev.stato))
  );
}

/* ---------- scritture accorpate ----------
   Le scritture di routine aspettano ~1 s e diventano una sola; quelle che contano partono subito (salvaOra). */
const ATTESA = 1000;
let timer = 0,
  sporco = false;
function segna() {
  sporco = true;
  if (!timer) timer = setTimeout(salvaOra, ATTESA);
}
export function salvaOra() {
  if (timer) clearTimeout(timer);
  timer = 0;
  if (!sporco || !P) return;
  sporco = false;
  salva(P);
}
if (typeof addEventListener === "function") {
  addEventListener("pagehide", salvaOra);
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && salvaOra());
}

// facciata con la stessa forma di localStorage, per i punti del gioco che salvano a chiave
export const store = {
  getItem(k) {
    const p = prof();
    if (k === "netName") return p.nome || null;
    const v = p.progressi[k];
    if (v === undefined) return null;
    return v && v.$s !== undefined ? v.$s : JSON.stringify(v);
  },
  setItem(k, s) {
    const p = prof();
    let ora = false;
    if (k === "netName") (ora = p.nome !== String(s)), (p.nome = String(s));
    else ora = put(p, k, s);
    segna();
    if (ora) salvaOra();
  },
  removeItem(k) {
    const p = prof();
    if (k === "netName") p.nome = "";
    else delete p.progressi[k];
    segna();
    salvaOra();
  },
  keys: () => Object.keys(prof().progressi),
};

// registro di debug: non e' progresso, non va nel profilo
export function diario(log) {
  try {
    localStorage.setItem("cds_log", JSON.stringify(log));
  } catch (e) {}
}

/* ---------- esporta / importa ---------- */
const b64 = (s) => btoa(unescape(encodeURIComponent(s))),
  unb64 = (s) => decodeURIComponent(escape(atob(s)));

export const codice = () => b64(JSON.stringify(prof()));

export function scaricaFile(p = prof(), nome) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: "application/json" }));
  a.download = nome || `salento-profilo-${(p.nome || "giocatore").replace(/[^\w-]+/g, "_")}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
}

// testo -> profilo, oppure { err } con il motivo chiaro
export function leggi(testo) {
  let p = null;
  const t = String(testo || "").trim();
  try {
    p = JSON.parse(t.startsWith("{") ? t : unb64(t.replace(/\s+/g, "")));
  } catch (e) {
    return { err: "Non è un profilo: il codice o il file non si leggono." };
  }
  if (!p || typeof p !== "object" || !p.progressi) return { err: "Non è un profilo di Giostre Salento." };
  if (p.v !== V) return { err: `Profilo di versione ${p.v ?? "sconosciuta"}: questo gioco legge solo la versione ${V}. Non lo importo.` };
  if (!p.id) return { err: "Profilo senza identità: non lo importo." };
  return { p };
}

// confronto da mostrare prima della conferma
export const riassunto = (p) => ({ id: p.id, nome: p.nome || "(senza nome)", soldi: p.soldi });

// importa SOLO dopo la conferma: prima salva il profilo corrente come backup a parte
export function importa(p) {
  try {
    localStorage.setItem(BACKUP, JSON.stringify(prof()));
  } catch (e) {
    return false;
  }
  if (!salva(p)) return false;
  chiuso = true;
  return true;
}
export const attuale = () => prof();

// evento che conta (cambio di fase del montaggio): scrive appena finisce il codice in corso, con quello che ha salvato
export const salvaPresto = () => queueMicrotask(() => sporco && salvaOra());
