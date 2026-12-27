/** Pure rules that decide whether an editor signal deserves a reward. */

export const RECENT_COMMIT_MS = 2 * 60_000;

export interface Head {
  branch: string | undefined;
  commit: string | undefined;
  /** Commits not yet pushed, or undefined when the branch has no upstream. */
  ahead: number | undefined;
}

export interface CommitInfo {
  parents: readonly string[];
  date: number | undefined;
}

/** A new commit sits right on top of the previous HEAD of the same branch and was just made. */
export function isNewCommit(previous: Head, next: Head, info: CommitInfo, now: number): boolean {
  if (!previous.commit || !next.commit || previous.commit === next.commit) return false;
  if (previous.branch !== next.branch) return false;
  if (info.parents.length !== 1 || info.parents[0] !== previous.commit) return false;
  // After a pull the branch matches its upstream; a local commit is always ahead.
  if (next.ahead === 0) return false;
  return info.date !== undefined && Math.abs(now - info.date) <= RECENT_COMMIT_MS;
}

/** Git writes the files first and moves HEAD later, and the editor may notice either one late. */
const REFLOG_MARGIN_MS = 5_000;

/** Tells whether Git itself rewrote files since `since`: checkout, pull, reset, stash... Commits leave them alone. */
export function gitRewroteFiles(reflog: string, since: number): boolean {
  return reflog.split('\n').some((line) => {
    const match = /^(\w+) (\w+) .*> (\d+) [+-]\d+\t(.*)$/.exec(line);
    if (!match || Number(match[3]) * 1000 < since - REFLOG_MARGIN_MS) return false;
    const [, from, to, , action = ''] = match;
    // "git checkout -b" stays on the same commit.
    return !action.startsWith('commit') && !(action.startsWith('checkout') && from === to);
  });
}

const normalize = (text: string): string => text.trim().replace(/\s+/g, ' ');

/** Matches a whole command or a command followed by arguments, never a part of a word. */
export function isTestCommand(line: string, commands: readonly string[]): boolean {
  const text = normalize(line);
  return commands.map(normalize).some((command) => command !== '' && (text === command || text.startsWith(`${command} `)));
}
