import * as vscode from 'vscode';
import { parseSave, serializeSave } from '../engine/save';
import { createInitialState } from '../engine/state';
import type { Game } from './game';

const FILTERS = { 'Partida de Salchicha RPG': ['json'] };
const MAX_BYTES = 1_000_000;

export async function exportSave(game: Game): Promise<void> {
  const name = `salchicha-rpg-${game.state.daily.date || 'partida'}.json`;
  const home = vscode.workspace.workspaceFolders?.[0]?.uri;
  const options: vscode.SaveDialogOptions = { filters: FILTERS, title: 'Exportar partida' };
  if (home) options.defaultUri = vscode.Uri.joinPath(home, name);
  const target = await vscode.window.showSaveDialog(options);
  if (!target) return;
  await vscode.workspace.fs.writeFile(target, Buffer.from(serializeSave(game.state)));
  void vscode.window.showInformationMessage('Partida exportada.');
}

export async function importSave(game: Game, source?: vscode.Uri): Promise<void> {
  const file = source ?? (await vscode.window.showOpenDialog({ filters: FILTERS, title: 'Importar partida', canSelectMany: false }))?.[0];
  if (!file) return;
  let text: string;
  try {
    if ((await vscode.workspace.fs.stat(file)).size > MAX_BYTES) throw new Error('too big');
    text = Buffer.from(await vscode.workspace.fs.readFile(file)).toString('utf8');
  } catch {
    return void vscode.window.showErrorMessage('No se pudo leer ese archivo. Tu partida sigue igual.');
  }
  const result = parseSave(text);
  if (!result.ok) return void vscode.window.showErrorMessage(`No se importó: ${result.reason}. Tu partida sigue igual.`);
  const incoming = result.state.dog?.name ?? 'una partida sin perro';
  if (!(await confirm(game, `¿Reemplazar tu partida por ${incoming}?`, 'Incluye a todos tus perros. Tu partida actual quedará solo en el respaldo automático.', 'Reemplazar'))) return;
  replace(game, result.state);
}

export async function resetSave(game: Game): Promise<void> {
  if (await confirm(game, '¿Empezar de cero?', 'Se borran todos los perros, sus objetos y los logros. Considera exportar la partida antes.', 'Reiniciar')) {
    replace(game, createInitialState());
  }
}

/** A new dog has nothing to lose, so there is nothing to confirm. */
async function confirm(game: Game, question: string, detail: string, yes: string): Promise<boolean> {
  return !game.state.dog || (await vscode.window.showWarningMessage(question, { modal: true, detail }, yes)) === yes;
}

function replace(game: Game, state: Game['state']): void {
  game.sync(vscode.window.state.focused);
  if (!game.replace(state)) void vscode.window.showErrorMessage('Tu perro está jugando en otra ventana. No se cambió nada.');
}
