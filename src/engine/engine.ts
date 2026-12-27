import { ACHIEVEMENTS } from './achievements';
import { abilityBlock, BUFF_MS, cooldownFor } from './abilities';
import { CLASSES, SUBCLASS_LEVEL } from './classes';
import { BOSS_ARRIVES, BOSS_NAMES, COMMIT_LINES, DODGE_LINES, ENEMY_NAMES, FLEE_LINES, HURT_LINES, REPEAT_LINES, ROLL_LINES, TEST_LINES } from './flavor';
import { findItem, RARITY_NAMES, rollItem } from './items';
import { collectMods, type Mods } from './mods';
import { MAX_LEVEL, mainModifier, maxHp, newClassProgress, prestigeXp, xpForNextLevel } from './progression';
import { QUEST_XP, questProgress, questsFor } from './quests';
import { pick, rollDie } from './rng';
import { BOSS_KIBBLE, buyBlock, DUPLICATE_KIBBLE, FEAST_MS, FEAST_XP, isProduct, priceOf, PRODUCTS } from './shop';
import { emptyBuffs, emptyCharacter, MAX_DOGS } from './state';
import { extendStreak, streakKibble } from './streak';
import { TALENTS } from './talents';
import { BOSS_KINDS } from './types';
import type {
  AbilitySlot, BossKind, Buffs, Counters, ClassId, ClassProgress, Effect, EngineContext, EngineResult, EnemyKind, GameEvent, GameState, Rarity, RollQuality,
} from './types';

export const MINUTE = 60_000;
export const SLEEP_MS = 5 * MINUTE;
export const HASH_COOLDOWN_MS = 10 * MINUTE;
export const ENEMY_ATTACK_MS = MINUTE;
const REGEN_MS = MINUTE;
const LOG_LIMIT = 40;

