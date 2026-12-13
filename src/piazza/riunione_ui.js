/* ===== LA RIUNIONE DEI GIOSTRAI NELLA PIAZZA (di mattina, prima del montaggio) =====
   Come nel viaggio (Viaggio/src/mapui.js, "riunione dei giostrai"): la pianta del lunapark vista dall'alto, coi
   QUADRATINI delle giostre (impronte FP di rides.js, le stesse della piantina del viaggio). Tutte si trascinano, anche
   la mia (che pero' non si gira: il suo montaggio e' costruito col pubblico verso +z; spostarla sposta il raccordo della
   corsia dei camion); quelle dei compagni si girano anche (Q/E o i bottoni). "Proponi un'altra sistemazione"
   rifa' la proposta attorno alla mia. Gli altri accettano sempre; rossa = non ci sta (altre giostre, spazio della fila davanti alla mia,
   cantiere/folla misurati della mia, corsia dei camion, fuori dai muri). "Tutti d'accordo: si monta" chiude la riunione.
   Le regole sono quelle di riunione.js e piazzale.js: qui solo il disegno e i comandi.
   Tutto in coordinate del TERRENO (piazzale.js LOTTO0, centro 0): items e lotto qui sono quelli del terreno.
   apriRiunione(o) -> Promise: gli items accettati (coordinate del terreno), oppure null se si annulla. */
import { fits, DISTANZE } from "./riunione.js";
import { spazio, disponi, corsiaRett, corsiaPer } from "./piazzale.js";
import { SAY } from "./company.js";

const pick = (a) => a[(Math.random() * a.length) | 0];

