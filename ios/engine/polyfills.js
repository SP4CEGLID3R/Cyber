// JavaScriptCore ma sam język: bez URL, TextEncoder, crypto i console. Tu tylko to, czego używa logika aplikacji.
const G = globalThis;
const host = (name, fallback) => (typeof G[name] === 'function' ? G[name] : fallback);

if (!G.console) {
  const log = (...a) => host('__cq_log', () => {})(a.map((x) => (x instanceof Error ? `${x.message}` : String(x))).join(' '));
  G.console = { log, info: log, warn: log, error: log, debug: () => {} };
}

if (!G.TextEncoder) {
  G.TextEncoder = class TextEncoder {
    encode(str) {
      const s = String(str ?? '');
      const out = new Uint8Array(s.length * 3);
      let n = 0;
      for (let i = 0; i < s.length; i++) {
        let c = s.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdfff) { // para zastępcza → jeden znak; samotna połówka → U+FFFD (jak w przeglądarce)
          const d = c < 0xdc00 && i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
          if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } else c = 0xfffd;
        }
        if (c < 0x80) out[n++] = c;
        else if (c < 0x800) { out[n++] = 0xc0 | (c >> 6); out[n++] = 0x80 | (c & 63); } else if (c < 0x10000) {
          out[n++] = 0xe0 | (c >> 12); out[n++] = 0x80 | ((c >> 6) & 63); out[n++] = 0x80 | (c & 63);
        } else { out[n++] = 0xf0 | (c >> 18); out[n++] = 0x80 | ((c >> 12) & 63); out[n++] = 0x80 | ((c >> 6) & 63); out[n++] = 0x80 | (c & 63); }
      }
      return out.slice(0, n);
    }
  };
}

// Pliki dekoduje Swift, więc tu przychodzi już tekst; zostaje usunięcie znacznika BOM (jak robi to TextDecoder).
if (!G.TextDecoder) G.TextDecoder = class TextDecoder { decode(x) { return String(x ?? '').replace(/^\uFEFF/, ''); } };

if (!G.URL) {
  const dec = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (_) { return s; } };
  class Params {
    constructor(q) { this.list = q.split('&').filter(Boolean).map((p) => { const i = p.indexOf('='); return i < 0 ? [dec(p), ''] : [dec(p.slice(0, i)), dec(p.slice(i + 1))]; }); }
    get(k) { const f = this.list.find((x) => x[0] === k); return f ? f[1] : null; }
    has(k) { return this.list.some((x) => x[0] === k); }
  }
  /** Tylko adresy wewnętrzne („/api/…?a=b”): ścieżka zostaje zakodowana, parametry są dekodowane. */
  G.URL = class URL {
    constructor(url) {
      const s = String(url).replace(/^[a-z]+:\/\/[^/]*/i, '').replace(/#.*$/, '');
      const i = s.indexOf('?');
      this.pathname = (i < 0 ? s : s.slice(0, i)) || '/';
      this.search = i < 0 ? '' : s.slice(i);
      this.searchParams = new Params(i < 0 ? '' : s.slice(i + 1));
    }
  };
}

if (!G.crypto && typeof G.__cq_random === 'function') {
  G.crypto = { getRandomValues(a) {
    const hex = G.__cq_random(a.length);
    for (let i = 0; i < a.length; i++) a[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return a;
  } };
}
