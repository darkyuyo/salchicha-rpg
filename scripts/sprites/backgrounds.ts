import { Painter, type Matrix } from './grid.ts';

export const BG_W = 160;
export const BG_H = 64;
/** Every background tiles horizontally and has its floor line at this height. */
export const FLOOR_Y = 50;

/** Backgrounds use their own muted palette so that characters stand out. */
export const BG_PALETTE: Record<string, string> = {
  0: '#8fc3c9', 1: '#a9d6d2', 2: '#6fa9a4', 3: '#4e8a7c', 4: '#386b5a', 5: '#5f9a55', 6: '#4a7f45', 7: '#6b4d3a', 8: '#80b567', 9: '#54392c',
  A: '#262333', B: '#332f45', C: '#413c57', D: '#1c1927', E: '#57506e', F: '#4a4560', G: '#f0a045', H: '#f7d774', I: '#8a4a34',
  J: '#5a3a2b', K: '#6d4833', L: '#4a2e23', M: '#8a5f3f', N: '#a3764c', O: '#c9a063', P: '#3b2630', Q: '#93b8c9', R: '#a63f3d', S: '#5f8f6b',
};

const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

class Tiled extends Painter {
  override dot(x: number, y: number, key: string): this {
    return super.dot(((Math.round(x) % this.w) + this.w) % this.w, y, key);
  }
}

function forest(): Matrix {
  const p = new Tiled(BG_W, BG_H, '0');
  const rnd = random(7);
  p.ellipse(30, 10, 14, 3, '1').ellipse(40, 7, 9, 3, '1').ellipse(112, 14, 16, 3, '1').ellipse(104, 11, 8, 3, '1');
  for (let x = 0; x < BG_W; x++) {
    const hill = 27 + Math.round(4 * Math.sin((x / BG_W) * Math.PI * 4) + 2 * Math.sin((x / BG_W) * Math.PI * 10));
    p.rect(x, hill, 1, 40, '2');
  }
  for (let x = 4; x < BG_W; x += 16) {
    const y = 22 + Math.floor(rnd() * 8);
    p.rect(x - 1, y + 8, 3, 20, '4');
    for (let i = 0; i < 14; i++) p.rect(x - Math.floor(i / 2), y + i, Math.floor(i / 2) * 2 + 1, 1, '3');
  }
  for (const x of [14, 70, 126]) {
    p.rect(x, 16, 6, 34, '7').rect(x + 4, 16, 2, 34, '9');
    p.ellipse(x + 3, 9, 15, 11, '4').ellipse(x, 7, 11, 8, '3').ellipse(x - 2, 5, 6, 4, '5');
  }
  p.rect(0, FLOOR_Y - 3, BG_W, 3, '6').rect(0, FLOOR_Y, BG_W, 2, '8').rect(0, FLOOR_Y + 2, BG_W, 14, '5');
  for (let i = 0; i < 40; i++) p.rect(Math.floor(rnd() * BG_W), FLOOR_Y + 3 + Math.floor(rnd() * 10), 2, 1, i % 3 ? '6' : '8');
  for (let i = 0; i < 24; i++) p.dot(Math.floor(rnd() * BG_W), FLOOR_Y - 4, '6');
  return p.done();
}

function dungeon(): Matrix {
  const p = new Tiled(BG_W, BG_H, 'B');
  const rnd = random(21);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * 16 + (row % 2) * 8;
      p.rect(x, row * 7, 16, 1, 'A').rect(x, row * 7, 1, 7, 'A');
      if (rnd() < 0.3) p.rect(x + 1, row * 7 + 1, 15, 6, 'C');
    }
  }
  for (const x of [20, 100]) {
    p.rect(x, 6, 14, 26, 'D').ellipse(x + 6.5, 7, 6.5, 5, 'D');
    for (const bar of [2, 6, 10]) p.rect(x + bar, 3, 1, 29, 'E');
    p.rect(x - 1, 32, 16, 2, 'E');
  }
  for (const x of [66, 146]) {
    p.ellipse(x, 17, 9, 10, 'C').ellipse(x, 16, 5, 6, 'I');
    p.rect(x - 1, 20, 3, 9, 'J').rect(x - 2, 20, 5, 1, 'E').ellipse(x, 16, 2, 4, 'G').ellipse(x, 17, 1, 2, 'H');
  }
  p.rect(0, FLOOR_Y - 2, BG_W, 2, 'D').rect(0, FLOOR_Y, BG_W, 14, 'F').rect(0, FLOOR_Y, BG_W, 1, 'E');
  for (let x = 0; x < BG_W; x += 20) p.rect(x, FLOOR_Y + 1, 1, 6, 'C').rect(x + 10, FLOOR_Y + 7, 1, 7, 'C');
  p.rect(0, FLOOR_Y + 7, BG_W, 1, 'C');
  return p.done();
}

function tavern(): Matrix {
  const p = new Tiled(BG_W, BG_H, 'K');
  for (let x = 0; x < BG_W; x += 10) p.rect(x, 0, 1, BG_H, 'J');
  p.rect(0, 0, BG_W, 4, 'L').rect(0, 4, BG_W, 1, 'P');
  for (const x of [0, 80]) p.rect(x, 0, 5, FLOOR_Y, 'L').rect(x + 5, 0, 1, FLOOR_Y, 'P');
  p.rect(16, 10, 24, 20, 'L').rect(18, 12, 20, 16, 'Q').rect(27, 12, 2, 16, 'L').rect(18, 19, 20, 2, 'L');
  p.rect(52, 14, 24, 2, 'M').rect(52, 28, 24, 2, 'M');
  [['R', 54], ['S', 60], ['O', 66], ['R', 71]].forEach(([key, x]) => p.rect(Number(x), 9, 3, 5, String(key)).rect(Number(x) + 1, 7, 1, 2, String(key)));
  for (const x of [54, 62, 70]) p.rect(x, 23, 4, 5, 'O').rect(x + 4, 24, 1, 3, 'N').rect(x, 22, 4, 1, 'H');
  p.rect(96, 16, 40, 34, 'P').rect(98, 18, 36, 32, 'C').rect(104, 28, 24, 22, 'D').rect(94, 13, 44, 4, 'M');
  p.ellipse(116, 46, 9, 5, 'I').ellipse(116, 43, 6, 7, 'G').ellipse(116, 45, 3, 4, 'H').rect(106, 48, 20, 2, 'J');
  p.rect(142, 32, 14, 18, 'M').rect(142, 36, 14, 2, 'L').rect(142, 44, 14, 2, 'L').rect(148, 40, 2, 2, 'O');
  p.rect(0, FLOOR_Y, BG_W, 14, 'M').rect(0, FLOOR_Y, BG_W, 1, 'N');
  for (let row = 0; row < 3; row++) {
    p.rect(0, FLOOR_Y + 4 + row * 4, BG_W, 1, 'K');
    for (let x = (row % 2) * 16; x < BG_W; x += 32) p.rect(x, FLOOR_Y + 1 + row * 4, 1, 3, 'K');
  }
  return p.done();
}

export const BACKGROUNDS: Record<string, Matrix> = { forest: forest(), dungeon: dungeon(), tavern: tavern() };
