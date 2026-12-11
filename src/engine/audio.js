import { clamp, lerp, rng } from "./util.js";

// Tutto l'audio e' sintetizzato: musica originale, motori, pompa, freni, urla.
export function buildAudio() {
  const A = {
    ready: false,
    playing: false,
    level: 0,
    beat: 0,
    track: 0,
    vol: 0.5,
    bass: 0.5,
    treb: 0.5,
    talk: 0,
    user: [],
    name: "",
    time: 0,
  };
  let ctx,
    master,
    musBus,
    duck,
    musFilt,
    sfx,
    an,
    data,
    rev,
    nodes = {},
    noiseBuf,
    pink;
  let next = 0,
    step = 0;
  let el = null,
    elSrc = null,
    idxUser = 0;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const TRACKS = [
    {
      n: "Notte al Luna Park",
      bpm: 142,
      root: 45,
      ch: [0, -4, 3, -2],
      lead: [0, 7, 12, 7, 15, 12, 10, 7, 0, 7, 12, 14, 15, 14, 12, 10],
      bass: "off",
      sw: "saw",
    },
    {
      n: "Giro Finale",
      bpm: 150,
      root: 43,
      ch: [0, 3, -2, 5],
      lead: [12, 12, 0, 15, 14, 0, 12, 10, 12, 12, 0, 17, 15, 14, 12, 7],
      bass: "roll",
      sw: "square",
    },
    {
      n: "Piatto e Croci",
      bpm: 136,
      root: 40,
      ch: [0, 0, -4, -2],
      lead: [0, 3, 7, 10, 12, 10, 7, 3, 0, 3, 7, 12, 15, 12, 10, 7],
      bass: "off",
      sw: "saw",
    },
    {
      n: "Mani in Alto",
      bpm: 160,
      root: 47,
      ch: [0, -2, -4, 3],
      lead: [7, 0, 7, 10, 0, 10, 12, 0, 12, 15, 14, 12, 10, 12, 7, 3],
      bass: "roll",
      sw: "square",
    },
  ];
  A.tracks = TRACKS;
  A.init = () => {
    if (A.ready) {
      ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    A.ready = true;
    // musica di serie: le canzoni della cartella musica/ (a caso, una dopo l'altra), senza partire da sole
    setTimeout(() => {
      if (A.libDefault && !A.libDone) {
        A.libDone = 1;
        A.shuffle = true;
        A.randomLib(false);
      }
    }, 0);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    pink = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    {
      const p = pink.getChannelData(0);
      let b = 0;
      for (let i = 0; i < p.length; i++) {
        b = 0.985 * b + 0.12 * (Math.random() * 2 - 1);
        p[i] = b;
      }
    }
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c);
      for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2) * (i < 900 ? 0 : 1);
    }
    rev = ctx.createConvolver();
    rev.buffer = ir;
    const rg = ctx.createGain();
    rg.gain.value = 0.22;
    rev.connect(rg);
    rg.connect(master);
    musBus = ctx.createGain();
    musBus.gain.value = 0.6;
    musFilt = ctx.createBiquadFilter();
    musFilt.type = "lowpass";
    musFilt.frequency.value = 16000;
    musFilt.Q.value = 0.3;
    const bassB = ctx.createBiquadFilter();
    bassB.type = "lowshelf";
    bassB.frequency.value = 110;
    bassB.gain.value = 5;
    musBus.connect(bassB);
    const hiB = ctx.createBiquadFilter();
    hiB.type = "highshelf";
    hiB.frequency.value = 4200;
    A._lo = bassB;
    A._hi = hiB;
    bassB.connect(hiB);
    hiB.connect(musFilt);
    musFilt.connect(master);
    musFilt.connect(rev);
    an = ctx.createAnalyser();
    an.fftSize = 1024;
    A.wave = new Uint8Array(512);
    an.smoothingTimeConstant = 0.55;
    musBus.connect(an);
    data = new Uint8Array(an.frequencyBinCount);
    duck = ctx.createGain();
    duck.connect(musBus);
    sfx = ctx.createGain();
    sfx.gain.value = 1;
    sfx.connect(master);
    sfx.connect(rev);
    const loop = (buf, type, f, q = 0.7) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(fl);
      fl.connect(g);
      g.connect(sfx);
      s.start();
      return { fl, g };
    };
    const osc = (type, f, lp) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = lp;
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(fl);
      fl.connect(g);
      g.connect(sfx);
      o.start();
      return { o, fl, g };
    };
    nodes = {
      m1: osc("sawtooth", 40, 320),
      m2: osc("triangle", 300, 2200),
      s1: osc("sawtooth", 70, 420),
      s2: osc("sine", 800, 5000),
      rum: loop(pink, "lowpass", 140),
      whoosh: loop(noiseBuf, "bandpass", 500, 0.8),
      pump: osc("square", 98, 420),
      pumpN: loop(noiseBuf, "bandpass", 1400, 1.2),
      gen: osc("sawtooth", 50, 160),
      genN: loop(pink, "lowpass", 260),
      crowd: loop(pink, "bandpass", 620, 0.9),
      smoke: loop(noiseBuf, "highpass", 3200),
      eng: osc("sawtooth", 34, 230),
      engN: loop(pink, "lowpass", 190),
    };
    ctx.onstatechange = () => {};
  };
  const env = (g, t, a, p, d) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p, t + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t + a + d);
  };
  const kick = (t, v = 1) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.setValueAtTime(175, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.085);
    env(g, t, 0.002, v * 0.95, 0.26);
    o.connect(g);
    g.connect(musBus);
    o.start(t);
    o.stop(t + 0.34);
    duck.gain.cancelScheduledValues(t);
    duck.gain.setValueAtTime(0.22, t);
    duck.gain.linearRampToValueAtTime(1, t + 0.2);
  };
  const noise = (t, f, type, v, d, q = 1) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ctx.createGain();
    env(g, t, 0.001, v, d);
    s.connect(fl);
    fl.connect(g);
    g.connect(musBus);
    s.start(t, Math.random());
    s.stop(t + d + 0.05);
  };
  const synth = (t, m, dur, v, type, cut, det = [0], out = duck) => {
    const fl = ctx.createBiquadFilter();
    fl.type = "lowpass";
    fl.Q.value = 3;
    fl.frequency.setValueAtTime(cut, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.3), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v / det.length, t + 0.006);
    g.gain.setValueAtTime(v / det.length, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    det.forEach((c) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = mtof(m);
      o.detune.value = c;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
    fl.connect(g);
    g.connect(out);
  };
  function seq(t, s) {
    const T = TRACKS[A.track],
      bar = Math.floor(s / 16),
      q = s % 16,
      sec = Math.floor(bar / 8) % 6; // 0 intro 1 build 2 drop 3 break 4 drop 5 drop
    const root = T.root + T.ch[bar % 4],
      beatOn = sec !== 3,
      full = sec === 2 || sec >= 4,
      d16 = 60 / T.bpm / 4;
    if (beatOn && q % 4 === 0 && !(sec === 1 && bar % 8 === 7 && q >= 8)) {
      kick(t, 1);
      A._beat = t;
    }
    if (sec === 1 && bar % 8 === 7) noise(t, 1800, "bandpass", 0.18 + q * 0.014, 0.06);
    if (beatOn && q % 8 === 4) {
      noise(t, 1500, "bandpass", 0.5, 0.16, 0.8);
      noise(t, 4200, "highpass", 0.16, 0.1);
    }
    if ((beatOn || (sec === 3 && bar % 8 > 3)) && q % 4 === 2) noise(t, 8000, "highpass", 0.22, 0.07);
    if (full && q % 2 === 1) noise(t, 9500, "highpass", 0.06, 0.03);
    if (beatOn) {
      if (T.bass === "off" ? q % 4 === 2 : q % 4 !== 0)
        synth(
          t,
          root - 12 + (T.bass === "roll" && q % 4 === 3 ? 12 : 0),
          d16 * (T.bass === "off" ? 1.8 : 0.95),
          0.55,
          "sawtooth",
          700,
          [0, 7],
        );
    }
    if (sec >= 1) {
      const n = T.lead[(q + (bar & 1) * 0) % 16];
      const gate = sec === 1 ? q % 2 === 0 : true;
      if ((gate && n !== 0) || q === 0)
        synth(
          t,
          T.root + 24 + n + (bar % 4 === 3 && q > 11 ? 2 : 0),
          d16 * 0.9,
          full ? 0.34 : 0.2,
          T.sw === "saw" ? "sawtooth" : "square",
          full ? 4200 : 900 + (bar % 8) * 350,
          [-14, -5, 5, 14],
        );
    }
    if (q === 0 && (sec === 3 || full))
      for (const c of [0, 3, 7, 12])
        synth(
          t,
          root + 12 + c,
          d16 * 15,
          sec === 3 ? 0.16 : 0.07,
          "sawtooth",
          sec === 3 ? 1400 + (bar % 8) * 300 : 2400,
          [-9, 9],
        );
    if (bar % 8 === 0 && q === 0) noise(t, 5000, "highpass", 0.3, 1.4);
    if (bar % 8 === 7 && q === 0 && (sec === 1 || sec === 3)) {
      const s1 = ctx.createBufferSource();
      s1.buffer = noiseBuf;
      s1.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 2;
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(7000, t + d16 * 16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.02, t);
      g.gain.linearRampToValueAtTime(0.3, t + d16 * 16);
      g.gain.linearRampToValueAtTime(0, t + d16 * 16 + 0.02);
      s1.connect(f);
      f.connect(g);
      g.connect(musBus);
      s1.start(t);
      s1.stop(t + d16 * 16 + 0.05);
    }
  }
  // elenco unico: brani del gioco + MP3 caricati
  A.horn = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const f of [185, 233]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        l = ctx.createBiquadFilter();
      o.type = "sawtooth";
      o.frequency.value = f;
      l.type = "lowpass";
      l.frequency.value = 1500;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.04);
      g.gain.setValueAtTime(0.16, t + 0.7);
      g.gain.linearRampToValueAtTime(0, t + 0.85);
      o.connect(l);
      l.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.9);
    }
  };
  A.count = () => TRACKS.length + A.user.length;
  A.cur = 0;
  A.names = () => [...TRACKS.map((t) => t.n), ...A.user.map((u) => u.n)];
  const isUser = () => A.cur >= TRACKS.length;
  function setUser() {
    if (!el) {
      el = new Audio();
      elSrc = ctx.createMediaElementSource(el);
      elSrc.connect(musBus);
      el.onended = () => (A.shuffle ? A.randomLib(true) : A.next());
      el.onplaying = () => A.onPlaying && A.onPlaying();
    }
    el.src = A.user[A.cur - TRACKS.length].url;
  }
  // iOS (e i browser in genere) fanno partire un file solo dentro un tocco vero: se rifiuta, lo si dice (bottone play visibile)
  function elPlay() {
    const p = el.play();
    if (p && p.catch)
      p.catch((e) => {
        if (e && e.name === "NotAllowedError") {
          A.playing = false;
          A.onBlocked && A.onBlocked();
        }
      });
  }
  A.select = (i, go = true) => {
    A.init();
    if (!A.ready) return;
    A.cur = (i + A.count()) % A.count();
    A.time = 0;
    if (el) el.pause();
    if (isUser()) {
      setUser();
      if (go) A.playing = true;
      if (A.playing) elPlay();
    } else {
      A.track = A.cur;
      step = A.playing ? 16 * 8 : 0;
      if (go) A.playing = true;
      next = ctx.currentTime + 0.06;
    }
  };
  A.play = () => {
    A.init();
    if (!A.ready) return;
    A.playing = !A.playing;
    if (isUser()) {
      if (!el || !el.src) setUser();
      A.playing ? elPlay() : el.pause();
    } else next = ctx.currentTime + 0.08;
  };
  A.next = () => A.select(A.cur + 1, A.playing);
  A.prev = () => A.select(A.cur - 1, A.playing);
  A.cue = () => {
    A.time = 0;
    if (isUser()) {
      if (el) el.currentTime = 0;
    } else {
      step = 0;
      next = ctx ? ctx.currentTime + 0.05 : 0;
    }
  };
  // i miei brani (mybrani.js): restano su questo dispositivo, mai mandati a nessuno
  A.addMine = (id, n, url) => {
    const i = A.user.findIndex((u) => u.id === "my:" + id);
    if (i >= 0) {
      URL.revokeObjectURL(A.user[i].url);
      Object.assign(A.user[i], { n, url });
      return TRACKS.length + i;
    }
    A.user.push({ n, url, id: "my:" + id, mine: 1 });
    return A.count() - 1;
  };
  A.mineN = () => A.user.filter((u) => u.mine).length;
  A.elState = () => (el ? { paused: el.paused, t: el.currentTime, err: el.error && el.error.code } : null); // per le prove
  A.removeMine = (id) => {
    const i = A.user.findIndex((u) => u.id === "my:" + id);
    if (i < 0) return;
    const k = TRACKS.length + i;
    if (A.cur === k) {
      if (el) {
        el.pause();
        el.removeAttribute("src");
      }
      A.playing = false;
      A.cur = A.track = 0;
    } else if (A.cur > k) A.cur--;
    URL.revokeObjectURL(A.user[i].url);
    A.user.splice(i, 1);
  };
  // brani per indirizzo: le canzoni di musica/ (id "lib:"), uguali per chi ha la stessa cartella
  A.addRemote = (id, n, url) => {
    const i = A.user.findIndex((u) => u.id === id);
    if (i >= 0) return TRACKS.length + i;
    A.user.push({ n, url, id });
    return A.count() - 1;
  };
  // le canzoni del viaggio (cartella musica/ del gioco, elenco in musica/elenco.js -> window.MUSICA)
  A.addLib = () => {
    if (A.libN !== undefined) return A.libN;
    const L = (typeof window !== "undefined" && window.MUSICA) || [];
    for (const f of L) A.addRemote("lib:" + f, f.replace(/\.[^.]+$/, ""), "musica/" + encodeURIComponent(f));
    return (A.libN = L.length);
  };
  A.shuffle = false; // a fine canzone: un'altra a caso
  A.randomLib = (go = true) => {
    const n = A.user.length;
    if (!n) return false;
    let i = Math.floor(Math.random() * n);
    if (n > 1 && TRACKS.length + i === A.cur) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n;
    A.select(TRACKS.length + i, go);
    return true;
  };
  A.idxOf = (id) => {
    const i = A.user.findIndex((u) => u.id === id);
    return i < 0 ? -1 : TRACKS.length + i;
  };
  A.curUser = () => (isUser() ? A.user[A.cur - TRACKS.length] : null);
  A.seek = (t) => {
    if (isUser() && el) el.currentTime = t;
  };
  A.title = () => A.names()[A.cur];
  A.pos = () => (isUser() && el && el.duration ? [el.currentTime, el.duration] : [A.time % 210, 210]);
  A.click = (k = 1) => {
    if (!A.ready) return;
    const t = ctx.currentTime,
      s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 2600 * k;
    f.Q.value = 2.5;
    const g = ctx.createGain();
    env(g, t, 0.001, 0.35, 0.035);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t, Math.random());
    s.stop(t + 0.08);
  };
  A.clunk = () => {
    if (!A.ready) return;
    const t = ctx.currentTime;
    for (const [f, d, v] of [
      [130, 0.25, 0.5],
      [420, 0.08, 0.3],
    ]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.4, t + d);
      env(g, t, 0.002, v, d);
      o.connect(g);
      g.connect(sfx);
      o.start(t);
      o.stop(t + d + 0.1);
    }
  };
  A.step = (k = 1, metal = false) => {
    if (!A.ready) return;
    const t = ctx.currentTime;
    if (!A.nb) {
      const n = Math.floor(ctx.sampleRate * 0.12),
        b = ctx.createBuffer(1, n, ctx.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      A.nb = b;
    }
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = A.nb;
    s.playbackRate.value = 0.85 + Math.random() * 0.3;
    f.type = metal ? "bandpass" : "lowpass";
    f.frequency.value = metal ? 1400 + Math.random() * 500 : 520;
    f.Q.value = metal ? 2.2 : 0.7;
    env(g, t, 0.002, (metal ? 0.22 : 0.16) * k, metal ? 0.09 : 0.07);
    s.connect(f);
    f.connect(g);
    g.connect(sfx);
    s.start(t);
    s.stop(t + 0.14);
    if (metal) {
      const o = ctx.createOscillator(),
        g2 = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(300 + Math.random() * 80, t);
      o.frequency.exponentialRampToValueAtTime(170, t + 0.07);
      env(g2, t, 0.001, 0.05 * k, 0.07);
      o.connect(g2);
      g2.connect(sfx);
      o.start(t);
      o.stop(t + 0.1);
    }
  };
  A.snap = (k = 1) => {
    if (!A.ready) return;
    const t = ctx.currentTime;
    for (const [f, d, v, dl] of [
      [2100, 0.03, 0.5, 0],
      [950, 0.05, 0.45, 0.045],
      [240, 0.12, 0.35, 0.05],
    ]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t + dl);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dl + d);
      env(g, t + dl, 0.001, v * k, d);
      o.connect(g);
      g.connect(sfx);
      o.start(t + dl);
      o.stop(t + dl + d + 0.05);
    }
  };
  A.cash = () => {
    if (!A.ready) return;
    const t = ctx.currentTime;
    [
      [2600, 0],
      [3300, 0.07],
      [2900, 0.12],
      [3600, 0.16],
    ].forEach(([f, dl]) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      env(g, t + dl, 0.001, 0.09, 0.22);
      o.connect(g);
      g.connect(master);
      o.start(t + dl);
      o.stop(t + dl + 0.3);
    });
  };
  A.crank = () => {
    if (!A.ready) return;
    const t = ctx.currentTime;
    for (let k = 0; k < 9; k++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(70 + (k & 1) * 22, t + k * 0.2);
      env(g, t + k * 0.2, 0.02, 0.16, 0.16);
      o.connect(g);
      g.connect(sfx);
      o.start(t + k * 0.2);
      o.stop(t + k * 0.2 + 0.22);
    }
  };
  A.scream = () => {
    if (!A.ready) return;
    const t = ctx.currentTime,
      n = (1 + Math.random() * 3) | 0;
    for (let k = 0; k < n; k++) {
      const t0 = t + Math.random() * 0.4,
        dur = 0.7 + Math.random() * 1.1,
        f0 = 420 + Math.random() * 420,
        o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f0 * 0.8, t0);
      o.frequency.linearRampToValueAtTime(f0 * (1.15 + Math.random() * 0.3), t0 + 0.18);
      o.frequency.linearRampToValueAtTime(f0 * 0.85, t0 + dur);
      const vb = ctx.createOscillator(),
        vg = ctx.createGain();
      vb.frequency.value = 6 + Math.random() * 3;
      vg.gain.value = 14;
      vb.connect(vg);
      vg.connect(o.frequency);
      const mix = ctx.createGain();
      env(mix, t0, 0.07, 0.085, dur);
      for (const [f, q, v] of [
        [850, 7, 1],
        [1250, 8, 0.7],
        [2900, 9, 0.45],
      ]) {
        const b = ctx.createBiquadFilter();
        b.type = "bandpass";
        b.frequency.value = f * (1 + (Math.random() - 0.5) * 0.15);
        b.Q.value = q;
        const bg = ctx.createGain();
        bg.gain.value = v;
        o.connect(b);
        b.connect(bg);
        bg.connect(mix);
      }
      const pn = ctx.createStereoPanner();
      pn.pan.value = Math.random() * 1.6 - 0.8;
      mix.connect(pn);
      pn.connect(sfx);
      o.start(t0);
      vb.start(t0);
      o.stop(t0 + dur + 0.1);
      vb.stop(t0 + dur + 0.1);
    }
  };
  let scT = 2;
  // microfono nelle casse: quello che dici al microfono (frasi preimpostate o no) esce dalle casse della giostra,
  // con il suono da impianto (niente bassi, medi in avanti, un po' di saturazione ed eco della piazza)
  let micSrc = null,
    micG = null;
  A.mic = (stream) => {
    if (!A.ready) return;
    if (micSrc) {
      micSrc.disconnect();
      micSrc = null;
    }
    A._micS = stream || null;
    if (!stream) return;
    micSrc = ctx.createMediaStreamSource(stream);
    if (!micG) {
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 220;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 5200;
      const pk = ctx.createBiquadFilter();
      pk.type = "peaking";
      pk.frequency.value = 2200;
      pk.gain.value = 6;
      const sh = ctx.createWaveShaper(),
        c = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 1023) * 2 - 1;
        c[i] = Math.tanh(x * 2.2) / Math.tanh(2.2);
      }
      sh.curve = c;
      micG = ctx.createGain();
      micG.gain.value = 0;
      hp.connect(pk);
      pk.connect(lp);
      lp.connect(sh);
      sh.connect(micG);
      micG.connect(master);
      micG.connect(rev);
      A._micIn = hp;
    }
    micSrc.connect(A._micIn);
  };
  A.update = (dt, S) => {
    if (!A.ready) return;
    const t = ctx.currentTime,
      set = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k);
    if (micG) {
      // si sente solo mentre parli (la voce apre il "cancello") e solo con la corrente alle casse
      const att = clamp(1 - (S.dist - 12) / 45, 0.12, 1);
      set(micG.gain, A._micS && S.mains ? 2.2 * Math.pow(A.vol, 0.8) * att * clamp(A.talk * 1.4) : 0, 0.03);
    }
    if (A.playing && !isUser() && S.mains) {
      const d16 = 60 / TRACKS[A.track].bpm / 4;
      if (next < t - 0.5) next = t + 0.05;
      while (next < t + 0.14) {
        seq(next, step);
        next += d16;
        step++;
      }
    }
    const att = clamp(1 - (S.dist - 12) / 45, 0.12, 1);
    set(musBus.gain, S.mains ? Math.pow(A.vol, 1.4) * 1.15 * att * (1 - A.talk * 0.62) : 0, 0.1);
    set(A._lo.gain, (A.bass - 0.5) * 26 + 4);
    set(A._hi.gain, (A.treb - 0.5) * 24);
    if (el) {
      if (!S.mains && !el.paused) el.pause();
      else if (S.mains && A.playing && isUser() && el.paused && el.src) el.play().catch(() => {});
    }
    set(musFilt.frequency, S.indoor ? 5200 : 15000, 0.15);
    an.getByteFrequencyData(data);
    an.getByteTimeDomainData(A.wave);
    let lo = 0;
    for (let i = 1; i < 6; i++) lo += data[i];
    lo /= 5 * 255;
    A.level = lerp(A.level, A.playing ? lo : 0, 0.3);
    A._avg = lerp(A._avg || 0, lo, 0.03);
    if (A.playing && lo > A._avg * 1.22 + 0.02) A.beat = 1;
    A.beat = Math.max(0, A.beat - dt * 5);
    A.time += A.playing ? dt : 0;
    const wp = Math.abs(S.wp),
      ws = Math.abs(S.ws),
      near = clamp(1.2 - S.dist / 40, 0.1, 1);
    set(nodes.m1.g.gain, wp > 0.01 ? (0.05 + wp * 0.045) * near : 0);
    set(nodes.m1.o.frequency, 22 + wp * 62);
    set(nodes.m1.fl.frequency, 160 + wp * 260);
    set(nodes.m2.g.gain, wp > 0.02 && S.run ? (0.006 + wp * 0.008) * near : 0);
    set(nodes.m2.o.frequency, 140 + wp * 520);
    set(nodes.s1.g.gain, ws > 0.02 ? (0.02 + ws * 0.016) * near : 0);
    set(nodes.s1.o.frequency, 34 + ws * 50);
    set(nodes.s2.g.gain, ws > 0.02 && S.run ? (0.003 + ws * 0.0022) * near : 0);
    set(nodes.s2.o.frequency, 260 + ws * 420);
    set(nodes.rum.g.gain, clamp(wp * 0.5 + ws * 0.12) * 0.9 * near);
    set(nodes.whoosh.g.gain, S.whoosh * 0.1);
    set(nodes.whoosh.fl.frequency, 380 + S.whoosh * 900);
    if (!S.mains) S.pump = 0;
    set(nodes.pump.g.gain, S.pump * 0.035 * near);
    set(nodes.pump.o.frequency, 92 + S.pump * 12);
    set(nodes.pumpN.g.gain, S.pump * 0.035 * near);
    const gn = S.gen * clamp(1.25 - S.genDist / 22, 0.12, 1.1),
      gk = S.gen > 0 ? 0.3 : 0.12;
    set(nodes.gen.g.gain, 0.06 * gn, gk);
    set(nodes.genN.g.gain, 0.26 * gn * (1 + S.load * 0.006), gk);
    set(nodes.gen.o.frequency, 49.5 - S.load * 0.01);
    set(nodes.crowd.g.gain, S.gen > 0 && S.people > 0 ? (S.indoor ? 0.05 : 0.12) * Math.min(1, S.people / 24) : 0, 0.5);
    set(nodes.smoke.g.gain, S.fumo ? 0.03 * near : 0);
    {
      const e = S.eng || 0;
      set(nodes.eng.g.gain, e > 0 ? 0.05 + e * 0.05 : 0, 0.15);
      set(nodes.eng.o.frequency, 27 + e * 26, 0.12);
      set(nodes.engN.g.gain, e > 0 ? 0.12 + e * 0.12 : 0, 0.15);
    }
    scT -= dt;
    if (scT < 0) {
      scT = lerp(6, 0.9, clamp(S.thrill)) * (0.6 + Math.random());
      if (S.pax > 1 && S.thrill > 0.18) A.scream();
    }
  };
  return A;
}
