import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import type { GameEvent } from '../engine/types';
import { parseViewMessage, type HostMessage } from '../shared/messages';

export const VIEW_ID = 'salchichaRpg.panel';

export class PanelProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly snapshot: () => HostMessage,
    private readonly onAction: (event: GameEvent) => void,
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const { webview } = view;
    const root = vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview');
    const assets = vscode.Uri.joinPath(this.extensionUri, 'assets');
    webview.options = { enableScripts: true, localResourceRoots: [root, assets] };
    webview.onDidReceiveMessage((raw: unknown) => {
      const message = parseViewMessage(raw);
      // VS Code destroys the page when it is hidden; "ready" rebuilds it from the host state.
      if (message?.type === 'ready') this.post(this.snapshot());
      if (message?.type === 'action') this.onAction(message.event);
    });
    view.onDidDispose(() => {
      if (this.view === view) this.view = undefined;
    });
    const nonce = randomBytes(16).toString('base64url');
    const file = (base: vscode.Uri, name: string): string => webview.asWebviewUri(vscode.Uri.joinPath(base, name)).toString();
    webview.html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${file(root, 'index.css')}">
<title>Salchicha RPG</title>
</head>
<body>
<div id="app" data-atlas="${file(assets, 'atlas.png')}"></div>
<script nonce="${nonce}" src="${file(root, 'index.js')}"></script>
</body>
</html>`;
  }

  post(message: HostMessage): void {
    if (this.view?.visible) void this.view.webview.postMessage(message);
  }
}
