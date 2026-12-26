import { applyEvents } from '../../src/engine/engine';
import { QUESTS } from '../../src/engine/quests';
import { createInitialState } from '../../src/engine/state';
import type { ClassId, Effect, EnemyKind, EngineContext, GameEvent, GameState, Rng } from '../../src/engine/types';

export const T0 = 1_800_000_000_000;

/** Always returns the value that makes a d20 land on `nat`. */
export const fixedRoll = (nat: number): Rng => ({ next: () => (nat - 0.5) / 20 });

export class Sim {
  state: GameState = createInitialState();
  ctx: EngineContext = { now: T0, today: '2026-12-26', rng: fixedRoll(5), dailyXpCap: 1500 };
  private ids = 0;

  constructor(classId: ClassId = 'warrior') {
    // Quests pay by themselves, so by default they are already done.
    this.state.daily = { ...this.state.daily, date: this.ctx.today, quests: QUESTS.map(({ id }) => id) };
    this.send({ type: 'CREATE_DOG', name: 'Frank', coat: 'brown', classId });
  }

  send(...events: GameEvent[]): Effect[] {
    const { state, effects } = applyEvents(this.state, events, this.ctx);
    this.state = state;
    return effects;
  }

  wait(ms: number): this {
    this.ctx.now += ms;
    return this;
  }

  roll(nat: number): this {
    this.ctx.rng = fixedRoll(nat);
    return this;
  }

  spawn(kind: EnemyKind = 'goblin', hash = `h${this.ids}`): string {
    const id = `t${this.ids++}`;
    this.send({ type: 'ENEMY_SPAWNED', enemy: { id, hash, kind } });
    return id;
  }

  /** Spawns and defeats one enemy. */
  fight(kind: EnemyKind = 'goblin', hash?: string): Effect[] {
    return this.send({ type: 'ENEMY_DEFEATED', id: this.spawn(kind, hash) });
  }

  get hero() {
    return this.state.classes[this.state.activeClass!]!;
  }
}

export const xpOf = (effects: Effect[]): number => effects.reduce((sum, effect) => sum + (effect.type === 'xp' ? effect.amount : 0), 0);
