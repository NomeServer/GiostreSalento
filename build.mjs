/* ===== COMPILAZIONE: MOTORE + PACCHETTI DELLE GIOSTRE =====
   src/engine/            il motore comune (mondo, gente, luci, audio, console...)                ->  game.js
   ../Viaggio/src/        il viaggio (repository a parte, fuori dal progetto pubblicabile)          ->  ../Viaggio/viaggio.js
   src/rides/<giostra>/   un pacchetto per giostra, entrata index.js                            ->  rides/<giostra>.js
   Il gioco carica game.js e poi SOLO il pacchetto della giostra che serve (anche aperto da file, senza server).
   I pacchetti non si portano dentro il motore: quando importano un file del motore (o three) lo prendono da
   window.GS.mod, che il motore riempie all'avvio (src/engine/gs_mods.js, scritto qui da solo).
   Uso: node build.mjs          (node build.mjs --dev = senza minificare, per leggere gli errori)            */
import * as esbuild from "esbuild";
import fs from "fs";
import path from "path";

const ROOT = path.resolve("src"),
  ENG = path.join(ROOT, "engine"),
  RIDES = path.join(ROOT, "rides"),
  dev = process.argv.includes("--dev"),
  // il viaggio vive fuori dal progetto pubblicabile: sorgenti in ../Viaggio/src, pacchetto in ../Viaggio/viaggio.js
  VIAGGIO = path.resolve("..", "Viaggio"),
  VSRC = path.join(VIAGGIO, "src"),
  // versione di build: la stessa in game.js e in viaggio.js; se non combaciano il viaggio si rifiuta di partire
  BUILD = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14) + "-" + Math.random().toString(36).slice(2, 6),
  common = { bundle: true, format: "iife", target: "chrome110", minify: !dev, logLevel: "warning", define: { __BUILD__: JSON.stringify(BUILD) } };

// un import del pacchetto che va preso dal motore: three oppure un file sotto src/engine
const engKey = (a) => {
  if (a.path === "three" || a.path.startsWith("three/")) return a.path;
  if (a.path.startsWith(".")) {
    const abs = path.resolve(a.resolveDir, a.path);
    if (abs.startsWith(ENG + path.sep)) return path.relative(ENG, abs).replace(/\\/g, "/");
  }
  return null;
};
const used = new Set();
const fromEngine = {
  name: "dal-motore",
  setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      if (a.kind === "entry-point") return;
      const k = engKey(a);
      if (!k) return;
      used.add(k);
      return { path: k, namespace: "gs" };
    });
    b.onLoad({ filter: /.*/, namespace: "gs" }, (a) => ({
      contents: `module.exports = window.GS.mod[${JSON.stringify(a.path)}];`,
      loader: "js",
    }));
  },
};

const rides = fs.readdirSync(RIDES).filter((d) => fs.existsSync(path.join(RIDES, d, "index.js")));
fs.mkdirSync("rides", { recursive: true });
for (const id of rides)
  await esbuild.build({ ...common, entryPoints: [path.join(RIDES, id, "index.js")], outfile: `rides/${id}.js`, plugins: [fromEngine] });

// ---------- pacchetto del viaggio (../Viaggio/viaggio.js, caricato a richiesta dall'origine configurata) ----------
// I sorgenti importano il motore come "motore/<file>.js" (e three): tutto questo si prende da window.GS.mod
// (istanza unica: three, freeze.js...); i loro file (import relativi) finiscono nel pacchetto.
let viaggioOk = false;
if (fs.existsSync(path.join(VSRC, "viaggio_pkg.js"))) {
  const viaggioDalMotore = {
    name: "viaggio-dal-motore",
    setup(b) {
      b.onResolve({ filter: /^(three(\/.*)?|motore\/.+)$/ }, (a) => {
        const k = a.path.startsWith("motore/") ? a.path.slice(7) : a.path;
        if (!k.startsWith("three") && !fs.existsSync(path.join(ENG, k))) return { errors: [{ text: "il motore non ha " + k }] };
        used.add(k);
        return { path: k, namespace: "gs" };
      });
      b.onLoad({ filter: /.*/, namespace: "gs" }, (a) => ({ contents: `module.exports = window.GS.mod[${JSON.stringify(a.path)}];`, loader: "js" }));
    },
  };
  await esbuild.build({ ...common, entryPoints: [path.join(VSRC, "viaggio_pkg.js")], outfile: path.join(VIAGGIO, "viaggio.js"), plugins: [viaggioDalMotore] });
  viaggioOk = true;
} else console.log("viaggio (saltato: non trovo " + VSRC + ")");

// i moduli del motore che servono ai pacchetti
const keys = [...used].sort();
const imp = keys.map((k, i) => `import * as m${i} from ${JSON.stringify(k.startsWith("three") ? k : "./" + k)};`).join("\n");
const map = keys.map((k, i) => `  ${JSON.stringify(k)}: m${i},`).join("\n");
const gs = `// SCRITTO DA build.mjs: non modificare. I moduli del motore che usano i pacchetti delle giostre.\n${imp}\nwindow.GS = window.GS || {};\nwindow.GS.mod = {\n${map}\n};\n`;
const gsFile = path.join(ENG, "gs_mods.js");
if (!fs.existsSync(gsFile) || fs.readFileSync(gsFile, "utf8") !== gs) fs.writeFileSync(gsFile, gs);

// canzoni del viaggio: si copiano le nuove dalla cartella dei download (se c'e') in musica/ e si scrive l'elenco
// (musica/elenco.js: il gioco gira anche da file:// e non puo' leggere una cartella)
{
  const SRC = path.join(process.env.USERPROFILE || "", "Downloads", "4K Video Downloader+"),
    DST = "musica",
    AU = /\.(mp3|m4a|ogg|wav|aac)$/i;
  fs.mkdirSync(DST, { recursive: true });
  if (fs.existsSync(SRC))
    for (const f of fs.readdirSync(SRC)) {
      if (!AU.test(f)) continue;
      // (stesso brano in m4a e mp3: basta l'mp3)
      if (/\.m4a$/i.test(f) && fs.existsSync(path.join(SRC, f.replace(/\.m4a$/i, ".mp3")))) continue;
      const d = path.join(DST, f);
      if (!fs.existsSync(d) || fs.statSync(d).size !== fs.statSync(path.join(SRC, f)).size) fs.copyFileSync(path.join(SRC, f), d);
    }
  const list = fs.readdirSync(DST).filter((f) => AU.test(f)).sort();
  const js = `// SCRITTO DA build.mjs: le canzoni del viaggio (cartella musica/)
window.MUSICA = ${JSON.stringify(list, null, 0)};
`;
  const ef = path.join(DST, "elenco.js");
  if (!fs.existsSync(ef) || fs.readFileSync(ef, "utf8") !== js) fs.writeFileSync(ef, js);
  console.log("musica  " + list.length + " canzoni");
}

await esbuild.build({ ...common, entryPoints: [path.join(ENG, "main.js")], outfile: "game.js" });
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0) + " KB";
console.log("motore  game.js", kb("game.js"));
if (viaggioOk) console.log("viaggio " + path.join(VIAGGIO, "viaggio.js"), kb(path.join(VIAGGIO, "viaggio.js")));
console.log("build   " + BUILD);
for (const id of rides) console.log("giostra rides/" + id + ".js", kb(`rides/${id}.js`));
