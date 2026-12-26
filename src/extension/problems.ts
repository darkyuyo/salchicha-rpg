import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import type { DiagnosticsTracker, Problem } from '../engine/diagnostics';
import type { GameEvent } from '../engine/types';

const DEBOUNCE_MS = 1_500;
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

  constructor(
    private readonly tracker: DiagnosticsTracker,
    private readonly salt: string,
    private readonly dispatch: (events: GameEvent[]) => void,
  ) {
    this.subscriptions = [
      vscode.languages.onDidChangeDiagnostics(({ uris }) => this.enqueue(uris)),
      vscode.workspace.onDidChangeTextDocument(({ document }) => {
        // A document that stays clean changed because the disk did: a checkout is not a fix.
        // After the first edit VS Code reports the dirty flag in a second event without changes.
        if (document.isDirty) tracker.noteEdit(document.uri.toString(), Date.now());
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
    for (const subscription of this.subscriptions) subscription.dispose();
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
