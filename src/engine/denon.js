import * as THREE from "three";
import { V, box, cyl, rbox, mesh, xf, lerp, canvas, std } from "./util.js";
import { M, textTex } from "./materials.js";

/* ===== CONSOLE DENON DJ: la stessa del Crazy Dance, per tutte le casse =====
   o = { x, y, z, ry }: posizione del piano d'appoggio (la console ci sta sopra). Crea B.dj, B.djCanvas/djTex/djMat/djMesh,
   i dischi (B.jogs, B.drawJogs) e restituisce i comandi: vol, bassi, alti, mic (play e cue sono pulsanti). */
export function buildDenon(B, parent, o) {
  const DS = o.s || 1.22;
  const mkBtn = (par, geo, m, pos, c) => {
    const q = new THREE.Mesh(geo, m);
    q.position.copy(pos);
    par.add(q);
    q.userData.ctl = c;
    B.controls.push(q);
    return q;
  };
  const bE = (c, k = 1.2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: k, roughness: 0.4 });
  /* ================= CONSOLE DENON DJ ================= */
  const ctlF = {};
  const dj = new THREE.Group();
  dj.position.set(o.x, o.y, o.z);
  dj.rotation.y = o.ry || 0;
  dj.scale.setScalar(DS);
  parent.add(dj);
  B.dj = dj;
  const DW = 0.86,
    DD = 0.5,
    TY = 0.072;
  dj.add(mesh([rbox(DW, TY, DD, 0.014, 0, TY / 2, 0)], M.black));
  const face = textTex(2048, 1190, (q, w, h) => {
    q.fillStyle = "#101113";
    q.fillRect(0, 0, w, h);
    q.strokeStyle = "#2a2c30";
    q.lineWidth = 3;
    q.strokeRect(10, 10, w - 20, h - 20);
    for (const x of [690, 1358]) {
      q.beginPath();
      q.moveTo(x, 20);
      q.lineTo(x, h - 20);
      q.stroke();
    }
    const X = (m) => ((m + DW / 2) / DW) * w,
      Y = (m) => ((m + DD / 2) / DD) * h;
    q.fillStyle = "#c9ccd0";
    q.textAlign = "center";
    q.font = "bold 24px Arial";
    for (const [x, t] of [
      [-0.075, "VOLUME"],
      [0, "BASSI"],
      [0.075, "ALTI"],
    ]) {
      q.fillText(t, X(x), Y(0.135));
      for (let k = 0; k <= 10; k++) {
        const y = Y(lerp(0.105, -0.005, k / 10));
        q.fillRect(X(x) - 34, y - 1, k % 5 ? 12 : 20, 2);
        q.fillRect(X(x) + (k % 5 ? 22 : 14), y - 1, k % 5 ? 12 : 20, 2);
      }
      q.fillStyle = "#000";
      q.fillRect(X(x) - 5, Y(-0.012), 10, Y(0.112) - Y(-0.012));
      q.fillStyle = "#c9ccd0";
    }
    q.font = "bold 26px Arial";
    q.fillText("MIC", X(-0.105), Y(0.168) + 8);
    q.fillStyle = "#000";
    q.fillRect(X(-0.07), Y(0.168) - 6, X(0.07) - X(-0.07), 12);
    q.fillStyle = "#c9ccd0";
    q.font = "20px Arial";
    q.fillText("OFF", X(-0.06), Y(0.168) + 34);
    q.fillStyle = "#ff5040";
    q.fillText("ON ▶ giostra", X(0.065), Y(0.168) + 34);
    q.fillStyle = "#eceef0";
    q.font = '900 46px "Arial Black",Arial';
    q.fillText("DENON DJ", X(-0.012), Y(0.222));
    q.fillStyle = "#5ab0ff";
    q.fillText("3", X(0.088), Y(0.222));
    q.strokeStyle = "#6a6e74";
    q.lineWidth = 2;
    for (const s of [-1, 1]) {
      q.beginPath();
      q.arc(X(s * 0.285), Y(0.055), 262, 0, 7);
      q.stroke();
      for (let k = 0; k < 8; k++) q.strokeRect(X(s * 0.285) - 210 + (k % 4) * 108, Y(0.195) + (k >> 2) * 42 - 10, 94, 34);
    }
  });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(DW - 0.01, DD - 0.01), std({ map: face, roughness: 0.42 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = TY + 0.0008;
    dj.add(m);
  }
  B.jogs = [];
  const jogP = new THREE.Vector3();
  for (const s of [-1, 1]) {
    const j = new THREE.Group();
    j.position.set(s * 0.285, TY, 0.035);
    dj.add(j);
    j.add(
      mesh([cyl(0.098, 0.104, 0.02, 56, 0, 0.01, 0)], M.blackGloss),
      mesh(
        [
          xf(new THREE.TorusGeometry(0.099, 0.0035, 8, 64), 0, 0.0185, 0, Math.PI / 2),
          xf(new THREE.TorusGeometry(0.052, 0.002, 8, 48), 0, 0.0212, 0, Math.PI / 2),
        ],
        M.inox,
      ),
    );
    const jt = canvas(256, 256),
      jx = new THREE.CanvasTexture(jt);
    jx.colorSpace = THREE.SRGBColorSpace;
    const d2 = new THREE.Mesh(new THREE.CircleGeometry(0.05, 40), new THREE.MeshBasicMaterial({ map: jx }));
    d2.rotation.x = -Math.PI / 2;
    d2.position.y = 0.0208;
    j.add(d2);
    B.jogs.push({ c: jt, t: jx, a: 0, m: d2, k: "" });
    dj.add(mesh([box(0.16, 0.004, 0.07, s * 0.3, TY + 0.002, -0.205)], M.fioret, false));
    for (let k = 0; k < 2; k++)
      mkBtn(
        dj,
        new THREE.BoxGeometry(0.034, 0.008, 0.02),
        bE(k ? 0x18ff50 : 0xffb020, 0.9),
        V(s * 0.285 + (s < 0 ? 1 : -1) * 0 - 0.12 + k * 0.045, TY + 0.004, 0.168),
        k ? { id: "play", type: "btn", label: "Play / pausa" } : { id: "cue", type: "btn", label: "CUE: ricomincia il brano" },
      );
    const pads = [];
    for (let k = 0; k < 6; k++)
      pads.push(box(0.03, 0.006, 0.012, s * 0.285 - 0.02 + (k % 3) * 0.038, TY + 0.003, 0.162 + ((k / 3) | 0) * 0.02));
    dj.add(mesh(pads, bE([0x18a0ff, 0xb030ff][s < 0 ? 0 : 1], 0.8), false));
  }
  const knobs = [];
  for (let r2 = 0; r2 < 4; r2++)
    for (let c2 = 0; c2 < 4; c2++)
      knobs.push(cyl(0.0085, 0.0098, 0.018, 14, -0.085 + c2 * 0.057, TY + 0.009, -0.128 + r2 * 0.026));
  dj.add(
    mesh(knobs, M.black),
    mesh(
      knobs
        .map((k) => {
          const b2 = k.clone();
          return b2;
        })
        .slice(0, 0)
        .concat([
          xf(new THREE.TorusGeometry(0.013, 0.002, 6, 20), -0.17, TY + 0.004, -0.21, Math.PI / 2),
          cyl(0.012, 0.013, 0.02, 18, -0.17, TY + 0.01, -0.21),
        ]),
      M.inox,
    ),
  );
  // cursori verticali: volume, bassi, alti (verso l'alto = più forte)
  const fader = (id, x, label) => {
    const k = new THREE.Group();
    k.position.set(x, TY, 0.05);
    dj.add(k);
    k.add(
      mesh([rbox(0.03, 0.016, 0.016, 0.003, 0, 0.01, 0)], M.black),
      mesh([box(0.03, 0.0015, 0.002, 0, 0.0185, 0)], M.sheetWhite, false),
    );
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.03, 0.15), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, TY + 0.012, 0.05);
    dj.add(hit);
    const c = (ctlF[id] = { id, type: "fader", label, v: 5, max: 10, knob: k });
    hit.userData.ctl = c;
    B.controls.push(hit);
  };
  fader("vol", -0.075, "VOLUME musica");
  fader("bassi", 0, "BASSI");
  fader("alti", 0.075, "ALTI");
  // cursore MICROFONO: orizzontale, sopra la scritta; verso la giostra = acceso
  {
    const k = new THREE.Group();
    k.position.set(-0.055, TY, 0.168);
    dj.add(k);
    const mm2 = bE(0xff2010, 0.1);
    k.add(mesh([rbox(0.02, 0.016, 0.026, 0.003, 0, 0.01, 0)], M.black));
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.002, 0.02), mm2);
    l2.position.y = 0.019;
    k.add(l2);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.036), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, TY + 0.012, 0.168);
    dj.add(hit);
    const c = (ctlF.mic = { id: "mic", type: "mic", label: "MICROFONO (E)", on: false, anim: 0, knob: k, mat: mm2 });
    hit.userData.ctl = c;
    B.controls.push(hit);
  }
  // schermo della console
  B.djCanvas = canvas(1024, 600);
  B.djTex = new THREE.CanvasTexture(B.djCanvas);
  B.djTex.colorSpace = THREE.SRGBColorSpace;
  B.djTex.anisotropy = 16;
  B.djMat = new THREE.MeshBasicMaterial({ map: B.djTex });
  const djs = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.246), B.djMat);
  djs.position.set(0, TY + 0.124, -0.188);
  djs.rotation.x = -0.5;
  dj.add(djs);
  B.djMesh = djs;
  djs.userData.ctl = { id: "dj", type: "dj", label: "" };
  B.controls.push(djs);
  dj.add(
    mesh([xf(rbox(0.448, 0.274, 0.016, 0.006), 0, TY + 0.1195, -0.1965, -0.5)], M.black),
    mesh([box(0.3, 0.016, 0.05, 0, TY + 0.008, -0.185)], M.blackMetal),
  );
  // dischi DJ (anche per la cassa della giostra dell'altro: chi guarda li disegna col suo stato)
  B.drawJogs = (dt, S, playing) => {
    B.jogs.forEach((j, i) => {
      j.a += dt * (playing && S.mains ? 3.49 : 0);
      // si ridisegna solo se cambia qualcosa e chi guarda e' vicino (il disco e' di 5 cm: da lontano non si vede)
      const k = (S.mains ? 1 : 0) + ":" + Math.round(j.a * 40);
      if (k === j.k) return;
      if (j.k && B.camPos && j.m.getWorldPosition(jogP).distanceToSquared(B.camPos) > 36) return;
      j.k = k;
      const q = j.c.getContext("2d");
      q.fillStyle = "#050608";
      q.fillRect(0, 0, 256, 256);
      if (S.mains) {
        q.strokeStyle = i ? "#3a6aff" : "#e8f0ff";
        q.lineWidth = 22;
        q.setLineDash([7, 5]);
        q.beginPath();
        q.arc(128, 128, 92, j.a, j.a + 5.6);
        q.stroke();
        q.setLineDash([]);
        q.fillStyle = "#dfe8ff";
        q.font = "bold 30px Arial";
        q.textAlign = "center";
        q.fillText("DENON", 128, 138);
        q.save();
        q.translate(128, 128);
        q.rotate(j.a);
        q.fillStyle = "#fff";
        q.fillRect(50, -3, 60, 6);
        q.restore();
      }
      j.t.needsUpdate = true;
    });
  };
  return ctlF;
}

