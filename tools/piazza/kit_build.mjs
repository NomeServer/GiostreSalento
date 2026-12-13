// compila tools/piazza/kit_prova.js: three e i file di src/engine arrivano da window.GS.mod (stessa istanza del gioco),
// come nei pacchetti delle giostre. Ritorna il codice da iniettare con Runtime.evaluate.
import * as esbuild from "esbuild";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
  ENG = path.join(ROOT, "src", "engine");
export async function kitProva() {
  const pk = await esbuild.build({
  entryPoints: [path.join(ROOT, "tools/piazza/kit_prova.js")],
  bundle: true,
  format: "iife",
  write: false,
  logLevel: "error",
  plugins: [
    {
      name: "dal-motore",
      setup(b) {
        b.onResolve({ filter: /.*/ }, (a) => {
          if (a.kind === "entry-point") return;
          let k = null;
          if (a.path === "three" || a.path.startsWith("three/")) k = a.path;
          else if (a.path.startsWith(".")) {
            const abs = path.resolve(a.resolveDir, a.path);
            if (abs.startsWith(ENG + path.sep)) k = path.relative(ENG, abs).replace(/\\/g, "/");
          }
          return k ? { path: k, namespace: "gs" } : undefined;
        });
        b.onLoad({ filter: /.*/, namespace: "gs" }, (a) => ({
          contents: `if(!window.GS.mod[${JSON.stringify(a.path)}])throw new Error("il motore non espone ${a.path}");module.exports = window.GS.mod[${JSON.stringify(a.path)}];`,
          loader: "js",
        }));
      },
    },
  ],
});
const code = pk.outputFiles[0].text;
  return pk.outputFiles[0].text;
}
