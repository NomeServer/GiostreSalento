// Specchio della giostra in binario: molto piu' piccolo del JSON.
// Pezzi:     [indice, maschera, ...valori]  maschera: 1 posizione (3 float32), 2 rotazione (4 int16), 4 scala (3 float32),
//            8 visibile (uint8), 16 genitore (int16), 32 fermo (si e' appena fermato: nessun valore)
// Materiali: [indice, maschera, ...valori]  maschera: 1 colore (3), 2 emissivo (3), 4 intensita' emissiva, 8 opacita' (float32)
// Colori delle istanze: uint16 (valore x 100), matrici delle istanze: float32. Il resto (piccolo) va in JSON in testa.
export const NB = { POS: 1, ROT: 2, SCL: 4, VIS: 8, PAR: 16, REST: 32 };
export const MB = { COL: 1, EMI: 2, EI: 4, OP: 8 };
const MAGIC = 77,
  VER = 1,
  enc = new TextEncoder(),
  dec = new TextDecoder();
const nodeVals = (k) => (k & 1 ? 3 : 0) + (k & 2 ? 4 : 0) + (k & 4 ? 3 : 0) + (k & 8 ? 1 : 0) + (k & 16 ? 1 : 0);
const nodeBytes = (k) => (k & 1 ? 12 : 0) + (k & 2 ? 8 : 0) + (k & 4 ? 12 : 0) + (k & 8 ? 1 : 0) + (k & 16 ? 2 : 0);
const matVals = (k) => (k & 1 ? 3 : 0) + (k & 2 ? 3 : 0) + (k & 4 ? 1 : 0) + (k & 8 ? 1 : 0);
const BIG = new Set(["n", "m", "ic", "im"]);

export function packMirror(o) {
  const meta = {};
  for (const k in o) if (!BIG.has(k)) meta[k] = o[k];
  const mb = enc.encode(JSON.stringify(meta));
  let size = 2 + 4 + mb.length + 16;
  for (const e of o.n) size += 3 + nodeBytes(e[1]);
  for (const e of o.m) size += 3 + matVals(e[1]) * 4;
  for (const [, c] of o.ic) size += 6 + c.length * 2;
  for (const [, c] of o.im) size += 6 + c.length * 4;
  const buf = new ArrayBuffer(size),
    v = new DataView(buf);
  let p = 0;
  v.setUint8(p++, MAGIC);
  v.setUint8(p++, VER);
  v.setUint32(p, mb.length, true);
  p += 4;
  new Uint8Array(buf, p, mb.length).set(mb);
  p += mb.length;
  v.setUint32(p, o.n.length, true);
  p += 4;
  for (const e of o.n) {
    const k = e[1];
    v.setUint16(p, e[0], true);
    v.setUint8(p + 2, k);
    p += 3;
    let j = 2;
    if (k & 1) for (let q = 0; q < 3; q++, p += 4) v.setFloat32(p, e[j++], true);
    if (k & 2) for (let q = 0; q < 4; q++, p += 2) v.setInt16(p, Math.round(Math.max(-1, Math.min(1, e[j++])) * 32767), true);
    if (k & 4) for (let q = 0; q < 3; q++, p += 4) v.setFloat32(p, e[j++], true);
    if (k & 8) v.setUint8(p++, e[j++] ? 1 : 0);
    if (k & 16) {
      v.setInt16(p, e[j++], true);
      p += 2;
    }
  }
  v.setUint32(p, o.m.length, true);
  p += 4;
  for (const e of o.m) {
    v.setUint16(p, e[0], true);
    v.setUint8(p + 2, e[1]);
    p += 3;
    for (let j = 2; j < e.length; j++, p += 4) v.setFloat32(p, e[j], true);
  }
  v.setUint32(p, o.ic.length, true);
  p += 4;
  for (const [i, c] of o.ic) {
    v.setUint16(p, i, true);
    v.setUint32(p + 2, c.length, true);
    p += 6;
    for (let j = 0; j < c.length; j++, p += 2) v.setUint16(p, Math.max(0, Math.min(65535, c[j])), true);
  }
  v.setUint32(p, o.im.length, true);
  p += 4;
  for (const [i, c] of o.im) {
    v.setUint16(p, i, true);
    v.setUint32(p + 2, c.length, true);
    p += 6;
    for (let j = 0; j < c.length; j++, p += 4) v.setFloat32(p, c[j], true);
  }
  return p === size ? buf : buf.slice(0, p);
}

export const isMirrorPack = (buf) => buf.byteLength > 6 && new DataView(buf).getUint8(0) === MAGIC;

export function unpackMirror(buf) {
  const v = new DataView(buf);
  let p = 0;
  if (v.getUint8(p++) !== MAGIC || v.getUint8(p++) !== VER) return null;
  const ml = v.getUint32(p, true);
  p += 4;
  const o = JSON.parse(dec.decode(new Uint8Array(buf, p, ml)));
  p += ml;
  const nn = v.getUint32(p, true);
  p += 4;
  o.n = new Array(nn);
  for (let a = 0; a < nn; a++) {
    const i = v.getUint16(p, true),
      k = v.getUint8(p + 2),
      e = [i, k];
    p += 3;
    if (k & 1) for (let q = 0; q < 3; q++, p += 4) e.push(v.getFloat32(p, true));
    if (k & 2) for (let q = 0; q < 4; q++, p += 2) e.push(v.getInt16(p, true) / 32767);
    if (k & 4) for (let q = 0; q < 3; q++, p += 4) e.push(v.getFloat32(p, true));
    if (k & 8) e.push(v.getUint8(p++));
    if (k & 16) {
      e.push(v.getInt16(p, true));
      p += 2;
    }
    o.n[a] = e;
  }
  const nm = v.getUint32(p, true);
  p += 4;
  o.m = new Array(nm);
  for (let a = 0; a < nm; a++) {
    const e = [v.getUint16(p, true), v.getUint8(p + 2)];
    p += 3;
    for (let j = matVals(e[1]); j > 0; j--, p += 4) e.push(v.getFloat32(p, true));
    o.m[a] = e;
  }
  const ni = v.getUint32(p, true);
  p += 4;
  o.ic = new Array(ni);
  for (let a = 0; a < ni; a++) {
    const i = v.getUint16(p, true),
      len = v.getUint32(p + 2, true);
    p += 6;
    const c = new Array(len);
    for (let j = 0; j < len; j++, p += 2) c[j] = v.getUint16(p, true);
    o.ic[a] = [i, c];
  }
  const nx = v.getUint32(p, true);
  p += 4;
  o.im = new Array(nx);
  for (let a = 0; a < nx; a++) {
    const i = v.getUint16(p, true),
      len = v.getUint32(p + 2, true);
    p += 6;
    const c = new Array(len);
    for (let j = 0; j < len; j++, p += 4) c[j] = v.getFloat32(p, true);
    o.im[a] = [i, c];
  }
  return o;
}
export { nodeVals };
