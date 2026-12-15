// Odpowiedniki zachowań Pythona potrzebne, żeby logika w przeglądarce dawała te same wyniki co serwer:
// czas ze stałym przesunięciem strefy (datetime.now().astimezone()), round() „do parzystej”,
// splitlines(), normalizacja tekstu, sha1, difflib.SequenceMatcher.ratio().

// ------------------------------------------------------------------ czas ----
const pad = (n, w = 2) => String(Math.trunc(Math.abs(n))).padStart(w, '0');

export class DT {
  /** ms — chwila (epoch ms), off — przesunięcie strefy w minutach na wschód od UTC (jak tzinfo w Pythonie). */
  constructor(ms, off) { this.ms = ms; this.off = off; }

  static now() { const d = new Date(); return new DT(d.getTime(), -d.getTimezoneOffset()); }

  static localOffsetAt(ms) { return -new Date(ms).getTimezoneOffset(); }

  /** datetime.fromisoformat(s); bez strefy → czas lokalny (jak parse_dt → astimezone()). Rzuca przy złym formacie. */
  static parse(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,6}))?)?)?(Z|[+-]\d{2}:?\d{2}(?::?\d{2}(?:\.\d+)?)?)?$/
      .exec(String(s ?? '').trim());
    if (!m) throw new Error(`Invalid isoformat string: ${s}`);
    const [, Y, Mo, D, h = '0', mi = '0', sec = '0', frac = ''] = m;
    const msFrac = frac ? Math.floor(Number(`0.${frac}`) * 1000) : 0;
    const wall = Date.UTC(+Y, +Mo - 1, +D, +h, +mi, +sec, msFrac);
    if (m[8] === undefined) {
      // czas „naiwny” → strefa lokalna dla tej chwili
      const guess = new Date(+Y, +Mo - 1, +D, +h, +mi, +sec, msFrac).getTime();
      return new DT(guess, DT.localOffsetAt(guess));
    }
    let off = 0;
    if (m[8] !== 'Z') {
      const z = m[8].replace(':', '');
      off = (z[0] === '-' ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5)));
    }
    return new DT(wall - off * 60000, off);
  }

  static tryParse(s) { try { return s ? DT.parse(s) : null; } catch (_) { return null; } }

  add(ms) { return new DT(this.ms + ms, this.off); }
  addMinutes(n) { return this.add(n * 60000); }
  addDays(n) { return this.add(n * 86400000); }
  _wall() { return new Date(this.ms + this.off * 60000); }

  /** isoformat(timespec="seconds") */
  iso() {
    const w = new Date(Math.floor((this.ms + this.off * 60000) / 1000) * 1000);
    const sign = this.off < 0 ? '-' : '+';
    return `${pad(w.getUTCFullYear(), 4)}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}T${pad(w.getUTCHours())}:`
      + `${pad(w.getUTCMinutes())}:${pad(w.getUTCSeconds())}${sign}${pad(Math.abs(this.off) / 60)}:${pad(Math.abs(this.off) % 60)}`;
  }

  /** .date().isoformat() */
  date() { return this.iso().slice(0, 10); }
  get hour() { return this._wall().getUTCHours(); }
  /** .timestamp() w sekundach */
  get ts() { return this.ms / 1000; }
}

/** (a - b).total_seconds() */
export const secondsBetween = (a, b) => (a.ms - b.ms) / 1000;

// ------------------------------------------------------------- daty (napisy RRRR-MM-DD) ----
const dUTC = (ds) => { const [y, m, d] = ds.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dateAdd = (ds, days) => fromUTC(dUTC(ds) + days * 86400000);
export const dateDiff = (a, b) => Math.round((dUTC(a) - dUTC(b)) / 86400000); // (a - b).days
export const weekdayOf = (ds) => (new Date(dUTC(ds)).getUTCDay() + 6) % 7;   // pon = 0
export const weekStart = (ds) => dateAdd(ds, -weekdayOf(ds));
export function isValidDate(ds) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) return false;
  return fromUTC(dUTC(ds)) === ds;
}
/** logic.to_date: data lokalna ze znacznika ISO (dla zapisów z przesunięciem — data w tej strefie). */
export function toDate(s) {
  s = String(s);
  if (s.length === 10) { if (!isValidDate(s)) throw new Error(`Invalid isoformat string: ${s}`); return s; }
  return DT.parse(s).date();
}

