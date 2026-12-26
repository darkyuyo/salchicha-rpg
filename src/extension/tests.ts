import * as vscode from 'vscode';
import { isTestCommand } from '../engine/signals';

/** Reports test tasks and terminal commands that end with exit code 0. */
export function watchTests(commands: () => readonly string[], onPassed: () => void): vscode.Disposable {
  return vscode.Disposable.from(
    vscode.tasks.onDidEndTaskProcess(({ execution, exitCode }) => {
      if (exitCode === 0 && execution.task.group?.id === vscode.TaskGroup.Test.id) onPassed();
    }),
    // Only fires in terminals with shell integration.
    vscode.window.onDidEndTerminalShellExecution(({ execution, exitCode }) => {
      if (exitCode === 0 && isTestCommand(execution.commandLine.value, commands())) onPassed();
    }),
  );
}
