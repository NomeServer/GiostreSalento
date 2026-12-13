// Cassonetto: vendita biglietti, resto, incasso
const DEN = [50, 20, 10, 5, 2, 1, 0.5],
  eu = (v) => v.toFixed(2).replace(".", ",") + " €",
  $ = (s) => document.querySelector(s);
export function buildTill({ toast, audio, cfg, save, onSell, onRefuse, closed, opened, onAuto, onQuick }) {
  const D = Object.assign(
    {
      price: 3,
      cash: { 50: 0, 20: 2, 10: 4, 5: 8, 2: 25, 1: 25, 0.5: 20 },
      start: 206,
      safe: 0,
      sold: 0,
      auto: false,
      pouch: 0,
      home: 0,
      paid: 0,
      owed: 0,
      base: 0,
    },
    cfg.till || {},
  );
  if (!cfg.till) D.start = DEN.reduce((a, d) => a + d * D.cash[d], 0);
  const T = { collected: 0 };
  let sale = null,
    mode = null,
    cr = null,
    at = 0;
  const keep = () => {
    cfg.till = D;
    save();
  };
  const inBox = () => DEN.reduce((a, d) => a + d * D.cash[d], 0);
  T.total = () => inBox() + D.safe + D.pouch + D.home + D.paid - D.start;
  T.pouchHeld = false;
  T.data = D;
  T.isOpen = () => !!mode;
  const box = $("#till");
  T.onPouch = () => {};
  const close = () => {
    mode = null;
    sale = null;
    box.classList.remove("show");
    closed();
  };
  // scompone un importo con i tagli disponibili
  const split = (v, cash = D.cash) => {
    const out = {};
    let r = Math.round(v * 2);
    for (const d of DEN) {
      const k = Math.min(cash[d], Math.floor(r / (d * 2)));
      if (k > 0) {
        out[d] = k;
        r -= k * d * 2;
      }
    }
    return r === 0 ? out : null;
  };
  function payFor(due) {
    const c = Math.random(),
      up = [5, 10, 20, 50].filter((v) => v >= due);
    let v = due;
    if (c > 0.28 && up.length) v = up[Math.random() < 0.7 ? 0 : Math.min(1, up.length - 1)];
    else if (c > 0.28) v = Math.ceil(due / 10) * 10;
    return v;
  }
  const asNotes = (v) => split(v, { 50: 9, 20: 9, 10: 9, 5: 9, 2: 9, 1: 9, 0.5: 9 });
  T.openSale = (g) => {
    const n = g.m.length,
      due = n * D.price,
      pay = payFor(due);
    sale = { g, n, due, pay, notes: asNotes(pay), given: {} };
    mode = "sale";
    box.classList.add("show");
    opened();
    draw();
  };
  const givenSum = () => DEN.reduce((a, d) => a + d * (sale.given[d] || 0), 0);
  const auto = () => {
    const left = { ...D.cash };
    for (const d of DEN) left[d] += sale.notes[d] || 0;
    const s = split(sale.pay - sale.due, left);
    if (!s) return toast("Non hai tagli per fare il resto");
    sale.given = s;
    draw();
  };
  function finish() {
    const ch = sale.pay - sale.due,
      gv = givenSum();
    if (gv < ch - 0.001) return toast(`Cliente: mi mancano ${eu(ch - gv)} di resto!`);
    if (gv > ch + 0.001) toast(`Hai dato ${eu(gv - ch)} di troppo`);
    else toast(`Vendut${sale.n > 1 ? "i" : "o"} ${sale.n} bigliett${sale.n > 1 ? "i" : "o"}, ${eu(sale.due)}`);
    for (const d of DEN) D.cash[d] += (sale.notes[d] || 0) - (sale.given[d] || 0);
    D.sold += sale.n;
    keep();
    audio.cash();
    onSell(sale.g);
    close();
  }
  T.setAuto = (v) => {
    D.auto = v;
    keep();
    onAuto(v);
  };
  function quick(g) {
    onQuick();
    const n = g.m.length,
      due = n * D.price,
      s = asNotes(due);
    for (const d of DEN) D.cash[d] += s[d] || 0;
    D.sold += n;
    keep();
    onSell(g);
  }
  T.auto = (dt, crowd) => {
    if (!D.auto || mode === "sale") return;
    if ((at -= dt) < 0) {
      at = 2.2;
      const a = crowd.front();
      if (a) {
        quick(a.grp);
        audio.cash();
      }
    }
  };
  T.openDrawer = (c) => {
    cr = c;
    mode = "box";
    box.classList.add("show");
    draw();
  };
  // dal cassonetto alla pochette: lascia il fondo cassa (o niente)
  T.toPouch = (all) => {
    let v = inBox() + D.safe - (all ? 0 : D.start);
    if (v < 0.5) {
      toast("Nel cassonetto c’è solo il fondo cassa");
      return 0;
    }
    let got = D.safe;
    if (got > v) {
      D.safe = got - v;
      D.pouch += v;
      keep();
      audio.cash();
      return v;
    }
    D.safe = 0;
    let r = Math.round((v - got) * 2) / 2;
    for (const d of DEN) {
      const k = Math.min(D.cash[d], Math.floor(r / d + 1e-6));
      D.cash[d] -= k;
      r -= k * d;
      got += k * d;
    }
    D.pouch += got;
    keep();
    audio.cash();
    return got;
  };
  T.toHome = () => {
    const v = D.pouch;
    D.home += v;
    D.pouch = 0;
    keep();
    return v;
  };
  T.promo = (p) => {
    if (!D.base) D.base = D.price;
    D.price = p;
    keep();
  };
  T.endPromo = () => {
    if (!D.base) return false;
    D.price = D.base;
    D.base = 0;
    keep();
    return true;
  };
  T.ride = () => {};
  T.pay = (v) => {
    v = Math.min(v, D.pouch);
    if (v < 0.5) return 0;
    D.pouch -= v;
    D.paid += v;
    keep();
    audio.cash();
    return v;
  };
  T.openPay = (o) => {
    mode = "pay";
    T.W = o;
    box.classList.remove("side");
    box.classList.add("show");
    draw();
  };
  // bottone della posa: se la pochette va a casa (non c'e' la cassaforte) si dice quanto, e cosa resta indietro:
  // il cassetto sotto il fondo (domani manca il resto) e gli operai non ancora pagati. Informa, non blocca.
  T.posaInfo = null;
  function posaLabel() {
    const I = T.posaInfo && T.posaInfo();
    if (!I || !I.casa) return "Posa la pochette";
    if (D.pouch < 0.005) return "Posa la pochette (è vuota)";
    let t = `Posa la pochette: ${eu(D.pouch)} a casa`;
    const c = inBox();
    if (c < 0.5) t += " — cassetto vuoto, domani non potrai dare il resto";
    else if (c < D.start - 0.001) t += ` — nel cassetto ${eu(c)} su ${eu(D.start)} di fondo, domani il resto potrebbe mancare`;
    if (I.operai > 0) t += I.operai > 1 ? ` — ${I.operai} operai da pagare` : " — 1 operaio da pagare";
    return t;
  }
  const note = (d, k) =>
    `<span class="n ${d >= 5 ? "b" : "c"}${String(d).replace(".", "")}">${d >= 1 ? d : "50c"}</span>${k > 1 ? `<em>×${k}</em>` : ""}`;
  function draw() {
    if (mode === "pay") {
      const L = T.W.list(),
        src = T.pouchHeld ? D.pouch : 0;
      box.innerHTML = `<h2>Operai</h2><p>Li chiami tu e li paghi tu quanto vuoi. Nella pochette hai <b>${eu(D.pouch)}</b>${T.pouchHeld ? "" : ", ma non ce l’hai in mano: prendila in cassa"}.</p><table>${L.map((w, i) => `<tr><td>${w.name}${w === T.W.near ? " (qui davanti)" : ""}</td><td>pagato ${eu(w.paid)} <input data-w="${i}" type="number" min="0" step="0.5" placeholder="€" style="width:80px;font:inherit;background:#1a1b1e;color:#fff;border:1px solid #444;padding:5px 8px"> <button data-p="${i}" ${src ? "" : "disabled"}>Paga</button> <button data-x="${i}" ${L.length < 2 ? "disabled" : ""}>Manda via</button></td></tr>`).join("")}</table><div class="act" style="margin-top:14px"><button id="t1" class="go" ${L.length >= 6 ? "disabled" : ""}>Chiama un altro operaio</button><button id="t2">Chiudi (Esc)</button></div>`;
      box.querySelectorAll("input").forEach((q) => {
        q.onkeydown = (e) => {
          e.stopPropagation();
          if (e.code === "Escape") close();
          if (e.code === "Enter" || e.code === "NumpadEnter") box.querySelector(`[data-p="${q.dataset.w}"]`).click();
        };
      });
      box.querySelectorAll("[data-p]").forEach(
        (b) =>
          (b.onclick = () => {
            const w = L[+b.dataset.p],
              v = +box.querySelector(`input[data-w="${b.dataset.p}"]`).value || 0;
            if (v <= 0) return toast("Scrivi quanto gli vuoi dare");
            if (v > D.pouch + 0.001) return toast("Nella pochette non ci sono abbastanza soldi");
            const q = T.pay(v);
            if (q) {
              w.paid += q;
              T.W.paid(w, q);
              draw();
            }
          }),
      );
      box.querySelectorAll("[data-x]").forEach(
        (b) =>
          (b.onclick = () => {
            T.W.fire(L[+b.dataset.x]);
            draw();
          }),
      );
      $("#t1").onclick = () => {
        T.W.hire();
        draw();
      };
      $("#t2").onclick = close;
    } else if (mode === "sale") {
      const ch = sale.pay - sale.due,
        gv = givenSum();
      box.innerHTML = `<h2>${sale.n} bigliett${sale.n > 1 ? "i" : "o"}</h2><p class="big">${eu(sale.due)}</p><p>Il cliente ti dà <b>${eu(sale.pay)}</b> <span class="notes">${DEN.filter(
        (d) => sale.notes[d],
      )
        .map((d) => note(d, sale.notes[d]))
        .join(
          " ",
        )}</span></p><p>Resto da dare <b>${eu(ch)}</b>, nella mano <b class="${gv > ch + 0.001 ? "bad" : Math.abs(gv - ch) < 0.001 ? "ok" : ""}">${eu(gv)}</b></p><div class="den">${DEN.map((d) => `<button data-d="${d}" ${D.cash[d] + (sale.notes[d] || 0) - (sale.given[d] || 0) <= 0 ? "disabled" : ""}>${note(d, 0)}<small>${D.cash[d] + (sale.notes[d] || 0) - (sale.given[d] || 0)}</small></button>`).join("")}</div><div class="act"><button id="t0">Azzera</button><button id="t1">Resto giusto</button><button id="t2" class="go">Dai biglietti (Invio)</button><button id="t3">Manda via</button></div>`;
      box.querySelectorAll("[data-d]").forEach(
        (b) =>
          (b.onclick = () => {
            const d = b.dataset.d;
            sale.given[d] = (sale.given[d] || 0) + 1;
            audio.click(1.8);
            draw();
          }),
      );
      $("#t0").onclick = () => {
        sale.given = {};
        draw();
      };
      $("#t1").onclick = auto;
      $("#t2").onclick = finish;
      $("#t3").onclick = () => {
        onRefuse(sale.g);
        close();
      };
    } else {
      box.innerHTML = `<h2>Cassonetto</h2><div class="den">${DEN.map((d) => `<div>${note(d, 0)}<small>${D.cash[d]}</small></div>`).join("")}</div><table><tr><td>Nel cassonetto</td><td>${eu(inBox())}</td></tr><tr><td>Fondo cassa</td><td>${eu(D.start)}</td></tr><tr><td>Messi da parte</td><td>${eu(D.safe)}</td></tr><tr><td>Nella pochette</td><td>${eu(D.pouch)}</td></tr><tr><td>Portati a casa</td><td>${eu(D.home)}</td></tr><tr><td>Pagati agli operai</td><td>${eu(D.paid)}</td></tr><tr><td>Incasso</td><td><b>${eu(T.total())}</b></td></tr><tr><td>Biglietti venduti</td><td>${D.sold}</td></tr><tr><td>Ritirati dall’operaio</td><td>${T.collected}</td></tr><tr><td>Prezzo di un giro</td><td><button id="p0">−</button> ${eu(D.price)} <button id="p1">+</button></td></tr></table><div class="act"><button id="t4">Incasso nella pochette (lascia il fondo)</button><button id="t5">Tutto nella pochette</button><button id="t6" class="${T.pouchHeld ? "on" : ""}">${T.pouchHeld ? posaLabel() : "Prendi la pochette"}</button><button id="t0">Metti da parte le banconote da 20 e 50</button><button id="t1" class="${D.auto ? "on" : ""}">${D.auto ? "Manda via il cassiere (I)" : "Chiama un cassiere (I)"}</button>${T.oper ? `<button id="t8" class="${T.oper.on() ? "on" : ""}">${T.oper.on() ? "Manda via l’operatore al quadro (B)" : "Chiama un operatore al quadro (B)"}</button>` : ""}<button id="t7">Operai: chiama e paga (F2)</button><button id="t3">Azzera la giornata</button><button id="t2" class="go">Chiudi (Esc)</button></div>`;
      if ($("#t8"))
        $("#t8").onclick = () => {
          T.oper.set(!T.oper.on());
          draw();
        };
      $("#t7").onclick = () => {
        T.close();
        T.onWorkers && T.onWorkers();
      };
      $("#t4").onclick = () => {
        T.toPouch(false);
        draw();
      };
      $("#t5").onclick = () => {
        T.toPouch(true);
        draw();
      };
      $("#t6").onclick = () => {
        T.onPouch(!T.pouchHeld);
        draw();
      };
      $("#p0").onclick = () => {
        D.price = Math.max(0.5, D.price - 0.5);
        keep();
        draw();
      };
      $("#p1").onclick = () => {
        D.price = Math.min(20, D.price + 0.5);
        keep();
        draw();
      };
      $("#t0").onclick = () => {
        D.safe += D.cash[50] * 50 + D.cash[20] * 20;
        D.cash[50] = D.cash[20] = 0;
        keep();
        audio.cash();
        draw();
      };
      $("#t1").onclick = () => {
        T.setAuto(!D.auto);
        draw();
      };
      $("#t2").onclick = close;
      $("#t3").onclick = () => {
        D.cash = { 50: 0, 20: 2, 10: 4, 5: 8, 2: 25, 1: 25, 0.5: 20 };
        D.safe = 0;
        D.sold = D.pouch = D.home = D.paid = D.owed = 0;
        D.start = inBox();
        T.collected = 0;
        keep();
        draw();
      };
    }
  }
  T.key = (e) => {
    if (e.code === "Escape") {
      e.preventDefault();
      close();
    } else if (mode === "sale" && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "KeyF") && !e.repeat) {
      e.preventDefault();
      if (Math.abs(givenSum() - (sale.pay - sale.due)) > 0.001 && givenSum() === 0) auto();
      finish();
    }
  };
  T.close = close;
  T.finish = finish;
  T.autoChange = auto;
  T.quick = (g) => quick(g);
  return T;
}
