// ZIP (zip.js) i import/eksport notatek w backendzie JS. Zgodność z zipfile Pythona.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, makeZip, readZip } from '../web-src/static/web/zip.js';
import { NotesFS, Vault } from '../web-src/static/web/backend/vault.js';
import { setData } from '../web-src/static/web/backend/data.js';

const dir = mkdtempSync(join(tmpdir(), 'cqzip-'));
const long = 'Zażółć gęślą jaźń. '.repeat(200);

test('crc32 zgodny ze wzorcem', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('ZIP z JS czyta Python (polskie nazwy, deflate, foldery)', async () => {
  const blob = await makeZip([
    { name: 'V/' }, { name: 'V/10-Pojecia/' },
    { name: 'V/10-Pojecia/Łódź — notatka.md', data: long, mtime: Date.UTC(2026, 11, 15, 10) },
    { name: 'V/krótka.md', data: '# a' },
  ]);
  const f = join(dir, 'js.zip');
  writeFileSync(f, Buffer.from(await blob.arrayBuffer()));
  const out = JSON.parse(execFileSync('python3', ['-I', '-c', `
import zipfile, json, sys
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
print(json.dumps({i.filename: [z.read(i).decode(), i.compress_type] for i in z.infolist()}))`, f]).toString());
  assert.equal(out['V/10-Pojecia/Łódź — notatka.md'][0], long);
  assert.equal(out['V/10-Pojecia/Łódź — notatka.md'][1], 8);
  assert.equal(out['V/krótka.md'][0], '# a');
  assert.ok('V/10-Pojecia/' in out);
});

test('ZIP z Pythona czyta JS (deflate i stored)', async () => {
  const f = join(dir, 'py.zip');
  execFileSync('python3', ['-I', '-c', `
import zipfile, sys
with zipfile.ZipFile(sys.argv[1], 'w') as z:
    z.writestr('MójVault/', '')
    z.writestr(zipfile.ZipInfo('MójVault/30-Writeupy/HTB Lame.md'), 'ż' * 5000, compress_type=zipfile.ZIP_DEFLATED)
    z.writestr('MójVault/a.md', 'abc', compress_type=zipfile.ZIP_STORED)
    z.writestr('MójVault/.obsidian/app.json', '{}')`, f]);
  const entries = await readZip(readFileSync(f));
  const byName = Object.fromEntries(entries.map((e) => [e.name, e]));
  assert.equal(new TextDecoder().decode(byName['MójVault/30-Writeupy/HTB Lame.md'].data), 'ż'.repeat(5000));
  assert.equal(new TextDecoder().decode(byName['MójVault/a.md'].data), 'abc');
  assert.ok(byName['MójVault/'].dir);
});

test('import notatek nic nie nadpisuje', () => {
  setData({ constants: { STANDARD_FOLDERS: [], TEMPLATES: {} }, lessons: {}, reference: {}, planDefault: {} });
  const fs = new NotesFS();
  fs.maxChars = 100;
  fs.load([{ path: '10-Pojecia/A.md', content: 'stara' }, { path: 'B.md', content: 'same' }]);
  const v = new Vault(fs);
  const r = v.importNotes([
    { path: '10-Pojecia/A.md', content: 'nowa' },
    { path: 'B.md', content: '﻿same' },
    { path: 'C/D.md', content: 'x' },
    { path: '.obsidian/x.md', content: 'x' },
    { path: 'obraz.png', content: 'x' },
    { path: 'duza.md', content: 'x'.repeat(101) },
    { path: '10-Pojecia/A.md', content: 'jeszcze inna' },
  ]);
  assert.deepEqual(r.added, ['C/D.md']);
  assert.deepEqual(r.same, ['B.md']);
  assert.deepEqual(r.copies, [{ from: '10-Pojecia/A.md', to: '10-Pojecia/A (import).md' }, { from: '10-Pojecia/A.md', to: '10-Pojecia/A (import) 2.md' }]);
  assert.equal(r.skipped.length, 3);
  assert.equal(fs.files.get('10-Pojecia/A.md').content, 'stara');
  const exp = v.exportAll();
  assert.deepEqual(exp.notes.map((n) => n.path).sort(), ['10-Pojecia/A (import) 2.md', '10-Pojecia/A (import).md', '10-Pojecia/A.md', 'B.md', 'C/D.md']);
});
