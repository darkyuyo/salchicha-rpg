import * as assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import type { Game } from '../../src/extension/game';
import { openFile, problem, startGame, totalXp, until } from './helpers';

suite('partida en VS Code', () => {
  let game: Game;
  let problems: vscode.DiagnosticCollection;

  suiteSetup(async () => {
    game = await startGame();
    problems = vscode.languages.createDiagnosticCollection('prueba');
    await until('lock', () => game.owner);
    game.dispatch([{ type: 'CREATE_DOG', name: 'Frank', coat: 'brown', classId: 'warrior' }]);
  });
  suiteTeardown(() => problems.dispose());

  test('corregir un error da XP', async () => {
    const editor = await openFile('a.txt');
    problems.set(editor.document.uri, [problem('mensaje secreto')]);
    await until('goblin', () => Object.keys(game.state.enemies).length === 1);
    await editor.edit((edit) => edit.insert(new vscode.Position(0, 0), 'x'));
    problems.delete(editor.document.uri);
    await until('victory', () => game.state.counters.goblins === 1);
    assert.ok(totalXp(game) >= 13);
  });

  test('cerrar un archivo con errores no da XP', async () => {
    const editor = await openFile('b.txt');
    problems.set(editor.document.uri, [problem('otro mensaje')]);
    await until('goblin', () => Object.keys(game.state.enemies).length === 1);
    await editor.edit((edit) => edit.insert(new vscode.Position(0, 0), 'x'));
    await editor.document.save();
    const before = totalXp(game);
    await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
    problems.delete(editor.document.uri);
    await until('flight', () => Object.keys(game.state.enemies).length === 0);
    assert.equal(totalXp(game), before);
    assert.equal(game.state.counters.goblins, 1);
  });

  test('guardar con cambios da XP', () => assert.equal(game.state.counters.saves, 1));

  test('el panel se abre y la partida no contiene rutas ni mensajes', async () => {
    await vscode.commands.executeCommand('salchichaRpg.openPanel');
    game.flush();
    const save = readFileSync(game.saveFile, 'utf8');
    assert.ok(save.includes('Frank'));
    for (const secret of ['mensaje', 'a.txt', 'b.txt', 'workspace']) assert.ok(!save.includes(secret), secret);
  });
});
