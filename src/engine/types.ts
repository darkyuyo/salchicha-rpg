export const CLASS_IDS = ['warrior', 'mage', 'warlock', 'rogue', 'cleric'] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export const BASE_COATS = ['brown', 'blackTan', 'cream'] as const;
/** The golden coat is only for dogs that retired at least once. */
export const COATS = [...BASE_COATS, 'golden'] as const;
export type Coat = (typeof COATS)[number];

export const STAT_IDS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Stats = Record<StatId, number>;

export const GEAR_SLOTS = ['head', 'body', 'weapon', 'collar'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type AbilitySlot = 'ability' | 'ultimate';

export type EnemyKind = 'slime' | 'goblin';

export const BOSS_KINDS = ['hydra', 'dragon', 'lich'] as const;
export type BossKind = (typeof BOSS_KINDS)[number];

export interface Boss {
  kind: BossKind;
  hp: number;
  maxHp: number;
  /** Errors alive when it appeared, and how many of them the player solved. */
  initial: number;
  solved: number;
  lastPulseAt: number;
}

export interface Enemy {
  id: string;
  /** Irreversible fingerprint of the diagnostic. Never the message or the path. */
  hash: string;
  kind: EnemyKind;
  /** Extra fraction of XP earned with abilities. */
  weak?: number;
}

export interface ClassProgress {
  level: number;
  xp: number;
  hp: number;
  subclass: string | null;
  /** Even level -> chosen option. */
  talents: Record<number, 0 | 1>;
  equipment: Record<GearSlot, string | null>;
  /** Moment when each ability is ready again. */
  cooldowns: Record<AbilitySlot, number>;
}

/** Moment when each temporary effect ends. */
export interface Buffs {
  warCry: number;
  imp: number;
  vanish: number;
  /** Lasts until the next roll, so it is a flag: 1 or 0. */
  sureCrit: number;
  /** Bought in the shop, so retiring does not lose them. The bone is a flag, like `sureCrit`. */
  feast: number;
  luckyBone: number;
}

export interface Streak {
  days: number;
  best: number;
  /** Local date of the last day that counted, or an empty string. */
  last: string;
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
  tests: number;
  commits: number;
  criticals: number;
  abilities: number;
  hydras: number;
  dragons: number;
  liches: number;
}

/** Everything that belongs to one dog and not to the player. */
export interface Character {
  dog: { name: string; coat: Coat } | null;
  activeClass: ClassId | null;
  classes: Partial<Record<ClassId, ClassProgress>>;
  sleepUntil: number | null;
  /** Unique items, shared by every class of the dog. */
  inventory: string[];
  buffs: Buffs;
  /** Times it retired at the maximum level. */
  prestige: number;
}

export interface RestingDog extends Character {
  id: number;
}

/** The dog that is playing lives at the top level; the others wait in the kennel. */
export interface GameState extends Character {
  version: number;
  dogId: number;
  kennel: RestingDog[];
  /** Currency of the house, shared by every dog. */
  kibble: number;
  streak: Streak;
  /** `start` keeps the counters at the first moment of the day; `quests`, the finished ones. */
  daily: { date: string; xp: number; start: Counters; quests: string[] };
  /** Achievement id -> moment when it was earned. */
  achievements: Record<string, number>;
  /** Last time each rate-limited reward was paid. */
  limits: { save: number; test: number; commit: number; boss: number };
  /** Diagnostic hash -> moment when it can pay XP again. */
  recentHashes: Record<string, number>;
  counters: Counters;
  log: LogEntry[];
  /** Live enemies mirror the editor's diagnostics, so they are not persisted. */
  enemies: Record<string, Enemy>;
  /** Like the enemies, the boss is not persisted. */
  boss: Boss | null;
  /** After a boss, the errors must drop below ten before another one may come. */
  bossArmed: boolean;
  lastEnemyAttackAt: number;
  lastRegenAt: number;
}

export type GameEvent =
  | { type: 'CREATE_DOG'; name: string; coat: Coat; classId: ClassId }
  /** Unlike CREATE_DOG, it needs a first dog, which goes to rest. */
  | { type: 'ADD_DOG'; name: string; coat: Coat; classId: ClassId }
  | { type: 'SWITCH_DOG'; id: number }
  /** The one that is playing may leave too: another takes its place, if there is any. */
  | { type: 'REMOVE_DOG'; id: number }
  | { type: 'USE_ABILITY'; slot: AbilitySlot }
  | { type: 'CHOOSE_TALENT'; level: number; option: 0 | 1 }
  | { type: 'CHOOSE_SUBCLASS'; subclass: string }
  | { type: 'EQUIP'; itemId: string }
  | { type: 'UNEQUIP'; slot: GearSlot }
  /** A product of the shop or an item of today's offer. */
  | { type: 'BUY'; id: string }
  | { type: 'RETIRE' }
  | { type: 'CHANGE_COAT'; coat: Coat }
  /** `share` is the part of the XP that is paid when another tool made the change. */
  | { type: 'FILE_SAVED'; share?: number }
  | { type: 'TESTS_PASSED' }
  | { type: 'COMMIT_CREATED' }
  | { type: 'ENEMY_SPAWNED'; enemy: Enemy }
  | { type: 'ENEMY_DEFEATED'; id: string; share?: number }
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
  | { type: 'loot'; itemId: string; rarity: Rarity }
  | { type: 'kibble'; amount: number }
  | { type: 'retire'; stars: number }
  | { type: 'dodge' }
  | { type: 'ability'; classId: ClassId; slot: AbilitySlot }
  | { type: 'bossSpawn'; kind: BossKind }
  | { type: 'bossHit'; kind: BossKind; damage: number }
  | { type: 'bossDown'; kind: BossKind }
  | { type: 'bossFlee'; kind: BossKind }
  | { type: 'quest'; id: string }
  | { type: 'achievement'; id: string }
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
