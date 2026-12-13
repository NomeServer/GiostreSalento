import * as THREE from "three";
import { buildAudio } from "../engine/audio.js";
import { buildDJ } from "../engine/djscreen.js";
import { clamp } from "../engine/util.js";

/* ===== LA CASSA DELLE GIOSTRE DEI COMPAGNI, VIVA E USABILE =====
   Vale per tutte le giostre (anche le prossime): la cassa e' quella vera della giostra (stesso codice della mia).
   - schermi, dischi, multimetro, prezzo e schermo della console si aggiornano col loro stato (da vicino)
   - la console ha la sua musica (brani di serie, e gli mp3 che ci metti tu), si usa come la mia
   - il quadro si usa: al primo comando toccato la giostra passa A MANO (la guidi tu); quando esci dalla cassa
     dopo un po' torna in automatico e l'operaio riprende i suoi giri
   I comandi che la giostra non ha restano fermi. */
const NOT = new Set(["drawer", "tkDrawer", "pouch", "van"]); // (soldi e biglietti dell'altro: non si toccano)
const AUDIO_IDS = new Set(["play", "cue", "next", "prev", "load", "vol", "bassi", "alti", "dj", "mic"]);
const SILENT = {
  power: false,
  gen: 0,
  people: 0,
  genDist: 999,
  dist: 12,
  indoor: false,
  wp: 0,
  ws: 0,
  run: false,
  whoosh: 0,
  pump: 0,
  load: 0,
  fumo: false,
  thrill: 0,
  pax: 0,
  eng: 0,
};
export function kitCassa(C, K, iso, CD) {
  const B = K.booth,
    ctl = (B && B.ctl) || {},
    objs = [];
  K.controls.forEach((o) => {
    const c = o.userData.ctl;
    if (!c || NOT.has(c.id)) {
      o.userData.ctl = null;
      return;
    }
    o.userData.remote = true;
    o.userData.rb = B;
    o.userData.kit = C;
    objs.push(o);
  });
  C.sitCtl = objs;
  C.ctl = ctl;
  C.man = false; // la guida il giocatore
  C.price = 3;
  let A = null,
    dj = null,
    djT = 0,
    userPause = false,
    awayT = 0;
  const st = () => (CD ? K.ride.state : K.F.st);
  // la musica della giostra (si crea la prima volta che ci si avvicina: il browser la lascia suonare dopo il primo clic)
  C.audio = () => {
    if (!A) {
      A = buildAudio();
      A.init();
      A.vol = 0.5;
      // nel viaggio da solo: le canzoni vere della cartella musica/, a caso
      if (C.libOK && C.libOK() && A.addLib()) {
        A.shuffle = true;
        A.randomLib(false);
      } else A.select(Math.floor(Math.random() * A.tracks.length), false);
      if (B && B.djCanvas) dj = buildDJ(B.djCanvas);
    }
    return A;
  };
  C.dj = () => dj;
  const click = (api, k) => api.click && api.click(k);
  // il giocatore prende il quadro
  function takeOver(api) {
    if (C.man) return;
    C.man = true;
    awayT = 0;
    api.toast && api.toast(`Quadro a mano: ${api.name || "questa giostra"} la guidi tu. Quando esci dalla cassa torna in automatico`, 4.5);
  }
  // comando premuto (tasto sinistro); restituisce "drag" per manopole e cursori
  C.press = (c, h, api) => {
    const S = st();
    if (c.id === "door") {
      B.doorOpen = B.doorOpen ? 0 : 1;
      click(api, 0.6);
      return;
    }
    if (c.id === "sash") {
      B.sashT ^= 1;
      click(api, 0.5);
      return;
    }
    if (c.id === "mm") {
      B.mmMode ^= 1;
      click(api, 2);
      return;
    }
    if (c.id === "extB") {
      B.extT ^= 1;
      click(api, 1);
      return;
    }
    if (c.id === "rack") {
      api.toast && api.toast(S.mains ? "PLC in marcia" : "Rack spento: manca corrente", 2.5);
      return;
    }
    // console: musica della giostra
    if (c.type === "dj") {
      const a = C.audio(),
        q = dj && h && h.uv ? dj.pick(h.uv.x, h.uv.y, a) : null;
      if (q) C.djHit(q, api);
      return;
    }
    if (c.id === "play" || c.id === "cue" || c.id === "next" || c.id === "prev" || c.id === "load") {
      C.djHit({ k: c.id }, api);
      return;
    }
    if (c.type === "pot" || c.type === "fader") {
      if (!AUDIO_IDS.has(c.id)) takeOver(api);
      return "drag";
    }
    if (c.type === "joy") {
      api.toast && api.toast("La levetta serve solo nella guida manuale passo passo: qui usa START e STOP", 3);
      return;
    }
    if (c.type === "lamp") return;
    if (c.type === "screen") {
      click(api, 2.2);
      const fl = c.id === "fl",
        scr = fl ? K.KIT && K.KIT.fl : K.screen,
        q = scr && scr.pick && h && h.uv ? scr.pick(h.uv.x, h.uv.y) : null;
      if (!q) return;
      if (!CD && !fl) return fsTouch(q, api);
      // touch delle luci: programmi Fun-Led, colore fisso, velocita'
      const X = K.fx;
      C.fxMan = true;
      if (q.k === "sw") {
        X.swatch = X.swatch === q.i ? -1 : q.i;
        X.auto = false;
        X.running = true;
      } else if (q.k === "pg") X.select(q.name);
      else if (q.k === "all") X.select("Programma Completo");
      else if (q.k === "start") X.running = !X.running;
      else if (q.k === "spd+") X.speed = Math.min(2.5, X.speed * 1.2);
      else if (q.k === "spd-") X.speed = Math.max(0.25, X.speed / 1.2);
      return;
    }
    if (c.type === "mic") {
      c.on = !c.on;
      click(api, 0.7);
      return;
    }
    takeOver(api);
    if (c.type === "mom") {
      c.t = c.id === "freno" ? 1.2 : c.id === "acc" || c.id === "spSx" || c.id === "spDx" ? 0.6 : 0.25;
      click(api, 1);
      if (!CD) momFS(c, api);
      return;
    }
    if (c.type === "tog" || c.type === "sel" || c.type === "latch") {
      c.on = !c.on;
      click(api, c.type === "tog" ? 1 : 0.7);
      if (!CD && c.id === "apri" && c.on) {
        openFS(api);
        setTimeout(() => (c.on = false), 500);
      }
      if (c.id === "emerg" && !c.on && !CD) S.alarm = S.alarm || "";
    }
  };
  C.setPot = (c, v) => {
    const o = c.v;
    c.v = clamp(v, 0, c.max || 10);
    if (c.type === "pot" && Math.floor(o * 2) !== Math.floor(c.v * 2) && C.api) click(C.api, 1.7);
  };
  C.djHit = (q, api) => {
    const a = C.audio();
    click(api, 2.2);
    if (q.k === "track") {
      a.select(q.i);
      userPause = false;
    } else if (q.k === "play") {
      a.play();
      userPause = !a.playing;
    } else if (q.k === "next") a.next();
    else if (q.k === "prev") a.prev();
    else if (q.k === "cue") a.cue();
    else if (q.k === "load") {
      if (api.pickFiles)
        api.pickFiles((files) => {
          a.addFiles(files);
          userPause = false;
          api.toast && api.toast("♪ " + a.title(), 2.5);
        });
      return;
    }
    api.toast && api.toast("♪ " + a.title() + (a.playing ? "" : " (in pausa)"), 2);
  };
  // Free Style / Kamikaze: bottoni a impulso
  function momFS(c, api) {
    const F = K.F,
      S = F.st;
    if (c.id === "start") {
      if (C.holdStart) return api.toast && api.toast("C’è gente che sale o scende: aspetta che siano tutti seduti o giù", 3);
      if (!F.allClosed()) return api.toast && api.toast("Maniglioni aperti: aspetta che l’operaio li chiuda", 3);
      const r = F.start();
      api.toast && api.toast(r === "ok" ? "START: giro in automatico" : r === "gia" ? "Programma già in corso" : r === "corrente" ? "Consenso operatore (G) o emergenza" : "Il braccio deve essere fermo in basso", 3);
    } else if (c.id === "stop") {
      F.stop();
      api.toast && api.toast("STOP: il programma frena e chiude il giro", 3);
    } else if (c.id === "su" || c.id === "giu") api.toast && api.toast("La pedana la muove il programma", 2);
    else if (c.id === "sgancio") api.toast && api.toast("Lo sgancio delle vetture serve solo in manuale", 2);
    else if ((c.id === "acc" || c.id === "spSx" || c.id === "spDx") && S.step !== undefined && !S.auto && C.holdStart) api.toast && api.toast("C’è gente che sale o scende", 2.5);
  }
  function openFS(api) {
    const F = K.F;
    if (!(Math.abs(F.st.w) < 0.03) || F.st.auto) return api.toast && api.toast("Maniglioni bloccati: giostra in moto", 3);
    F.gond.forEach((q) => {
      q.open = 1;
      q.tight = 0;
    });
    api.toast && api.toast("Maniglioni sganciati", 2);
  }
  function fsTouch(q, api) {
    const S = K.F.st,
      scr = K.screen;
    if (q.k === "reset") {
      if (S.emerg) return api.toast && api.toast("Prima rialza il fungo di emergenza", 2.5);
      S.alarm = "";
      api.toast && api.toast("Allarmi azzerati", 1.8);
    } else if (q.k === "home") scr.page = 0;
    else if (q.k === "alarm") scr.page = 2;
    else if (q.k === "next") scr.page = (scr.page + 1) % 3;
    else if (q.k === "prev") scr.page = (scr.page + 2) % 3;
    else if (q.k === "rot") S.rot = !S.rot;
    else if (q.k === "vett") {
      if (S.auto) return api.toast && api.toast("Non durante il giro", 2);
      K.F.gondRot[q.i] ^= 1;
    } else if (q.k === "man") api.toast && api.toast("Il manuale passo passo si fa solo sulla tua giostra", 2.5);
  }
  // in automatico i comandi seguono quello che fa l'operaio (si vedono giusti); a mano comandano loro la giostra
  C.cassaPre = (dt, open, night) => {
    const S = st(),
      mains = !!(open || night);
    if (!C.man) {
      // l'operaio al quadro: leve e manopole come stanno davvero
      if (CD) {
        set("gen", S.power);
        set("mot", S.motors);
        set("luci", S.luci);
        set("led", S.whites);
        set("palla", mains);
        set("auto", false);
        set("fumo", false);
        set("crociA", !!open);
        set("crociB", !!open);
        set("frenoP", S.brakeP);
        set("frenoS", S.brakeS);
        set("dir", S.dir < 0);
        pot("potP", C.vP || 0);
        pot("potS", C.vS || 0);
        S.palla = mains;
      } else {
        set("gen", S.power);
        set("led", !!(night && open));
        set("dirG", S.dir < 0);
        if (ctl.start) ctl.start.lit = !!S.auto;
      }
      return false;
    }
    // A MANO: il quadro comanda
    for (const c of Object.values(ctl)) if (c.t > 0) c.t = Math.max(0, c.t - dt);
    if (CD) {
      const c = ctl,
        power = mains && on("gen") && !on("emerg");
      Object.assign(S, {
        mains,
        power,
        luci: on("luci"),
        motors: on("mot"),
        whites: on("led"),
        auto: on("auto"),
        palla: on("palla"),
        fumo: on("fumo"),
        hold: !!C.holdStart,
        screenReady: true,
      });
      if (S.liftCmd) {
        S.liftCmd[1] = on("crociA");
        S.liftCmd[0] = on("crociB");
      }
      const plate = (v) => v * (1.709 - 0.048 * v),
        cross = (v) => v * (3.6 - 0.06 * v);
      S.refP = c.potP && c.potP.v >= 0.15 ? plate(c.potP.v) : 0;
      S.refS = c.potS && c.potS.v >= 0.15 ? cross(c.potS.v) : 0;
      S.brakeP = on("frenoP") || on("emerg");
      S.brakeS = on("frenoS") || on("emerg");
      S.dir = on("dir") ? -1 : 1;
      if (C.holdStart && Math.abs(S.wp || 0) < 0.03 && Math.abs(S.ws || 0) < 0.05) S.refP = S.refS = 0;
    } else {
      const F = K.F;
      S.power = mains && on("gen") && !on("emerg");
      S.emerg = on("emerg");
      if (S.emerg && mains && !S.alarm) S.alarm = "EMERGENZA PREMUTA";
      S.whites = on("led");
      if (ctl.velG) {
        F.giV = ctl.velG.v < 0.15 ? 0 : 0.22 + (ctl.velG.v / 12) * 1.5;
        F.giD = on("dirG") ? -1 : 1;
      }
      if (ctl.spSx) {
        // Kamikaze: due bottoni rossi, spinta a sinistra e spinta a destra (niente acceleratore, niente freno)
        const l = (ctl.spSx.t || 0) > 0,
          r = (ctl.spDx.t || 0) > 0;
        let acc = l !== r;
        if (acc && C.holdStart && !S.auto) acc = false;
        S.acc = acc ? 1 : 0;
        if (l !== r) S.dir = l ? -1 : 1;
        S.brake = false;
        if (S.acc && !S.auto && F.allClosed() && S.power) F.run = 1;
        ctl.spSx.lit = mains && acc && l;
        ctl.spDx.lit = mains && acc && r;
      } else if (ctl.acc) {
        // Frysbee (quadro suo): acceleratore e freno a mano
        let acc = (ctl.acc.t || 0) > 0;
        if (acc && C.holdStart && !S.auto) acc = false;
        S.acc = acc ? 1 : 0;
        S.dir = on("dirG") ? -1 : 1;
        S.brake = (ctl.freno && ctl.freno.t > 0) || false;
        if (S.acc && !S.auto && F.allClosed() && S.power) F.run = 1;
        ctl.acc.lit = mains && acc;
        if (ctl.freno) ctl.freno.lit = mains && S.brake;
      }
      if (ctl.start) ctl.start.lit = !!S.auto;
    }
    return true;
  };
  const on = (k) => !!(ctl[k] && ctl[k].on);
  const set = (k, v) => {
    if (ctl[k] && ctl[k].type !== "mom") ctl[k].on = !!v;
  };
  const pot = (k, v) => {
    if (ctl[k]) ctl[k].v = clamp(v, 0, ctl[k].max || 10);
  };
  // dopo la giostra: schermi, console, musica (cam = posizione della camera; inCassa = il giocatore e' dentro)
  C.cassaPost = (dt, open, night, cam, inCassa, api) => {
    C.api = api;
    const S = st(),
      mains = !!(open || night);
    // torna in automatico: fuori dalla cassa da 25 s
    if (C.man) {
      awayT = inCassa ? 0 : awayT + dt;
      if (awayT > 25) {
        C.man = false;
        C.fxMan = false;
        if (!CD) {
          K.F.st.acc = 0;
          K.F.st.brake = false;
        }
      }
    }
    if (!B || !B.group) return;
    B.group.getWorldPosition(wp);
    const d = wp.distanceTo(cam);
    // musica: si sente da vicino (come quella dell'altro giocatore)
    if (d < 110 && (A || open)) {
      const a = C.audio();
      if (open && !a.playing && !userPause && C.st === "mounted") a.play();
      if (!open && a.playing && !C.man) a.play();
      a.vol = (ctl.vol ? ctl.vol.v / 10 : 0.5) * 1.1 * clamp(1 - (d - 15) / 90, 0, 1);
      a.bass = ctl.bassi ? ctl.bassi.v / 10 : 0.5;
      a.treb = ctl.alti ? ctl.alti.v / 10 : 0.5;
      SILENT.mains = mains;
      a.update(dt, SILENT);
    } else if (A && A.playing) {
      A.vol = 0;
      SILENT.mains = false;
      A.update(dt, SILENT);
    }
    if (d > 20) return;
    // da vicino: schermi del quadro, dischi della console, multimetro, prezzo, schermo della console
    try {
      iso(() => {
        if (K.screen && K.screen.update && K.screen.update(dt, CD ? mains : mains, K.fx) && B.screenTex) B.screenTex.needsUpdate = true;
        if (B.screenMat) B.screenMat.color.setScalar(mains ? 1.15 : 0.6);
        B.camPos = cam;
        if (B.drawMeter) B.drawMeter(dt, { ...S, lightLoad: (K.fx && K.fx.load) || 0 });
        if (K.KIT && K.KIT.fl && B.flTex && K.KIT.fl.update(dt, mains, K.fx)) B.flTex.needsUpdate = true;
        if (B.drawPrice && (djT <= 0 || !C._pr)) {
          B.drawPrice(C.price, false);
          C._pr = 1;
        }
        if (B.rackM)
          B.rackM.forEach((m) => {
            m.emissiveIntensity = mains ? 0.22 : 0.01;
          });
      });
    } catch (e) {
      /* (uno schermo che non sa disegnarsi da solo resta com'e') */
    }
    if (A && dj && B.djTex && (djT -= dt) < 0) {
      djT = d < 10 ? 0.05 : 0.3;
      dj.draw(A, mains, !!(ctl.mic && ctl.mic.on));
      B.djTex.needsUpdate = true;
    }
  };
  C.playing = () => !!(A && A.playing);
}
const wp = new THREE.Vector3();
