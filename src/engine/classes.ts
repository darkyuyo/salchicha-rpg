import type { Mods } from './mods';
import type { ClassId, StatId } from './types';

export interface SubclassDef {
  id: string;
  name: string;
  text: string;
  mods: Partial<Mods>;
}

export interface AbilityDef {
  name: string;
  text: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  tagline: string;
  mainStat: StatId;
  passive: { text: string; mods: Partial<Mods> };
  attackVerb: string;
  ability: AbilityDef;
  ultimate: AbilityDef;
  subclasses: readonly [SubclassDef, SubclassDef];
}

export const ABILITY_LEVEL = 3;
export const SUBCLASS_LEVEL = 5;
export const ULTIMATE_LEVEL = 10;

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: 'warrior',
    name: 'Guerrero',
    tagline: 'Pecho de acero, patas de diez centímetros.',
    mainStat: 'str',
    passive: { text: '+20 % de daño a jefes', mods: { bossDamage: 0.2 } },
    attackVerb: 'embiste a',
    ability: { name: 'Torbellino Salchicha', text: 'Golpea a todos. Cada enemigo presente dará 25 % más de XP.' },
    ultimate: { name: 'Ladrido de Guerra', text: '+50 % de daño por 60 segundos.' },
    subclasses: [
      { id: 'berserker', name: 'Berserker Paticorto', text: '+25 % de daño, −5 de vida', mods: { damage: 0.25, maxHp: -5 } },
      { id: 'guardian', name: 'Guardián del Sillón', text: '+15 de vida y 25 % de esquivar', mods: { maxHp: 15, dodge: 0.25 } },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Mago',
    tagline: 'Estudió en la Academia de Artes Olfativas.',
    mainStat: 'int',
    passive: { text: '+15 % de XP al guardar', mods: { saveXp: 0.15 } },
    attackVerb: 'lanza chispas a',
    ability: { name: 'Bola de Fuego', text: 'Gran daño a un objetivo. Un enemigo normal dará el doble de XP.' },
    ultimate: { name: 'Lluvia de Croquetas', text: 'Daño en área. Cada enemigo presente dará 50 % más de XP.' },
    subclasses: [
      { id: 'pyromancer', name: 'Piromante', text: '+25 % de daño y +15 % a jefes', mods: { damage: 0.25, bossDamage: 0.15 } },
      { id: 'chronomancer', name: 'Cronomante', text: '−30 % de enfriamiento', mods: { cooldown: 0.3 } },
    ],
  },
  warlock: {
    id: 'warlock',
    name: 'Brujo',
    tagline: 'Firmó un pacto a cambio de un hueso. Volvería a hacerlo.',
    mainStat: 'cha',
    passive: { text: 'Aplica daño con el tiempo a jefes', mods: { bossDot: 1 } },
    attackVerb: 'maldice a',
    ability: { name: 'Diablillo Chihuahua', text: 'Lo invoca por 60 segundos: muerde a los jefes y da 20 % más de XP por enemigo.' },
    ultimate: { name: 'Pacto del Hueso Oscuro', text: 'Gasta 30 % de la vida máxima por muchísimo daño. Los enemigos presentes darán 75 % más de XP.' },
    subclasses: [
      { id: 'curses', name: 'Maldiciones', text: 'El daño con el tiempo se duplica', mods: { bossDot: 1 } },
      { id: 'summoner', name: 'Invocador', text: 'El diablillo rinde el doble', mods: { imp: 1 } },
    ],
  },
  rogue: {
    id: 'rogue',
    name: 'Pícaro',
    tagline: 'Nadie lo oye llegar. Todos oyen el envoltorio de galletas.',
    mainStat: 'dex',
    passive: { text: 'Crítico con 19 o 20', mods: { critRange: 1 } },
    attackVerb: 'muerde los tobillos de',
    ability: { name: 'Mordida por la Espalda', text: 'La próxima tirada será un crítico asegurado.' },
    ultimate: { name: 'Desaparecer', text: 'Evita todo el daño por 60 segundos.' },
    subclasses: [
      { id: 'assassin', name: 'Asesino', text: 'Crítico también con 18', mods: { critRange: 1 } },
      { id: 'sockThief', name: 'Ladrón de Calcetines', text: '+10 % de probabilidad de botín', mods: { loot: 0.1 } },
    ],
  },
  cleric: {
    id: 'cleric',
    name: 'Clérigo',
    tagline: 'Bendice el código. También la alfombra, sin querer.',
    mainStat: 'wis',
    passive: { text: 'Se cura si pasan los tests', mods: { testHeal: 0.25 } },
    attackVerb: 'da un sermón a',
    ability: { name: 'Lamido Sagrado', text: 'Recupera 40 % de la vida.' },
    ultimate: { name: 'Milagro Perruno', text: 'Revive y cura por completo, incluso durante la siesta.' },
    subclasses: [
      { id: 'light', name: 'Luz', text: '+25 % de XP por tests y +50 % de curación', mods: { testXp: 0.25, healing: 0.5 } },
      { id: 'protection', name: 'Protección', text: '+8 de vida y 30 % de esquivar', mods: { maxHp: 8, dodge: 0.3 } },
    ],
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
