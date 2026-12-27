import { bodyExtra } from '../../src/engine/progression';
import type { BossKind, Character, Effect, EnemyKind } from '../../src/engine/types';
import { ANIMATIONS, type Animation, type DogLook } from '../../src/shared/dog';
import type { Snapshot } from '../../src/shared/messages';
import { drawDog, drawSprite, drawText, spriteSize, type Ctx } from './sprites';

export const SCENE_H = 64;
const FLOOR = 54;
const DOG_Y = FLOOR - 30;
const DOG_ROOM = 62;
const BG_W = 160;

interface Actor { id: string; kind: EnemyKind; x: number; hop: number }
interface Float { text: string; x: number; y: number; age: number; icon?: string }
interface Puff { x: number; y: number; age: number }

/** Frames that each effect keeps the stage before the next one starts. */
const LENGTH: Record<Effect['type'], number> = {
  spawn: 1, roll: 13, attack: 9, flee: 3, hurt: 5, heal: 5, xp: 5, levelUp: 18, loot: 14, dodge: 5, ability: 12, sleep: 4,
  bossSpawn: 12, bossHit: 6, bossDown: 20, bossFlee: 10, quest: 10, achievement: 10, wake: 4, kibble: 5, retire: 18,
};
const MAX_QUEUE = 16;

export const dogLook = ({ state }: Snapshot): DogLook | null => lookOf(state);

export function lookOf({ dog, activeClass, classes }: Pick<Character, 'dog' | 'activeClass' | 'classes'>): DogLook | null {
  const progress = activeClass && classes[activeClass];
  return dog && activeClass && progress ? { coat: dog.coat, classId: activeClass, extra: bodyExtra(progress.level), gear: progress.equipment } : null;
}

/** Turns snapshots and effects into frames. It never decides anything about the game. */
export class Scene {
  width = 120;
  /** Called when an effect takes the stage, for example to play its sound. */
  onEffect: (type: Effect['type']) => void = () => {};
  private snapshot: Snapshot | null = null;
  private actors: Actor[] = [];
  private queue: Effect[] = [];
  private playing: { effect: Effect; age: number } | null = null;
  private floats: Float[] = [];
  private puffs: Puff[] = [];
  private pose: { animation: Animation; age: number; speed: number } | null = null;
  private roll: { nat: number; age: number } | null = null;
  /** The boss on stage, which may outlive the real one until its fall is told. */
  private boss: { kind: BossKind; age: number; shake: number } | null = null;
  private scroll = 0;
  private clock = 0;

  update(snapshot: Snapshot, effects: Effect[], animated: boolean): void {
    this.snapshot = snapshot;
    if (!animated) {
      this.showStill(effects);
      return;
    }
    this.queue.push(...effects);
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    // Someone may be hit before it was ever drawn: it needs a body first.
    for (const effect of effects) {
      if ((effect.type === 'attack' || effect.type === 'flee') && !this.actor(effect.enemyId)) this.enter(effect.enemyId, effect.kind);
    }
    if (!this.busy) this.settle();
  }

  get busy(): boolean {
    return this.playing !== null || this.queue.length > 0;
  }

  /** Removes the numbers of a still image. */
  clearStill(): void {
    this.floats = [];
    this.roll = null;
  }

  step(): void {
    this.clock++;
    if (!this.playing) {
      const effect = this.queue.shift();
      if (effect) {
        this.playing = { effect, age: 0 };
        this.begin(effect);
      }
    } else {
      this.playing.age++;
      if (this.playing.effect.type === 'attack' && this.playing.age === 4) this.strike(this.playing.effect);
      if (this.playing.age >= LENGTH[this.playing.effect.type]) {
        if (this.playing.effect.type === 'bossDown') this.boss = null;
        this.playing = null;
        if (this.queue.length === 0) this.settle();
      }
    }
    if (this.pose && ++this.pose.age >= ANIMATIONS[this.pose.animation] * this.pose.speed) this.pose = null;
    if (this.pose?.animation === 'walk') this.scroll++;
    if (this.boss) {
      this.boss.age++;
      this.boss.shake = Math.max(0, this.boss.shake - 1);
    }
    if (this.roll && ++this.roll.age > 26) this.roll = null;
    this.floats = this.floats.filter((item) => ++item.age < 16);
    this.puffs = this.puffs.filter((item) => ++item.age < 6);
    for (const actor of this.actors) actor.hop = Math.max(0, actor.hop - 1);
  }

