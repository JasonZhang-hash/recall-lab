import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'static', 'index.html'), 'utf8');
function extract(name, nextMarker) {
  const start = html.indexOf(`const ${name} = `);
  const end = html.indexOf(nextMarker, start);
  return JSON.parse(html.slice(start + `const ${name} = `.length, end).trim().replace(/;$/, ''));
}
const chapters = extract('EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const questions = extract('EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
const phase = process.argv[2];
const selected = questions.filter((question) => !phase || question.phase === phase);
const generic = /^(A team working on |Why is “|What claim about how |Which statement (correctly|about)|Which explanation captures|Which ordering follows)/i;
const chinese = /[\u4e00-\u9fff]/;
const report = { phase: phase ?? 'all', checked: selected.length, errors: [], warnings: [] };

for (const question of selected) {
  const prefix = question.id;
  if (!question.q || generic.test(question.q)) report.errors.push(`${prefix}: template-like stem`);
  if (!Array.isArray(question.o) || question.o.length !== 4) report.errors.push(`${prefix}: requires four options`);
  if (new Set(question.o).size !== 4) report.errors.push(`${prefix}: duplicate options`);
  if (!Number.isInteger(question.a) || question.a < 0 || question.a > 3) report.errors.push(`${prefix}: invalid answer index`);
  if (!question.e || chinese.test(question.e)) report.errors.push(`${prefix}: explanation is not English`);
  if ((question.e?.match(/[.!?](?:\s|$)/g) ?? []).length < 3) report.warnings.push(`${prefix}: explanation has fewer than three sentences`);
  if (/\b[BCD] (is|wrong)/.test(question.e ?? '')) report.errors.push(`${prefix}: explanation uses fixed option letters`);
}

for (const chapter of chapters.filter((chapter) => !phase || chapter.phase === phase)) {
  const count = selected.filter((question) => question.chapter === chapter.id).length;
  if (count !== chapter.targetQuestions) report.errors.push(`${chapter.id}: expected ${chapter.targetQuestions} cards, found ${count}`);
}
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.errors.length ? 1 : 0;
