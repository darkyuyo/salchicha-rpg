import { CLASSES } from './classes';
import { findItem } from './items';
import { TALENTS } from './talents';
import type { ClassId, ClassProgress } from './types';

/** Additive bonuses gathered from every source: 0.2 means +20 %. */
export interface Mods {
  damage: number;
  bossDamage: number;
  /** Multiplier for the damage over time dealt to bosses. 0 disables it. */
  bossDot: number;
  saveXp: number;
  errorXp: number;
  warningXp: number;
  testXp: number;
  commitXp: number;
  maxHp: number;
  /** Extra health per quiet minute. */
  regen: number;
  /** Chance to avoid an enemy attack. */
  dodge: number;
  /** Extra faces of the d20 that count as a critical. */
  critRange: number;
  rollBonus: number;
  loot: number;
  cooldown: number;
  healing: number;
  /** Fraction of the maximum health recovered when the tests pass. */
  testHeal: number;
  /** Extra strength of the summoned imp. */
  imp: number;
}

export const emptyMods = (): Mods => ({
  damage: 0, bossDamage: 0, bossDot: 0, saveXp: 0, errorXp: 0, warningXp: 0, testXp: 0, commitXp: 0, maxHp: 0,
  regen: 0, dodge: 0, critRange: 0, rollBonus: 0, loot: 0, cooldown: 0, healing: 0, testHeal: 0, imp: 0,
});

export function addMods(target: Mods, source: Partial<Mods>): void {
  for (const key of Object.keys(source) as (keyof Mods)[]) target[key] += source[key] ?? 0;
}

export function collectMods(classId: ClassId, progress: ClassProgress): Mods {
  const mods = emptyMods();
  const { passive, subclasses } = CLASSES[classId];
  addMods(mods, passive.mods);
  addMods(mods, subclasses.find(({ id }) => id === progress.subclass)?.mods ?? {});
  for (const [level, option] of Object.entries(progress.talents)) addMods(mods, TALENTS[Number(level)]?.[option]?.mods ?? {});
  for (const id of Object.values(progress.equipment)) if (id) addMods(mods, findItem(id)?.mods ?? {});
  return mods;
}

const LABELS: Record<keyof Mods, [text: string, percent: boolean]> = {
  damage: ['de daño', true], bossDamage: ['de daño a jefes', true], bossDot: ['de daño con el tiempo', false], saveXp: ['de XP al guardar', true],
  errorXp: ['de XP por errores', true], warningXp: ['de XP por warnings', true], testXp: ['de XP por tests', true], commitXp: ['de XP por commits', true],
  maxHp: ['de vida', false], regen: ['de vida por minuto en calma', false], dodge: ['de esquivar', true], critRange: ['número de crítico', false],
  rollBonus: ['a las tiradas', false], loot: ['de probabilidad de botín', true], cooldown: ['de rapidez de habilidades', true], healing: ['de curación', true],
  testHeal: ['de vida al pasar tests', true], imp: ['de fuerza del diablillo', false],
};

export const describeMods = (mods: Partial<Mods>): string =>
  (Object.keys(mods) as (keyof Mods)[]).map((key) => {
    const [text, percent] = LABELS[key];
    return percent ? `+${Math.round((mods[key] ?? 0) * 100)} % ${text}` : `+${mods[key]} ${text}`;
  }).join(', ');
