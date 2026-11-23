import fs from 'node:fs';
import path from 'node:path';

const canonical = path.resolve(import.meta.dirname, '..', 'static', 'index.html');
const desktop = 'C:/Users/44162/Desktop';
const workspaceOutputs = path.resolve(import.meta.dirname, '..', '..');

function questionBlock(html) {
  const start = html.indexOf('const EXTRA_QUESTIONS = ');
  const end = html.indexOf('const PHASE0_SELECTION', start);
  if (start < 0 || end < 0) return null;
  return { start, end, text: html.slice(start, end) };
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['.git', '.venv', 'node_modules', '__pycache__'].includes(entry.name)) walk(file, files);
    } else if (entry.isFile() && entry.name.endsWith('.html') && !/before-|standalone[- ]backup/i.test(entry.name)) {
      files.push(file);
    }
  }
  return files;
}

const source = fs.readFileSync(canonical, 'utf8');
const sourceBlock = questionBlock(source);
const targets = [...new Set([...walk(desktop), ...walk(workspaceOutputs)])]
  .filter((file) => path.resolve(file) !== canonical)
  .filter((file) => /recall lab|recall-lab/i.test(file));

for (const target of targets) {
  const html = fs.readFileSync(target, 'utf8');
  const block = questionBlock(html);
  if (!block || block.text === sourceBlock.text) continue;
  const backup = target.replace(/\.html$/, '.before-global-question-sync.html');
  if (!fs.existsSync(backup)) fs.copyFileSync(target, backup);
  fs.writeFileSync(target, `${html.slice(0, block.start)}${sourceBlock.text}${html.slice(block.end)}`, 'utf8');
  console.log(`Synced ${target}`);
}