  draw(ctx: Ctx): void {
    const { snapshot, width, clock } = this;
    ctx.clearRect(0, 0, width, SCENE_H);
    if (!snapshot) return;
    const place = this.boss ? 'dungeon' : snapshot.state.sleepUntil !== null ? 'tavern' : 'forest';
    for (let x = -(this.scroll % BG_W); x < width; x += BG_W) drawSprite(ctx, `bg.${place}`, x, 0);
    this.drawBoss(ctx);
    this.actors.forEach((actor, i) => {
      const name = `${actor.kind}.${Math.floor(clock / 5 + i) % 2}`;
      const { w, h } = spriteSize(name);
      drawSprite(ctx, name, Math.min(actor.x, width - w - 1), FLOOR - h - actor.hop * 2);
    });
    this.drawHero(ctx, snapshot);
    for (const { x, y, age } of this.puffs) drawSprite(ctx, `poof.${age < 3 ? 0 : 1}`, x, y);
    for (const { text, x, y, age, icon } of this.floats) {
      const top = y - Math.min(8, age);
      const room = text.length * 4 + (icon ? 8 : 0);
      const left = Math.max(0, Math.min(width - room - 1, x));
      drawText(ctx, text, left, top);
      if (icon) drawSprite(ctx, icon, left + text.length * 4 + 1, top);
    }
    if (this.playing?.effect.type === 'loot') {
      const name = `item.${this.playing.effect.itemId}`;
      const { w, h } = spriteSize(name);
      const y = 26 - Math.min(12, this.playing.age * 2);
      drawSprite(ctx, name, (width - w) / 2, y - h / 2);
      for (let i = 0; i < 4; i++) drawSprite(ctx, (clock + i) % 2 ? 'sparkle' : 'sparkle.small', width / 2 + [-15, 11, -13, 9][i]!, y + [-8, -7, 5, 6][i]!);
    }
    if (this.playing?.effect.type === 'ability') this.drawAbility(ctx, this.playing.effect, this.playing.age);
    if (this.roll) {
      const { nat, age } = this.roll;
      const x = Math.floor(width / 2) - 10;
      const rolling = age < 10;
      drawSprite(ctx, `d20.${rolling ? age % 4 : 0}`, x, 1 + (rolling ? Math.abs((age % 6) - 3) : 0));
      const shown = rolling ? ((nat * 7 + age * 13) % 20) + 1 : nat;
      drawText(ctx, String(shown), x + (shown > 9 ? 6 : 8), 8 + (rolling ? Math.abs((age % 6) - 3) : 0));
    }
  }

  private drawHero(ctx: Ctx, snapshot: Snapshot): void {
    const look = dogLook(snapshot);
    if (!look) return;
    const asleep = snapshot.state.sleepUntil !== null;
    const { pose, clock } = this;
    const now = Date.now();
    if (snapshot.state.buffs.imp > now) drawSprite(ctx, `imp.${Math.floor(clock / 4) % 2}`, 46, FLOOR - 16 + (Math.floor(clock / 4) % 2));
    ctx.globalAlpha = snapshot.state.buffs.vanish > now ? 0.4 : 1;
    if (pose) drawDog(ctx, look, pose.animation, Math.floor(pose.age / pose.speed), 0, DOG_Y);
    else if (asleep) {
      drawDog(ctx, look, 'sleep', Math.floor(clock / 5), 0, DOG_Y);
      for (let i = 0; i < 3; i++) if (Math.floor(clock / 6) % 4 > i) drawSprite(ctx, 'z', 46 + i * 5, DOG_Y + 8 - i * 6);
    } else drawDog(ctx, look, 'idle', Math.floor(clock / 3), 0, DOG_Y);
    ctx.globalAlpha = 1;
    if (pose?.animation === 'levelUp') {
      for (let i = 0; i < 6; i++) drawSprite(ctx, (clock + i) % 3 ? 'sparkle' : 'sparkle.small', 4 + i * 9, DOG_Y + 2 + ((i * 11 + clock * 2) % 26));
    }
  }

