import { readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LOCK_TTL_MS = 10_000;

interface Ticket {
  owner: string;
  until: number;
}

/**
 * Expiring file lock: only one window earns progress at a time.
 * A focused window leaves a claim, and an unfocused owner yields to it.
 */
export class WindowLock {
  private readonly file: string;
  private readonly claim: string;

  constructor(dir: string, private readonly id: string) {
    this.file = join(dir, 'window.lock');
    this.claim = join(dir, 'window.claim');
  }

  /** Call it often. Returns whether this window is the owner. */
  update(now: number, focused: boolean): boolean {
    try {
      return this.tryUpdate(now, focused);
    } catch {
      return false;
    }
  }

  release(): void {
    if (this.read(this.file)?.owner === this.id) rmSync(this.file, { force: true });
  }

  private tryUpdate(now: number, focused: boolean): boolean {
    const claim = this.read(this.claim);
    const claimedByOther = !focused && claim !== null && claim.owner !== this.id && this.alive(claim, now);
    const current = this.read(this.file);
    if (current?.owner === this.id) {
      if (claimedByOther) {
        this.release();
        return false;
      }
      const temp = `${this.file}.${this.id}`;
      writeFileSync(temp, this.ticket(now));
      renameSync(temp, this.file);
      return true;
    }
    if (current ? this.alive(current, now) : this.beingWritten(now)) {
      if (focused) writeFileSync(this.claim, this.ticket(now));
      return false;
    }
    if (claimedByOther) return false;
    rmSync(this.file, { force: true });
    try {
      // "wx" fails if another window got here first.
      writeFileSync(this.file, this.ticket(now), { flag: 'wx' });
    } catch {
      return false;
    }
    if (claim?.owner === this.id) rmSync(this.claim, { force: true });
    return true;
  }

  private ticket(now: number): string {
    return JSON.stringify({ owner: this.id, until: now + LOCK_TTL_MS } satisfies Ticket);
  }

  /** The upper bound discards tickets from a clock that was later moved back. */
  private alive(ticket: Ticket, now: number): boolean {
    return ticket.until > now && ticket.until <= now + 2 * LOCK_TTL_MS;
  }

  private beingWritten(now: number): boolean {
    try {
      return Math.abs(now - statSync(this.file).mtimeMs) < LOCK_TTL_MS;
    } catch {
      return false;
    }
  }

  private read(file: string): Ticket | null {
    try {
      const value = JSON.parse(readFileSync(file, 'utf8')) as Partial<Ticket>;
      return typeof value.owner === 'string' && typeof value.until === 'number' ? { owner: value.owner, until: value.until } : null;
    } catch {
      return null;
    }
  }
}
