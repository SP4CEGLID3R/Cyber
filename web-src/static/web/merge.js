// Scalanie dwóch wersji danych (inna karta, inne urządzenie, praca offline) — bez pytania użytkownika.
// Zasada: niczego nie gubić. Usunięcie liczy się tylko wtedy, gdy znamy wspólną wersję bazową.

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);

/** Równość struktur (kolejność kluczy w obiekcie nie ma znaczenia). */
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObj(a) && isObj(b)) {
    const k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every((x) => own(b, x) && same(a[x], b[x]));
  }
  return false;
}

const canon = (x) => JSON.stringify(x, (_, v) => (isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
const itemKey = (x) => (isObj(x) && x.id !== undefined ? `#${x.id}` : canon(x));

// Karta powtórki (last) i pozycja w lekcji (at) to jedna całość: wygrywa nowsza, pól nie mieszamy.
const STAMPS = ['last', 'at'];
function newer(mine, theirs) {
  for (const k of STAMPS) {
    if (typeof mine[k] === 'string' && typeof theirs[k] === 'string' && Object.keys(mine).length > 1) {
      return Date.parse(mine[k]) > Date.parse(theirs[k]) ? mine : theirs;
    }
  }
  return null;
}

function mergeArrays(base, mine, theirs) {
  const b = new Map((base || []).map((x) => [itemKey(x), x]));
  const m = new Map(mine.map((x) => [itemKey(x), x]));
  const out = [];
  const seen = new Set();
  for (const t of theirs) {
    const k = itemKey(t);
    if (seen.has(k)) continue;
    seen.add(k);
    if (m.has(k)) out.push(merge3(b.get(k), m.get(k), t));
    else if (!(b.has(k) && same(b.get(k), t))) out.push(t); // ja usunąłem i nikt tego nie zmienił → znika
  }
  let added = false;
  for (const x of mine) {
    const k = itemKey(x);
    if (seen.has(k)) continue;
    seen.add(k);
    if (b.has(k) && same(b.get(k), x)) continue; // usunięte po drugiej stronie
    out.push(x);
    added = true;
  }
  // dzienniki zdarzeń (odpowiedzi, powtórki, wpisy) trzymamy chronologicznie
  if (added && out.every((x) => isObj(x) && typeof x.ts === 'string')) out.sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts));
  return out;
}

/**
 * base — ostatnia wspólna wersja (undefined, gdy nieznana), mine — ta karta, theirs — wersja z konta.
 * Bez wersji bazowej: kolekcje łączymy, a pojedyncze wartości bierzemy z konta.
 */
export function merge3(base, mine, theirs) {
  if (same(mine, theirs)) return theirs;
  if (base !== undefined) {
    if (same(base, mine)) return theirs;
    if (same(base, theirs)) return mine;
  }
  if (isObj(mine) && isObj(theirs)) {
    const whole = newer(mine, theirs);
    if (whole) return whole;
    const out = {};
    for (const k of [...Object.keys(theirs), ...Object.keys(mine).filter((x) => !own(theirs, x))]) {
      const inM = own(mine, k), inT = own(theirs, k);
      const bv = own(base, k) ? base[k] : undefined;
      if (inM && inT) out[k] = merge3(bv, mine[k], theirs[k]);
      else if (bv !== undefined && same(bv, inM ? mine[k] : theirs[k])) continue; // usunięte po jednej stronie
      else out[k] = inM ? mine[k] : theirs[k];
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeArrays(Array.isArray(base) ? base : undefined, mine, theirs);
  return base === undefined ? theirs : mine;
}