  private drawBoss(ctx: Ctx): void {
    const { boss, width, clock } = this;
    if (!boss) return;
    const name = `${boss.kind}.${Math.floor(clock / 6) % 2}`;
    const { w, h } = spriteSize(name);
    const falling = this.playing?.effect.type === 'bossDown' ? this.playing.age : 0;
    const entering = Math.max(0, 8 - boss.age) * 6;
    const x = width - w + entering + (boss.shake % 2 ? 2 : 0);
    ctx.save();
    // The floor hides the part that sinks.
    ctx.beginPath();
    ctx.rect(0, 0, width, FLOOR + 1);
    ctx.clip();
    drawSprite(ctx, name, x, FLOOR - h + 1 + falling * 2);
    ctx.restore();
    if (falling > 0) for (let i = 0; i < 4; i++) drawSprite(ctx, `poof.${(falling + i) % 2}`, width - w + ((i * 19 + falling * 5) % 38), FLOOR - 14 - ((i * 7) % 16));
  }

  private drawAbility(ctx: Ctx, { classId, slot }: Extract<Effect, { type: 'ability' }>, age: number): void {
    const { width } = this;
    const at = (i: number): number => DOG_ROOM - 6 + ((i * 17) % Math.max(20, width - DOG_ROOM));
    if (classId === 'mage' && slot === 'ability' && age > 3) drawSprite(ctx, 'fireball', DOG_ROOM - 8 + (age - 4) * 6, FLOOR - 16);
    else if (classId === 'mage' && slot === 'ultimate') for (let i = 0; i < 9; i++) drawSprite(ctx, 'kibble', at(i), ((i * 23 + age * 7) % 52) - 2);
    else if (classId === 'warrior' && slot === 'ability' && age > 2) for (let i = 0; i < 3; i++) drawSprite(ctx, 'slash', at(i + age), FLOOR - 20 + ((i * 5) % 9));
    else if (classId === 'cleric') for (let i = 0; i < 4; i++) drawSprite(ctx, 'heart', 10 + i * 11, DOG_Y + 14 - ((age * 2 + i * 5) % 18));
    else for (let i = 0; i < 6; i++) drawSprite(ctx, 'spark.magic', 6 + i * 9, DOG_Y + 24 - ((age * 3 + i * 9) % 28));
  }

  private actor(id: string): Actor | undefined {
    return this.actors.find((actor) => actor.id === id);
  }

  private get slots(): number {
    if (this.boss) return 1;
    return Math.max(1, Math.floor((this.width - DOG_ROOM) / 22));
  }

  private enter(id: string, kind: EnemyKind): void {
    const taken = new Set(this.actors.map((actor) => actor.x));
    for (let i = 0; i < this.slots; i++) {
      const x = this.boss ? Math.max(DOG_ROOM - 8, this.width - 72) : this.width - 24 - i * 23;
      if (taken.has(x)) continue;
      this.actors.push({ id, kind, x, hop: 4 });
      return;
    }
    // A full stage lends the front spot: the fight matters more than the crowd.
    const front = this.actors.at(-1);
    if (front) Object.assign(front, { id, kind });
  }

  private leave(id: string): void {
    this.actors = this.actors.filter((actor) => actor.id !== id);
  }

  /** Copies the real enemies once there is nothing left to tell. */
  private settle(): void {
    const { snapshot } = this;
    if (!snapshot) return;
    const kind = snapshot.state.boss?.kind;
    if ((kind ?? null) !== (this.boss?.kind ?? null)) {
      this.boss = kind ? { kind, age: 8, shake: 0 } : null;
      this.actors = [];
    }
    const alive = new Set(snapshot.enemies.map(({ id }) => id));
    this.actors = this.actors.filter(({ id, x }) => alive.has(id) && x >= DOG_ROOM - 8 && x <= this.width - 20);
    for (const { id, kind } of snapshot.enemies) {
      if (this.actors.length >= this.slots) break;
      if (!this.actor(id)) this.enter(id, kind);
    }
  }