export const BASE_XP = { save: 5, slime: 10, goblin: 25, test: 40, commit: 50, boss: 200 } as const;
export const TEST_LIMIT_MS = 10 * MINUTE;
export const COMMIT_LIMIT_MS = 5 * MINUTE;
export const BOSS_LIMIT_MS = 60 * MINUTE;
export const BOSS_ERRORS = 10;
export const BOSS_HP_PER_ERROR = 20;
const BOSS_PULSE_MS = 5_000;
const BOSS_DAMAGE = 3;
const BOSS_COUNTER = { hydra: 'hydras', dragon: 'dragons', lich: 'liches' } as const satisfies Record<BossKind, keyof Counters>;
const LOOT_CHANCE = 0.1;
const MAX_DODGE = 0.6;
const IMP_XP = 0.2;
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

  buff(name: Exclude<keyof Buffs, 'sureCrit' | 'luckyBone'>): boolean {
    return this.state.buffs[name] > this.ctx.now;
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
    if (state.daily.date !== ctx.today) state.daily = { date: ctx.today, xp: 0, start: { ...state.counters }, quests: [] };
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
    amount = Math.round(amount * (1 + hero.mods.healing));
    const healed = Math.min(amount, maxHp(hero.classId, hero.progress) - hero.progress.hp);
    if (healed <= 0) return;
    hero.progress.hp += healed;
    this.effects.push({ type: 'heal', amount: healed });
  }

  /** Returns the XP really gained after the nap penalty, the daily cap and the level cap. */
  gainXp(amount: number): number {
    const { hero, state, ctx } = this;
    if (!hero || hero.progress.level >= MAX_LEVEL) return 0;
    const boosted = amount * (1 + prestigeXp(state.prestige) + (this.buff('feast') ? FEAST_XP : 0));
    const wanted = Math.round(this.asleep ? boosted / 2 : boosted);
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

  private gainKibble(amount: number): void {
    this.state.kibble += amount;
    this.effects.push({ type: 'kibble', amount });
  }

  /** Any real work makes the day count, even when it pays no XP. */
  private countDay(): void {
    const next = extendStreak(this.state.streak, this.ctx.today);
    if (!next) return;
    this.state.streak = next.streak;
    if (!next.paid) return;
    const { days } = next.streak;
    const amount = streakKibble(days);
    this.gainKibble(amount);
    this.log(`${days === 1 ? 'Primer día de racha' : `Racha de ${days} días`}. +${amount} croquetas.`);
  }

  private get errors(): number {
    let count = 0;
    for (const id in this.state.enemies) if (this.state.enemies[id]?.kind === 'goblin') count++;
    return count;
  }

  private hitBoss(amount: number): void {
    const { state, hero } = this;
    const { boss } = state;
    if (!boss || !hero) return;
    const damage = Math.max(1, Math.round(amount * (1 + hero.mods.bossDamage)));
    boss.hp = Math.max(0, boss.hp - damage);
    this.effects.push({ type: 'bossHit', kind: boss.kind, damage });
    if (boss.hp === 0) this.fellBoss();
  }

  private fellBoss(): void {
    const { state, ctx } = this;
    const { boss } = state;
    if (!boss) return;
    state.boss = null;
    state.counters[BOSS_COUNTER[boss.kind]]++;
    this.effects.push({ type: 'bossDown', kind: boss.kind });
    const name = capitalize(BOSS_NAMES[boss.kind]);
    if (ctx.now - state.limits.boss < BOSS_LIMIT_MS) {
      this.log(`${name} cae otra vez. Ya había pagado hace poco.`);
      return;
    }
    state.limits.boss = ctx.now;
    this.log(`¡${name} cae! ${this.dogName} posa para la foto. +${this.gainXp(BASE_XP.boss)} XP y ${BOSS_KIBBLE} croquetas.`);
    this.gainKibble(BOSS_KIBBLE);
    this.drop('rare');
  }

  /** With no errors left the boss always falls, unless they were mostly swept under the rug. */
  private checkBossEnd(solved: boolean): void {
    const { boss } = this.state;
    if (!boss || this.errors > 0) return;
    if (solved || boss.solved * 2 >= boss.initial) {
      this.fellBoss();
      return;
    }
    this.state.boss = null;
    this.effects.push({ type: 'bossFlee', kind: boss.kind });
    this.log(`${capitalize(BOSS_NAMES[boss.kind])} se queda sin público y se retira. Sin XP.`);
  }

  /** Runs once after every batch, when the final number of errors is known. */
  finish(): void {
    const { state, ctx } = this;
    if (!this.hero) return;
    const { errors } = this;
    if (errors < BOSS_ERRORS) state.bossArmed = true;
    else if (!state.boss && state.bossArmed) {
      const kind = pick(ctx.rng, BOSS_KINDS);
      const hp = BOSS_HP_PER_ERROR * errors;
      state.boss = { kind, hp, maxHp: hp, initial: errors, solved: 0, lastPulseAt: ctx.now };
      state.bossArmed = false;
      this.effects.push({ type: 'bossSpawn', kind });
      this.log(`¡Aparece ${BOSS_NAMES[kind]}! ${BOSS_ARRIVES[kind]}`);
    }
    for (const quest of questsFor(state.daily.date)) {
      if (state.daily.quests.includes(quest.id) || questProgress(state, quest) < quest.goal) continue;
      state.daily.quests.push(quest.id);
      this.effects.push({ type: 'quest', id: quest.id });
      this.log(`Misión cumplida: ${quest.name}. +${this.gainXp(QUEST_XP)} XP.`);
    }
    for (const { id, name, done } of ACHIEVEMENTS) {
      if (state.achievements[id] !== undefined || !done(state)) continue;
      state.achievements[id] = ctx.now;
      this.effects.push({ type: 'achievement', id });
      this.log(`Logro: ${name}.`);
    }
  }

  roll(hero: NonNullable<Turn['hero']>): { nat: number; total: number; quality: RollQuality } {
    const { buffs } = this.state;
    const sure = buffs.sureCrit > 0 || buffs.luckyBone > 0;
    // The ability goes first: the bone costs kibble.
    if (buffs.sureCrit > 0) buffs.sureCrit = 0;
    else buffs.luckyBone = 0;
    const nat = sure ? 20 : rollDie(this.ctx.rng, 20);
    const total = nat + mainModifier(hero.classId, hero.progress) + hero.mods.rollBonus;
    const quality: RollQuality = nat === 1 ? 'fumble' : nat >= 20 - hero.mods.critRange ? 'critical' : total >= 12 ? 'good' : 'normal';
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
      case 'ADD_DOG':
        this.addDog(event);
        return;
      case 'SWITCH_DOG':
        this.switchDog(event.id);
        return;
      case 'REMOVE_DOG':
        this.removeDog(event.id);
        return;
      case 'FILE_SAVED': {
        this.countDay();
        if (ctx.now - state.limits.save < MINUTE) return;
        state.limits.save = ctx.now;
        state.counters.saves++;
        this.gainXp(BASE_XP.save * (1 + hero.mods.saveXp) * (event.share ?? 1));
        return;
      }
      case 'TESTS_PASSED': {
        this.countDay();
        // Healing has no limit: running the tests is always good for the dog.
        this.heal(maxHp(hero.classId, hero.progress) * hero.mods.testHeal);
        if (ctx.now - state.limits.test < TEST_LIMIT_MS) return;
        state.limits.test = ctx.now;
        state.counters.tests++;
        this.log(`${pick(ctx.rng, TEST_LINES)} +${this.gainXp(BASE_XP.test * (1 + hero.mods.testXp))} XP.`);
        return;
      }
      case 'COMMIT_CREATED': {
        this.countDay();
        if (ctx.now - state.limits.commit < COMMIT_LIMIT_MS) return;
        state.limits.commit = ctx.now;
        state.counters.commits++;
        this.log(`${pick(ctx.rng, COMMIT_LINES)} +${this.gainXp(BASE_XP.commit * (1 + hero.mods.commitXp))} XP.`);
        return;
      }
      case 'USE_ABILITY':
        this.useAbility(event.slot);
        return;
      case 'CHOOSE_SUBCLASS': {
        const subclass = CLASSES[hero.classId].subclasses.find(({ id }) => id === event.subclass);
        if (!subclass || hero.progress.level < SUBCLASS_LEVEL || hero.progress.subclass) return;
        hero.progress.subclass = subclass.id;
        this.capHp();
        this.log(`${this.dogName} elige su camino: ${subclass.name}.`);
        return;
      }
      case 'CHOOSE_TALENT': {
        const talent = TALENTS[event.level]?.[event.option];
        if (!talent || hero.progress.level < event.level || hero.progress.talents[event.level] !== undefined) return;
        hero.progress.talents[event.level] = event.option;
        this.log(`${this.dogName} aprende ${talent.name}.`);
        return;
      }
      case 'EQUIP': {
        const item = findItem(event.itemId);
        if (!item || !state.inventory.includes(item.id)) return;
        hero.progress.equipment[item.slot] = item.id;
        this.capHp();
        return;
      }
      case 'UNEQUIP':
        hero.progress.equipment[event.slot] = null;
        this.capHp();
        return;
      case 'BUY':
        this.buy(event.id);
        return;
      case 'RETIRE':
        this.retire();
        return;
      case 'CHANGE_COAT':
        if (state.dog && state.prestige > 0) state.dog.coat = event.coat;
        return;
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
        this.checkBossEnd(false);
        return;
      }
      case 'ENEMY_DEFEATED':
        this.defeat(event.id, event.share ?? 1);
        this.checkBossEnd(true);
        return;
      case 'TICK':
        this.tick(event.active);
        return;
    }
  }

  /** Sends the current dog to the kennel. The caller must put another one in its place. */
  private rest(): void {
    const { dogId: id, dog, activeClass, classes, sleepUntil, inventory, buffs, prestige } = this.state;
    this.state.kennel.push({ id, dog, activeClass, classes, sleepUntil, inventory, buffs, prestige });
  }

  private addDog({ name, coat, classId }: Extract<GameEvent, { type: 'ADD_DOG' }>): void {
    const { state } = this;
    if (state.kennel.length + 1 >= MAX_DOGS) return;
    this.rest();
    Object.assign(state, emptyCharacter(), { dog: { name, coat }, dogId: Math.max(...state.kennel.map(({ id }) => id)) + 1 });
    this.enterClass(classId);
    this.log(`${name}, ${CLASSES[classId].name}, llega a la casa y huele a todos.`);
  }

  private removeDog(id: number): void {
    const { state } = this;
    const gone = id === state.dogId ? state : state.kennel.find((entry) => entry.id === id);
    if (!gone) return;
    const farewell = `${gone.dog?.name} se muda a una granja con mucho pasto y sin compiladores.`;
    if (id === state.dogId) {
      const [next] = state.kennel;
      if (next) this.switchDog(next.id);
      else {
        // The last one leaves an empty house: the panel asks for a new dog.
        Object.assign(state, emptyCharacter());
        state.boss = null;
        state.bossArmed = true;
      }
    }
    state.kennel = state.kennel.filter((entry) => entry.id !== id);
    this.log(farewell);
  }

  private switchDog(id: number): void {
    const { state, ctx } = this;
    const next = state.kennel.find((entry) => entry.id === id);
    if (!next) return;
    this.rest();
    state.kennel = state.kennel.filter((entry) => entry !== next);
    const { id: dogId, ...character } = next;
    Object.assign(state, character, { dogId });
    this.log(`${this.dogName} toma el relevo.`);
    if (state.sleepUntil !== null && ctx.now >= state.sleepUntil) this.wake();
  }

  private enterClass(classId: ClassId): void {
    this.state.activeClass = classId;
    this.state.classes[classId] ??= newClassProgress(classId);
    const { feast, luckyBone } = this.state.buffs;
    this.state.buffs = { ...emptyBuffs(), feast, luckyBone };
  }

  /** Back to level 1 with the same class. The items and the rest of the house stay. */
  private retire(): void {
    const { state, hero } = this;
    if (!hero || !state.dog || hero.progress.level < MAX_LEVEL) return;
    if (this.asleep) this.wake();
    const { classId, progress: { equipment } } = hero;
    const progress = { ...newClassProgress(classId), equipment };
    progress.hp = maxHp(classId, progress);
    state.classes[classId] = progress;
    this.enterClass(classId);
    state.prestige++;
    if (state.prestige === 1) state.dog.coat = 'golden';
    this.effects.push({ type: 'retire', stars: state.prestige });
    this.log(`${this.dogName} se jubila con honores, recibe un reloj de oro, se lo come y vuelve al nivel 1.`);
  }

  private buy(id: string): void {
    const { state, ctx, hero } = this;
    const price = priceOf(id);
    if (!hero || price === null || buyBlock(state, id, ctx.now)) return;
    state.kibble -= price;
    if (!isProduct(id)) {
      const item = findItem(id)!;
      state.inventory.push(id);
      this.effects.push({ type: 'loot', itemId: id, rarity: item.rarity });
      this.log(`Compra ${item.name} por ${price} croquetas. Pide bolsa.`);
      return;
    }
    this.log(`${this.dogName} compra ${PRODUCTS[id].name} por ${price} croquetas.`);
    switch (id) {
      case 'broth':
        if (this.asleep) this.wake();
        this.heal(maxHp(hero.classId, hero.progress));
        return;
      case 'feast':
        state.buffs.feast = ctx.now + FEAST_MS;
        return;
      case 'luckyBone':
        state.buffs.luckyBone = 1;
        return;
      case 'respec':
        hero.progress.talents = {};
        this.capHp();
        return;
    }
  }

  /** Losing a bonus may leave the dog above its new maximum. */
  private capHp(): void {
    const { hero } = this;
    if (hero) hero.progress.hp = Math.min(hero.progress.hp, maxHp(hero.classId, hero.progress));
  }

  private power(hero: NonNullable<Turn['hero']>): number {
    return (8 + hero.progress.level + mainModifier(hero.classId, hero.progress)) * (1 + hero.mods.damage + (this.buff('warCry') ? 0.5 : 0));
  }

  private drop(minimum?: Rarity): void {
    const { state, ctx } = this;
    const item = rollItem(ctx.rng, minimum);
    this.effects.push({ type: 'loot', itemId: item.id, rarity: item.rarity });
    if (state.inventory.includes(item.id)) {
      const amount = DUPLICATE_KIBBLE[item.rarity];
      this.gainKibble(amount);
      this.log(`Otro ${item.name}. Lo cambia por ${amount} croquetas.`);
      return;
    }
    state.inventory.push(item.id);
    this.log(`Botín ${RARITY_NAMES[item.rarity]}: ${item.name}.`);
  }

  /** The next victory over each target pays more. Uses do not add up. */
  private weaken(bonus: number, limit = Infinity): void {
    // Errors first, since they are worth more.
    const targets = Object.values(this.state.enemies).filter((enemy) => (enemy.weak ?? 0) < bonus).sort((a, b) => a.kind.localeCompare(b.kind));
    for (const enemy of targets.slice(0, limit)) enemy.weak = bonus;
  }

  private useAbility(slot: AbilitySlot): void {
    const { state, ctx, hero } = this;
    if (!hero) return;
    const { classId, progress } = hero;
    const hasTarget = state.boss !== null || Object.keys(state.enemies).length > 0;
    const power = this.power(hero);
    if (abilityBlock(classId, progress, slot, { now: ctx.now, asleep: this.asleep, hasTarget })) return;
    progress.cooldowns[slot] = ctx.now + cooldownFor(classId, progress, slot);
    state.counters.abilities++;
    this.effects.push({ type: 'ability', classId, slot });
    this.log(`${this.dogName} usa ${CLASSES[classId][slot].name}.`);
    const until = ctx.now + BUFF_MS;
    const full = maxHp(classId, progress);
    switch (`${classId}.${slot}` as const) {
      case 'warrior.ability':
        this.weaken(0.25);
        this.hitBoss(power * 1.5);
        return;
      case 'warrior.ultimate':
        state.buffs.warCry = until;
        return;
      case 'mage.ability':
        // A boss takes the whole blast.
        if (state.boss) this.hitBoss(power * 3);
        else this.weaken(1, 1);
        return;
      case 'mage.ultimate':
        this.weaken(0.5);
        this.hitBoss(power * 2.5);
        return;
      case 'warlock.ability':
        state.buffs.imp = until;
        return;
      case 'warlock.ultimate': {
        // The pact is painful, never fatal.
        const price = Math.min(progress.hp - 1, Math.round(full * 0.3));
        if (price > 0) {
          progress.hp -= price;
          this.effects.push({ type: 'hurt', amount: price });
        }
        this.weaken(0.75);
        this.hitBoss(power * 5);
        return;
      }
      case 'rogue.ability':
        state.buffs.sureCrit = 1;
        return;
      case 'rogue.ultimate':
        state.buffs.vanish = until;
        return;
      case 'cleric.ability':
        this.heal(full * 0.4);
        return;
      case 'cleric.ultimate':
        if (this.asleep) this.wake();
        this.heal(full);
        return;
    }
  }

  private defeat(id: string, share: number): void {
    const { state, ctx, hero } = this;
    const enemy = state.enemies[id];
    if (!enemy || !hero) return;
    delete state.enemies[id];
    this.countDay();
    const boss = enemy.kind === 'goblin' ? state.boss : null;
    if (boss) boss.solved++;
    const name = pick(ctx.rng, ENEMY_NAMES[enemy.kind]);

    if (state.recentHashes[enemy.hash] !== undefined) {
      this.effects.push({ type: 'attack', enemyId: id, kind: enemy.kind, damage: 1, quality: 'normal' });
      this.log(`${capitalize(name)} ${pick(ctx.rng, REPEAT_LINES)}`);
      if (boss) this.hitBoss(BOSS_HP_PER_ERROR);
      return;
    }
    state.recentHashes[enemy.hash] = ctx.now + HASH_COOLDOWN_MS;
    state.counters[enemy.kind === 'slime' ? 'slimes' : 'goblins']++;

    const roll = this.roll(hero);
    const damage = Math.max(1, Math.round(this.power(hero) * DAMAGE_BY_QUALITY[roll.quality]));
    if (roll.quality === 'critical') state.counters.criticals++;
    this.effects.push({ type: 'roll', ...roll }, { type: 'attack', enemyId: id, kind: enemy.kind, damage, quality: roll.quality });
    const bonus = 1 + (enemy.kind === 'slime' ? hero.mods.warningXp : hero.mods.errorXp) + (enemy.weak ?? 0) + (this.buff('imp') ? IMP_XP * (1 + hero.mods.imp) : 0);
    const gained = this.gainXp(BASE_XP[enemy.kind] * XP_BY_QUALITY[roll.quality] * bonus * share);
    this.log(`d20: ${roll.nat} (total ${roll.total}). ${this.dogName} ${CLASSES[hero.classId].attackVerb} ${name}. ${pick(ctx.rng, ROLL_LINES[roll.quality])} +${gained} XP${share < 1 ? ' (con ayuda)' : ''}.`);
    if (roll.quality === 'fumble') this.hurt(2);
    if (boss) this.hitBoss(BOSS_HP_PER_ERROR + damage);
    if (roll.quality === 'critical' || ctx.rng.next() < LOOT_CHANCE + hero.mods.loot) this.drop();
  }

  /** Curses and the imp keep hurting the boss while the user works. */
  private pulse(active: boolean): void {
    const { state, ctx, hero } = this;
    const { boss } = state;
    if (!boss || !hero || ctx.now - boss.lastPulseAt < BOSS_PULSE_MS) return;
    boss.lastPulseAt = ctx.now;
    if (!active || this.asleep) return;
    const strength = hero.mods.bossDot * 0.1 + (this.buff('imp') ? 0.4 * (1 + hero.mods.imp) : 0);
    if (strength > 0) this.hitBoss(this.power(hero) * strength);
  }

  private tick(active: boolean): void {
    const { state, ctx } = this;
    const enemies = Object.values(state.enemies);
    this.pulse(active);
    if (enemies.length === 0) {
      if (ctx.now - state.lastRegenAt >= REGEN_MS) {
        state.lastRegenAt = ctx.now;
        this.heal(1 + (this.hero?.mods.regen ?? 0));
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
    if (this.buff('vanish') || ctx.rng.next() < Math.min(MAX_DODGE, this.hero?.mods.dodge ?? 0)) {
      this.effects.push({ type: 'dodge' });
      this.log(`${this.dogName} ${pick(ctx.rng, DODGE_LINES)}.`);
      return;
    }
    const amount = state.boss ? BOSS_DAMAGE : ENEMY_DAMAGE[enemies.some((e) => e.kind === 'goblin') ? 'goblin' : 'slime'];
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
  turn.finish();
  return { state: turn.state, effects: turn.effects };
}
