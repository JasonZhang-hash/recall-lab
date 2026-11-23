import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'static', 'index.html'), 'utf8');
const start = html.indexOf('const EXTRA_QUESTIONS = ');
const end = html.indexOf('const PHASE0_SELECTION', start);
const questions = JSON.parse(html.slice(start + 'const EXTRA_QUESTIONS = '.length, end).trim().replace(/;$/, ''));

const patterns = {
  role_template: /^A team working on /,
  relevance_template: /^Why is “/,
  claim_template: /^What claim about how /,
  generic_statement: /^Which statement (correctly|about)/,
  vague_explanation: /^Which explanation captures/,
  workflow_template: /^Which ordering follows/,
  learning_goal: /learning goal/i,
};

const byPhase = {};
for (const question of questions) {
  const flags = Object.entries(patterns).filter(([, regex]) => regex.test(question.q)).map(([name]) => name);
  const row = byPhase[question.phase] ??= { cards: 0, flagged: 0, flags: {}, ids: [] };
  row.cards += 1;
  if (flags.length) {
    row.flagged += 1;
    row.ids.push({ id: question.id, flags });
    for (const flag of flags) row.flags[flag] = (row.flags[flag] ?? 0) + 1;
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  totalCards: questions.length,
  scope: 'Phase 01–18 question bank; Phase 00 is intentionally outside this review.',
  criteria: Object.keys(patterns),
  byPhase,
};
fs.writeFileSync(path.join(root, 'question-bank-rewrite', 'audit-before-global-rewrite.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(`Flagged ${Object.values(byPhase).reduce((sum, phase) => sum + phase.flagged, 0)} cards for rewrite.`);
