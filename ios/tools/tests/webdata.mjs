import { readFileSync } from 'node:fs';
const dir = process.env.CQ_DATA ? `file://${process.env.CQ_DATA}/` : new URL('../../../web/data/', import.meta.url);
const rd = (n) => JSON.parse(readFileSync(new URL(n, dir), 'utf8'));
export const DATA = { constants: rd('constants.json'), lessons: rd('lessons.json'), reference: rd('reference.json'), planDefault: rd('plan-default.json') };
