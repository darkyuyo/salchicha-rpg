import { CLASSES } from './classes';
import type { ClassId, ClassProgress } from './types';

/** Additive bonuses gathered from every source: 0.2 means +20 %. */
export interface Mods {
  bossDamage: number;
  /** Multiplier for the damage over time dealt to bosses. 0 disables it. */
  bossDot: number;
  saveXp: number;
}

export const emptyMods = (): Mods => ({ bossDamage: 0, bossDot: 0, saveXp: 0 });

export function addMods(target: Mods, source: Partial<Mods>): void {
  for (const key of Object.keys(source) as (keyof Mods)[]) target[key] += source[key] ?? 0;
}

export function collectMods(classId: ClassId, _progress: ClassProgress): Mods {
  const mods = emptyMods();
  addMods(mods, CLASSES[classId].passive.mods);
  return mods;
}
