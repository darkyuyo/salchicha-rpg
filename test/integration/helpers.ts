import * as vscode from 'vscode';
import type { Game } from '../../src/extension/game';

export async function startGame(): Promise<Game> {
  const extension = vscode.extensions.getExtension<{ game: Game }>('salchicha-rpg.salchicha-rpg');
  if (!extension) throw new Error('extension not found');
  return (await extension.activate()).game;
}

export async function until(what: string, check: () => boolean, ms = 20_000): Promise<void> {
  const limit = Date.now() + ms;
  while (!check()) {
    if (Date.now() > limit) throw new Error(`timeout: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

export const totalXp = (game: Game): number => game.state.daily.xp;

export async function openFile(name: string, text = 'hola\n'): Promise<vscode.TextEditor> {
  const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders![0]!.uri, name);
  await vscode.workspace.fs.writeFile(uri, Buffer.from(text));
  return vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
}

export const problem = (message: string, severity = vscode.DiagnosticSeverity.Error): vscode.Diagnostic =>
  new vscode.Diagnostic(new vscode.Range(0, 0, 0, 1), message, severity);
