import { CLASSES } from './classes';
import { ENEMY_NAMES, FLEE_LINES, HURT_LINES, REPEAT_LINES, ROLL_LINES } from './flavor';
import { collectMods, type Mods } from './mods';
import { MAX_LEVEL, mainModifier, maxHp, newClassProgress, xpForNextLevel } from './progression';
import { pick, rollDie } from './rng';
import type {
  ClassId, ClassProgress, Effect, EngineContext, EngineResult, EnemyKind, GameEvent, GameState, RollQuality,
} from './types';

export const MINUTE = 60_000;
export const SLEEP_MS = 5 * MINUTE;
export const HASH_COOLDOWN_MS = 10 * MINUTE;
export const ENEMY_ATTACK_MS = MINUTE;
const REGEN_MS = MINUTE;
const LOG_LIMIT = 40;

export const BASE_XP = { save: 5, slime: 10, goblin: 25 } as const;
const ENEMY_DAMAGE: Record<EnemyKind, number> = { slime: 1, goblin: 2 };
const XP_BY_QUALITY: Record<RollQuality, number> = { fumble: 0.5, normal: 1, good: 1.25, critical: 2 };
const DAMAGE_BY_QUALITY: Record<RollQuality, number> = { fumble: 0.5, normal: 1, good: 1.5, critical: 2 };

/** One batch of events. The draft is a private copy, so handlers can mutate it. */
class Turn {
  readonly effects: Effect[] = [];

  constructor(readonly state: GameState, readonly ctx: EngineContext) {}

  get classId(): ClassId | null {
    return this.state.activeClass;
  }

  get hero(): { classId: ClassId; progress: ClassProgress; mods: Mods } | null {
    const { classId } = this;
    const progress = classId && this.state.classes[classId];
    return classId && progress ? { classId, progress, mods: collectMods(classId, progress) } : null;
  }

  get asleep(): boolean {
    return this.state.sleepUntil !== null && this.ctx.now < this.state.sleepUntil;
  }

  get dogName(): string {
    return this.state.dog?.name ?? 'El perro';
  }

