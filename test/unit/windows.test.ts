import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Game } from '../../src/extension/game';
import { LOCK_TTL_MS, WindowLock } from '../../src/extension/lock';
import { SaveStore } from '../../src/extension/store';
import { fixedRoll, T0 } from './helpers';

let dir: string;
let now = T0;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ventanas-'));
  now = T0;
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const open = (id: string): Game => new Game({
  store: new SaveStore(dir, id), lock: new WindowLock(dir, id), rng: fixedRoll(5), clock: () => now, dailyXpCap: () => 1500,
  liveEnemies: () => [], onUpdate: () => {}, onError: (error) => { throw error; },
});

it('solo una ventana gana progreso y el traspaso no pierde nada', () => {
  const [a, b] = [open('a'), open('b')];
  a.sync(true);
  b.sync(false);
  expect([a.owner, b.owner]).toEqual([true, false]);
  a.dispatch([{ type: 'CREATE_DOG', name: 'Frank', coat: 'brown', classId: 'warrior' }, { type: 'FILE_SAVED' }]);
  b.dispatch([{ type: 'FILE_SAVED' }]);
  expect(b.state.daily.xp).toBe(0);

  // The user moves to the second window before the first one had saved.
  b.sync(true);
  a.sync(false);
  b.sync(true);
  expect([a.owner, b.owner]).toEqual([false, true]);
  expect(b.state.daily.xp).toBe(5);
  now += 60_000;
  b.sync(true);
  b.dispatch([{ type: 'FILE_SAVED' }]);
  b.flush();
  a.sync(false);
  expect([a.owner, a.state.daily.xp]).toEqual([false, 10]);
});

it('si una ventana muere sin avisar, otra sigue cuando vence el bloqueo', () => {
  const a = open('a');
  a.sync(true);
  a.dispatch([{ type: 'CREATE_DOG', name: 'Frank', coat: 'brown', classId: 'mage' }]);
  a.flush();
  const b = open('b');
  b.sync(true);
  expect(b.owner).toBe(false);
  now += LOCK_TTL_MS + 1;
  b.sync(true);
  expect(b.owner).toBe(true);
  expect(b.state.dog?.name).toBe('Frank');
});
