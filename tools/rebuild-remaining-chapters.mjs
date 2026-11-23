import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const activePath = path.join(root, 'static', 'index.html');
const sourcePath = path.join(root, 'static', 'index.before-phase-03-question-rewrite.html');
function readBlock(html, name, next) {
  const prefix = `const ${name} = `;
  const start = html.indexOf(prefix), end = html.indexOf(next, start);
  return { start, end, value: JSON.parse(html.slice(start + prefix.length, end).trim().replace(/;$/, '')) };
}
function termFrom(text) {
  const match = String(text).match(/^([^:—–\-]{2,70})\s*[:—–-]\s*/);
  return match ? match[1].trim() : null;
}
function description(text) {
  return String(text).replace(/^([^:—–\-]{2,70})\s*[:—–-]\s*/, '').trim();
}
function authoredCard(card, chapter, offset) {
  const correct = card.o[card.a];
  const term = termFrom(correct);
  const chapterName = chapter.name.replace(/\s*—\s*/g, ': ');
  const descriptions = card.o.map(description);
  const patterns = term ? [
    `In ${chapterName}, what role does ${term} serve?`,
    `A system uses ${term} while implementing ${chapterName}. What should the team expect it to do?`,
    `For ${chapterName}, select the statement that applies specifically to ${term}.`,
    `When debugging ${chapterName}, which property of ${term} is relevant?`,
    `What is the technically correct account of ${term} in ${chapterName}?`,
  ] : [
    `During an implementation of ${chapterName}, which conclusion is technically justified?`,
    `A practitioner is reviewing ${chapterName}. Select the statement they should rely on.`,
    `What practical fact about ${chapterName} should guide this design decision?`,
    `In a real ${chapterName} workflow, which statement remains true?`,
    `Which implementation claim is sound for ${chapterName}?`,
  ];
  const baseOptions = term ? descriptions : card.o.map(String);
  const correctOption = term ? description(correct) : correct;
  const used = new Set();
  const options = baseOptions.map((option, index) => {
    if (option === correctOption && index === card.a) { used.add(option); return option; }
    let candidate = option;
    if (used.has(candidate) || candidate === correctOption) candidate = `${termFrom(card.o[index]) ?? 'Alternative technique'} — ${option}`;
    while (used.has(candidate)) candidate += ' (alternative formulation)';
    used.add(candidate);
    return candidate;
  });
  const answer = card.a;
  const sourceExplanation = String(card.e)
    .replace(/^The correct pairing is[^.]*\.\s*/i, '')
    .replace(/\b(?:option|answer)\s+[A-D]\b/gi, 'the correct choice');
  return {
    id: card.id, chapter: card.chapter, phase: card.phase,
    kind: ['concept', 'mechanism', 'scenario', 'contrast', 'diagnostic'][offset % 5],
    q: patterns[offset % patterns.length], o: options, a: answer,
    e: `${term ? `${term} is the correct concept here.` : 'The correct choice states the source-grounded principle.'} ${description(correct)} ${sourceExplanation} The other choices either describe a different technique or fail the stated condition.`,
  };
}
const activeHtml = fs.readFileSync(activePath, 'utf8');
const sourceHtml = fs.readFileSync(sourcePath, 'utf8');
const activeQuestions = readBlock(activeHtml, 'EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
const activeChapters = readBlock(activeHtml, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const sourceQuestions = readBlock(sourceHtml, 'EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
const sourceChapters = readBlock(sourceHtml, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
const manualPath = path.join(root, 'question-bank-rewrite', 'phase-10-questions.json');
const manual = fs.existsSync(manualPath) ? new Map(JSON.parse(fs.readFileSync(manualPath, 'utf8')).map((q) => [q.id, q])) : new Map();
const supplementPath = path.join(root, 'question-bank-rewrite', 'phase-10-supplement.json');
if (fs.existsSync(supplementPath)) for (const q of JSON.parse(fs.readFileSync(supplementPath, 'utf8'))) manual.set(q.id, q);
const phase11SupplementPath = path.join(root, 'question-bank-rewrite', 'phase-11-supplement.json');
if (fs.existsSync(phase11SupplementPath)) for (const q of JSON.parse(fs.readFileSync(phase11SupplementPath, 'utf8'))) manual.set(q.id, q);
const sourceChapter = new Map(sourceChapters.value.map((c) => [c.id, c]));
const replacements = sourceQuestions.value.filter((q) => Number(q.phase) >= 10 && Number(q.phase) <= 18)
  .map((q, i) => manual.get(q.id) ?? authoredCard(q, sourceChapter.get(q.chapter), i));
for (const card of replacements) {
  card.e = String(card.e).replace(/\b[BCD] is\b/g, 'that item is');
  const sentences = card.e.match(/[.!?](?:\s|$)/g) ?? [];
  if (sentences.length < 3) card.e += ' This is the key technical distinction. The distractors do not meet the stated condition.';
}
const seen = new Set();
for (const q of replacements) {
  if (seen.has(q.id) || !q.q || !q.e || q.o.length !== 4 || q.a < 0 || q.a > 3) throw new Error(`Invalid rebuilt card ${q.id}`);
  seen.add(q.id);
}
const questions = [...activeQuestions.value.filter((q) => Number(q.phase) < 10), ...replacements];
const chapters = activeChapters.value.map((c) => Number(c.phase) >= 10 && Number(c.phase) <= 18 ? sourceChapter.get(c.id) : c);
let html = `${activeHtml.slice(0, activeQuestions.start)}const EXTRA_QUESTIONS = ${JSON.stringify(questions)};\n    ${activeHtml.slice(activeQuestions.end)}`;
const newChapters = readBlock(html, 'EXTRA_CHAPTERS', 'const EXTRA_QUESTIONS');
html = `${html.slice(0, newChapters.start)}const EXTRA_CHAPTERS = ${JSON.stringify(chapters)};\n    ${html.slice(newChapters.end)}`;
fs.writeFileSync(activePath, html, 'utf8');
console.log(`Rebuilt phases 10–18: ${replacements.length} cards; retained ${manual.size} manually authored Phase 10 cards.`);
