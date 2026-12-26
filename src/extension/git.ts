import * as vscode from 'vscode';
import { isNewCommit, type Head } from '../engine/signals';

/** The part of the built-in Git extension API that is used here. */
interface Repository {
  readonly state: {
    readonly HEAD: { readonly name?: string; readonly commit?: string; readonly ahead?: number } | undefined;
    readonly onDidChange: vscode.Event<void>;
  };
  getCommit(ref: string): Promise<{ parents: string[]; commitDate?: Date }>;
}
interface GitApi {
  readonly repositories: Repository[];
  readonly onDidOpenRepository: vscode.Event<Repository>;
  readonly onDidCloseRepository: vscode.Event<Repository>;
}
interface GitExtension {
  readonly enabled: boolean;
  getAPI(version: 1): GitApi;
}

const headOf = ({ state: { HEAD } }: Repository): Head => ({ branch: HEAD?.name, commit: HEAD?.commit, ahead: HEAD?.ahead });

/** Without Git nothing is reported and the rest of the game goes on. */
export function watchCommits(onCommit: () => void): vscode.Disposable {
  const watched = new Map<Repository, vscode.Disposable>();
  const subscriptions: vscode.Disposable[] = [];
  let disposed = false;

  const watch = (repository: Repository): void => {
    if (watched.has(repository)) return;
    let head = headOf(repository);
    watched.set(repository, repository.state.onDidChange(async () => {
      const previous = head;
      const next = (head = headOf(repository));
      if (!next.commit || next.commit === previous.commit) return;
      try {
        const { parents, commitDate } = await repository.getCommit(next.commit);
        if (!disposed && isNewCommit(previous, next, { parents, date: commitDate?.getTime() }, Date.now())) onCommit();
      } catch {
        // The commit may be gone already, for example after a quick reset.
      }
    }));
  };

  void (async () => {
    try {
      const git = await vscode.extensions.getExtension<GitExtension>('vscode.git')?.activate();
      if (!git?.enabled || disposed) return;
      const api = git.getAPI(1);
      api.repositories.forEach(watch);
      subscriptions.push(
        api.onDidOpenRepository(watch),
        api.onDidCloseRepository((repository) => {
          watched.get(repository)?.dispose();
          watched.delete(repository);
        }),
      );
    } catch {
      // Git is disabled or missing.
    }
  })();

  return new vscode.Disposable(() => {
    disposed = true;
    for (const subscription of [...subscriptions, ...watched.values()]) subscription.dispose();
  });
}