  private act(animation: Animation, speed: number): void {
    this.pose = { animation, age: 0, speed };
  }

  private float(text: string, x: number, y: number, icon?: string): void {
    this.floats.push(icon ? { text, x, y, age: 0, icon } : { text, x, y, age: 0 });
  }

  private begin(effect: Effect): void {
    this.onEffect(effect.type);
    switch (effect.type) {
      case 'spawn':
        if (!this.actor(effect.enemyId) && this.actors.length < this.slots) this.enter(effect.enemyId, effect.kind);
        break;
      case 'roll':
        this.roll = { nat: effect.nat, age: 0 };
        break;
      case 'attack':
        this.act('attack', 1);
        break;
      case 'flee': {
        const actor = this.actor(effect.enemyId);
        if (actor) this.puffs.push({ x: actor.x + 4, y: FLOOR - 12, age: 2 });
        this.leave(effect.enemyId);
        break;
      }
      case 'hurt':
        this.act('hurt', 3);
        this.float(`-${effect.amount}`, 34, DOG_Y, 'heart');
        break;
      case 'heal':
        this.float(`+${effect.amount}`, 34, DOG_Y, 'heart');
        break;
      case 'xp':
        // Experience without a fight is a walk in the woods.
        if (!this.pose) this.act('walk', 2);
        this.float(`+${effect.amount}XP`, 14, DOG_Y);
        break;
      case 'ability':
        this.act('cast', 2);
        break;
      case 'dodge':
        this.act('walk', 1);
        this.float('-0', 34, DOG_Y);
        break;
      case 'loot':
        break;
      case 'bossSpawn':
        this.actors = [];
        this.boss = { kind: effect.kind, age: 0, shake: 0 };
        break;
      case 'bossHit':
        if (this.boss) this.boss.shake = 6;
        this.float(String(effect.damage), this.width - 30, 14);
        break;
      case 'bossDown':
        this.actors = [];
        this.boss ??= { kind: effect.kind, age: 8, shake: 0 };
        break;
      case 'bossFlee':
        this.boss = null;
        this.actors = [];
        break;
      case 'quest':
      case 'achievement':
        this.act('levelUp', 1);
        break;
      case 'kibble':
        this.float(`+${effect.amount}`, 34, DOG_Y, 'kibble');
        break;
      case 'levelUp':
      case 'retire':
        this.act('levelUp', 2);
        break;
      case 'sleep':
      case 'wake':
        this.pose = null;
    }
  }

  private strike(effect: Extract<Effect, { type: 'attack' }>): void {
    const actor = this.actor(effect.enemyId);
    const x = actor?.x ?? this.width - 24;
    this.puffs.push({ x: x + 3, y: FLOOR - 14, age: 0 });
    this.float(`${effect.damage}${effect.quality === 'critical' ? '!' : ''}`, x + 4, FLOOR - 24);
    this.leave(effect.enemyId);
  }

  /** Without animation the result is shown at once as a fixed image. */
  private showStill(effects: Effect[]): void {
    this.queue = [];
    this.playing = null;
    this.pose = null;
    this.puffs = [];
    if (effects.length > 0) this.clearStill();
    const main = effects.findLast(({ type }) => type === 'levelUp' || type === 'loot' || type === 'bossSpawn' || type === 'bossDown') ?? effects.at(0);
    if (main) this.onEffect(main.type);
    for (const effect of effects) {
      if (effect.type === 'roll') this.roll = { nat: effect.nat, age: 10 };
      if (effect.type === 'xp') this.floats = [{ text: `+${effect.amount}XP`, x: 14, y: DOG_Y, age: 4 }];
    }
    this.settle();
  }
}
