// Ritaglio affiancato di due (o piu') foto PNG, ingrandito: node tools/piazza/ritaglio.mjs uscita.png x0 y0 x1 y1 scala a.png b.png [...]
import { leggi, scrivi } from "./pngdiff.mjs";
const [out, x0, y0, x1, y1, k, ...fs] = process.argv.slice(2);
const X0 = +x0, Y0 = +y0, W = +x1 - X0, H = +y1 - Y0, K = +k;
const ims = fs.map(leggi), OW = W * K * ims.length + 4 * (ims.length - 1), OH = H * K, px = Buffer.alloc(OW * OH * 3, 255);
ims.forEach((im, n) => {
  for (let y = 0; y < OH; y++) for (let x = 0; x < W * K; x++) {
    const s = ((Y0 + ((y / K) | 0)) * im.w + X0 + ((x / K) | 0)) * 3, d = (y * OW + n * (W * K + 4) + x) * 3;
    px[d] = im.px[s]; px[d + 1] = im.px[s + 1]; px[d + 2] = im.px[s + 2];
  }
});
scrivi(out, OW, OH, px);
