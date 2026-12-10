// Bottoni Esporta / Importa profilo nella riga delle impostazioni (sotto Grafica e Orario).
import { codice, scaricaFile, leggi, riassunto, importa, attuale } from "./profile.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const eur = (n) => (typeof n === "number" ? n.toLocaleString("it-IT", { style: "currency", currency: "EUR" }) : "—");

export function buildProfileUI() {
  const css = document.createElement("style");
  css.textContent = `#profbox{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6)}
  #profbox.show{display:flex} #profbox .in{background:#141416;color:#eee;padding:20px 22px;border-radius:10px;max-width:560px;width:92vw;font-size:15px}
  #profbox textarea{width:100%;height:110px;font:12px monospace;background:#000;color:#cfc;border:1px solid #444;border-radius:6px;box-sizing:border-box}
  #profbox .act{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px} #profbox table{width:100%;margin:10px 0;border-collapse:collapse}
  #profbox td,#profbox th{padding:4px 8px;border-bottom:1px solid #333;text-align:left} #profbox .err{color:#f88}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "profbox";
  box.innerHTML = '<div class="in"></div>';
  document.body.appendChild(box);
  // i tasti scritti nel riquadro non devono arrivare al gioco
  box.addEventListener("keydown", (e) => e.stopPropagation());
  box.addEventListener("keyup", (e) => e.stopPropagation());
  const show = (h, on = {}) => {
    box.querySelector(".in").innerHTML = h;
    box.classList.add("show");
    for (const id in on) box.querySelector("#" + id).onclick = on[id];
  };
  const shut = () => box.classList.remove("show");

  function esporta() {
    show(
      `<h2>Esporta profilo</h2><p>Copia questo codice e conservalo: con «Importa profilo» ritrovi nome, soldi e progressi anche dopo aver svuotato il browser o su un altro dispositivo.</p>
      <textarea id="pcod" readonly>${esc(codice())}</textarea>
      <div class="act"><button id="pcopy">Copia codice</button><button id="pfile">Scarica file</button><button id="pno">Chiudi</button></div>`,
      {
        pcopy: () => {
          const t = box.querySelector("#pcod");
          t.select();
          (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand("copy"));
          box.querySelector("#pcopy").textContent = "Copiato";
        },
        pfile: () => scaricaFile(),
        pno: shut,
      },
    );
  }

  function chiedi(msg) {
    show(
      `<h2>Importa profilo</h2><p>Incolla il codice oppure scegli il file del profilo.</p>${msg ? `<p class="err">${esc(msg)}</p>` : ""}
      <textarea id="pcod" placeholder="codice del profilo"></textarea>
      <p><input type="file" id="pin" accept=".json,application/json,text/plain"></p>
      <div class="act"><button id="pgo">Avanti</button><button id="pno">Annulla</button></div>`,
      { pgo: () => controlla(box.querySelector("#pcod").value), pno: shut },
    );
    box.querySelector("#pin").onchange = (e) => {
      const f = e.target.files[0];
      if (f) f.text().then(controlla);
    };
  }

  function controlla(testo) {
    const r = leggi(testo);
    if (r.err) return chiedi(r.err);
    const a = riassunto(attuale()),
      b = riassunto(r.p),
      altro = a.id !== b.id;
    show(
      `<h2>Importa profilo</h2>
      <p>${altro ? "<b>È un altro profilo</b> (un altro giocatore o un altro dispositivo)." : "È lo stesso profilo, salvato in un altro momento."} Il profilo attuale sarà sostituito; prima ne salvo una copia di backup.</p>
      <table><tr><th></th><th>Attuale</th><th>Da importare</th></tr>
      <tr><td>Nome</td><td>${esc(a.nome)}</td><td>${esc(b.nome)}</td></tr>
      <tr><td>Soldi</td><td>${eur(a.soldi)}</td><td>${eur(b.soldi)}</td></tr></table>
      <div class="act"><button id="pok">Sì, importa e ricarica</button><button id="pno">Annulla</button></div>`,
      {
        pok: () => {
          if (!importa(r.p)) return chiedi("Non riesco a salvare (memoria del browser piena o bloccata). Niente è stato cambiato.");
          location.reload();
        },
        pno: shut,
      },
    );
  }

  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = '<span>Profilo</span><button id="pexp">Esporta profilo</button><button id="pimp">Importa profilo</button>';
  const t = document.querySelector('#menu [data-t]');
  (t ? t.closest(".row") : document.querySelector("#menu .in")).after(row);
  row.querySelector("#pexp").onclick = esporta;
  row.querySelector("#pimp").onclick = () => chiedi();
}
