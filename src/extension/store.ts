import { copyFileSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSave, serializeSave } from '../engine/save';
import { createInitialState } from '../engine/state';
import type { GameState } from '../engine/types';

export type LoadStatus = 'ok' | 'new' | 'recovered' | 'lost';

/** Versioned JSON save with atomic writes and one backup. */
export class SaveStore {
  readonly file: string;
  readonly backup: string;
  private readonly temp: string;
  /** A damaged main file must never overwrite the good backup. */
  private mainIsGood = false;

  constructor(private readonly dir: string, id: string) {
    this.file = join(dir, 'save.json');
    this.backup = join(dir, 'save.bak.json');
    this.temp = join(dir, `save.${id}.tmp`);
    mkdirSync(dir, { recursive: true });
  }

  load(): { state: GameState; status: LoadStatus } {
    const main = this.read(this.file);
    this.mainIsGood = main.state !== null;
    if (main.state) return { state: main.state, status: 'ok' };
    if (main.exists) this.keepAside();
    const backup = this.read(this.backup);
    if (backup.state) return { state: backup.state, status: 'recovered' };
    return { state: createInitialState(), status: main.exists || backup.exists ? 'lost' : 'new' };
  }

  save(state: GameState): void {
    writeFileSync(this.temp, serializeSave(state), { encoding: 'utf8', flush: true });
    if (this.mainIsGood) copyFileSync(this.file, this.backup);
    renameSync(this.temp, this.file);
    this.mainIsGood = true;
  }

  /** Changes whenever any window writes the save. */
  stamp(): number {
    try {
      return statSync(this.file).mtimeMs;
    } catch {
      return 0;
    }
  }

  private read(file: string): { exists: boolean; state: GameState | null } {
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      return { exists: (error as NodeJS.ErrnoException).code !== 'ENOENT', state: null };
    }
    const result = parseSave(text);
    return { exists: true, state: result.ok ? result.state : null };
  }

  private keepAside(): void {
    try {
      copyFileSync(this.file, join(this.dir, 'save.damaged.json'));
    } catch {
      // The copy is a courtesy: the game must start anyway.
    }
  }
}
