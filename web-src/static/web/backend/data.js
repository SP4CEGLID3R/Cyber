// Dane wbudowane w aplikację (budowane z Pythona: tools/build_web.py → /data/*.json).
export const D = {
  C: null,          // constants.json (stałe planu, odznaki, szablony notatek…)
  lessons: null,    // lessons.json {weeks: {num: meta}, days: {"num|wd": lekcja}}
  reference: null,  // reference.json {glossary, flags}
  planDefault: null,
};

export function setData({ constants, lessons, reference, planDefault }) {
  D.C = constants;
  D.lessons = lessons;
  D.reference = reference;
  D.planDefault = planDefault;
}

export async function loadData(base = '/data/') {
  const get = async (n) => {
    const r = await fetch(base + n);
    if (!r.ok) throw new Error(`Nie mogę wczytać ${n} (${r.status})`);
    return r.json();
  };
  const [constants, lessons, reference, planDefault] = await Promise.all(
    ['constants.json', 'lessons.json', 'reference.json', 'plan-default.json'].map(get));
  setData({ constants, lessons, reference, planDefault });
}
