export const CLASS_IDS = ['warrior', 'mage', 'warlock'] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export const COATS = ['brown', 'blackTan', 'cream'] as const;
export type Coat = (typeof COATS)[number];

export const STAT_IDS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Stats = Record<StatId, number>;

export type EnemyKind = 'slime' | 'goblin';

export interface Enemy {
  id: string;
  /** Irreversible fingerprint of the diagnostic. Never the message or the path. */
  hash: string;
  kind: EnemyKind;
}

export interface ClassProgress {
  level: number;
  xp: number;
  hp: number;
}

export interface LogEntry {
  id: number;
  at: number;
  text: string;
}

export interface Counters {
  saves: number;
  slimes: number;
  goblins: number;
  naps: number;
}

export interface GameState {
  version: number;
  dog: { name: string; coat: Coat } | null;
  activeClass: ClassId | null;
  classes: Partial<Record<ClassId, ClassProgress>>;
  sleepUntil: number | null;
  daily: { date: string; xp: number };
  /** Last time each rate-limited reward was paid. */
  limits: { save: number };
  /** Diagnostic hash -> moment when it can pay XP again. */
  recentHashes: Record<string, number>;
  counters: Counters;
  log: LogEntry[];
  /** Live enemies mirror the editor's diagnostics, so they are not persisted. */
  enemies: Record<string, Enemy>;
  lastEnemyAttackAt: number;
  lastRegenAt: number;
}

export type GameEvent =
  | { type: 'CREATE_DOG'; name: string; coat: Coat; classId: ClassId }
  | { type: 'SWITCH_CLASS'; classId: ClassId }
  | { type: 'FILE_SAVED' }
  | { type: 'ENEMY_SPAWNED'; enemy: Enemy }
  | { type: 'ENEMY_DEFEATED'; id: string }
  | { type: 'ENEMY_FLED'; id: string }
  /** `active` is false when the user has been idle for more than two minutes. */
  | { type: 'TICK'; active: boolean };

export type RollQuality = 'fumble' | 'normal' | 'good' | 'critical';

export type Effect =
  | { type: 'spawn'; enemyId: string; kind: EnemyKind }
  | { type: 'roll'; nat: number; total: number; quality: RollQuality }
  | { type: 'attack'; enemyId: string; kind: EnemyKind; damage: number; quality: RollQuality }
  | { type: 'flee'; enemyId: string; kind: EnemyKind }
  | { type: 'hurt'; amount: number }
  | { type: 'heal'; amount: number }
  | { type: 'xp'; amount: number }
  | { type: 'levelUp'; level: number }
  | { type: 'sleep' }
  | { type: 'wake' };

export interface Rng {
  /** Uniform number in [0, 1). */
  next(): number;
}

export interface EngineContext {
  now: number;
  /** Local date as YYYY-MM-DD. */
  today: string;
  rng: Rng;
  dailyXpCap: number;
}

export interface EngineResult {
  state: GameState;
  effects: Effect[];
}
