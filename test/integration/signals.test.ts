import * as assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import type { Game } from '../../src/extension/game';
import { openFile, problem, startGame, totalXp, until } from './helpers';

const workspace = vscode.workspace.workspaceFolders![0]!.uri.fsPath;
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, stdio: 'pipe' }).toString().trim();

suite('señales de Git y de tests', () => {
  let game: Game;
  let repository: { state: { HEAD?: { commit?: string } }; status(): Promise<void> };

  /** Waits until VS Code knows the new HEAD, plus the time that a reward would need. */
  const settle = async (): Promise<void> => {
    await repository.status();
    const head = git(workspace, 'rev-parse', 'HEAD');
    await until('HEAD', () => repository.state.HEAD?.commit === head);
    await new Promise((resolve) => setTimeout(resolve, 700));
  };

  suiteSetup(async () => {
    game = await startGame();
    await until('lock', () => game.owner);
    game.dispatch([{ type: 'CREATE_DOG', name: 'Frank', coat: 'cream', classId: 'cleric' }]);
    const api = (await vscode.extensions.getExtension('vscode.git')!.activate()).getAPI(1);
    await until('repository', () => api.repositories.length > 0);
    repository = api.repositories[0];
    await settle();
  });

  test('un checkout y un pull no cuentan como commit', async () => {
    git(workspace, 'branch', 'dev');
    git(workspace, 'checkout', '-q', 'dev');
    await settle();
    git(workspace, 'checkout', '-q', 'main');
    await settle();
    const teammate = join(workspace, '..', 'teammate');
    git(teammate, 'commit', '-q', '--allow-empty', '-m', 'ajeno');
    git(teammate, 'push', '-q');
    git(workspace, 'pull', '-q', '--ff-only');
    await settle();
    // "main" is now one fresh commit ahead of "dev", with the old HEAD as its parent.
    git(workspace, 'checkout', '-q', 'dev');
    await settle();
    git(workspace, 'checkout', '-q', 'main');
    await settle();
    assert.equal(game.state.counters.commits, 0);
  });

  test('un commit nuevo sí cuenta', async () => {
    git(workspace, 'commit', '-q', '--allow-empty', '-m', 'propio');
    await settle();
    await until('commit', () => game.state.counters.commits === 1);
  });

  test('una corrección hecha en disco da la mitad, y una hecha por Git nada', async () => {
    const problems = vscode.languages.createDiagnosticCollection('asistida');
    const { uri } = (await openFile('ayuda.txt', 'roto\n')).document;
    git(workspace, 'add', 'ayuda.txt');
    git(workspace, 'commit', '-qm', 'roto');
    const goblin = async (message: string): Promise<void> => {
      problems.set(uri, [problem(message)]);
      await until('goblin', () => Object.keys(game.state.enemies).length === 1);
    };
    const solve = async (change: () => void): Promise<void> => {
      const changed = new Promise<void>((resolve) => {
        const listener = vscode.workspace.onDidChangeTextDocument(({ document }) => {
          if (document.uri.toString() === uri.toString()) (listener.dispose(), resolve());
        });
      });
      change();
      await changed;
      problems.delete(uri);
      await until('end', () => Object.keys(game.state.enemies).length === 0);
    };
    // Leaves behind the checkouts of the previous tests.
    await new Promise((resolve) => setTimeout(resolve, 6_000));
    await goblin('uno');
    const { saves } = game.state.counters;
    await solve(() => writeFileSync(uri.fsPath, 'arreglado\n'));
    assert.equal(game.state.counters.goblins, 1);
    assert.ok(game.state.log.some(({ text }) => text.includes('(con ayuda)')));
    await until('assisted save', () => game.state.counters.saves === saves + 1);

    await goblin('dos');
    game.state.limits.save = 0;
    const before = totalXp(game);
    await solve(() => git(workspace, 'reset', '-q', '--hard'));
    await new Promise((resolve) => setTimeout(resolve, 3_500));
    assert.equal(game.state.counters.goblins, 1);
    assert.equal(totalXp(game), before);
    problems.dispose();
  });

  test('una tarea de test solo cuenta si termina bien', async () => {
    const run = async (command: string): Promise<void> => {
      const task = new vscode.Task({ type: 'shell' }, vscode.TaskScope.Workspace, command, 'prueba', new vscode.ShellExecution(command));
      task.group = vscode.TaskGroup.Test;
      const ended = new Promise<void>((resolve) => {
        const listener = vscode.tasks.onDidEndTaskProcess(() => (listener.dispose(), resolve()));
      });
      await vscode.tasks.executeTask(task);
      await ended;
    };
    await run('exit 1');
    assert.equal(game.state.counters.tests, 0);
    await run('exit 0');
    await until('tests', () => game.state.counters.tests === 1);
  });

  test('un comando de test en la terminal cuenta, otro no', async () => {
    await vscode.workspace.getConfiguration('salchichaRpg').update('testCommands', ['git --version'], vscode.ConfigurationTarget.Global);
    game.state.limits.test = 0;
    const before = game.state.counters.tests;
    // Windows blocks the PowerShell integration script by default, so Git Bash is the reliable choice.
    const bash = 'C:/Program Files/Git/bin/bash.exe';
    const terminal = vscode.window.createTerminal(existsSync(bash) ? { shellPath: bash } : {});
    terminal.show();
    await until('shell integration', () => terminal.shellIntegration !== undefined, 30_000);
    const run = async (command: string): Promise<void> => {
      const ended = new Promise<void>((resolve) => {
        const listener = vscode.window.onDidEndTerminalShellExecution(() => (listener.dispose(), resolve()));
      });
      terminal.shellIntegration!.executeCommand(command);
      await ended;
    };
    await run('git --help');
    assert.equal(game.state.counters.tests, before);
    await run('git --version');
    await until('tests', () => game.state.counters.tests === before + 1);
    terminal.dispose();
  });
});
