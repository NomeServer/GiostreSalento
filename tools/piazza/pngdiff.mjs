// Confronto pixel per pixel di due foto PNG (le foto di Edge: 8 bit, RGB o RGBA, non interlacciate), senza librerie:
// differenza media, pixel diversi (oltre la soglia su almeno un canale), il riquadro che li contiene, e una foto della
// differenza (pixel diversi in rosso pieno sull'immagine A scurita).
// Uso: node tools/piazza/pngdiff.mjs a.png b.png [soglia=24] [uscita.png]
import fs from "fs";
import zlib from "zlib";
export function leggi(f) {
  const b = fs.readFileSync(f);
  let o = 8,
    w = 0,
    h = 0,
    ct = 0,
    idat = [];
  while (o < b.length) {
    const n = b.readUInt32BE(o),
      t = b.toString("ascii", o + 4, o + 8),
      d = b.subarray(o + 8, o + 8 + n);
    if (t === "IHDR") {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      if (d[8] !== 8 || d[12] !== 0) throw new Error(f + ": solo 8 bit non interlacciato");
      ct = d[9];
    } else if (t === "IDAT") idat.push(d);
    o += 12 + n;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (!bpp) throw new Error(f + ": solo RGB o RGBA");
  const raw = zlib.inflateSync(Buffer.concat(idat)),
    st = w * bpp,
    px = Buffer.alloc(w * h * 3);
  let prev = Buffer.alloc(st),
    cur = Buffer.alloc(st);
  for (let y = 0; y < h; y++) {
    const f0 = raw[y * (st + 1)],
      s = raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1));
    for (let i = 0; i < st; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0,
        u = prev[i],
        c = i >= bpp ? prev[i - bpp] : 0;
      let v = s[i];
      if (f0 === 1) v += a;
      else if (f0 === 2) v += u;
      else if (f0 === 3) v += (a + u) >> 1;
      else if (f0 === 4) {
        const p = a + u - c,
          pa = Math.abs(p - a),
          pb = Math.abs(p - u),
          pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) px[(y * w + x) * 3 + k] = cur[x * bpp + k];
    [prev, cur] = [cur, prev];
  }
  return { w, h, px };
}
export function scrivi(f, w, h, px) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const crc = (buf) => {
    let c = ~0;
    for (const x of buf) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    return ~c >>> 0;
  };
  const ch = (t, d) => {
    const l = Buffer.alloc(4),
      td = Buffer.concat([Buffer.from(t, "ascii"), d]),
      c = Buffer.alloc(4);
    l.writeUInt32BE(d.length);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([l, td, c]);
  };
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(w, 0);
  ih.writeUInt32BE(h, 4);
  ih[8] = 8;
  ih[9] = 2;
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ih), ch("IDAT", zlib.deflateSync(raw)), ch("IEND", Buffer.alloc(0))]));
}
export function confronta(fa, fb, soglia = 24, out = null) {
  const A = leggi(fa),
    B = leggi(fb);
  if (A.w !== B.w || A.h !== B.h) throw new Error("dimensioni diverse");
  let somma = 0,
    n = 0,
    x0 = A.w,
    y0 = A.h,
    x1 = -1,
    y1 = -1;
  const D = out ? Buffer.alloc(A.px.length) : null;
  for (let i = 0, p = 0; p < A.w * A.h; p++, i += 3) {
    const d = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2]));
    somma += (Math.abs(A.px[i] - B.px[i]) + Math.abs(A.px[i + 1] - B.px[i + 1]) + Math.abs(A.px[i + 2] - B.px[i + 2])) / 3;
    const diverso = d > soglia;
    if (diverso) {
      n++;
      const x = p % A.w,
        y = (p / A.w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (D) {
      if (diverso) (D[i] = 255), (D[i + 1] = 0), (D[i + 2] = 0);
      else for (let k = 0; k < 3; k++) D[i + k] = A.px[i + k] * 0.35;
    }
  }
  if (D) scrivi(out, A.w, A.h, D);
  return { mediaDiff: +(somma / (A.w * A.h)).toFixed(3), pixelDiversi: n, percento: +((100 * n) / (A.w * A.h)).toFixed(3), riquadro: n ? [x0, y0, x1, y1] : null };
}
if (process.argv[1] && process.argv[1].endsWith("pngdiff.mjs") && process.argv[3])
  console.log(JSON.stringify(confronta(process.argv[2], process.argv[3], +(process.argv[4] || 24), process.argv[5] || null)));
