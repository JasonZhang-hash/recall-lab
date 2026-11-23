import fs from 'node:fs';
import path from 'node:path';

const phase = process.argv[2];
if (!/^\d\d$/.test(phase ?? '')) throw new Error('Usage: node scripts/apply-rewritten-phase.mjs NN');
const root = path.resolve(import.meta.dirname, '..');
const bankFile = path.join(root, 'question-bank-rewrite', `phase-${phase}-questions.json`);
const incoming = JSON.parse(fs.readFileSync(bankFile, 'utf8'));
const target = path.join(root, 'static', 'index.html');
const html = fs.readFileSync(target, 'utf8');
const start = html.indexOf('const EXTRA_QUESTIONS = ');
const end = html.indexOf('const PHASE0_SELECTION', start);
const existing = JSON.parse(html.slice(start + 'const EXTRA_QUESTIONS = '.length, end).trim().replace(/;$/, ''));
const old = existing.filter((card) => card.phase === phase);
const oldIds = new Set(old.map((card) => card.id));
const newIds = new Set(incoming.map((card) => card.id));
if (old.length !== incoming.length || oldIds.size !== newIds.size || [...oldIds].some((id) => !newIds.has(id))) {
  throw new Error(`Stable IDs do not match for Phase ${phase}`);
}
const replacements = new Map(incoming.map((card) => [card.id, card]));
const merged = existing.map((card) => replacements.get(card.id) ?? card);
fs.writeFileSync(target, `${html.slice(0, start)}const EXTRA_QUESTIONS = ${JSON.stringify(merged)};\n    ${html.slice(end)}`, 'utf8');
console.log(`Applied ${incoming.length} cards for Phase ${phase}`);
