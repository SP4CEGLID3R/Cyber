// Przeniesienie danych: „Pełna kopia” z wersji lokalnej (Python) → wczytanie w wersji web (JS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setData } from '../web-src/static/web/backend/data.js';
import { readZip } from '../web-src/static/web/zip.js';
import { Backend } from '../web-src/static/web/backend/app.js';
import { NotesFS } from '../web-src/static/web/backend/vault.js';
import { DT } from '../web-src/static/web/backend/py.js';

const PY = `
import io, json, random, sys, tempfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from fastapi.testclient import TestClient
from cyberquest.server import create_app
tmp = Path(tempfile.mkdtemp())
now = datetime(2026, 12, 15, 9, 0, tzinfo=timezone(timedelta(hours=1)))
c = TestClient(create_app(tmp, tmp / "data", rng=random.Random(1), clock=lambda: now), base_url="http://127.0.0.1:8765")
day = c.get("/api/today").json()["today"]["day"]
for s in day["steps"][:2]:
    c.post(f"/api/steps/{s['id']}", json={"done": True})
c.post("/api/time", json={"minutes": 30, "topic": "nmap"})
c.post("/api/notes/new", json={"template": "writeup", "title": "HTB Lame"})
c.put("/api/settings", json={"daily_goal_minutes": 45})
sys.stdout.buffer.write(c.get("/api/export/backup").content)
open(sys.argv[2], "w").write(json.dumps(c.get("/api/summary").json()))
`;

test('kopia z wersji lokalnej wczytana w wersji web daje ten sam stan', async () => {
  const sumFile = `${process.env.TMPDIR || '/tmp'}/cq-restore-summary.json`;
  const zip = execFileSync('python3', ['-c', PY, new URL('..', import.meta.url).pathname, sumFile], { env: { ...process.env, TZ: 'Europe/Warsaw' } });
  const pySummary = JSON.parse(readFileSync(sumFile, 'utf8'));
  const rd = (n) => JSON.parse(readFileSync(new URL(`../web/data/${n}`, import.meta.url), 'utf8'));
  setData({ constants: rd('constants.json'), lessons: rd('lessons.json'), reference: rd('reference.json'), planDefault: rd('plan-default.json') });
  const entries = await readZip(zip);
  const data = {};
  const notes = [];
  for (const e of entries) {
    if (e.dir) continue;
    const m = /^data\/(.+\.json)$/.exec(e.name);
    if (m) data[m[1]] = JSON.parse(new TextDecoder().decode(e.data));
    else if (e.name.startsWith('vault/')) notes.push({ path: e.name.slice(6), content: new TextDecoder().decode(e.data) });
  }
  const be = new Backend({ notes: new NotesFS(), clock: () => DT.parse('2026-12-15T09:00:00+01:00'), platform: 'test' });
  const r = await be.handle('POST', '/api/account/restore', { files: data });
  assert.deepEqual(r.restored.sort(), ['plan.json', 'progress.json', 'settings.json', 'time_log.json']);
  const imp = await be.handle('POST', '/api/notes/import', { files: notes });
  assert.equal(imp.added.length, 1);
  const js = await be.handle('GET', '/api/summary');
  for (const k of ['xp', 'level', 'today_id', 'streak', 'reviews']) assert.deepEqual(js[k], pySummary[k], k);
  assert.equal(js.settings.daily_goal_minutes, 45);
  await assert.rejects(be.handle('POST', '/api/account/restore', { files: { 'plan.json': { x: 1 } } }), /brak listy etapów/);
  await assert.rejects(be.handle('POST', '/api/account/restore', { files: {} }), /nie ma plików danych/);
  assert.deepEqual((await be.handle('GET', '/api/summary')).xp, pySummary.xp); // błędna kopia nic nie zmieniła
});
