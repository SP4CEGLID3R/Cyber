// Minimalny ZIP (zapis i odczyt) bez bibliotek: metody 0 (bez kompresji) i 8 (deflate),
// kompresja przez CompressionStream('deflate-raw') wbudowany w przeglądarkę.
// Nazwy plików w UTF-8 (flaga 0x0800) — polskie znaki działają w Windows, macOS i Linux.

const enc = new TextEncoder();

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const canDeflate = () => typeof CompressionStream === 'function';

function dosTime(ms) {
  const d = new Date(ms || Date.now());
  const year = Math.max(1980, d.getFullYear());
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/**
 * Tworzy archiwum ZIP.
 * @param {{name: string, data?: string|Uint8Array, mtime?: number}[]} entries  folder = nazwa kończąca się „/” bez data; mtime w ms
 * @returns {Promise<Blob>}
 */
export async function makeZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const isDir = e.name.endsWith('/');
    const name = enc.encode(e.name);
    const raw = isDir ? new Uint8Array(0) : (typeof e.data === 'string' ? enc.encode(e.data) : (e.data || new Uint8Array(0)));
    const crc = crc32(raw);
    let method = 0;
    let body = raw;
    if (!isDir && raw.length > 64 && canDeflate()) {
      const z = await pipe(raw, new CompressionStream('deflate-raw'));
      if (z.length < raw.length) { method = 8; body = z; }
    }
    const { time, date } = dosTime(e.mtime);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, method, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, body.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, body);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 0x0314, true); // utworzone w „Unix”, wersja 2.0
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, method, true);
    cen.setUint16(12, time, true);
    cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, body.length, true);
    cen.setUint32(24, raw.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(38, isDir ? ((0o40755 << 16) | 0x10) >>> 0 : (0o100644 << 16) >>> 0, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + body.length;
  }
  const cenSize = central.reduce((s, b) => s + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cenSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

/**
 * Czyta archiwum ZIP (katalog centralny). Zwraca pliki i foldery.
 * @param {ArrayBuffer|Uint8Array} buf
 * @returns {Promise<{name: string, dir: boolean, data: Uint8Array}[]>}
 */
export async function readZip(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('To nie jest poprawny plik ZIP');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || p === 0xffffffff) throw new Error('Archiwa ZIP64 nie są obsługiwane — spakuj notatki zwykłym ZIP-em');
  const utf8 = new TextDecoder('utf-8');
  const cp437 = (bytes) => String.fromCharCode(...bytes); // stare archiwa bez flagi UTF-8: znaki ASCII wystarczą
  const out = [];
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Uszkodzony katalog ZIP');
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true);
    const xlen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const nameBytes = u8.subarray(p + 46, p + 46 + nlen);
    let name;
    try { name = flags & 0x0800 ? utf8.decode(nameBytes) : new TextDecoder('utf-8', { fatal: true }).decode(nameBytes); } catch (_) { name = cp437(nameBytes); }
    p += 46 + nlen + xlen + clen;
    name = name.replace(/\\/g, '/');
    if (name.endsWith('/')) { out.push({ name, dir: true, data: new Uint8Array(0) }); continue; }
    if (flags & 1) throw new Error(`Plik ${name} jest zaszyfrowany — spakuj notatki bez hasła`);
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const body = u8.subarray(start, start + csize);
    let data;
    if (method === 0) data = body.slice();
    else if (method === 8) data = await pipe(body, new DecompressionStream('deflate-raw'));
    else throw new Error(`Nieobsługiwana metoda kompresji (${method}) w pliku ${name}`);
    out.push({ name, dir: false, data });
  }
  return out;
}
