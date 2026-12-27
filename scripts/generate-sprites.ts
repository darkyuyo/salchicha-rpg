/** Builds assets/atlas.png, assets/atlas.json and a preview sheet from the matrices in ./sprites. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { ANIMATIONS, dogOps, FRAME_H, FRAME_W, type Animation, type DogLook } from '../src/shared/dog.ts';
import { BACKGROUNDS, BG_PALETTE } from './sprites/backgrounds.ts';
import { CREATURES } from './sprites/creatures.ts';
import { DOG_PARTS, OUTFITS } from './sprites/dog.ts';
import { EFFECTS } from './sprites/effects.ts';
import { ITEM_ART } from './sprites/items.ts';
import { Bitmap, COAT_COLORS, PALETTE, type Matrix } from './sprites/grid.ts';

interface Entry { art: Matrix; palette: Record<string, string> }
const sprites = new Map<string, Entry>();
const add = (name: string, art: Matrix, palette = PALETTE): void => void sprites.set(name, { art, palette });

for (const [coat, colors] of Object.entries(COAT_COLORS)) {
  for (const [part, art] of Object.entries(DOG_PARTS)) add(`dog.${coat}.${part}`, art, { ...PALETTE, ...colors });
}
for (const [name, art] of Object.entries(OUTFITS)) add(`outfit.${name}`, art);
for (const [name, art] of Object.entries(ITEM_ART)) add(`item.${name}`, art);
for (const [name, art] of Object.entries(CREATURES)) add(name, art);
for (const [name, art] of Object.entries(EFFECTS)) add(name, art);
for (const [name, art] of Object.entries(BACKGROUNDS)) add(`bg.${name}`, art, BG_PALETTE);

// Shelf packing, tallest first. The name breaks ties so the output is always the same.
const ATLAS_W = 512;
const rects: Record<string, [number, number, number, number]> = {};
let cursorX = 0;
let shelfY = 0;
let shelfH = 0;
const order = [...sprites].sort(([a, x], [b, y]) => y.art.length - x.art.length || (a < b ? -1 : 1));
for (const [name, { art }] of order) {
  const w = art[0]!.length;
  if (cursorX + w > ATLAS_W) {
    cursorX = 0;
    shelfY += shelfH + 1;
    shelfH = 0;
  }
  rects[name] = [cursorX, shelfY, w, art.length];
  cursorX += w + 1;
  shelfH = Math.max(shelfH, art.length);
}
const atlas = new Bitmap(ATLAS_W, shelfY + shelfH);
for (const [name, { art, palette }] of order) atlas.draw(art, rects[name]![0], rects[name]![1], palette);
mkdirSync('assets', { recursive: true });
writeFileSync('assets/atlas.png', atlas.png());
writeFileSync('assets/atlas.json', `${JSON.stringify(rects)}\n`);

// Marketplace icon: the front half of the warrior, four times bigger.
const icon = new Bitmap(128, 128, '#5f9a8a');
const ICON_S = 4;
for (const op of dogOps({ coat: 'brown', classId: 'warrior', extra: 0 }, 'idle', 0)) {
  const { art, palette } = sprites.get(op.sprite)!;
  for (let n = 0; n < (op.repeat ?? 1); n++) icon.draw(art, (op.x + n - 20) * ICON_S, (op.y + 1) * ICON_S - 4, palette, ICON_S);
}
writeFileSync('assets/icon.png', icon.png());

// Preview sheet: every animation, class, coat and creature.
const S = 3;
const rowsOf: { look: DogLook; animation: Animation }[] = [];
const classes = ['warrior', 'mage', 'warlock', 'rogue', 'cleric'];
const coats = Object.keys(COAT_COLORS).filter((coat) => coat !== 'golden');
(Object.keys(ANIMATIONS) as Animation[]).forEach((animation, i) =>
  rowsOf.push({ look: { coat: coats[i % 3]!, classId: classes[i % 5]!, extra: i }, animation }));
const cellW = FRAME_W * S + 4;
const cellH = FRAME_H * S + 4;
const sheet = new Bitmap(cellW * 8, cellH * (rowsOf.length + 6) + 64 * S * 2 + 8, '#6f8f86');
const drawDog = (look: DogLook, animation: Animation, frame: number, cx: number, cy: number): void => {
  const clip = { x: cx, y: cy, w: FRAME_W * S, h: FRAME_H * S };
  sheet.draw(Array<string>(FRAME_H).fill('z'.repeat(FRAME_W)), cx, cy, { z: '#84a79c' }, S);
  for (const op of dogOps(look, animation, frame)) {
    const entry = sprites.get(op.sprite);
    if (!entry) throw new Error(`missing sprite ${op.sprite}`);
    for (let n = 0; n < (op.repeat ?? 1); n++) sheet.draw(entry.art, cx + (op.x + n) * S, cy + op.y * S, entry.palette, S, clip);
  }
};
rowsOf.forEach(({ look, animation }, row) => {
  for (let f = 0; f < ANIMATIONS[animation]; f++) drawDog(look, animation, f, f * cellW, row * cellH);
});
let y = rowsOf.length * cellH;
classes.forEach((classId, i) => drawDog({ coat: 'brown', classId, extra: 0 }, 'idle', 0, i * cellW, y));
coats.forEach((coat, i) => drawDog({ coat, classId: '', extra: 0 }, 'idle', 0, (5 + i) * cellW, y));
y += cellH;
classes.forEach((classId, i) => drawDog({ coat: coats[(i + 1) % 3]!, classId, extra: 10 }, 'idle', 0, i * cellW, y));
y += cellH;
// Seven full sets, one item of every slot each.
const itemIds = Object.keys(ITEM_ART);
for (let i = 0; i < 7; i++) {
  const [head, body, weapon, collar] = [0, 7, 14, 21].map((slot) => itemIds[slot + i]!) as [string, string, string, string];
  drawDog({ coat: coats[i % 3]!, classId: 'warrior', extra: i, gear: { head, body, weapon, collar } }, 'idle', 0, i * cellW, y);
}
drawDog({ coat: 'golden', classId: '', extra: 10 }, 'idle', 0, 7 * cellW, y);
y += cellH;
const strip = (names: string[], top: number): void => {
  let x = 4;
  for (const name of names) {
    const { art, palette } = sprites.get(name)!;
    sheet.draw(art, x, top, palette, S);
    x += (art[0]!.length + 3) * S;
  }
};
strip(Object.keys(CREATURES), y);
y += 45 * S;
strip(['d20.0', 'd20.1', 'sparkle', 'heart', 'z', 'poof.0', 'poof.1', 'slash', 'fireball', 'kibble', ...[...'0123456789+-!XP'].map((g) => `glyph.${g}`)], y);
y += 23 * S;
strip(['bg.forest', 'bg.dungeon', 'bg.tavern'], y);
if (!existsSync('out')) mkdirSync('out');
writeFileSync('out/preview.png', sheet.png());
console.log(`atlas: ${sprites.size} sprites, ${ATLAS_W}x${shelfY + shelfH}. Preview: out/preview.png`);
