import * as assert from 'node:assert';
import * as vscode from 'vscode';
import { openFile, problem, startGame, until } from './helpers';

suite('jefe en VS Code', () => {
  test('aparece con 10 errores y cae al corregirlos', async () => {
    const game = await startGame();
    await until('lock', () => game.owner);
    game.dispatch([{ type: 'CREATE_DOG', name: 'Frank', coat: 'blackTan', classId: 'mage' }]);
    const problems = vscode.languages.createDiagnosticCollection('jefe');
    const editor = await openFile('raid.txt');
    problems.set(editor.document.uri, Array.from({ length: 10 }, (_, i) => problem(`error ${i % 5}`)));
    await until('boss', () => game.state.boss !== null);
    assert.equal(game.state.boss!.maxHp, 200);
    await editor.edit((edit) => edit.insert(new vscode.Position(0, 0), 'x'));
    problems.delete(editor.document.uri);
    await until('fall', () => game.state.counters.hydras + game.state.counters.dragons + game.state.counters.liches === 1);
    assert.equal(game.state.boss, null);
    assert.ok(game.state.daily.xp >= 200);
    assert.ok(game.state.inventory.length >= 1);
    problems.dispose();
  });
});
