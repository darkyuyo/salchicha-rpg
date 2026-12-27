import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from '@vscode/test-cli';

const at = process.argv.indexOf('--label');
const wanted = at < 0 ? null : process.argv[at + 1];

/** Each profile starts clean, but only when one of its runs is going to be used. */
function profile(name, labels, prepare = () => {}) {
  const dir = resolve('.vscode-test', `profile-${name}`);
  const workspaceFolder = join(dir, 'workspace');
  if (wanted === null || wanted === labels[0]) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    mkdirSync(workspaceFolder, { recursive: true });
    prepare(dir, workspaceFolder);
  }
  return labels.map((label) => ({
    label,
    files: `out/test/${label}.test.js`,
    workspaceFolder,
    launchArgs: [`--user-data-dir=${join(dir, 'user-data')}`, '--disable-workspace-trust', '--skip-welcome'],
    mocha: { ui: 'tdd', timeout: 60_000 },
  }));
}

/** A workspace cloned from a local "remote", plus another clone that plays the teammate. */
function prepareRepositories(dir, workspace) {
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, stdio: 'pipe' });
  git(dir, 'init', '-q', '--bare', '-b', 'main', 'remote.git');
  git(dir, 'clone', '-q', 'remote.git', 'workspace');
  writeFileSync(join(workspace, 'file.txt'), 'uno\n');
  git(workspace, 'checkout', '-q', '-B', 'main');
  git(workspace, 'add', '.');
  git(workspace, 'commit', '-qm', 'inicio');
  git(workspace, 'push', '-qu', 'origin', 'main');
  git(dir, 'clone', '-q', 'remote.git', 'teammate');
}

export default defineConfig([
  // The second run shares the profile of the first: it is a real restart of VS Code.
  ...profile('play', ['play', 'restart']),
  ...profile('boss', ['boss']),
  ...profile('transfer', ['transfer']),
  ...profile('signals', ['signals'], prepareRepositories),
]);
