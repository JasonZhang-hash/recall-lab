import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const target = path.join(root, 'static', 'index.html');
const curated = JSON.parse(fs.readFileSync(path.join(root, 'question-bank-rewrite', 'curated-phases-04-18.json'), 'utf8'));
const html = fs.readFileSync(target, 'utf8');
function block(name, next) {
  const start = html.indexOf(`const ${name} = `), end = html.indexOf(next, start);
  return { start, end, value: JSON.parse(html.slice(start + `const ${name} = `.length, end).trim().replace(/;$/, '')) };
}
const chapters = block('EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const questions = block('EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
const preserved = questions.value.filter((card) => Number(card.phase) <= 3);
const nextQuestions = [...preserved, ...curated];
const counts = new Map(curated.map((card) => [card.chapter, 1]));
const nextChapters = chapters.value.map((chapter) => Number(chapter.phase) <= 3 ? chapter : ({ ...chapter, targetQuestions: counts.get(chapter.id) ?? 0 }));
let output = html.slice(0, chapters.start) + `const EXTRA_CHAPTERS = ${JSON.stringify(nextChapters)};\n    ` + html.slice(chapters.end);
const qStart = output.indexOf('const EXTRA_QUESTIONS = '), qEnd = output.indexOf('const PHASE0_SELECTION', qStart);
output = output.slice(0, qStart) + `const EXTRA_QUESTIONS = ${JSON.stringify(nextQuestions)};\n    ` + output.slice(qEnd);
fs.writeFileSync(target, output, 'utf8');
console.log(`Rebuilt bank with ${nextQuestions.length} cards: ${preserved.length} retained and ${curated.length} curated.`);
