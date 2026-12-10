/* ===== FUN-LED: GLI EFFETTI SONO GLI STESSI PER TUTTE LE GIOSTRE =====
   Il programma (scelto sul touch o in automatico ogni 7 s) e il colore di ogni punto luce vengono da qui; le giostre
   dicono solo DOVE sono le loro luci (u, v = posizione 0..1 sulla giostra, seg = gruppo, id = numero) e quanto forte
   le accendono. La libreria dei programmi e' quella del Crazy Dance (FX in lightsfx.js). */
import { FX, PROGRAMS, SWATCH } from "./lightsfx.js";
export { FX, PROGRAMS, SWATCH };

// avanza il programma: tempo, cambio automatico ogni 7 s; restituisce il nome del programma in corso
export function funledStep(X, dt, fun) {
  X.t += dt * X.speed;
  if (X.auto && fun) {
    X.autoT += dt;
    if (X.autoT > 7) {
      X.autoT = 0;
      X.autoI = 1 + Math.floor(Math.random() * (PROGRAMS.length - 1));
      X.t = 0;
    }
  }
  const name = X.auto ? PROGRAMS[X.autoI] : X.program;
  X.current = name;
  return name;
}
// colore (in o: r, g, b) di un punto luce p col programma name al tempo t; sw = colore fisso scelto sul touch
export function funledColor(o, name, p, t, sw, ctx) {
  if (sw) {
    o.r = sw.r;
    o.g = sw.g;
    o.b = sw.b;
  } else (FX[name] || FX.Arcobaleno)(o, p, t, ctx || {});
  return o;
}
const fract = (x) => x - Math.floor(x);
// un punto luce: posizione sulla giostra e gruppo (per gli effetti che scorrono, a scacchi, casuali)
export const funledPoint = (id, u, v, seg = 0) => ({ id, u, v, seg, rnd: fract(Math.sin(id * 12.9898) * 43758.5453) });
