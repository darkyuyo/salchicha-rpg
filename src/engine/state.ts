import type { GameState } from './types';

export const SAVE_VERSION = 2;

export function createInitialState(): GameState {
  return {
    version: SAVE_VERSION,
    dog: null,
    activeClass: null,
    classes: {},
    sleepUntil: null,
    daily: { date: '', xp: 0 },
    limits: { save: 0, test: 0, commit: 0 },
    recentHashes: {},
    counters: { saves: 0, slimes: 0, goblins: 0, naps: 0, tests: 0, commits: 0, criticals: 0, abilities: 0 },
    inventory: [],
    buffs: { warCry: 0, imp: 0, vanish: 0, sureCrit: 0 },
    log: [],
    enemies: {},
    lastEnemyAttackAt: 0,
    lastRegenAt: 0,
  };
}
