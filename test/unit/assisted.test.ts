import { describe, expect, it } from 'vitest';
import { gitRewroteFiles } from '../../src/engine/signals';
import { Sim, T0, xpOf } from './helpers';

describe('XP asistida', () => {
  it('paga la mitad por enemigos y archivos', () => {
    const sim = new Sim();
    expect(xpOf(sim.send({ type: 'ENEMY_DEFEATED', id: sim.spawn('goblin'), share: 0.5 }))).toBe(13);
    expect(sim.state.log.some(({ text }) => text.includes('(con ayuda)'))).toBe(true);
    expect(xpOf(sim.send({ type: 'ENEMY_DEFEATED', id: sim.spawn('slime'), share: 0.5 }))).toBe(5);
    expect(xpOf(sim.send({ type: 'FILE_SAVED', share: 0.5 }))).toBe(3);
    expect(xpOf(sim.send({ type: 'FILE_SAVED' }))).toBe(0);
    expect(xpOf(sim.fight('goblin'))).toBe(25);
  });

  it('distingue los cambios de Git por el reflog', () => {
    const line = (action: string, at = T0, to = 'bbb') => `aaa ${to} Ana <a@example.com> ${at / 1000} -0500\t${action}\n`;
    for (const action of ['checkout: moving from a to b', 'pull: Fast-forward', 'reset: moving to HEAD', 'merge dev: Fast-forward']) {
      expect(gitRewroteFiles(line(action), T0), action).toBe(true);
      expect(gitRewroteFiles(line(action) + line('commit: x'), T0), action).toBe(true);
      expect(gitRewroteFiles(line(action, T0 - 60_000), T0), action).toBe(false);
    }
    expect(gitRewroteFiles(line('reset: moving to HEAD', T0, 'aaa'), T0)).toBe(true);
    expect(gitRewroteFiles(line('commit: arregla'), T0)).toBe(false);
    expect(gitRewroteFiles(line('checkout: moving from a to b', T0, 'aaa'), T0)).toBe(false);
    expect(gitRewroteFiles('', T0)).toBe(false);
  });
});
