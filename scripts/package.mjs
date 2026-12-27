/** Builds the .vsix. Without a public repository VS Code cannot show the README images, so the packaged copy leaves them out. */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createVSIX } from '@vscode/vsce';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const readme = 'README.vsix.md';
const text = readFileSync('README.md', 'utf8')
  .replace(/\| Jefe \|.*\r?\n.*\r?\n.*\r?\n/, '')
  .replace(/!\[[^\]]*\]\([^)]*\)\r?\n/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .replace(/\[([\w.]+\.md)\]\([^)]+\)/g, '$1');
writeFileSync(readme, text);
try {
  await createVSIX({ packagePath: `salchicha-rpg-${version}.vsix`, dependencies: false, allowMissingRepository: true, readmePath: readme });
} finally {
  rmSync(readme);
}
