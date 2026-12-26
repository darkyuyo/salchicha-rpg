import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from '@vscode/test-cli';

// Both runs share the profile: the second one is a real restart of VS Code.
const userData = resolve('.vscode-test/user-data');
const workspaceFolder = resolve('.vscode-test/workspace');
rmSync(userData, { recursive: true, force: true });
rmSync(workspaceFolder, { recursive: true, force: true });
mkdirSync(workspaceFolder, { recursive: true });

const run = (label) => ({
  label,
  files: `out/test/${label}.test.js`,
  workspaceFolder,
  launchArgs: [`--user-data-dir=${userData}`, '--disable-workspace-trust', '--skip-welcome'],
  mocha: { ui: 'tdd', timeout: 60_000 },
});

export default defineConfig([run('play'), run('restart')]);
