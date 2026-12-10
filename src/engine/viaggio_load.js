// Viaggio a richiesta: il viaggio vive FUORI dal progetto pubblicabile (cartella Viaggio\, repository a parte).
// Dall'origine configurata (viaggio.config.js, o viaggio.config.locale.js in locale) arrivano sia il codice
// (origine + "viaggio.js") sia le mappe (origine + "dati/"). Senza origine, o se non risponde, il viaggio non e'
// disponibile e lo dice; il resto del gioco non ne sa niente.
const ATTESA = 20000;
const locale = () => location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

// origine dei dati: quella configurata; ?viaggio=URL solo in locale o se e' nella lista bianca
export function origineDati() {
  const C = window.VIAGGIO || {},
    base = C.origine || "";
  const q = new URLSearchParams(location.search).get("viaggio");
  if (!q) return base;
  let u;
  try {
    u = new URL(q, location.href);
  } catch (e) {
    console.warn("[viaggio] ?viaggio= non valido, uso", base);
    return base;
  }
  const ok = locale() || (Array.isArray(C.consentite) && C.consentite.includes(u.origin));
  if (!ok) {
    console.warn("[viaggio] ?viaggio=" + u.origin + " non e' nella lista bianca: uso", base);
    return base;
  }
  return u.href.endsWith("/") ? u.href : u.href + "/";
}

function script(src, ms) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    const t = setTimeout(() => {
      s.remove();
      rej(new Error("nessuna risposta da " + src));
    }, ms);
    s.src = src;
    s.onload = () => (clearTimeout(t), s.remove(), res());
    s.onerror = () => (clearTimeout(t), s.remove(), rej(new Error("non trovo " + src)));
    document.head.appendChild(s);
  });
}

let pronto = null;
export function caricaViaggio(L = () => {}) {
  if (window.GS && window.GS.viaggio) return Promise.resolve(window.GS.viaggio);
  if (pronto) return pronto;
  pronto = (async () => {
    const base = origineDati();
    if (!base) throw new Error("nessuna origine configurata");
    window.GS.viaggioDati = base + "dati/";
    L("Carico il viaggio…");
    await script(base + "viaggio.js", ATTESA);
    if (window.GS.viaggioErr) throw new Error(window.GS.viaggioErr);
    if (!window.GS.viaggio) throw new Error("il pacchetto del viaggio non si e' registrato");
    // le mappe rispondono? (piccolo file d'indice; il resto si carica strada facendo)
    L("Controllo le mappe…");
    await window.GS.viaggio.prova();
    return window.GS.viaggio;
  })();
  pronto.catch(() => (pronto = null)); // si puo' riprovare
  return pronto;
}

// controllo anticipato (dal menu): una volta, in background. Esito: null = in corso, "" = ok, testo = motivo.
let esito = null, controllo = null;
export function controllaViaggio(fatto = () => {}) {
  if (!controllo)
    controllo = caricaViaggio().then(
      () => (esito = ""),
      (e) => (esito = e.message || String(e))
    );
  if (esito === null) controllo.then(() => fatto(esito));
  return esito;
}
// dopo un nuovo tentativo dal bottone, il controllo si rifa'
export function rifaiControllo() {
  controllo = null;
  esito = null;
}
