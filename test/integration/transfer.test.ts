import * as assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import { serializeSave } from '../../src/engine/save';
import type { Game } from '../../src/extension/game';
import { startGame, until } from './helpers';

const file = (name: string): vscode.Uri => vscode.Uri.joinPath(vscode.workspace.workspaceFolders![0]!.uri, name);
const write = (name: string, text: string) => vscode.workspace.fs.writeFile(file(name), Buffer.from(text));

suite('importar y modo concentración', () => {
  let game: Game;
  suiteSetup(async () => {
    game = await startGame();
    await until('lock', () => game.owner);
  });

  test('importa una partida válida', async () => {
    const state = structuredClone(game.state);
    state.dog = { name: 'Importado', coat: 'cream' };
    state.activeClass = 'mage';
    state.classes = { mage: { level: 7, xp: 5, hp: 10, subclass: null, talents: {}, equipment: { head: null, body: null, weapon: null, collar: null }, cooldowns: { ability: 0, ultimate: 0 } } };
    await write('buena.json', serializeSave(state));
    // There is no dog yet, so no confirmation is needed.
    await vscode.commands.executeCommand('salchichaRpg.importSave', file('buena.json'));
    assert.equal(game.state.dog?.name, 'Importado');
    assert.equal(game.state.classes.mage?.level, 7);
  });

  test('rechaza las inválidas sin tocar la partida ni el archivo', async () => {
    const before = [structuredClone(game.state), readFileSync(game.saveFile, 'utf8')];
    const good = readFileSync(file('buena.json').fsPath, 'utf8');
    for (const text of ['', 'hola', '{}', good.replace('"level": 7', '"level": 70'), good.replace('"mage"', '"gato"'), good.slice(0, -20)]) {
      await write('mala.json', text);
      await vscode.commands.executeCommand('salchichaRpg.importSave', file('mala.json'));
    }
    await vscode.commands.executeCommand('salchichaRpg.importSave', file('no-existe.json'));
    assert.deepEqual([game.state.dog, game.state.classes], [(before[0] as Game['state']).dog, (before[0] as Game['state']).classes]);
    assert.equal(JSON.parse(readFileSync(game.saveFile, 'utf8')).dog.name, 'Importado');
  });

  test('el modo concentración se activa y desactiva', async () => {
    const value = () => vscode.workspace.getConfiguration('salchichaRpg').get('focusMode');
    await vscode.commands.executeCommand('salchichaRpg.toggleFocusMode');
    assert.equal(value(), true);
    await vscode.commands.executeCommand('salchichaRpg.toggleFocusMode');
    assert.equal(value(), false);
  });
});
