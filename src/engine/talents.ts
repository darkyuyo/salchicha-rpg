import type { Mods } from './mods';

export interface TalentDef {
  name: string;
  text: string;
  mods: Partial<Mods>;
}

const talent = (name: string, text: string, mods: Partial<Mods>): TalentDef => ({ name, text, mods });

/** One choice between two at every even level. */
export const TALENTS: Readonly<Record<number, readonly [TalentDef, TalentDef]>> = {
  2: [talent('Olfato Fino', '+10 % de XP por errores', { errorXp: 0.1 }), talent('Patas Ligeras', '+20 % de XP al guardar', { saveXp: 0.2 })],
  4: [talent('Pellejo Duro', '+10 de vida', { maxHp: 10 }), talent('Siesta Reparadora', '+1 de vida por minuto en calma', { regen: 1 })],
  6: [talent('Colmillo Afilado', '+15 % de daño', { damage: 0.15 }), talent('Oreja Radar', '+25 % de XP por warnings', { warningXp: 0.25 })],
  8: [talent('Bolsillos Hondos', '+5 % de probabilidad de botín', { loot: 0.05 }), talent('Esquiva Baja', '15 % de esquivar', { dodge: 0.15 })],
  10: [talent('Galleta de la Suerte', '+1 a las tiradas', { rollBonus: 1 }), talent('Trofeo de CI', '+25 % de XP por tests', { testXp: 0.25 })],
  12: [talent('Ladrido Veloz', '−15 % de enfriamiento', { cooldown: 0.15 }), talent('Huella Firmada', '+25 % de XP por commits', { commitXp: 0.25 })],
  14: [talent('Cazador Mayor', '+20 % de daño a jefes', { bossDamage: 0.2 }), talent('Barriga de Hierro', '+20 de vida', { maxHp: 20 })],
  16: [talent('Nariz Húmeda', '+15 % de XP por errores', { errorXp: 0.15 }), talent('Lamida Extra', '+50 % de curación', { healing: 0.5 })],
  18: [talent('Instinto Asesino', 'Un número más de crítico', { critRange: 1 }), talent('Bajo el Radar', '20 % de esquivar', { dodge: 0.2 })],
  20: [talent('Salchicha Legendaria', '+30 % de daño', { damage: 0.3 }), talent('Leyenda del Sofá', '+15 de vida y +2 de vida por minuto en calma', { maxHp: 15, regen: 2 })],
};
