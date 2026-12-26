import type { Mods } from './mods';
import type { ClassId, StatId } from './types';

export interface ClassDef {
  id: ClassId;
  name: string;
  tagline: string;
  mainStat: StatId;
  passive: { text: string; mods: Partial<Mods> };
  attackVerb: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: 'warrior',
    name: 'Guerrero',
    tagline: 'Pecho de acero, patas de diez centímetros.',
    mainStat: 'str',
    passive: { text: '+20 % de daño a jefes', mods: { bossDamage: 0.2 } },
    attackVerb: 'embiste a',
  },
  mage: {
    id: 'mage',
    name: 'Mago',
    tagline: 'Estudió en la Academia de Artes Olfativas.',
    mainStat: 'int',
    passive: { text: '+15 % de XP al guardar', mods: { saveXp: 0.15 } },
    attackVerb: 'lanza chispas a',
  },
  warlock: {
    id: 'warlock',
    name: 'Brujo',
    tagline: 'Firmó un pacto a cambio de un hueso. Volvería a hacerlo.',
    mainStat: 'cha',
    passive: { text: 'Aplica daño con el tiempo a jefes', mods: { bossDot: 1 } },
    attackVerb: 'maldice a',
  },
};

export const STAT_NAMES: Record<StatId, string> = {
  str: 'Fuerza',
  dex: 'Destreza',
  con: 'Constitución',
  int: 'Inteligencia',
  wis: 'Sabiduría',
  cha: 'Carisma',
};