export function apriRiunione({ myId, myName, items, nomi, chi, lotto, FP }) {
  return new Promise((fine) => {
    const M = { items: items.map((o) => ({ ...o })), i: 1, chat: [] };
    const mia = () => M.items[0];
    let sp = null,
      spAt = "";
    const corsia = () => corsiaPer(0, mia());
    const spz = () => {
      const k = mia().x + "," + mia().z;
      if (k !== spAt) {
        sp = spazio(myId, lotto, mia(), corsia());
        sp.lista = M.items;
        sp.tutti = true;
        spAt = k;
      }
      return sp;
    };
    const D = DISTANZE.davanti;
    // ---- pannello ----
    const box = document.createElement("div");
    box.id = "riunione";
    box.innerHTML = `<style>
#riunione{position:fixed;inset:0;z-index:60;background:#0d1014ee;display:flex;gap:14px;padding:14px;box-sizing:border-box;font:14px system-ui,sans-serif;color:#e8e8e8}
#riunione canvas{flex:1;min-width:0;background:#2b2d30;border-radius:8px;touch-action:none;cursor:grab}
#riunione .lato{width:330px;display:flex;flex-direction:column;gap:8px}
#riunione h2{margin:0;font-size:19px}
#riunione .dim{color:#9aa}
#riunione .act{display:flex;flex-wrap:wrap;gap:6px}
#riunione button{background:#2a3038;color:#eee;border:1px solid #445;border-radius:6px;padding:7px 10px;font:inherit;cursor:pointer}
#riunione button.on{border-color:#f2a320;background:#3a3222}
#riunione button.go{background:#1f7a3a;border-color:#2c9c4d;font-weight:600}
#riunione button:disabled{opacity:.45;cursor:default}
#riunione .bad{color:#ff7a6a}
#riunione #chat{flex:1;overflow:auto;background:#151a20;border-radius:6px;padding:6px 9px;min-height:80px}
#riunione #chat p{margin:4px 0}
</style><canvas></canvas><div class="lato"><h2>Riunione dei giostrai</h2><p class="dim">È mattina: ci si mette d’accordo sui posti, poi si monta. Trascina una giostra dove la vuoi, anche la tua; Q ed E (o i pulsanti) per girare quelle degli altri. La striscia gialla è la corsia dei camion dall’ingresso. Gli altri accettano le tue proposte.</p><div class="act" id="rsel"></div><div class="act"><button id="rl">⟲ Gira</button><button id="rr">Gira ⟳</button><button id="rz">Proponi un’altra sistemazione</button></div><p id="rbad" class="bad"></p><div id="chat"></div><div class="act"><button id="rx" class="go">Tutti d’accordo: si monta</button><button id="rc">Annulla</button></div></div>`;
    document.body.appendChild(box);
    if (document.exitPointerLock) document.exitPointerLock();
    const cv = box.querySelector("canvas"),
      g = cv.getContext("2d"),
      $ = (s) => box.querySelector(s);
    // ---- controllo: lo stesso della disposizione automatica ----
    const chk = () => {
      for (let i = 0; i < M.items.length; i++) M.items[i].bad = fits(M.items[i], M.items, spz());
    };
    const nome = (o) => (o.me ? myName : nomi[o.k] || o.k);
    const say = (who, t) => {
      M.chat.push([who, t]);
      const b = $("#chat");
      b.insertAdjacentHTML("beforeend", `<p><b>${who}</b> ${t}</p>`);
      b.scrollTop = b.scrollHeight;
    };
    const sayR = (a) => pick(a).replace("Crazy Dance", myName);
    const panel = () => {
      const ok = M.items.every((o) => !o.bad);
      $("#rsel").innerHTML = M.items
        .map((o, j) => `<button data-i="${j}" class="${j === M.i ? "on" : ""}">${o.bad ? "⚠ " : "✔ "}${nome(o)}</button>`)
        .join("");
      box.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => ((M.i = +b.dataset.i), panel(), draw())));
      $("#rbad").textContent = ok ? "" : `Le giostre rosse non ci stanno: altre giostre, la gente di un’altra giostra che ci passerebbe sotto, spazio davanti al ${myName}, corsia dei camion o muri`;
      $("#rl").disabled = $("#rr").disabled = !!M.items[M.i].me;
      $("#rx").disabled = !ok;
    };
    // risposta di chi e' stato spostato (come J.answer del viaggio)
    let pT = 0;
    const propose = (i) => {
      clearTimeout(pT);
      panel();
      draw();
      const o = M.items[i];
      pT = setTimeout(() => {
        if (o.me) {
          const q = M.items[1 + ((Math.random() * (M.items.length - 1)) | 0)];
          if (q) say(chi[q.k] || "Mimmo", o.bad ? `Lì il ${myName} non ci sta, capo: tocca i muri o una giostra.` : sayR(SAY.cd));
          return;
        }
        const w = chi[o.k] || "Mimmo";
        if (o.bad) say(w, o.bad === "altri" ? SAY.no[1] : o.bad === "davanti" ? "Lì sto davanti alla fila, mi sposto." : pick(SAY.no));
        else {
          say(w, pick(SAY.ok));
          if (Math.random() < 0.4) {
            const altri = M.items.slice(1).filter((q) => q !== o);
            if (altri.length) setTimeout(() => say(chi[pick(altri).k] || "Mimmo", sayR(SAY.cm)), 1300);
          }
        }
      }, 250);
    };
    // ---- vista: il terreno intero dentro il riquadro, poi si zooma sulle giostre ----
    let k = 1,
      cx = 0,
      cz = 0;
    const fit = () => {
      const r = cv.getBoundingClientRect();
      cv.width = r.width * devicePixelRatio;
      cv.height = r.height * devicePixelRatio;
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (const o of M.items) {
        const R = Math.hypot(o.hw, o.hd) + 6;
        x0 = Math.min(x0, o.x - R);
        x1 = Math.max(x1, o.x + R);
        z0 = Math.min(z0, o.z - R);
        z1 = Math.max(z1, o.z + R + D.dist);
      }
      cx = (x0 + x1) / 2;
      cz = (z0 + z1) / 2;
      k = Math.min(cv.width / (x1 - x0), cv.height / (z1 - z0)) * 0.92;
      draw();
    };
    const SX = (x) => cv.width / 2 + (x - cx) * k,
      SZ = (z) => cv.height / 2 + (z - cz) * k;
    const toW = (px, py) => {
      const r = cv.getBoundingClientRect(),
        sx = (px - r.left) * devicePixelRatio,
        sy = (py - r.top) * devicePixelRatio;
      return [cx + (sx - cv.width / 2) / k, cz + (sy - cv.height / 2) / k];
    };
    const poly = (o, hw, hd, ox = 0, oz = 0) => {
      const c = Math.cos(o.th),
        s = Math.sin(o.th);
      g.beginPath();
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(([u, v], j) => {
        const lx = ox + u * hw,
          lz = oz + v * hd,
          x = o.x + lx * c - lz * s,
          z = o.z + lx * s + lz * c;
        j ? g.lineTo(SX(x), SZ(z)) : g.moveTo(SX(x), SZ(z));
      });
      g.closePath();
    };
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "#24262a";
      g.fillRect(0, 0, cv.width, cv.height);
      // asfalto dentro i muri, muri, corsia dei camion con l'ingresso
      g.fillStyle = "#3a3c40";
      g.fillRect(SX(lotto.x0), SZ(lotto.z0), (lotto.x1 - lotto.x0) * k, (lotto.z1 - lotto.z0) * k);
      g.strokeStyle = "#c9c2b0";
      g.lineWidth = Math.max(2, 0.6 * k);
      g.strokeRect(SX(lotto.x0), SZ(lotto.z0), (lotto.x1 - lotto.x0) * k, (lotto.z1 - lotto.z0) * k);
      g.fillStyle = "rgba(240,200,60,.16)";
      for (const r of corsiaRett(lotto, corsia())) g.fillRect(SX(r.x0), SZ(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
      // griglia da 10 m
      g.strokeStyle = "rgba(255,255,255,.05)";
      g.lineWidth = 1;
      for (let x = Math.ceil(lotto.x0 / 10) * 10; x <= lotto.x1; x += 10) {
        g.beginPath();
        g.moveTo(SX(x), SZ(lotto.z0));
        g.lineTo(SX(x), SZ(lotto.z1));
        g.stroke();
      }
      for (let z = Math.ceil(lotto.z0 / 10) * 10; z <= lotto.z1; z += 10) {
        g.beginPath();
        g.moveTo(SX(lotto.x0), SZ(z));
        g.lineTo(SX(lotto.x1), SZ(z));
        g.stroke();
      }
      // spazio della fila davanti alla mia
      const me = M.items[0];
      poly(me, D.hw, D.hd, 0, D.dist);
      g.fillStyle = "rgba(90,170,255,.12)";
      g.fill();
      g.setLineDash([6, 5]);
      g.strokeStyle = "rgba(120,190,255,.6)";
      g.stroke();
      g.setLineDash([]);
      // i quadratini
      M.items.forEach((o, i) => {
        poly(o, o.hw, o.hd);
        g.fillStyle = o.bad ? "rgba(220,60,50,.6)" : o.me ? "rgba(242,163,32,.55)" : "rgba(70,160,90,.55)";
        g.fill();
        g.lineWidth = i === M.i ? 3 : 1.5;
        g.strokeStyle = i === M.i ? "#fff" : "rgba(255,255,255,.7)";
        g.stroke();
        // davanti (lato cassa/fila): una freccia
        const c = Math.cos(o.th),
          s = Math.sin(o.th),
          fx = o.x - s * o.hd,
          fz = o.z + c * o.hd;
        g.beginPath();
        g.moveTo(SX(o.x - s * (o.hd - 3)), SZ(o.z + c * (o.hd - 3)));
        g.lineTo(SX(fx), SZ(fz));
        g.strokeStyle = "#fff";
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = "#fff";
        g.font = `${Math.max(12, Math.min(18, 2.2 * k))}px system-ui,sans-serif`;
        g.textAlign = "center";
        g.fillText(nome(o), SX(o.x), SZ(o.z) + 5);
        g.fillStyle = "rgba(255,255,255,.65)";
        g.font = `${Math.max(10, Math.min(14, 1.6 * k))}px system-ui,sans-serif`;
        g.fillText(`${(o.hw * 2).toFixed(1).replace(".", ",")} × ${(o.hd * 2).toFixed(1).replace(".", ",")} m`, SX(o.x), SZ(o.z) + 22);
      });
    }
    // ---- mouse / dito ----
    let dr = null;
    cv.addEventListener("pointerdown", (e) => {
      const [x, z] = toW(e.clientX, e.clientY);
      let bi = -1;
      M.items.forEach((o, i) => {
        const c = Math.cos(o.th),
          s = Math.sin(o.th),
          dx = x - o.x,
          dz = z - o.z;
        if (Math.abs(dx * c + dz * s) < o.hw && Math.abs(-dx * s + dz * c) < o.hd) bi = i;
      });
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      if (bi >= 0) {
        M.i = bi;
        dr = { x: e.clientX, y: e.clientY, it: M.items[bi], ox: M.items[bi].x, oz: M.items[bi].z, i: bi, mv: 0 };
        panel();
      } else dr = { x: e.clientX, y: e.clientY, cx, cz, mv: 0 };
    });
    cv.addEventListener("pointermove", (e) => {
      if (!dr) return;
      const dx = ((e.clientX - dr.x) * devicePixelRatio) / k,
        dz = ((e.clientY - dr.y) * devicePixelRatio) / k;
      dr.mv = Math.max(dr.mv, Math.hypot(e.clientX - dr.x, e.clientY - dr.y));
      if (dr.it) {
        dr.it.x = Math.round((dr.ox + dx) * 2) / 2;
        dr.it.z = Math.round((dr.oz + dz) * 2) / 2;
        chk();
      } else {
        cx = dr.cx - dx;
        cz = dr.cz - dz;
      }
      draw();
    });
    cv.addEventListener("pointerup", () => {
      const d = dr;
      dr = null;
      if (d && d.it && d.mv > 3) propose(d.i);
    });
    cv.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const [x, z] = toW(e.clientX, e.clientY);
        const f = Math.exp(-e.deltaY * 0.0015);
        k = Math.min(40, Math.max(0.8, k * f));
        const [x2, z2] = toW(e.clientX, e.clientY);
        cx += x - x2;
        cz += z - z2;
        draw();
      },
      { passive: false },
    );
    const turn = (a) => {
      const o = M.items[M.i];
      if (!o || o.me) return; // la mia non si gira
      o.th += a;
      chk();
      propose(M.i);
    };
    $("#rl").onclick = () => turn(-Math.PI / 12);
    $("#rr").onclick = () => turn(Math.PI / 12);
    $("#rz").onclick = () => {
      const d = disponi(
        myId,
        M.items.slice(1).map((o) => o.k),
        FP,
        lotto,
        Math.random() * Math.PI * 2,
        { x: mia().x, z: mia().z },
        corsia(),
      );
      d.items.forEach((o, i) => Object.assign(M.items[i], { x: o.x, z: o.z, th: o.th }));
      chk();
      panel();
      draw();
      const p = M.items.slice(1);
      p.forEach((o, i) => setTimeout(() => say(chi[o.k] || "Mimmo", i ? sayR(SAY.cm) : pick(SAY.ok)), 400 + i * 900));
    };
    // tastiera: Q/E girano; i tasti non arrivano al gioco finche' la riunione e' aperta
    const key = (e) => {
      e.stopPropagation();
      if (e.type !== "keydown") return;
      if (e.code === "KeyQ") turn(-Math.PI / 12);
      else if (e.code === "KeyE") turn(Math.PI / 12);
      else if (e.code === "Enter" && !$("#rx").disabled) $("#rx").click();
    };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    const chiudi = (v) => {
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("resize", fit);
      clearTimeout(pT);
      box.remove();
      fine(v);
    };
    $("#rx").onclick = () => {
      const p = M.items.slice(1);
      p.forEach((o, i) => say(chi[o.k] || "Mimmo", SAY.end[i % SAY.end.length]));
      setTimeout(() => chiudi(M.items.map(({ bad, ...o }) => o)), 1200);
    };
    $("#rc").onclick = () => chiudi(null);
    addEventListener("resize", fit);
    chk();
    panel();
    requestAnimationFrame(fit);
    // si comincia: ognuno dice la sua
    const hi = SAY.hi.slice().sort(() => Math.random() - 0.5);
    M.items.slice(1).forEach((o, i) => setTimeout(() => say(chi[o.k] || "Mimmo", hi[i % hi.length]), 300 + i * 1100));
    setTimeout(() => say(chi[M.items[1] ? M.items[1].k : ""] || "Mimmo", sayR(SAY.cd)), 300 + M.items.length * 1100);
  });
}