/* microfono vintage appeso al suo cavo dal soffitto (H), come al Crazy Dance; mat = materiale della lucina (acceso/spento) */
export function vintageMic(g, MX, MY, MZ, H, mat) {
  const mic = [
    cyl(0.036, 0.036, 0.11, 24, MX, MY, MZ),
    xf(new THREE.SphereGeometry(0.036, 20, 10), MX, MY + 0.055, MZ),
    xf(new THREE.SphereGeometry(0.036, 20, 10), MX, MY - 0.055, MZ),
    cyl(0.018, 0.024, 0.05, 16, MX, MY + 0.105, MZ),
  ];
  for (let k = 0; k < 9; k++) mic.push(xf(new THREE.TorusGeometry(0.038, 0.0035, 6, 28), MX, MY - 0.05 + k * 0.0125, MZ, Math.PI / 2));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283;
    mic.push(cyl(0.003, 0.003, 0.1, 6, MX + Math.cos(a) * 0.039, MY, MZ + Math.sin(a) * 0.039));
  }
  const cab = new THREE.CatmullRomCurve3([
    new THREE.Vector3(MX + 0.02, H - 0.02, MZ),
    new THREE.Vector3(MX - 0.01, H - 0.25, MZ),
    new THREE.Vector3(MX + 0.015, Math.max(MY + 0.3, (H + MY) / 2), MZ),
    new THREE.Vector3(MX, MY + 0.12, MZ),
  ]);
  g.add(
    mesh(mic, M.inox),
    mesh([new THREE.TubeGeometry(cab, 30, 0.016, 8, false), cyl(0.03, 0.03, 0.02, 12, MX + 0.02, H - 0.01, MZ)], M.black),
    mesh([xf(new THREE.TorusGeometry(0.028, 0.007, 8, 24), MX, MY + 0.135, MZ, Math.PI / 2)], M.leather),
  );
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), mat);
  led.position.set(MX - 0.039, MY + 0.075, MZ);
  g.add(led);
}
