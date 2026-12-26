import type { Mods } from './mods';
import { pick } from './rng';
import type { GearSlot, Rarity, Rng } from './types';

export interface ItemDef {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: Rarity;
  text: string;
  mods: Partial<Mods>;
}

const item = (id: string, slot: GearSlot, rarity: Rarity, name: string, text: string, mods: Partial<Mods>): ItemDef => ({ id, slot, rarity, name, text, mods });

export const ITEMS: readonly ItemDef[] = [
  item('colander', 'head', 'common', 'Casco de Colador', 'Protege del daño y escurre los fideos.', { maxHp: 2 }),
  item('beanie', 'head', 'common', 'Gorro de Lana', 'Lo tejió alguien que no midió las orejas.', { saveXp: 0.05 }),
  item('partyHat', 'head', 'uncommon', 'Gorrito de Release', 'La fiesta terminó cuando abrieron los reportes.', { commitXp: 0.1 }),
  item('pot', 'head', 'uncommon', 'Olla del Becario', 'Aún huele a sopa. Es una ventaja táctica.', { maxHp: 5 }),
  item('headphones', 'head', 'rare', 'Audífonos de Concentración', 'No suena nada. Son para que nadie le hable.', { errorXp: 0.08 }),
  item('crown', 'head', 'epic', 'Corona del Sofá', 'Acredita dominio total sobre tres cojines.', { damage: 0.1, maxHp: 6 }),
  item('rebaseHelm', 'head', 'legendary', 'Yelmo del Rebase Perfecto', 'Cero conflictos. Nadie le cree.', { rollBonus: 1, damage: 0.15 }),

  item('sweater', 'body', 'common', 'Suéter de la Abuela', 'Talla L: de Largo.', { maxHp: 3 }),
  item('raincoat', 'body', 'common', 'Impermeable Amarillo', 'Resiste la lluvia, los charcos y las críticas.', { dodge: 0.03 }),
  item('vest', 'body', 'uncommon', 'Chaleco de Cobertura', 'Cubre el 80 %. El vientre es deuda técnica.', { testXp: 0.1 }),
  item('cardboard', 'body', 'uncommon', 'Armadura de Cartón', 'Este lado hacia arriba. Frágil. Valiente.', { maxHp: 6 }),
  item('fridayCape', 'body', 'rare', 'Capa del Viernes sin Deploy', 'Ondea incluso sin viento, de pura tranquilidad.', { dodge: 0.1, regen: 1 }),
  item('bun', 'body', 'epic', 'Pan de Completo', 'Camuflaje perfecto en cualquier parrilla.', { maxHp: 12, dodge: 0.05 }),
  item('starMantle', 'body', 'legendary', 'Manto Estelar', 'Tiene más estrellas que cualquier repositorio.', { maxHp: 12, cooldown: 0.1 }),

  item('stick', 'weapon', 'common', 'El Palo Perfecto', 'Lo buscó toda la tarde. No lo soltará.', { damage: 0.04 }),
  item('slipper', 'weapon', 'common', 'Pantufla Robada', 'La otra sigue bajo investigación.', { warningXp: 0.05 }),
  item('duck', 'weapon', 'uncommon', 'Pato de Goma Arrojadizo', 'Escucha tus problemas y luego vuela.', { errorXp: 0.05 }),
  item('broom', 'weapon', 'uncommon', 'Escoba de Refactor', 'Barre todo bajo otra alfombra.', { warningXp: 0.1 }),
  item('keyboard', 'weapon', 'rare', 'Teclado Mecánico Ruidoso', 'Hace daño psicológico a toda la oficina.', { damage: 0.12 }),
  item('mergeBone', 'weapon', 'epic', 'Hueso de los Mil Merges', 'Roído por generaciones de mantenedores.', { damage: 0.12, commitXp: 0.15 }),
  item('kernelSword', 'weapon', 'legendary', 'Espada del Kernel', 'Solo la empuña quien leyó el manual completo.', { critRange: 1, damage: 0.1 }),

  item('rope', 'collar', 'common', 'Collar de Cuerda', 'Artesanal, es decir, lo encontró.', { maxHp: 2 }),
  item('bandana', 'collar', 'common', 'Pañuelo de Cuadros', 'Le da aire de vaquero de llanura muy baja.', { damage: 0.03 }),
  item('bell', 'collar', 'uncommon', 'Cascabel de Alerta', 'Suena en producción a las tres de la mañana.', { dodge: 0.05 }),
  item('bowTie', 'collar', 'uncommon', 'Corbatín de Demo', 'Con él puesto, todo falla con elegancia.', { loot: 0.02 }),
  item('qaTag', 'collar', 'rare', 'Placa de QA', 'Dice: "si me pierdo, es reproducible".', { testXp: 0.15, loot: 0.02 }),
  item('kibbleChain', 'collar', 'epic', 'Cadena de Croquetas', 'Joyería fina. Quedan menos eslabones cada día.', { regen: 2, healing: 0.25 }),
  item('coffeeAmulet', 'collar', 'legendary', 'Amuleto del Café Eterno', 'Prohibido para perros. Por eso solo lo mira.', { cooldown: 0.2, errorXp: 0.05 }),
];

const BY_ID = new Map(ITEMS.map((entry) => [entry.id, entry]));
export const findItem = (id: string): ItemDef | undefined => BY_ID.get(id);

export const RARITY_WEIGHTS: Record<Rarity, number> = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 };
export const RARITIES = Object.keys(RARITY_WEIGHTS) as Rarity[];
export const RARITY_NAMES: Record<Rarity, string> = { common: 'común', uncommon: 'poco común', rare: 'raro', epic: 'épico', legendary: 'legendario' };
export const SLOT_NAMES: Record<GearSlot, string> = { head: 'Cabeza', body: 'Cuerpo', weapon: 'Arma', collar: 'Collar' };

/** With a minimum, the remaining rarities keep their relative odds. */
export function rollRarity(rng: Rng, minimum: Rarity = 'common'): Rarity {
  const options = RARITIES.slice(RARITIES.indexOf(minimum));
  let left = rng.next() * options.reduce((sum, rarity) => sum + RARITY_WEIGHTS[rarity], 0);
  for (const rarity of options) {
    left -= RARITY_WEIGHTS[rarity];
    if (left < 0) return rarity;
  }
  return 'legendary';
}

export function rollItem(rng: Rng, minimum?: Rarity): ItemDef {
  const rarity = rollRarity(rng, minimum);
  return pick(rng, ITEMS.filter((entry) => entry.rarity === rarity));
}
