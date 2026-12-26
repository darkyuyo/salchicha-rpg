import type { Counters, GameState } from './types';

export const SAVE_VERSION = 3;

export const emptyCounters = (): Counters => ({
  saves: 0, slimes: 0, goblins: 0, naps: 0, tests: 0, commits: 0, criticals: 0, abilities: 0, hydras: 0, dragons: 0, liches: 0,
});

export function createInitialState(): GameState {
  return {
    version: SAVE_VERSION,
    dog: null,
    activeClass: null,
    classes: {},
    sleepUntil: null,
    daily: { date: '', xp: 0, start: emptyCounters(), quests: [] },
    achievements: {},
    limits: { save: 0, test: 0, commit: 0, boss: 0 },
    recentHashes: {},
    counters: emptyCounters(),
    inventory: [],
    buffs: { warCry: 0, imp: 0, vanish: 0, sureCrit: 0 },
    log: [],
    enemies: {},
    boss: null,
    bossArmed: true,
    lastEnemyAttackAt: 0,
    lastRegenAt: 0,
  };
}
