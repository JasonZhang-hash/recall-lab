import fs from 'node:fs';
import path from 'node:path';

const phase = process.argv[2];
if (!/^\d\d$/.test(phase ?? '')) throw new Error('Usage: node scripts/rebuild-phase-from-source.mjs NN');

const root = path.resolve(import.meta.dirname, '..');
const activePath = path.join(root, 'static', 'index.html');
const sourcePath = path.join(root, 'static', 'index.before-phase-03-question-rewrite.html');
const bankPath = path.join(root, 'question-bank-rewrite', `phase-${phase}-questions.json`);
const incoming = JSON.parse(fs.readFileSync(bankPath, 'utf8'));

function block(html, name, nextName) {
  const prefix = `const ${name} = `;
  const start = html.indexOf(prefix);
  const end = html.indexOf(nextName, start);
  if (start < 0 || end < 0) throw new Error(`Could not locate ${name}`);
  return { start, end, value: JSON.parse(html.slice(start + prefix.length, end).trim().replace(/;$/, '')) };
}

const activeHtml = fs.readFileSync(activePath, 'utf8');
const sourceHtml = fs.readFileSync(sourcePath, 'utf8');
const activeChapters = block(activeHtml, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const activeQuestions = block(activeHtml, 'EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
const sourceChapters = block(sourceHtml, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const sourceQuestions = block(sourceHtml, 'EXTRA_QUESTIONS', 'const PHASE0_SELECTION');

const expected = sourceQuestions.value.filter((card) => card.phase === phase);
const expectedIds = new Set(expected.map((card) => card.id));
const incomingIds = new Set(incoming.map((card) => card.id));
if (incoming.length !== expected.length || incomingIds.size !== expectedIds.size || [...expectedIds].some((id) => !incomingIds.has(id))) {
  throw new Error(`Phase ${phase}: incoming cards must exactly match the original phase IDs (${expected.length} expected, ${incoming.length} received).`);
}
for (const card of incoming) {
  if (card.phase !== phase || !Array.isArray(card.o) || card.o.length !== 4 || !Number.isInteger(card.a) || card.a < 0 || card.a > 3 || !card.q || !card.e) {
    throw new Error(`Phase ${phase}: invalid card ${card.id}`);
  }
}

const originalChapterMap = new Map(sourceChapters.value.filter((chapter) => chapter.phase === phase).map((chapter) => [chapter.id, chapter]));
const chapterCounts = new Map();
for (const card of incoming) chapterCounts.set(card.chapter, (chapterCounts.get(card.chapter) ?? 0) + 1);
for (const [id, chapter] of originalChapterMap) {
  if ((chapterCounts.get(id) ?? 0) !== chapter.targetQuestions) throw new Error(`Phase ${phase}: ${id} needs ${chapter.targetQuestions} cards.`);
}

const keptChapters = activeChapters.value.map((chapter) => originalChapterMap.get(chapter.id) ?? chapter);
const keptQuestions = activeQuestions.value.filter((card) => card.phase !== phase);
const insertAt = activeQuestions.value.findIndex((card) => Number(card.phase) > Number(phase));
const rebuiltQuestions = insertAt < 0 ? [...keptQuestions, ...incoming] : [
  ...keptQuestions.filter((card) => Number(card.phase) < Number(phase)),
  ...incoming,
  ...keptQuestions.filter((card) => Number(card.phase) > Number(phase)),
];

let result = activeHtml;
result = `${result.slice(0, activeQuestions.start)}const EXTRA_QUESTIONS = ${JSON.stringify(rebuiltQuestions)};\n    ${result.slice(activeQuestions.end)}`;
const newChapterBlock = block(result, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
result = `${result.slice(0, newChapterBlock.start)}const EXTRA_CHAPTERS = ${JSON.stringify(keptChapters)};\n    ${result.slice(newChapterBlock.end)}`;
fs.writeFileSync(activePath, result, 'utf8');
console.log(`Rebuilt Phase ${phase}: ${incoming.length} reviewed cards and original chapter targets restored.`);
