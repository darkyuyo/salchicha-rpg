import { emptyStreak } from './streak';
import type { Buffs, Character, Counters, GameState } from './types';

export const SAVE_VERSION = 5;
/** Counting the one that is playing. */
export const MAX_DOGS = 6;

export const emptyBuffs = (): Buffs => ({ warCry: 0, imp: 0, vanish: 0, sureCrit: 0, feast: 0, luckyBone: 0 });

export const emptyCharacter = (): Character => ({
  dog: null, activeClass: null, classes: {}, sleepUntil: null, inventory: [], buffs: emptyBuffs(), prestige: 0,
});

export const emptyCounters = (): Counters => ({
  saves: 0, slimes: 0, goblins: 0, naps: 0, tests: 0, commits: 0, criticals: 0, abilities: 0, hydras: 0, dragons: 0, liches: 0,
});

export function createInitialState(): GameState {
  return {
    version: SAVE_VERSION,
    ...emptyCharacter(),
    dogId: 1,
    kennel: [],
    kibble: 0,
    streak: emptyStreak(),
    daily: { date: '', xp: 0, start: emptyCounters(), quests: [] },
    achievements: {},
    limits: { save: 0, test: 0, commit: 0, boss: 0 },
    recentHashes: {},
    counters: emptyCounters(),
    log: [],
    enemies: {},
    boss: null,
    bossArmed: true,
    lastEnemyAttackAt: 0,
    lastRegenAt: 0,
  };
}
