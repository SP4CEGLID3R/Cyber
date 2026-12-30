// Wzorzec: oryginalne moduły web z podmienionym zegarem. Użycie: TZ=… node reference.mjs scenariusz > out.json
import { DATA } from './webdata.mjs';
import { MOCK, SCENARIOS, drive } from './scenarios.mjs';
import { Backend } from '../../../web-src/static/web/backend/app.js';
import { NotesFS } from '../../../web-src/static/web/backend/vault.js';
import { setData } from '../../../web-src/static/web/backend/data.js';

const clock = (0, eval)(MOCK);
const sc = SCENARIOS[process.argv[2]];
clock.set(new Date(sc.start).getTime());
setData(DATA);
const notes = new NotesFS();
const be = new Backend({ notes, platform: process.argv[3] || 'web' });
const out = await drive(sc, { clock, call: (m, u, b) => be.handle(m, u, b), note: (p, c) => notes.write(p, c) });
process.stdout.write(JSON.stringify(out));
