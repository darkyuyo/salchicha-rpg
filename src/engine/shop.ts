import { findItem, ITEMS, type ItemDef } from './items';
import { maxHp } from './progression';
import { hashText } from './rng';
import type { GameState, Rarity } from './types';

export const PRODUCT_IDS = ['broth', 'feast', 'luckyBone', 'respec'] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

export interface ProductDef {
  name: string;
  text: string;
  price: number;
}

export const FEAST_MS = 30 * 60_000;
export const FEAST_XP = 0.25;
export const OFFER_SIZE = 3;

export const PRODUCTS: Record<ProductId, ProductDef> = {
  broth: { name: 'Caldo de Hueso', text: 'Recupera toda la vida. También despierta de la siesta.', price: 20 },
  feast: { name: 'Festín de Sobras', text: '+25 % de XP durante 30 minutos.', price: 60 },
  luckyBone: { name: 'Hueso de la Suerte', text: 'La próxima tirada será un crítico, con botín asegurado.', price: 100 },
  respec: { name: 'Pelota del Olvido', text: 'Olvida los talentos del perro para elegirlos de nuevo.', price: 100 },
};

export const ITEM_PRICES: Record<Rarity, number> = { common: 40, uncommon: 80, rare: 200, epic: 450, legendary: 1000 };
/** Paid for an item the dog already has. */
export const DUPLICATE_KIBBLE: Record<Rarity, number> = { common: 5, uncommon: 10, rare: 25, epic: 60, legendary: 150 };
export const BOSS_KIBBLE = 50;

type Buyer = Pick<GameState, 'daily' | 'inventory' | 'kibble' | 'activeClass' | 'classes' | 'sleepUntil' | 'buffs'>;

/** The date shuffles the items; those the dog already has make room for the next ones. */
export function offerFor({ daily, inventory }: Pick<GameState, 'daily' | 'inventory'>): ItemDef[] {
  return ITEMS.filter(({ id }) => !inventory.includes(id))
    .map((item) => ({ item, order: hashText(`${daily.date}/shop/${item.id}`) }))
    .sort((a, b) => a.order - b.order).slice(0, OFFER_SIZE).map(({ item }) => item);
}

export const isProduct = (id: string): id is ProductId => PRODUCT_IDS.includes(id as ProductId);

export function priceOf(id: string): number | null {
  if (isProduct(id)) return PRODUCTS[id].price;
  const item = findItem(id);
  return item ? ITEM_PRICES[item.rarity] : null;
}

/** Reason why it cannot be bought now, or null. Shared by the rules and the buttons. */
export function buyBlock(state: Buyer, id: string, now: number): string | null {
  const price = priceOf(id);
  const progress = state.activeClass && state.classes[state.activeClass];
  if (price === null || !state.activeClass || !progress) return 'No está a la venta';
  if (isProduct(id)) {
    if (id === 'broth' && state.sleepUntil === null && progress.hp >= maxHp(state.activeClass, progress)) return 'Tiene toda la vida';
    if (id === 'feast' && state.buffs.feast > now) return 'Todavía dura el anterior';
    if (id === 'luckyBone' && state.buffs.luckyBone > 0) return 'Ya tiene uno';
    if (id === 'respec' && Object.keys(progress.talents).length === 0) return 'No hay talentos que olvidar';
  } else if (!offerFor(state).some((item) => item.id === id)) return 'No está en la oferta de hoy';
  return state.kibble < price ? `Faltan ${price - state.kibble} croquetas` : null;
}
