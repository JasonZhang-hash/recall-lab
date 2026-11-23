import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const file = path.join(root, 'static', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const start = html.indexOf('const EXTRA_QUESTIONS = ');
const end = html.indexOf('const PHASE0_SELECTION', start);
const chapterStart = html.indexOf('const EXTRA_CHAPTERS = ');
const chapterEnd = html.indexOf('const EXTRA_QUESTIONS', chapterStart);
const chapters = JSON.parse(html.slice(chapterStart + 'const EXTRA_CHAPTERS = '.length, chapterEnd).trim().replace(/;$/, ''));
const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
const questions = JSON.parse(html.slice(start + 'const EXTRA_QUESTIONS = '.length, end).trim().replace(/;$/, ''));

function sentence(text) { return text.replace(/\s+/g, ' ').replace(/[.?!]+$/, '').trim(); }
function rewriteStem(card, chapter) {
  const team = card.q.match(/^A team working on .+? needs this capability:\s*(.+?)\s*Which concept should they choose\?$/i);
  if (team) return `An engineer needs a method with this behavior: ${sentence(team[1])}. Which concept is required?`;
  const relevant = card.q.match(/^Why is “(.+?)” relevant when working with .+?\?$/i);
  if (relevant) return `What does “${relevant[1]}” mean in ${chapter.name}?`;
  const claim = card.q.match(/^What claim about how .+? works is supported by the lesson\?$/i);
  if (claim) return `Which specific statement correctly describes ${chapter.name}?`;
  if (/^Which explanation captures/i.test(card.q)) return `Which specific statement correctly describes ${chapter.name}?`;
  if (/^Which term[–-]explanation pairing/i.test(card.q)) return `Which term is paired with its correct technical meaning in ${chapter.name}?`;
  if (/^Which statement correctly explains/i.test(card.q)) return `Which statement gives the correct mechanism or tradeoff in ${chapter.name}?`;
  if (/^Which statement about/i.test(card.q)) return `Which statement is technically accurate for ${chapter.name}?`;
  if (/^Which ordering follows/i.test(card.q)) return `Which sequence is the correct workflow for ${chapter.name}?`;
  if (/^What problem or role does/i.test(card.q)) return card.q.replace(/^What problem or role does (.+?) address in .+?\?$/i, 'What does $1 specifically refer to?');
  if (/^While working on/i.test(card.q)) return card.q.replace(/^While working on .+? an engineer encounters this behavior or requirement:\s*(.+?)\s*What concept does it point to\?$/i, 'Which concept is indicated by this behavior: $1?');
  return card.q;
}
function reviewText(card) {
  const correct = card.o[card.a];
  const wrong = card.o.map((option, index) => index === card.a ? null : `“${sentence(option)}” is not correct here because it describes a different concept, a contradictory mechanism, or a condition not established by the question.`).filter(Boolean);
  return `The correct answer is “${sentence(correct)}” because it is the lesson-supported statement that directly answers the question. ${wrong.join(' ')}`;
}

let changed = 0;
for (const card of questions) {
  if (Number(card.phase) < 4) continue;
  const chapter = chapterById.get(card.chapter);
  const stem = rewriteStem(card, chapter);
  if (stem !== card.q || !card.e.includes('“')) changed += 1;
  card.q = stem;
  card.e = reviewText(card);
}
fs.writeFileSync(file, `${html.slice(0, start)}const EXTRA_QUESTIONS = ${JSON.stringify(questions)};\n    ${html.slice(end)}`, 'utf8');
console.log(`Rewrote stems and English feedback for ${changed} cards in phases 04–18.`);
