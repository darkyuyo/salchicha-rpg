import type { Enemy, EnemyKind, GameEvent } from './types';

export const SPAWN_DELAY_MS = 5_000;

export interface Problem {
  hash: string;
  kind: EnemyKind;
}

interface Instance extends Enemy {
  firstSeenAt: number;
  /** null while the problem is too young to be an enemy. */
  spawnedAt: number | null;
}

interface FileRecord {
  /** Live problems by hash. Several identical problems share one bucket. */
  buckets: Map<string, Instance[]>;
  lastEditAt: number;
  /** Part of the XP that the last edit deserves. */
  share: number;
  lastClosedAt: number;
}

/**
 * Turns snapshots of the editor's diagnostics into enemy events.
 * It only knows opaque file keys and hashes.
 */
export class DiagnosticsTracker {
  private readonly files = new Map<string, FileRecord>();
  /** Files with problems still waiting to be born, so ticks stay cheap. */
  private readonly young = new Set<string>();
  private nextId = 1;

  /** The latest edit decides the share, so notes may arrive late and out of order. */
  noteEdit(file: string, now: number, share = 1): void {
    const record = this.files.get(file);
    if (record && now >= record.lastEditAt) Object.assign(record, { lastEditAt: now, share });
  }

  noteClose(file: string, now: number): void {
    const record = this.files.get(file);
    if (record) record.lastClosedAt = now;
  }

  trackedFiles(): string[] {
    return [...this.files.keys()];
  }

  update(file: string, problems: readonly Problem[], isOpen: boolean, now: number): GameEvent[] {
    const events: GameEvent[] = [];
    let record = this.files.get(file);
    if (!record) {
      if (problems.length === 0) return events;
      record = { buckets: new Map(), lastEditAt: -1, share: 1, lastClosedAt: -1 };
      this.files.set(file, record);
    }

    const counts = new Map<string, { kind: EnemyKind; count: number }>();
    for (const { hash, kind } of problems) {
      const entry = counts.get(hash);
      if (entry) entry.count++;
      else counts.set(hash, { kind, count: 1 });
    }

    for (const [hash, bucket] of record.buckets) {
      const wanted = counts.get(hash)?.count ?? 0;
      while (bucket.length > wanted) {
        // The youngest goes first: unborn problems vanish without a fight.
        const instance = bucket.pop();
        if (instance?.spawnedAt == null) continue;
        const earned = isOpen && record.lastEditAt >= instance.spawnedAt && record.lastEditAt > record.lastClosedAt;
        events.push(earned ? { type: 'ENEMY_DEFEATED', id: instance.id, share: record.share } : { type: 'ENEMY_FLED', id: instance.id });
      }
      if (bucket.length === 0) record.buckets.delete(hash);
    }

    for (const [hash, { kind, count }] of counts) {
      let bucket = record.buckets.get(hash);
      if (!bucket) record.buckets.set(hash, (bucket = []));
      while (bucket.length < count) {
        bucket.push({ id: `e${this.nextId++}`, hash, kind, firstSeenAt: now, spawnedAt: null });
        this.young.add(file);
      }
    }
    if (record.buckets.size === 0) {
      this.files.delete(file);
      this.young.delete(file);
    }
    return events;
  }

  /** Gives birth to the problems that lasted long enough. */
  tick(now: number): GameEvent[] {
    const events: GameEvent[] = [];
    for (const file of this.young) {
      let waiting = false;
      for (const bucket of this.files.get(file)?.buckets.values() ?? []) {
        for (const instance of bucket) {
          if (instance.spawnedAt !== null) continue;
          if (now - instance.firstSeenAt < SPAWN_DELAY_MS) {
            waiting = true;
            continue;
          }
          instance.spawnedAt = now;
          events.push({ type: 'ENEMY_SPAWNED', enemy: { id: instance.id, hash: instance.hash, kind: instance.kind } });
        }
      }
      if (!waiting) this.young.delete(file);
    }
    return events;
  }

  /** Every enemy already born. Used when this window becomes the one that plays. */
  liveEnemies(): Enemy[] {
    const enemies: Enemy[] = [];
    for (const { buckets } of this.files.values()) {
      for (const bucket of buckets.values()) {
        for (const { id, hash, kind, spawnedAt } of bucket) if (spawnedAt !== null) enemies.push({ id, hash, kind });
      }
    }
    return enemies;
  }
}
