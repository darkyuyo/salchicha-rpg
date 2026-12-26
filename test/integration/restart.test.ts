import * as assert from 'node:assert';
import { startGame, totalXp } from './helpers';

suite('después de reiniciar VS Code', () => {
  test('el progreso sigue ahí', async () => {
    const game = await startGame();
    assert.equal(game.loadStatus, 'ok');
    assert.equal(game.state.dog?.name, 'Frank');
    assert.equal(game.state.counters.goblins, 1);
    assert.ok(totalXp(game) >= 13);
  });
});
