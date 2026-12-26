/** Pure composition of the dog, shared by the webview and the sprite generator. */
export const FRAME_W = 64;
export const FRAME_H = 32;

export const ANIMATIONS = { idle: 4, walk: 6, attack: 6, cast: 6, hurt: 2, sleep: 4, levelUp: 8 } as const;
export type Animation = keyof typeof ANIMATIONS;

export type GearSlot = 'head' | 'body' | 'weapon' | 'collar';

export interface DogLook {
  coat: string;
  classId: string;
  /** Extra pixels of torso. */
  extra: number;
  /** Equipped item ids; an empty slot shows the outfit of the class. */
  gear?: Partial<Record<GearSlot, string | null>>;
}

export interface DrawOp {
  sprite: string;
  x: number;
  y: number;
  /** Times the sprite is repeated to the right. */
  repeat?: number;
}

const BASE_TORSO = 9;
const REAR_X = 6;
const BODY_Y = 17;
const TAIL_WAG = [0, 1, 2, 1];
const NO_LEG = { dx: 0, dy: 0 };
const WALK_LEG = [{ dx: -1, dy: 0 }, { dx: 0, dy: -1 }, { dx: 1, dy: -1 }, { dx: 2, dy: 0 }, { dx: 1, dy: 0 }, { dx: 0, dy: 0 }];

interface Pose {
  x: number;
  y: number;
  headX: number;
  headY: number;
  face: '' | '.closed' | '.hurt' | '.bark';
  earBack: boolean;
  weaponX: number;
  weaponY: number;
}

const pose = (changes: Partial<Pose>): Pose => ({ x: 0, y: 0, headX: 0, headY: 0, face: '', earBack: false, weaponX: 0, weaponY: 0, ...changes });

const POSES: Record<Animation, Pose[]> = {
  idle: [pose({}), pose({}), pose({ headY: 1 }), pose({ headY: 1, face: '.closed' })],
  walk: [pose({}), pose({ y: -1 }), pose({ y: -1, headY: 1 }), pose({}), pose({ y: -1 }), pose({ y: -1, headY: 1 })],
  attack: [
    pose({ x: -2, headX: -1 }), pose({ x: -3, headX: -2, headY: 1 }), pose({ x: 4, y: -2, face: '.bark', earBack: true, weaponX: 1 }),
    pose({ x: 9, y: -1, headX: 2, headY: 1, face: '.bark', earBack: true, weaponX: 2, weaponY: 3 }), pose({ x: 5, headX: 1, weaponY: 2 }), pose({ x: 1 }),
  ],
  cast: [
    pose({ headY: 1, face: '.closed' }), pose({ headY: 2, face: '.closed' }), pose({ headY: -1, weaponY: -2 }),
    pose({ y: -1, headY: -1, face: '.bark', earBack: true, weaponY: -3 }), pose({ headY: -1, face: '.bark', weaponY: -2 }), pose({}),
  ],
  hurt: [pose({ x: -3, face: '.hurt', earBack: true }), pose({ x: -1, headY: 1, face: '.hurt' })],
  sleep: [0, 0, 1, 1].map((breath) => pose({ y: 4, headX: 1, headY: 5 + breath, face: '.closed' })),
  levelUp: [
    pose({ headY: 2 }), pose({ y: -2, earBack: true }), pose({ y: -4, face: '.bark', earBack: true }), pose({ y: -5, face: '.bark', earBack: true }),
    pose({ y: -4, face: '.bark' }), pose({ y: -2 }), pose({ headY: 2 }), pose({ face: '.closed' }),
  ],
};

/** Offsets from the origin of the part that holds each piece. */
const OUTFIT_AT: Record<string, Partial<Record<GearSlot, [number, number]>>> = {
  warrior: { head: [0, -5], body: [-3, 0], weapon: [14, -2] },
  mage: { head: [-1, -8], body: [-8, -1], weapon: [12, -4] },
  warlock: { head: [-1, -4], body: [-9, 0], weapon: [-16, -6] },
  rogue: { head: [-1, -1], body: [-10, -3], weapon: [13, 5] },
  cleric: { head: [-1, -8], body: [-10, 0], weapon: [13, -1] },
};
const ITEM_AT: Record<GearSlot, [number, number]> = { head: [-1, -8], body: [-9, -1], weapon: [13, -4], collar: [1, 9] };

/** Layers from back to front. Coordinates are relative to a 64×32 frame. */
export function dogOps(look: DogLook, animation: Animation, frame: number): DrawOp[] {
  const poses = POSES[animation];
  const i = ((frame % poses.length) + poses.length) % poses.length;
  const p = poses[i] ?? pose({});
  const asleep = animation === 'sleep';
  const torso = BASE_TORSO + look.extra;
  const x = REAR_X + p.x;
  const y = BODY_Y + p.y;
  const frontX = x + 9 + torso;
  const headX = frontX + 2 + p.headX;
  const headY = y - 9 + p.headY;
  const coat = (part: string): string => `dog.${look.coat}.${part}`;
  const ops: DrawOp[] = [];
  const add = (sprite: string, px: number, py: number, repeat?: number): void => {
    ops.push(repeat === undefined ? { sprite, x: px, y: py } : { sprite, x: px, y: py, repeat });
  };
  const gear = (slot: GearSlot, originX: number, originY: number): void => {
    const item = look.gear?.[slot];
    const at = item ? ITEM_AT[slot] : OUTFIT_AT[look.classId]?.[slot];
    if (at) add(item ? `item.${item}` : `outfit.${look.classId}.${slot}`, originX + at[0], originY + at[1]);
  };

  const leg = (offset: number) => (animation === 'walk' ? (WALK_LEG[(i + offset) % 6] ?? NO_LEG) : NO_LEG);
  const legs = (part: string, dx: number, phase: number): void => {
    if (asleep) return;
    // Paws stay on the ground unless the dog is really jumping.
    const ground = animation === 'levelUp' || animation === 'attack' ? p.y : 0;
    for (const [origin, shift] of [[x + 1, 0], [frontX + 1, 3]] as const) {
      const step = leg(phase + shift);
      add(coat(part), origin + dx + step.dx, BODY_Y + 8 + ground + step.dy);
    }
  };

  legs('farLeg', 4, 3);
  add(coat(`tail.${asleep ? 2 : animation === 'hurt' ? 2 : (TAIL_WAG[i % 4] ?? 0)}`), x - 4, y - 3);
  add(coat('rear'), x, y);
  add(coat('middle'), x + 9, y, torso);
  add(coat('front'), frontX, y);
  legs('leg', 0, 0);
  gear('body', frontX, y);
  // The warlock's familiar flame floats behind the head instead of being bitten.
  const floating = look.classId === 'warlock' && !look.gear?.weapon;
  if (floating && !asleep) gear('weapon', headX + p.weaponX, headY + p.weaponY + (i % 2));
  add(coat(`head${p.face}`), headX, headY);
  gear('collar', headX, headY);
  gear('head', headX, headY);
  if (p.earBack) add(coat('ear.back'), headX - 4, headY + 3);
  else add(coat('ear'), headX + 1, headY + 4);
  if (!floating && !asleep) gear('weapon', headX + p.weaponX, headY + p.weaponY);
  return ops;
}
