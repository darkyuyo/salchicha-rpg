import type { GameState } from './types';

export const SAVE_VERSION = 1;

export function createInitialState(): GameState {
  return {
    version: SAVE_VERSION,
    dog: null,
    activeClass: null,
    classes: {},
    sleepUntil: null,
    daily: { date: '', xp: 0 },
    limits: { save: 0 },
    recentHashes: {},
    counters: { saves: 0, slimes: 0, goblins: 0, naps: 0 },
    log: [],
    enemies: {},
    lastEnemyAttackAt: 0,
    lastRegenAt: 0,
  };
}
