// avvio di Edge con CDP sul gioco (da file), helper comuni
import { createRequire } from "module";
import { fileURLToPath, pathToFileURL } from "url";
import { tmpdir } from "os";
// la radice del progetto: due cartelle sopra questo file (tools/touch)
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(ROOT + "package.json");
const WebSocket = require("ws");
import { spawn } from "child_process";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open({ extra = "", ride = "crazy", t = "giorno", cds = {}, size = "1280,800", novs = true, port = 9341, pre = "" } = {}) {
  const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const url = `${pathToFileURL(ROOT + "index.html").href}?ride=${ride}&t=${t}&dev=1${extra}`; // ?dev: senza, __cds non esiste
  const prof = tmpdir() + "/cds-touch-prof" + port; // profilo di Edge usa e getta
  const p = spawn(EDGE, [`--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${size}`, "--window-position=0,0", "--no-first-run", "--no-default-browser-check", "--ignore-gpu-blocklist", ...(novs ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []), "--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", `--app=about:blank`], { stdio: "ignore" });
  let ws;
  for (let i = 0; i < 40 && !ws; i++) {
    await sleep(500);
    try {
      const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const pg = l.find((x) => x.type === "page");
      if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl);
    } catch {}
  }
  await new Promise((r) => ws.on("open", r));
  let id = 0;
  const pend = {};
  ws.on("message", (m) => {
    const d = JSON.parse(m);
    if (d.id && pend[d.id]) {
      pend[d.id](d);
      delete pend[d.id];
    }
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => {
    const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true });
    return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description;
  };
  const waitFor = async (e, ms = 180000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(e)) return true; await sleep(500); } return false; };
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `try{if(location.protocol==='file:'){const o=JSON.parse(localStorage.getItem('cds')||'{}');localStorage.setItem('cds',JSON.stringify(Object.assign(o,${JSON.stringify(cds)})))}}catch(e){};${pre}` });
  await send("Page.navigate", { url });
  await waitFor("!!(window.__cds && document.querySelector('#go'))");
  await sleep(2500);
  const close = async () => { await send("Browser.close").catch(() => {}); await sleep(800); try { p.kill(); } catch {} };
  return { send, ev, waitFor, close };
}
// campiona i fotogrammi per sec secondi: fps medi e p99 dei ms
export async function sample(ev, sec) {
  await ev(`(()=>{const S={fm:[],t0:performance.now()};let prev=0;function f(now){if(prev)S.fm.push(now-prev);prev=now;if(now-S.t0<${sec * 1000})requestAnimationFrame(f);else S.done=1}requestAnimationFrame(f);window.__S=S})()`);
  await sleep(sec * 1000 + 400);
  return JSON.parse(await ev(`(()=>{const a=__S.fm,b=a.slice().sort((x,y)=>x-y),tot=a.reduce((x,y)=>x+y,0);return JSON.stringify({n:a.length,fps:+(a.length*1000/tot).toFixed(1),p99:+b[Math.floor(b.length*.99)].toFixed(1),max:+b[b.length-1].toFixed(1),calls:__cds.renderer.info.render.calls})})()`));
}



