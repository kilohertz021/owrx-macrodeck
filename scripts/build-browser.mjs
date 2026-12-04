import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { iconArtifacts } from './build-icons.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const core = (await readFile(path.join(root, 'src/macrodeck-controller.js'), 'utf8')).replaceAll('\r\n', '\n');
const header = (await readFile(path.join(root, 'src/userscript-header.txt'), 'utf8')).replaceAll('\r\n', '\n');
const manifest = JSON.parse(await readFile(path.join(root, 'extension/manifest.json'), 'utf8'));
const entries = new Map([
  ['userscript/owrx-macrodeck.user.js', header + '// Generated from src/macrodeck-controller.js.\n(function () {\n' + core + '\nstartMacrodeck();\n})();\n'],
  ['extension/controller.js', '// Generated from src/macrodeck-controller.js.\n(function () {\n' + core + '\nstartMacrodeck(' + JSON.stringify({ source: 'extension', version: manifest.version }) + ');\n})();\n'],
  ...iconArtifacts()
]);
let stale = false;
for (const [relative, content] of entries) {
  const filename = path.join(root, relative);
  if (process.argv.includes('--check')) {
    let actual = Buffer.alloc(0);
    try { actual = await readFile(filename); } catch { /* Missing output is stale. */ }
    const equal = Buffer.isBuffer(content) ? actual.equals(content) : actual.toString('utf8').replaceAll('\r\n', '\n') === content;
    if (!equal) { console.error('Stale generated file: ' + relative); stale = true; }
  } else {
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, content);
    console.log('Built ' + relative);
  }
}
if (stale) process.exitCode = 1;