  log(text: string): void {
    const { log } = this.state;
    log.push({ id: (log.at(-1)?.id ?? 0) + 1, at: this.ctx.now, text });
    if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT);
  }

  /** Clears expired data: naps, the daily counter and the anti-farming list. */
  housekeeping(): void {
    const { state, ctx } = this;
    if (state.daily.date !== ctx.today) state.daily = { date: ctx.today, xp: 0 };
    for (const [hash, until] of Object.entries(state.recentHashes)) {
      if (until <= ctx.now) delete state.recentHashes[hash];
    }
    if (state.sleepUntil !== null && ctx.now >= state.sleepUntil) this.wake();
  }

  wake(): void {
    this.state.sleepUntil = null;
    this.state.lastEnemyAttackAt = this.ctx.now;
    for (const [id, progress] of Object.entries(this.state.classes) as [ClassId, ClassProgress][]) {
      if (progress.hp <= 0) progress.hp = maxHp(id, progress);
    }
    this.effects.push({ type: 'wake' });
    this.log(`${this.dogName} despierta, se estira (tarda un rato) y vuelve a la aventura.`);
  }

  hurt(amount: number): void {
    const { hero } = this;
    if (!hero || this.asleep || amount <= 0) return;
    hero.progress.hp = Math.max(0, hero.progress.hp - amount);
    this.effects.push({ type: 'hurt', amount });
    if (hero.progress.hp > 0) return;
    this.state.sleepUntil = this.ctx.now + SLEEP_MS;
    this.state.counters.naps++;
    this.effects.push({ type: 'sleep' });
    this.log(`${this.dogName} cae rendido y duerme 5 minutos. Sueña con croquetas (mitad de XP).`);
  }

  heal(amount: number): void {
    const { hero } = this;
    if (!hero || this.asleep) return;
    const healed = Math.min(amount, maxHp(hero.classId, hero.progress) - hero.progress.hp);
    if (healed <= 0) return;
    hero.progress.hp += healed;
    this.effects.push({ type: 'heal', amount: healed });
  }

  /** Returns the XP really gained after the nap penalty, the daily cap and the level cap. */
  gainXp(amount: number): number {
    const { hero, state, ctx } = this;
    if (!hero || hero.progress.level >= MAX_LEVEL) return 0;
    const wanted = Math.round(this.asleep ? amount / 2 : amount);
    const gained = Math.max(0, Math.min(wanted, ctx.dailyXpCap - state.daily.xp));
    if (gained === 0) return 0;

    const { classId, progress } = hero;
    state.daily.xp += gained;
    progress.xp += gained;
    this.effects.push({ type: 'xp', amount: gained });
    while (progress.level < MAX_LEVEL && progress.xp >= xpForNextLevel(progress.level)) {
      progress.xp -= xpForNextLevel(progress.level);
      progress.level++;
      if (!this.asleep) progress.hp = maxHp(classId, progress);
      this.effects.push({ type: 'levelUp', level: progress.level });
      this.log(`¡Nivel ${progress.level}! ${this.dogName} se siente más largo${progress.level % 2 === 0 ? '. Lo está' : ''}.`);
    }
    if (progress.level >= MAX_LEVEL) progress.xp = 0;
    return gained;
  }

  roll(hero: NonNullable<Turn['hero']>): { nat: number; total: number; quality: RollQuality } {
    const nat = rollDie(this.ctx.rng, 20);
    const total = nat + mainModifier(hero.classId, hero.progress);
    const quality: RollQuality = nat === 1 ? 'fumble' : nat === 20 ? 'critical' : total >= 12 ? 'good' : 'normal';
    return { nat, total, quality };
  }

  apply(event: GameEvent): void {
    const { state, ctx } = this;
    if (event.type === 'CREATE_DOG') {
      if (state.dog) return;
      state.dog = { name: event.name, coat: event.coat };
      this.enterClass(event.classId);
      this.log(`${event.name}, ${CLASSES[event.classId].name}, sale de la taberna con el hocico en alto.`);
      return;
    }
    const { hero } = this;
    if (!hero) {
      // Enemies are tracked even before the dog exists, so they are waiting when it arrives.
      if (event.type === 'ENEMY_SPAWNED') state.enemies[event.enemy.id] = event.enemy;
      if (event.type === 'ENEMY_DEFEATED' || event.type === 'ENEMY_FLED') delete state.enemies[event.id];
      return;
    }

    switch (event.type) {
      case 'SWITCH_CLASS':
        if (event.classId === hero.classId) return;
        this.enterClass(event.classId);
        this.log(`${this.dogName} se cambia de atuendo: ahora es ${CLASSES[event.classId].name}.`);
        return;
      case 'FILE_SAVED': {
        if (ctx.now - state.limits.save < MINUTE) return;
        state.limits.save = ctx.now;
        state.counters.saves++;
        this.gainXp(BASE_XP.save * (1 + hero.mods.saveXp));
        return;
      }
      case 'ENEMY_SPAWNED': {
        const { enemy } = event;
        if (state.enemies[enemy.id]) return;
        if (Object.keys(state.enemies).length === 0) state.lastEnemyAttackAt = ctx.now;
        state.enemies[enemy.id] = enemy;
        this.effects.push({ type: 'spawn', enemyId: enemy.id, kind: enemy.kind });
        return;
      }
      case 'ENEMY_FLED': {
        const enemy = state.enemies[event.id];
        if (!enemy) return;
        delete state.enemies[event.id];
        this.effects.push({ type: 'flee', enemyId: enemy.id, kind: enemy.kind });
        this.log(`${capitalize(pick(ctx.rng, ENEMY_NAMES[enemy.kind]))} ${pick(ctx.rng, FLEE_LINES)}`);
        return;
      }
      case 'ENEMY_DEFEATED':
        this.defeat(event.id);
        return;
      case 'TICK':
        this.tick(event.active);
        return;
    }
  }

  private enterClass(classId: ClassId): void {
    this.state.activeClass = classId;
    this.state.classes[classId] ??= newClassProgress(classId);
  }

  private defeat(id: string): void {
    const { state, ctx, hero } = this;
    const enemy = state.enemies[id];
    if (!enemy || !hero) return;
    delete state.enemies[id];
    const name = pick(ctx.rng, ENEMY_NAMES[enemy.kind]);

    if (state.recentHashes[enemy.hash] !== undefined) {
      this.effects.push({ type: 'attack', enemyId: id, kind: enemy.kind, damage: 1, quality: 'normal' });
      this.log(`${capitalize(name)} ${pick(ctx.rng, REPEAT_LINES)}`);
      return;
    }
    state.recentHashes[enemy.hash] = ctx.now + HASH_COOLDOWN_MS;
    state.counters[enemy.kind === 'slime' ? 'slimes' : 'goblins']++;

    const roll = this.roll(hero);
    const damage = Math.max(1, Math.round((8 + hero.progress.level + mainModifier(hero.classId, hero.progress)) * DAMAGE_BY_QUALITY[roll.quality]));
    this.effects.push({ type: 'roll', ...roll }, { type: 'attack', enemyId: id, kind: enemy.kind, damage, quality: roll.quality });
    const gained = this.gainXp(BASE_XP[enemy.kind] * XP_BY_QUALITY[roll.quality]);
    this.log(`d20: ${roll.nat} (total ${roll.total}). ${this.dogName} ${CLASSES[hero.classId].attackVerb} ${name}. ${pick(ctx.rng, ROLL_LINES[roll.quality])} +${gained} XP.`);
    if (roll.quality === 'fumble') this.hurt(2);
  }

  private tick(active: boolean): void {
    const { state, ctx } = this;
    const enemies = Object.values(state.enemies);
    if (enemies.length === 0) {
      if (ctx.now - state.lastRegenAt >= REGEN_MS) {
        state.lastRegenAt = ctx.now;
        this.heal(1);
      }
      return;
    }
    // An idle minute never piles up: the countdown restarts when the user comes back.
    if (!active || this.asleep) {
      state.lastEnemyAttackAt = ctx.now;
      return;
    }
    if (ctx.now - state.lastEnemyAttackAt < ENEMY_ATTACK_MS) return;
    state.lastEnemyAttackAt = ctx.now;
    const amount = ENEMY_DAMAGE[enemies.some((e) => e.kind === 'goblin') ? 'goblin' : 'slime'];
    this.log(`${pick(ctx.rng, HURT_LINES)}: −${amount} de vida.`);
    this.hurt(amount);
  }
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Applies a batch of events in order. Never mutates `state`. */
export function applyEvents(state: GameState, events: readonly GameEvent[], ctx: EngineContext): EngineResult {
  const turn = new Turn(structuredClone(state), ctx);
  turn.housekeeping();
  for (const event of events) turn.apply(event);
  return { state: turn.state, effects: turn.effects };
}
