import { applyEvents } from '../engine/engine';
import type { Effect, Enemy, GameEvent, GameState, Rng } from '../engine/types';
import type { WindowLock } from './lock';
import type { LoadStatus, SaveStore } from './store';

const SAVE_DELAY_MS = 1_000;

export interface GameOptions {
  store: SaveStore;
  lock: WindowLock;
  rng: Rng;
  clock: () => number;
  dailyXpCap: () => number;
  /** Enemies already alive in this window's editor. */
  liveEnemies: () => Enemy[];
  onUpdate: (effects: Effect[]) => void;
  onError: (error: unknown) => void;
}

export function localDate(now: number): string {
  const date = new Date(now);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The single source of truth. It knows nothing about VS Code. */
export class Game {
  state: GameState;
  owner = false;
  readonly loadStatus: LoadStatus;
  private stamp: number;
  private dirtySince: number | null = null;

  constructor(private readonly options: GameOptions) {
    const { state, status } = options.store.load();
    this.state = state;
    this.loadStatus = status;
    this.stamp = options.store.stamp();
  }

  get saveFile(): string {
    return this.options.store.file;
  }

  /** Renews or requests the lock and follows what other windows save. */
  sync(focused: boolean): void {
    const { store, lock, clock } = this.options;
    const wasOwner = this.owner;
    // The save must be on disk before another window may take over.
    if (wasOwner && !focused) this.flush();
    this.owner = lock.update(clock(), focused);
    const stamp = store.stamp();
    const outdated = !(wasOwner && this.owner) && stamp !== this.stamp;
    if (outdated) this.reload();
    if (this.owner !== wasOwner) {
      this.dirtySince = null;
      this.adoptEnemies();
    }
    if (outdated || this.owner !== wasOwner) this.options.onUpdate([]);
  }

  dispatch(events: readonly GameEvent[]): Effect[] {
    if (!this.owner) return [];
    const { rng, clock, dailyXpCap } = this.options;
    const now = clock();
    const previousDay = this.state.daily.date;
    const { state, effects } = applyEvents(this.state, events, { now, today: localDate(now), rng, dailyXpCap: dailyXpCap() });
    this.state = state;
    const changed = effects.length > 0 || state.daily.date !== previousDay || events.some((event) => event.type !== 'TICK');
    if (changed) {
      this.dirtySince ??= now;
      this.options.onUpdate(effects);
    }
    if (this.dirtySince !== null && now - this.dirtySince >= SAVE_DELAY_MS) this.flush();
    return effects;
  }

  flush(): void {
    if (this.dirtySince === null || !this.owner) return;
    try {
      this.options.store.save(this.state);
      this.stamp = this.options.store.stamp();
      this.dirtySince = null;
    } catch (error) {
      // Still dirty, so the next tick tries again.
      this.options.onError(error);
    }
  }

  /** Swaps the whole save. The previous one stays as the backup. */
  replace(state: GameState): boolean {
    if (!this.owner) return false;
    this.state = state;
    this.adoptEnemies();
    this.dirtySince = this.options.clock();
    this.flush();
    this.options.onUpdate([]);
    return true;
  }

  dispose(): void {
    this.flush();
    if (this.owner) this.options.lock.release();
    this.owner = false;
  }

  private reload(): void {
    const { store } = this.options;
    this.state = store.load().state;
    this.stamp = store.stamp();
    this.adoptEnemies();
  }

  private adoptEnemies(): void {
    const now = this.options.clock();
    this.state = {
      ...this.state,
      enemies: Object.fromEntries(this.options.liveEnemies().map((enemy) => [enemy.id, enemy])),
      boss: null,
      bossArmed: true,
      lastEnemyAttackAt: now,
      lastRegenAt: now,
    };
  }
}
