import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const draftPath = path.join(root, 'question-bank-rewrite', 'phase-01-questions.json');
const targets = [
  path.join(root, 'static', 'index.html'),
  'C:/Users/44162/Desktop/Recall Lab Server/static/index.html',
  'C:/Users/44162/Desktop/Recall Lab Server/Recall Lab - Phases 0-18.html',
];
const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8')).map((question) => ({
  ...question,
  // Existing progress keys use lesson IDs. Keep them stable while the chapter field
  // remains the selection/statistics key.
  id: question.id.replace(/-c(\d\d)-/, '-l$1-'),
}));

function extract(html, name, nextMarker) {
  const start = html.indexOf(`const ${name} = `);
  const end = html.indexOf(nextMarker, start);
  if (start < 0 || end < 0) throw new Error(`Could not locate ${name}`);
  const json = html.slice(start + `const ${name} = `.length, end).trim().replace(/;$/, '');
  return { start, end, value: JSON.parse(json) };
}

for (const target of targets) {
  const html = fs.readFileSync(target, 'utf8');
  const block = extract(html, 'EXTRA_QUESTIONS', 'const PHASE0_SELECTION');
  const existingPhase = block.value.filter((question) => question.phase === '01');
  const existingIds = new Set(existingPhase.map((question) => question.id));
  const rewrittenIds = new Set(draft.map((question) => question.id));
  if (existingPhase.length !== draft.length || existingIds.size !== rewrittenIds.size || [...existingIds].some((id) => !rewrittenIds.has(id))) {
    throw new Error(`Phase 01 IDs or count do not match in ${target}`);
  }

  const replacement = `const EXTRA_QUESTIONS = ${JSON.stringify(
    block.value.map((question) => (question.phase === '01' ? draft.find((item) => item.id === question.id) : question)),
  )};\n    `;
  const backup = target.replace(/\.html$/, '.before-phase-01-question-rewrite.html');
  if (!fs.existsSync(backup)) fs.copyFileSync(target, backup);
  fs.writeFileSync(target, `${html.slice(0, block.start)}${replacement}${html.slice(block.end)}`, 'utf8');
  console.log(`Updated ${target}`);
  console.log(`Backup  ${backup}`);
}
