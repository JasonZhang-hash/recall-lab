import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const treePath = path.join(os.tmpdir(), 'aiefs-tree.json');
const destination = path.join(os.tmpdir(), 'aiefs-source-docs');
const tree = JSON.parse(fs.readFileSync(treePath, 'utf8')).tree;
const docs = tree.filter(({ path: file }) => /^phases\/(0[1-9]|1[0-8])-[^/]+\/\d\d-[^/]+\/docs\/en\.md$/.test(file));
await fs.promises.mkdir(destination, { recursive: true });

let next = 0;
const failures = [];
async function worker() {
  while (next < docs.length) {
    const { path: file } = docs[next++];
    const output = path.join(destination, file);
    await fs.promises.mkdir(path.dirname(output), { recursive: true });
    if (fs.existsSync(output) && fs.statSync(output).size > 200) continue;
    const url = `https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/${file}`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await fs.promises.writeFile(output, await response.text(), 'utf8');
    } catch (error) {
      failures.push(`${file}: ${error.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 16 }, worker));
console.log(`Downloaded ${docs.length - failures.length}/${docs.length} source documents to ${destination}`);
if (failures.length) {
  fs.writeFileSync(path.join(destination, 'FAILURES.txt'), failures.join('\n'));
  console.log(`${failures.length} failures recorded in FAILURES.txt`);
  process.exitCode = 1;
}
