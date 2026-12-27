import { deflateSync } from 'node:zlib';

/** A sprite is a matrix of palette keys: one character per pixel, "." is transparent. */
export type Matrix = readonly string[];

/** Global indexed palette. Coat keys (b s h t d) are replaced for each coat. */
export const PALETTE: Record<string, string> = {
  o: '#24161c', k: '#140d14', w: '#f6f1e4', W: '#cfc7b8', n: '#1b1016',
  r: '#d2433f', R: '#8c2632', g: '#79c850', G: '#3f8238', u: '#4d7fe0', U: '#2d4a9c',
  p: '#9a5bd6', P: '#5b3488', y: '#f6cf52', Y: '#bd8728', m: '#c3cad6', M: '#76819a',
  c: '#8be7ee', C: '#3c9fb4', a: '#96622f', A: '#5e3a1a', i: '#f29dab', f: '#f58d35',
  e: '#8d8796', E: '#4b4656', D: '#2c2838', v: '#b7e08a',
  b: '#a8622f', s: '#7c4220', h: '#c98247', t: '#e2ab70', d: '#6b3519',
};

export const COAT_COLORS: Record<string, Record<string, string>> = {
  brown: { b: '#a8622f', s: '#7c4220', h: '#c98247', t: '#e2ab70', d: '#6b3519' },
  blackTan: { b: '#4b434d', s: '#352e38', h: '#6a606c', t: '#c9823f', d: '#2e2731' },
  cream: { b: '#ecd3a3', s: '#cda972', h: '#f8e9c9', t: '#fff4de', d: '#c08c52' },
  golden: { b: '#f2b61f', s: '#c27f12', h: '#ffe066', t: '#fff6b8', d: '#a35f0c' },
};

/** Pads the rows so that hand-written matrices do not need trailing dots. */
export function matrix(text: string): Matrix {
  const rows = text.replace(/^\n+|\s+$/g, '').split('\n').map((row) => row.trim());
  const width = Math.max(...rows.map((row) => row.length));
  return rows.map((row) => row.padEnd(width, '.'));
}

export const recolor = (source: Matrix, map: Record<string, string>): Matrix =>
  source.map((row) => [...row].map((key) => map[key] ?? key).join(''));

export const flipX = (source: Matrix): Matrix => source.map((row) => [...row].reverse().join(''));

/** Mutable canvas of palette keys, for sprites that are easier to paint than to type. */
export class Painter {
  readonly w: number;
  readonly h: number;
  readonly cells: string[][];

  constructor(w: number, h: number, fill = '.') {
    this.w = w;
    this.h = h;
    this.cells = Array.from({ length: h }, () => Array<string>(w).fill(fill));
  }

  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '.';
  }

  dot(x: number, y: number, key: string): this {
    const row = this.cells[Math.round(y)];
    const column = Math.round(x);
    if (row && column >= 0 && column < this.w) row[column] = key;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, key: string): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, key);
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, key: string): this {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.dot(x, y, key);
      }
    }
    return this;
  }

  /** Thick polyline; the radius goes from r0 to r1. */
  limb(points: readonly (readonly [number, number])[], r0: number, r1: number, key: string): this {
    const parts = points.length - 1;
    for (let p = 0; p < parts; p++) {
      const [x0, y0] = points[p]!;
      const [x1, y1] = points[p + 1]!;
      for (let i = 0; i <= 24; i++) {
        const k = i / 24;
        const r = r0 + ((r1 - r0) * (p + k)) / parts;
        this.ellipse(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, r, key);
      }
    }
    return this;
  }

  polygon(points: readonly (readonly [number, number])[], key: string): this {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i]!;
          const [xj, yj] = points[j]!;
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.dot(x, y, key);
      }
    }
    return this;
  }

  stamp(source: Matrix, x: number, y: number): this {
    source.forEach((row, j) => [...row].forEach((key, i) => key !== '.' && this.dot(x + i, y + j, key)));
    return this;
  }

  /** Surrounds everything painted so far with a one pixel line. */
  outline(key = 'o'): this {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== '.') continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => this.get(x + i!, y + j!) !== '.')) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.dot(x, y, key);
    return this;
  }

  done(): Matrix {
    return this.cells.map((row) => row.join(''));
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

/** Image of hex colours that is written as an indexed PNG. "" is transparent. */
export class Bitmap {
  readonly w: number;
  readonly h: number;
  private readonly px: Uint8Array;
  private readonly colors: string[] = [''];

  constructor(w: number, h: number, background = '') {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h);
    if (background) this.px.fill(this.index(background));
  }

  private index(color: string): number {
    let i = this.colors.indexOf(color);
    if (i < 0) i = this.colors.push(color) - 1;
    if (i > 255) throw new Error('too many colours for an indexed PNG');
    return i;
  }

  draw(source: Matrix, x: number, y: number, palette: Record<string, string>, scale = 1, clip?: { x: number; y: number; w: number; h: number }): void {
    source.forEach((row, j) => [...row].forEach((key, i) => {
      if (key === '.') return;
      const color = palette[key];
      if (!color) throw new Error(`unknown palette key "${key}"`);
      const index = this.index(color);
      for (let v = 0; v < scale; v++) {
        for (let u = 0; u < scale; u++) {
          const px = x + i * scale + u;
          const py = y + j * scale + v;
          if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
          if (clip && (px < clip.x || py < clip.y || px >= clip.x + clip.w || py >= clip.y + clip.h)) continue;
          this.px[py * this.w + px] = index;
        }
      }
    }));
  }

  png(): Buffer {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(this.w, 0);
    header.writeUInt32BE(this.h, 4);
    header.set([8, 3, 0, 0, 0], 8);
    const palette = Buffer.from(this.colors.flatMap((c) => (c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [0, 0, 0])));
    const raw = Buffer.alloc((this.w + 1) * this.h);
    for (let y = 0; y < this.h; y++) raw.set(this.px.subarray(y * this.w, (y + 1) * this.w), y * (this.w + 1) + 1);
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header), chunk('PLTE', palette), chunk('tRNS', Buffer.from([0])),
      chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
    ]);
  }
}
