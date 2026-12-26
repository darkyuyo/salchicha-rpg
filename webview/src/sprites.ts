import rects from '../../assets/atlas.json';
import { dogOps, type Animation, type DogLook } from '../../src/shared/dog';

const RECTS = rects as unknown as Record<string, [number, number, number, number]>;
const atlas = new Image();
export const atlasReady = new Promise<void>((resolve) => atlas.addEventListener('load', () => resolve(), { once: true }));
export const loadAtlas = (url: string): void => void (atlas.src = url);

export type Ctx = CanvasRenderingContext2D;

export function drawSprite(ctx: Ctx, name: string, x: number, y: number, repeat = 1): void {
  const rect = RECTS[name];
  if (!rect) return;
  const [sx, sy, w, h] = rect;
  for (let i = 0; i < repeat; i++) ctx.drawImage(atlas, sx, sy, w, h, Math.round(x) + i * w, Math.round(y), w, h);
}

export const spriteSize = (name: string): { w: number; h: number } => ({ w: RECTS[name]?.[2] ?? 0, h: RECTS[name]?.[3] ?? 0 });

export function drawDog(ctx: Ctx, look: DogLook, animation: Animation, frame: number, x: number, y: number): void {
  for (const op of dogOps(look, animation, frame)) drawSprite(ctx, op.sprite, x + op.x, y + op.y, op.repeat);
}

export function drawText(ctx: Ctx, text: string, x: number, y: number): void {
  [...text].forEach((glyph, i) => drawSprite(ctx, `glyph.${glyph}`, x + i * 4, y));
}

/** Sizes the canvas so that every sprite pixel is a whole number of screen pixels. */
export function fitCanvas(canvas: HTMLCanvasElement, cssWidth: number, minLogicalWidth: number, logicalHeight: number): number {
  const ratio = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor((cssWidth * ratio) / minLogicalWidth));
  const width = Math.floor((cssWidth * ratio) / scale);
  if (canvas.width !== width || canvas.height !== logicalHeight) {
    canvas.width = width;
    canvas.height = logicalHeight;
  }
  canvas.style.width = `${(width * scale) / ratio}px`;
  canvas.style.height = `${(logicalHeight * scale) / ratio}px`;
  return width;
}
