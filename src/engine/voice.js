import { features, resample, KWS, Segmenter } from "./kws.js";
// Microfono dell'operatore. La voce NON viene mandata agli altoparlanti (niente eco): abbassa la musica e, se riconosciuta, comanda gente e operaio.
export const PHRASES = [
  { k: "chiudi", t: "Vai, chiudi!" },
  { k: "inizia", t: "Dai ragazzi, si inizia!" },
  { k: "altri", t: "Ci sono altri giri!" },
  { k: "ultimi", t: "Gli ultimi giri!" },
  { k: "apri", t: "Apri!" },
  { k: "mani", t: "Mani al cielo!" },
  { k: "promo", t: "Promozione, 2 euro!" },
];
const NUM = {
  un: 1,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
  sette: 7,
  otto: 8,
  nove: 9,
  dieci: 10,
  quindici: 15,
  venti: 20,
};
// «promozione X euro» -> prezzo
export function promoPrice(text) {
  const t = text.toLowerCase().replace(/€/g, " euro "),
    m = t.match(/(\d+)(?:[.,](\d{1,2}))?/);
  let v = null;
  if (m) v = +m[1] + (m[2] ? +(m[2] + "0").slice(0, 2) / 100 : 0);
  else
    for (const w of norm(t).split(" "))
      if (NUM[w]) {
        v = NUM[w];
        break;
      }
  if (v !== null && !(m && m[2]) && /\be (mezzo|cinquanta)\b/.test(norm(t))) v += 0.5;
  if (v === null && /(cinquanta|50) cent/.test(norm(t))) v = 0.5;
  else if (/cent/.test(t) && m && +m[1] >= 50 && !/euro/.test(t)) v = +m[1] / 100;
  return v === null ? null : Math.max(0.5, Math.min(20, Math.round(v * 2) / 2));
}
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ");
export function parse(text) {
  const s = norm(text);
  if (/promozion|offerta/.test(s))
    return /\b(fine|finit|stop|basta|chius)\w*/.test(s) ? "finepromo" : promoPrice(text) !== null ? "promo" : null;
  if (/\b(chiud|chiuse|chiudi|chiudiamo)\w*/.test(s)) return "chiudi";
  if (/\bapr(i|ite|iamo|ire)\b/.test(s)) return "apri";
  if (/ultim\w* gir|ultim\w* corsa/.test(s)) return "ultimi";
  if (/altr\w* gir|un altro giro|ancora gir/.test(s)) return "altri";
  if (/si inizia|iniziamo|si comincia|cominciamo|si parte|salite|avvicinat|venite|forza ragazzi|dai ragazzi/.test(s))
    return "inizia";
  if (/mani|cielo|siete pronti|gridat|urlat|veloc/.test(s)) return "mani";
  return null;
}
export function buildVoice(on, saved, keep) {
  const K = new KWS(saved);
  let proc = null,
    teach = null;
  const V = { on: false, level: 0, talk: 0, status: "", heard: "", rec: null, stream: null };
  let ac,
    an,
    buf,
    last = "",
    lastT = 0;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const say = (text, final) => {
    if (teach) return;
    V.heard = text;
    let c = parse(text);
    if (c === "promo" && !final && !/euro|€|cent/i.test(text)) c = null;
    const now = performance.now();
    if (c && (c !== last || now - lastT > 3500)) {
      last = c;
      lastT = now;
      on.command(c, text);
    }
    if (final) on.heard && on.heard(text);
  };
  function startRec() {
    if (!SR) {
      V.status = "riconoscimento vocale non disponibile: usa le frasi (numeri 1-8 o tocco)";
      return;
    }
    try {
      const r = (V.rec = new SR());
      r.lang = "it-IT";
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 3;
      r.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const R = e.results[i];
          let t = R[0].transcript;
          for (let k = 0; k < R.length; k++)
            if (parse(R[k].transcript)) {
              t = R[k].transcript;
              break;
            }
          say(t, R.isFinal);
        }
      };
      r.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return;
        // senza internet: niente messaggio, si continua con le frasi insegnate e con i numeri 1-8
        if (e.error === "network") {
          V.dead = true;
          V.status = "ti ascolto";
          return;
        }
        V.status =
          e.error === "network"
            ? "riconoscimento online non disponibile: insegna le frasi con Maiusc+1…8, oppure premi 1–8"
            : e.error === "not-allowed" || e.error === "service-not-allowed"
              ? "permesso microfono negato: usa le frasi (numeri 1-8 o tocco)"
              : "voce: " + e.error;
        V.dead = true;
        on.status && on.status(V.status);
      };
      r.onend = () => {
        if (V.on && V.rec === r && !V.dead)
          setTimeout(() => {
            if (V.on)
              try {
                r.start();
              } catch {}
          }, 250);
      };
      r.start();
      V.status = "ti ascolto";
    } catch (e) {
      V.status = "voce non disponibile: usa le frasi (numeri 1-8 o tocco)";
    }
  }
  const seg = new Segmenter((x) => {
    const Fx = features(x);
    if (!Fx) return;
    if (teach) {
      K.teach(teach.k, Fx);
      V.heard = `imparata: ${teach.t} (${K.count(teach.k)}/3)`;
      teach = null;
      keep(K.save());
      return;
    }
    const m = K.any() && K.match(Fx);
    if (m && m.ok) {
      const p = PHRASES.find((q) => q.k === m.k);
      V.heard = p.t;
      V.talk = 1;
      say(p.t, true);
    }
  });
  V.teach = (i) => {
    if (!V.on) return;
    teach = PHRASES[i];
    V.heard = "Di’ adesso: " + PHRASES[i].t;
  };
  V.known = (k) => K.count(k);
  V.set = async (v) => {
    if (V.on === v) return;
    V.on = v;
    V.heard = "";
    V.dead = false;
    if (!v) {
      if (V.rec) {
        const r = V.rec;
        V.rec = null;
        try {
          r.abort();
        } catch {}
      }
      if (proc) {
        proc.onaudioprocess = null;
        proc.disconnect();
        proc = null;
      }
      teach = null;
      if (V.stream) {
        V.stream.getTracks().forEach((t) => t.stop());
        V.stream = null;
      }
      V.level = V.talk = 0;
      return;
    }
    startRec();
    try {
      V.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!V.on) {
        V.stream.getTracks().forEach((t) => t.stop());
        V.stream = null;
        return;
      }
      ac = ac || new AudioContext();
      if (ac.state === "suspended") ac.resume(); // iPad: l'audio nato dopo un'attesa parte sospeso
      const s = ac.createMediaStreamSource(V.stream);
      an = ac.createAnalyser();
      an.fftSize = 512;
      buf = new Uint8Array(512);
      s.connect(an);
      proc = ac.createScriptProcessor(2048, 1, 1);
      const mute = ac.createGain();
      mute.gain.value = 0;
      s.connect(proc);
      proc.connect(mute);
      mute.connect(ac.destination);
      proc.onaudioprocess = (e) => {
        if (!V.on) return;
        const r = resample(new Float32Array(e.inputBuffer.getChannelData(0)), ac.sampleRate);
        seg.push(r);
        if (V.onPCM && V.talk > 0.3) V.onPCM(r);
      };
    } catch (e) {
      if (!V.rec || V.dead) V.status = "microfono non disponibile: usa le frasi (numeri 1-8 o tocco)";
    }
  };
  V.phrase = (i) => {
    const p = PHRASES[i];
    if (!p || !V.on) return;
    V.heard = p.t;
    V.talk = 1;
    V.hold = 1.2;
    last = "";
    on.command(p.k, p.t);
  };
  V.update = (dt) => {
    let l = 0;
    if (V.stream && an) {
      an.getByteTimeDomainData(buf);
      for (const b of buf) l = Math.max(l, Math.abs(b - 128) / 128);
    }
    V.level += (l - V.level) * 0.3;
    V.hold = Math.max(0, (V.hold || 0) - dt);
    const t = V.on && (V.level > 0.06 || V.hold > 0) ? 1 : 0;
    V.talk += (t - V.talk) * (1 - Math.exp(-dt * (t ? 14 : 2.2)));
  };
  return V;
}
