import { cleanName } from '../engine/save';
import { BASE_COATS, CLASS_IDS, COATS, GEAR_SLOTS, type Effect, type EnemyKind, type GameEvent, type GameState } from '../engine/types';

/** What the panel needs to draw. Hashes and other internals never leave the host. */
export interface Snapshot {
  state: Omit<GameState, 'recentHashes' | 'enemies' | 'bossArmed'>;
  enemies: { id: string; kind: EnemyKind }[];
  enemyTotal: number;
  /** False when another window is the one that earns progress. */
  owner: boolean;
  animations: boolean;
  sounds: boolean;
}

export interface HostMessage {
  type: 'update';
  snapshot: Snapshot;
  effects: Effect[];
}

export type ViewMessage = { type: 'ready' } | { type: 'action'; event: GameEvent };

const MAX_ENEMIES_SENT = 8;
const MAX_EFFECTS_SENT = 24;

export function toSnapshot(state: GameState, owner: boolean, { animations, sounds }: Pick<Snapshot, 'animations' | 'sounds'>): Snapshot {
  const { recentHashes: _hashes, bossArmed: _armed, enemies, ...visible } = state;
  const all = Object.values(enemies);
  return {
    state: visible,
    enemies: all.slice(0, MAX_ENEMIES_SENT).map(({ id, kind }) => ({ id, kind })),
    enemyTotal: all.length,
    owner,
    animations,
    sounds,
  };
}

export const trimEffects = (effects: Effect[]): Effect[] => effects.slice(-MAX_EFFECTS_SENT);

const has = <T extends string>(options: readonly T[], value: unknown): value is T => options.includes(value as T);

/** Only lets through the actions a player may take; everything else is ignored. */
export function parseViewMessage(value: unknown): ViewMessage | null {
  if (typeof value !== 'object' || value === null) return null;
  const message = value as Record<string, unknown>;
  if (message['type'] === 'ready') return { type: 'ready' };
  if (message['type'] !== 'action' || typeof message['event'] !== 'object' || message['event'] === null) return null;
  const event = parsePlayerEvent(message['event'] as Record<string, unknown>);
  return event && { type: 'action', event };
}

function parsePlayerEvent(event: Record<string, unknown>): GameEvent | null {
  const { type, classId } = event;
  if (type === 'CREATE_DOG' || type === 'ADD_DOG') {
    const name = typeof event['name'] === 'string' ? cleanName(event['name']) : '';
    const coat = event['coat'];
    return name && has(BASE_COATS, coat) && has(CLASS_IDS, classId) ? { type, name, coat, classId } : null;
  }
  if (type === 'SWITCH_DOG' || type === 'REMOVE_DOG') return typeof event['id'] === 'number' ? { type, id: event['id'] } : null;
  if (type === 'RETIRE') return { type };
  if (type === 'CHANGE_COAT') return has(COATS, event['coat']) ? { type, coat: event['coat'] } : null;
  if (type === 'BUY') return typeof event['id'] === 'string' ? { type, id: event['id'] } : null;
  const slot = event['slot'];
  if (type === 'USE_ABILITY') return slot === 'ability' || slot === 'ultimate' ? { type, slot } : null;
  if (type === 'UNEQUIP') return has(GEAR_SLOTS, slot) ? { type, slot } : null;
  if (type === 'EQUIP') return typeof event['itemId'] === 'string' ? { type, itemId: event['itemId'] } : null;
  if (type === 'CHOOSE_SUBCLASS') return typeof event['subclass'] === 'string' ? { type, subclass: event['subclass'] } : null;
  if (type === 'CHOOSE_TALENT') {
    const { level, option } = event;
    return typeof level === 'number' && (option === 0 || option === 1) ? { type, level, option } : null;
  }
  return null;
}
