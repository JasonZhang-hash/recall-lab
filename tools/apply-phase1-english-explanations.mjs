import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const explanations = JSON.parse(fs.readFileSync(path.join(root, 'question-bank-rewrite', 'phase-01-english-explanations.json'), 'utf8'));
const target = path.join(root, 'static', 'index.html');
const html = fs.readFileSync(target, 'utf8');
const start = html.indexOf('const EXTRA_QUESTIONS = ');
const end = html.indexOf('const PHASE0_SELECTION', start);
if (start < 0 || end < 0) throw new Error('Question bank markers not found');
const questions = JSON.parse(html.slice(start + 'const EXTRA_QUESTIONS = '.length, end).trim().replace(/;$/, ''));
let updated = 0;
for (const question of questions) {
  const explanation = explanations[question.id];
  if (!explanation) continue;
  question.e = explanation;
  updated += 1;
}
if (updated !== 63) throw new Error(`Expected 63 Phase 1 explanations, updated ${updated}`);
const replacement = `const EXTRA_QUESTIONS = ${JSON.stringify(questions)};\n    `;
fs.writeFileSync(target, `${html.slice(0, start)}${replacement}${html.slice(end)}`, 'utf8');
console.log(`Updated ${updated} Phase 1 explanations in ${target}`);