// ---------------------------------------------------------------- liczby ----
/** round() z Pythona: dokładna wartość binarna liczby, przy dokładnej połowie — do parzystej. */
export function pyRound(x, nd = 0) {
  if (!Number.isFinite(x) || x === 0) return x;
  const dv = new DataView(new ArrayBuffer(8));
  dv.setFloat64(0, x);
  const bits = dv.getBigUint64(0);
  const neg = bits >> 63n;
  const exp = Number((bits >> 52n) & 0x7ffn);
  let mant = bits & 0xfffffffffffffn;
  let e2;
  if (exp === 0) e2 = -1074; else { mant |= 1n << 52n; e2 = exp - 1075; }
  let num = mant * 10n ** BigInt(Math.max(0, nd));
  let den = nd < 0 ? 10n ** BigInt(-nd) : 1n;
  if (e2 >= 0) num <<= BigInt(e2); else den <<= BigInt(-e2);
  let q = num / den;
  const r2 = (num % den) * 2n;
  if (r2 > den || (r2 === den && q % 2n === 1n)) q += 1n;
  const v = parseFloat(`${q}e${-nd}`);
  return neg ? -v : v;
}

export const pyInt = (x) => {
  if (typeof x === 'boolean') return x ? 1 : 0;
  if (typeof x === 'number') { if (!Number.isFinite(x)) throw new TypeError('int'); return Math.trunc(x); }
  const s = String(x ?? '').trim();
  if (!/^[+-]?\d+$/.test(s.replace(/_/g, ''))) throw new TypeError(`invalid literal for int(): ${x}`);
  return parseInt(s.replace(/_/g, ''), 10);
};

export const pyFloat = (x) => {
  if (typeof x === 'number') return x;
  if (typeof x === 'boolean') return x ? 1 : 0;
  const s = String(x ?? '').trim();
  if (!s || !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$|^[+-]?(inf|infinity|nan)$/i.test(s)) throw new TypeError(`could not convert string to float: ${x}`);
  return Number(s);
};

/** bool() z Pythona */
export const truthy = (v) => {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === 'object') return Object.keys(v).length > 0;
  return Boolean(v);
};

// ---------------------------------------------------------------- tekst ----
export function splitlines(s) {
  const parts = String(s).split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/);
  if (parts.length && parts[parts.length - 1] === '') parts.pop();
  return parts;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
export function strip(s, chars) {
  s = String(s);
  if (chars === undefined) return s.replace(/^\s+|\s+$/gu, '');
  const c = escapeRe(chars);
  return s.replace(new RegExp(`^[${c}]+|[${c}]+$`, 'gu'), '');
}
export function lstrip(s, chars) {
  s = String(s);
  if (chars === undefined) return s.replace(/^\s+/u, '');
  return s.replace(new RegExp(`^[${escapeRe(chars)}]+`, 'u'), '');
}
export function rstrip(s, chars) {
  s = String(s);
  if (chars === undefined) return s.replace(/\s+$/u, '');
  return s.replace(new RegExp(`[${escapeRe(chars)}]+$`, 'u'), '');
}

/** _norm z lessons.py / questions.py */
export function norm(s) {
  s = String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
  return s.replace(/\s+/gu, ' ').trim();
}

