import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import type { DiagnosticsTracker, Problem } from '../engine/diagnostics';
import type { GameEvent } from '../engine/types';
import { changedByGit } from './git';

const DEBOUNCE_MS = 1_500;
/** Longer than the debounce, so Git has time to finish. */
const SETTLE_MS = 3_000;
const FILES_PER_BATCH = 100;
const SCHEMES = new Set(['file', 'untitled', 'vscode-remote', 'vscode-vfs']);

/** Random and private to this computer, so the stored hashes cannot be guessed. */
export function loadSalt(dir: string): string {
  const file = join(dir, 'salt');
  try {
    writeFileSync(file, randomBytes(16).toString('hex'), { flag: 'wx' });
  } catch {
    // Another start already created it.
  }
  return readFileSync(file, 'utf8');
}

/** Listens to the editor and feeds the tracker in small batches. */
export class ProblemWatcher implements vscode.Disposable {
  private readonly pending = new Set<string>();
  private readonly subscriptions: vscode.Disposable[];
  private timer: NodeJS.Timeout | undefined;
  private readonly dirty = new Set<string>();
  /** Files that another tool rewrote on disk a moment ago. */
  private readonly external = new Map<string, { path: string; at: number; counts: boolean }>();
  private settleTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly tracker: DiagnosticsTracker,
    private readonly salt: string,
    private readonly dispatch: (events: GameEvent[]) => void,
    /** Part of the XP paid for changes made outside the editor. */
    private readonly assistedShare: () => number,
  ) {
    this.subscriptions = [
      vscode.languages.onDidChangeDiagnostics(({ uris }) => this.enqueue(uris)),
      vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
        const file = document.uri.toString();
        if (document.isDirty) {
          // After the first edit VS Code reports the dirty flag in a second event without changes,
          // so what looked like a change on disk was the user typing.
          this.external.delete(file);
          this.dirty.add(file);
          tracker.noteEdit(file, Date.now());
        } else if (!this.dirty.delete(file) && contentChanges.length > 0) {
          // A document that stays clean changed because the disk did.
          this.noteExternal(document);
        }
      }),
      vscode.window.tabGroups.onDidChangeTabs(({ closed }) => {
        const open = this.openFiles();
        for (const uri of closed.flatMap(tabUris)) if (!open.has(uri.toString())) tracker.noteClose(uri.toString(), Date.now());
      }),
    ];
    this.enqueue(vscode.languages.getDiagnostics().map(([uri]) => uri));
  }

  dispose(): void {
    clearTimeout(this.timer);
    clearTimeout(this.settleTimer);
    for (const subscription of this.subscriptions) subscription.dispose();
  }

  private noteExternal({ uri, languageId }: vscode.TextDocument): void {
    if (uri.scheme !== 'file' || this.assistedShare() <= 0) return;
    // A log that grows by itself is nobody's work.
    const counts = languageId !== 'log' && vscode.workspace.getWorkspaceFolder(uri) !== undefined;
    this.external.set(uri.toString(), { path: uri.fsPath, at: Date.now(), counts });
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.settle(), SETTLE_MS);
  }

  /** Credits an outside change to the tracker, unless Git made it. */
  private credit(file: string): boolean {
    const change = this.external.get(file);
    if (!change || changedByGit(change.path, change.at)) return false;
    this.tracker.noteEdit(file, change.at, this.assistedShare());
    return change.counts;
  }

  private settle(): void {
    const worked = [...this.external.keys()].filter((file) => this.credit(file)).length > 0;
    this.external.clear();
    if (worked) this.dispatch([{ type: 'FILE_SAVED', share: this.assistedShare() }]);
  }

  private enqueue(uris: readonly vscode.Uri[]): void {
    for (const uri of uris) if (SCHEMES.has(uri.scheme)) this.pending.add(uri.toString());
    if (this.pending.size === 0) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), DEBOUNCE_MS);
  }

  private flush(): void {
    const open = this.openFiles();
    const events: GameEvent[] = [];
    const now = Date.now();
    let left = FILES_PER_BATCH;
    for (const file of this.pending) {
      if (left-- === 0) break;
      this.pending.delete(file);
      this.credit(file);
      events.push(...this.tracker.update(file, this.problemsOf(file), open.has(file), now));
    }
    if (events.length > 0) this.dispatch(events);
    // Yields between batches so the extension host stays responsive.
    if (this.pending.size > 0) this.timer = setTimeout(() => this.flush(), 20);
  }

  private problemsOf(file: string): Problem[] {
    const problems: Problem[] = [];
    for (const { severity, source, code, message } of vscode.languages.getDiagnostics(vscode.Uri.parse(file, true))) {
      if (severity > vscode.DiagnosticSeverity.Warning) continue;
      const id = typeof code === 'object' ? code.value : code;
      const hash = createHash('sha256').update(JSON.stringify([this.salt, file, source, id, severity, message])).digest('base64url').slice(0, 22);
      problems.push({ hash, kind: severity === vscode.DiagnosticSeverity.Error ? 'goblin' : 'slime' });
    }
    return problems;
  }

  /** Tabs, not documents: VS Code keeps closed documents in memory for a while. */
  private openFiles(): Set<string> {
    return new Set(vscode.window.tabGroups.all.flatMap((group) => group.tabs).flatMap(tabUris).map((uri) => uri.toString()));
  }
}

function tabUris({ input }: vscode.Tab): vscode.Uri[] {
  if (input instanceof vscode.TabInputText || input instanceof vscode.TabInputNotebook || input instanceof vscode.TabInputCustom) return [input.uri];
  if (input instanceof vscode.TabInputTextDiff) return [input.modified];
  return [];
}
