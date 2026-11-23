import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const currentPath = path.join(root, 'static', 'index.html');
const backupPath = path.join(root, 'static', 'index.before-global-stem-feedback-rewrite.html');
const currentHtml = fs.readFileSync(currentPath, 'utf8');
const backupHtml = fs.readFileSync(backupPath, 'utf8');
function questions(html) {
  const start = html.indexOf('const EXTRA_QUESTIONS = ');
  const end = html.indexOf('const PHASE0_SELECTION', start);
  return { start, end, cards: JSON.parse(html.slice(start + 'const EXTRA_QUESTIONS = '.length, end).trim().replace(/;$/, '')) };
}
const current = questions(currentHtml);
const backup = questions(backupHtml);
const restored = new Map(backup.cards.filter((card) => Number(card.phase) >= 6).map((card) => [card.id, card]));
const merged = current.cards.map((card) => restored.get(card.id) ?? card);
fs.writeFileSync(currentPath, `${currentHtml.slice(0, current.start)}const EXTRA_QUESTIONS = ${JSON.stringify(merged)};\n    ${currentHtml.slice(current.end)}`, 'utf8');
console.log(`Restored ${restored.size} cards from phases 06–18.`);
