import { CLASSES } from './classes';
import { collectMods } from './mods';
import type { ClassId, ClassProgress, Stats } from './types';

export const MAX_LEVEL = 20;
/** Permanent XP bonus of each retirement, up to a limit. */
export const PRESTIGE_XP = 0.05;
export const MAX_PRESTIGE_BONUS = 5;
export const prestigeXp = (prestige: number): number => PRESTIGE_XP * Math.min(prestige, MAX_PRESTIGE_BONUS);
export const DEFAULT_DAILY_XP_CAP = 1500;

export const xpForNextLevel = (level: number): number => Math.round(100 * level ** 1.5);

export const statModifier = (stat: number): number => Math.floor((stat - 10) / 2);

/** Extra pixels of torso: one every two levels. */
export const bodyExtra = (level: number): number => Math.floor(level / 2);

export function statsFor(classId: ClassId, level: number): Stats {
  const stats: Stats = { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10 };
  stats[CLASSES[classId].mainStat] = 16 + Math.floor(level / 4);
  return stats;
}

export const mainModifier = (classId: ClassId, progress: ClassProgress): number =>
  statModifier(statsFor(classId, progress.level)[CLASSES[classId].mainStat]);

export const maxHp = (classId: ClassId, progress: ClassProgress): number =>
  20 + progress.level * (5 + statModifier(statsFor(classId, progress.level).con)) + collectMods(classId, progress).maxHp;

export function newClassProgress(classId: ClassId): ClassProgress {
  const progress: ClassProgress = {
    level: 1, xp: 0, hp: 0, subclass: null, talents: {},
    equipment: { head: null, body: null, weapon: null, collar: null },
    cooldowns: { ability: 0, ultimate: 0 },
  };
  progress.hp = maxHp(classId, progress);
  return progress;
}