/** Klasa „znaku słowa” Pythona (\w z Unicode) i granica słowa \b — do wyrażeń przeniesionych z Pythona. */
export const W = '[\\p{L}\\p{N}_]';
const B = '(?:(?<=[\\p{L}\\p{N}_])(?![\\p{L}\\p{N}_])|(?<![\\p{L}\\p{N}_])(?=[\\p{L}\\p{N}_]))';
/** Zamienia \b i \w w wyrażeniu z Pythona na wersje Unicode (poza klasami znaków). */
export function pyRegex(src, flags = '') {
  let out = '';
  let inClass = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') {
      const n = src[i + 1];
      if (!inClass && n === 'b') out += B;
      else if (!inClass && n === 'w') out += W;
      else if (inClass && n === 'w') out += '\\p{L}\\p{N}_';
      else out += c + n;
      i++;
      continue;
    }
    if (c === '[' && !inClass) inClass = true;
    else if (c === ']' && inClass) inClass = false;
    out += c;
  }
  return new RegExp(out, flags.includes('u') ? flags : `${flags}u`);
}

export const isDigits = (s) => /^\p{Nd}+$/u.test(s);

// ----------------------------------------------------------------- sha1 ----
export function sha1hex(str) {
  const bytes = new TextEncoder().encode(str);
  const ml = bytes.length;
  const withPad = new Uint8Array(((ml + 9 + 63) >> 6) << 6);
  withPad.set(bytes);
  withPad[ml] = 0x80;
  const dv = new DataView(withPad.buffer);
  const bits = ml * 8;
  dv.setUint32(withPad.length - 8, Math.floor(bits / 2 ** 32));
  dv.setUint32(withPad.length - 4, bits >>> 0);
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((x) => x.toString(16).padStart(8, '0')).join('');
}

// ------------------------------------------------------- losowe id ----
export function hexId(n) {
  const bytes = new Uint8Array(Math.ceil(n / 2));
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes) : bytes.forEach((_, i) => { bytes[i] = Math.floor(Math.random() * 256); });
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, n);
}

// ------------------------------------------- difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() ----
export function seqRatio(a, b) {
  a = Array.from(a); b = Array.from(b);
  const la = a.length, lb = b.length;
  if (!la && !lb) return 1;
  const b2j = new Map();
  b.forEach((ch, j) => { if (!b2j.has(ch)) b2j.set(ch, []); b2j.get(ch).push(j); });
  function longest(alo, ahi, blo, bhi) {
    let besti = alo, bestj = blo, bestsize = 0;
    let j2len = new Map();
    for (let i = alo; i < ahi; i++) {
      const nj = new Map();
      for (const j of b2j.get(a[i]) || []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) || 0) + 1;
        nj.set(j, k);
        if (k > bestsize) { besti = i - k + 1; bestj = j - k + 1; bestsize = k; }
      }
      j2len = nj;
    }
    while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) { besti--; bestj--; bestsize++; }
    while (besti + bestsize < ahi && bestj + bestsize < bhi && a[besti + bestsize] === b[bestj + bestsize]) bestsize++;
    return [besti, bestj, bestsize];
  }
  let matches = 0;
  const queue = [[0, la, 0, lb]];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop();
    const [i, j, k] = longest(alo, ahi, blo, bhi);
    if (k) {
      matches += k;
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
  }
  return (2 * matches) / (la + lb);
}

// ---------------------------------------------------------------- inne ----
export const deepcopy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

/** Porównanie krotek jak w Pythonie (do sortowania po kluczu). */
export function cmpTuple(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (x === y) continue;
    if (x === null || x === undefined) return -1;
    if (y === null || y === undefined) return 1;
    return x < y ? -1 : 1;
  }
  return a.length - b.length;
}
export const sortBy = (arr, key, reverse = false) =>
  arr.map((v, i) => [key(v), i, v]).sort((p, q) => (reverse ? cmpTuple(q[0], p[0]) : cmpTuple(p[0], q[0])) || p[1] - q[1]).map((x) => x[2]);

export class HTTPError extends Error {
  constructor(status, detail) { super(detail); this.status = status; this.detail = detail; }
}
