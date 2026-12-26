import { bodyExtra } from '../../src/engine/progression';
import type { Effect, EnemyKind } from '../../src/engine/types';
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
  spawn: 4, roll: 13, attack: 9, flee: 7, hurt: 5, heal: 5, xp: 5, levelUp: 18, sleep: 4, wake: 4,
};
const MAX_QUEUE = 16;

export function dogLook({ state }: Snapshot): DogLook | null {
  const { dog, activeClass, classes } = state;
  const progress = activeClass && classes[activeClass];
  return dog && activeClass && progress ? { coat: dog.coat, classId: activeClass, extra: bodyExtra(progress.level) } : null;
}

/** Turns snapshots and effects into frames. It never decides anything about the game. */
export class Scene {
  width = 120;
  private snapshot: Snapshot | null = null;
  private actors: Actor[] = [];
  private queue: Effect[] = [];
  private playing: { effect: Effect; age: number } | null = null;
  private floats: Float[] = [];
  private puffs: Puff[] = [];
  private pose: { animation: Animation; age: number; speed: number } | null = null;
  private roll: { nat: number; age: number } | null = null;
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
        this.playing = null;
        if (this.queue.length === 0) this.settle();
      }
    }
    if (this.pose && ++this.pose.age >= ANIMATIONS[this.pose.animation] * this.pose.speed) this.pose = null;
    if (this.pose?.animation === 'walk') this.scroll++;
    if (this.roll && ++this.roll.age > 26) this.roll = null;
    this.floats = this.floats.filter((item) => ++item.age < 16);
    this.puffs = this.puffs.filter((item) => ++item.age < 6);
    for (const actor of this.actors) actor.hop = Math.max(0, actor.hop - 1);
  }

  draw(ctx: Ctx): void {
    const { snapshot, width, clock } = this;
    ctx.clearRect(0, 0, width, SCENE_H);
    if (!snapshot) return;
    for (let x = -(this.scroll % BG_W); x < width; x += BG_W) drawSprite(ctx, 'bg.forest', x, 0);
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
    if (pose) drawDog(ctx, look, pose.animation, Math.floor(pose.age / pose.speed), 0, DOG_Y);
    else if (asleep) {
      drawDog(ctx, look, 'sleep', Math.floor(clock / 5), 0, DOG_Y);
      for (let i = 0; i < 3; i++) if (Math.floor(clock / 6) % 4 > i) drawSprite(ctx, 'z', 46 + i * 5, DOG_Y + 8 - i * 6);
    } else drawDog(ctx, look, 'idle', Math.floor(clock / 3), 0, DOG_Y);
    if (pose?.animation === 'levelUp') {
      for (let i = 0; i < 6; i++) drawSprite(ctx, (clock + i) % 3 ? 'sparkle' : 'sparkle.small', 4 + i * 9, DOG_Y + 2 + ((i * 11 + clock * 2) % 26));
    }
  }

  private actor(id: string): Actor | undefined {
    return this.actors.find((actor) => actor.id === id);
  }

  private get slots(): number {
    return Math.max(1, Math.floor((this.width - DOG_ROOM) / 22));
  }

  private enter(id: string, kind: EnemyKind): void {
    const taken = new Set(this.actors.map((actor) => actor.x));
    for (let i = 0; i < this.slots; i++) {
      const x = this.width - 24 - i * 23;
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
      case 'levelUp':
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
    for (const effect of effects) {
      if (effect.type === 'roll') this.roll = { nat: effect.nat, age: 10 };
      if (effect.type === 'xp') this.floats = [{ text: `+${effect.amount}XP`, x: 14, y: DOG_Y, age: 4 }];
    }
    this.settle();
  }
}
