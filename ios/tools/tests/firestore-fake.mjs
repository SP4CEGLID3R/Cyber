// Mała atrapa Firestore REST (get, list, commit z warunkami) z regułą „base == id” z firestore.rules.
// Prawdziwe reguły sprawdza test na emulatorze; ta atrapa pozwala testować scalanie bez Javy.
export function fakeFirestore({ allow = ['alice'] } = {}) {
  const docs = new Map();
  let t = 0;
  const stamp = () => `2026-01-01T00:00:00.${String(++t).padStart(6, '0')}Z`;
  for (const u of allow) docs.set(`allow/${u}`, { fields: {}, ut: stamp() });
  const srv = { docs, before: null, commits: 0, reads: 0 };
  const reply = (status, data) => ({ status, text: JSON.stringify(data) });
  const fail = (status, code) => reply(status, { error: { status: code, message: code } });
  srv.net = async ({ method, url, body }) => {
    const u = new URL(url);
    const path = u.pathname.replace(/^\/v1\/projects\/[^/]+\/databases\/\(default\)\/documents/, '');
    const pre = '/projects/x/databases/(default)/documents/';
    if (method === 'POST' && path === ':commit') {
      if (srv.before) { const f = srv.before; srv.before = null; await f(); }
      const { writes } = JSON.parse(body);
      const key = (n) => n.replace(/^projects\/[^/]+\/databases\/\(default\)\/documents\//, '');
      for (const w of writes) {
        const cur = docs.get(key(w.update ? w.update.name : w.delete));
        const c = w.currentDocument;
        if (w.update && /^users\/[^/]+\/files\/[^/]+$/.test(key(w.update.name)) && cur && cur.fields.id && (w.update.fields.base || {}).stringValue !== cur.fields.id.stringValue) return fail(403, 'PERMISSION_DENIED');
        if (c && c.exists === false && cur) return fail(409, 'ALREADY_EXISTS');
        if (c && c.updateTime && !cur) return fail(404, 'NOT_FOUND');
        if (c && c.updateTime && cur.ut !== c.updateTime) return fail(400, 'FAILED_PRECONDITION');
      }
      srv.commits++;
      const ut = stamp();
      for (const w of writes) if (w.update) docs.set(key(w.update.name), { fields: w.update.fields, ut }); else docs.delete(key(w.delete));
      return reply(200, { commitTime: ut, writeResults: writes.map((w) => (w.update ? { updateTime: ut } : {})) });
    }
    srv.reads++;
    const p = path.slice(1).split('/').map(decodeURIComponent).join('/');
    if (p.split('/').length % 2) {
      const all = [...docs].filter(([k]) => k.startsWith(`${p}/`) && k.split('/').length === p.split('/').length + 1).sort();
      const from = Number(u.searchParams.get('pageToken') || 0);
      const page = all.slice(from, from + 300);
      return reply(200, { documents: page.map(([k, d]) => ({ name: pre.slice(1) + k, fields: d.fields, updateTime: d.ut })), ...(from + 300 < all.length ? { nextPageToken: String(from + 300) } : {}) });
    }
    const d = docs.get(p);
    return d ? reply(200, { name: pre.slice(1) + p, fields: d.fields, updateTime: d.ut }) : fail(404, 'NOT_FOUND');
  };
  /** Treść pliku złożona z części, jak odczyta ją wersja web. */
  srv.file = (uid, name) => {
    const m = docs.get(`users/${uid}/files/${name}`);
    if (!m) return null;
    let s = '';
    for (let i = 0; i < Number(m.fields.parts.integerValue); i++) s += docs.get(`users/${uid}/files/${name}/parts/${i}`).fields.d.stringValue;
    return JSON.parse(s);
  };
  srv.note = (uid, path) => { const d = docs.get(`users/${uid}/notes/${encodeURIComponent(path)}`); return d ? d.fields.content.stringValue : null; };
  return srv;
}
