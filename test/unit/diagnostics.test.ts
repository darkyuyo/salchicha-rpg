import { beforeEach, describe, expect, it } from 'vitest';
import { DiagnosticsTracker, SPAWN_DELAY_MS, type Problem } from '../../src/engine/diagnostics';

const error = (hash: string): Problem => ({ hash, kind: 'goblin' });
const FILE = 'f';
let tracker: DiagnosticsTracker;
beforeEach(() => (tracker = new DiagnosticsTracker()));

const types = (events: { type: string }[]) => events.map(({ type }) => type);

describe('DiagnosticsTracker', () => {
  it('ignora los problemas que duran menos de 5 segundos', () => {
    tracker.update(FILE, [error('a')], true, 0);
    expect(tracker.tick(SPAWN_DELAY_MS - 1)).toEqual([]);
    expect(tracker.update(FILE, [], true, SPAWN_DELAY_MS - 1)).toEqual([]);
    expect(tracker.tick(SPAWN_DELAY_MS * 2)).toEqual([]);
  });

  it('da la victoria si el archivo sigue abierto y fue editado', () => {
    tracker.update(FILE, [error('a')], true, 0);
    expect(types(tracker.tick(5000))).toEqual(['ENEMY_SPAWNED']);
    tracker.noteEdit(FILE, 6000);
    expect(types(tracker.update(FILE, [], true, 7000))).toEqual(['ENEMY_DEFEATED']);
  });

  it('el enemigo huye si el archivo se cerró o no fue editado', () => {
    tracker.update(FILE, [error('a')], true, 0);
    tracker.tick(5000);
    expect(types(tracker.update(FILE, [], true, 7000))).toEqual(['ENEMY_FLED']);

    tracker.update(FILE, [error('b')], true, 10_000);
    tracker.tick(15_000);
    tracker.noteEdit(FILE, 16_000);
    tracker.noteClose(FILE, 17_000);
    expect(types(tracker.update(FILE, [], false, 18_000))).toEqual(['ENEMY_FLED']);
  });

  it('la última edición decide si la XP es asistida', () => {
    const solve = (...edits: [number, number?][]) => {
      tracker = new DiagnosticsTracker();
      tracker.update(FILE, [error('a')], true, 0);
      tracker.tick(5000);
      for (const [at, share] of edits) tracker.noteEdit(FILE, at, share);
      return tracker.update(FILE, [], true, 9000);
    };
    expect(solve([6000, 0.5])).toMatchObject([{ type: 'ENEMY_DEFEATED', share: 0.5 }]);
    expect(solve([6000], [7000, 0.5])).toMatchObject([{ share: 0.5 }]);
    expect(solve([7000], [6000, 0.5])).toMatchObject([{ share: 1 }]);
    expect(types(solve([4000, 0.5]))).toEqual(['ENEMY_FLED']);
  });

  it('cuenta los duplicados por separado', () => {
    tracker.update(FILE, [error('a'), error('a'), error('a')], true, 0);
    expect(tracker.tick(5000)).toHaveLength(3);
    tracker.noteEdit(FILE, 6000);
    expect(types(tracker.update(FILE, [error('a')], true, 7000))).toEqual(['ENEMY_DEFEATED', 'ENEMY_DEFEATED']);
    expect(tracker.liveEnemies()).toHaveLength(1);
  });

  it('no repite enemigos cuando el mismo problema se vuelve a publicar', () => {
    tracker.update(FILE, [error('a')], true, 0);
    tracker.tick(5000);
    expect(tracker.update(FILE, [error('a')], true, 8000)).toEqual([]);
    expect(tracker.tick(20_000)).toEqual([]);
  });

  it('procesa miles de problemas con rapidez', () => {
    const start = performance.now();
    for (let f = 0; f < 200; f++) tracker.update(`f${f}`, Array.from({ length: 50 }, (_, i) => error(`${f}-${i}`)), false, 0);
    expect(tracker.tick(5000)).toHaveLength(10_000);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
