import { ABILITY_LEVEL, ULTIMATE_LEVEL } from './classes';
import { collectMods } from './mods';
import { maxHp } from './progression';
import type { AbilitySlot, ClassId, ClassProgress } from './types';

export const COOLDOWN_MS: Record<AbilitySlot, number> = { ability: 60_000, ultimate: 600_000 };
export const BUFF_MS = 60_000;
const UNLOCK: Record<AbilitySlot, number> = { ability: ABILITY_LEVEL, ultimate: ULTIMATE_LEVEL };
const MAX_REDUCTION = 0.5;

export const cooldownFor = (classId: ClassId, progress: ClassProgress, slot: AbilitySlot): number =>
  Math.round(COOLDOWN_MS[slot] * (1 - Math.min(MAX_REDUCTION, collectMods(classId, progress).cooldown)));

/** Abilities that do nothing without someone in front. */
const NEEDS_TARGET: Record<ClassId, readonly AbilitySlot[]> = { warrior: ['ability'], mage: ['ability', 'ultimate'], warlock: ['ultimate'], rogue: [], cleric: [] };

export interface AbilityScene {
  now: number;
  asleep: boolean;
  hasTarget: boolean;
}

/** Reason why the ability cannot be used now, or null. Shared by the rules and the buttons. */
export function abilityBlock(classId: ClassId, progress: ClassProgress, slot: AbilitySlot, { now, asleep, hasTarget }: AbilityScene): string | null {
  if (progress.level < UNLOCK[slot]) return `Se desbloquea en el nivel ${UNLOCK[slot]}`;
  const wait = progress.cooldowns[slot] - now;
  if (wait > 0) return wait > 60_000 ? `Lista en ${Math.ceil(wait / 60_000)} min` : `Lista en ${Math.ceil(wait / 1000)} s`;
  const miracle = classId === 'cleric' && slot === 'ultimate';
  if (asleep && !miracle) return 'Está durmiendo';
  if (classId === 'cleric' && !asleep && progress.hp >= maxHp(classId, progress)) return 'Tiene toda la vida';
  if (NEEDS_TARGET[classId].includes(slot) && !hasTarget) return 'No hay enemigos';
  return null;
}
