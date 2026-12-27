import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import type { Effect } from '../../src/engine/types';
import { parseViewMessage, toSnapshot, type HostMessage } from '../../src/shared/messages';
import type { Sim } from '../unit/helpers';

const ORIGIN = 'http://panel.test';
const base = { '--vscode-font-family': '"Segoe UI", sans-serif', '--vscode-font-size': '13px' };
export const THEMES: Record<string, Record<string, string>> = {
  dark: {
    ...base, '--vscode-foreground': '#cccccc', '--vscode-sideBar-background': '#181818', '--vscode-descriptionForeground': '#9d9d9d', '--vscode-panel-border': '#2b2b2b',
    '--vscode-focusBorder': '#0078d4', '--vscode-button-background': '#0078d4', '--vscode-button-foreground': '#ffffff', '--vscode-button-hoverBackground': '#026ec1',
    '--vscode-button-secondaryBackground': '#313131', '--vscode-button-secondaryForeground': '#cccccc', '--vscode-button-secondaryHoverBackground': '#3c3c3c',
    '--vscode-input-background': '#313131', '--vscode-input-foreground': '#cccccc', '--vscode-input-border': '#3c3c3c', '--vscode-input-placeholderForeground': '#989898',
    '--vscode-dropdown-background': '#313131', '--vscode-dropdown-foreground': '#cccccc', '--vscode-dropdown-border': '#3c3c3c',
    '--vscode-charts-red': '#f14c4c', '--vscode-charts-blue': '#3794ff', '--vscode-charts-purple': '#b180d7', '--vscode-inputValidation-infoBackground': '#063b49', '--vscode-inputValidation-infoBorder': '#007acc',
  },
  light: {
    ...base, '--vscode-foreground': '#3b3b3b', '--vscode-sideBar-background': '#f8f8f8', '--vscode-descriptionForeground': '#616161', '--vscode-panel-border': '#e5e5e5',
    '--vscode-focusBorder': '#005fb8', '--vscode-button-background': '#005fb8', '--vscode-button-foreground': '#ffffff', '--vscode-button-hoverBackground': '#0258a8',
    '--vscode-button-secondaryBackground': '#e5e5e5', '--vscode-button-secondaryForeground': '#3b3b3b', '--vscode-button-secondaryHoverBackground': '#cccccc',
    '--vscode-input-background': '#ffffff', '--vscode-input-foreground': '#3b3b3b', '--vscode-input-border': '#cecece', '--vscode-input-placeholderForeground': '#767676',
    '--vscode-dropdown-background': '#ffffff', '--vscode-dropdown-foreground': '#3b3b3b', '--vscode-dropdown-border': '#cecece',
    '--vscode-charts-red': '#e51400', '--vscode-charts-blue': '#1a85ff', '--vscode-charts-purple': '#652d90', '--vscode-inputValidation-infoBackground': '#d6ecf2', '--vscode-inputValidation-infoBorder': '#007acc',
  },
  // High contrast themes leave several variables undefined, such as the button hover.
  contrast: {
    ...base, '--vscode-foreground': '#ffffff', '--vscode-sideBar-background': '#000000', '--vscode-descriptionForeground': '#ffffffb3', '--vscode-contrastBorder': '#6fc3df',
    '--vscode-focusBorder': '#f38518', '--vscode-button-foreground': '#ffffff', '--vscode-input-background': '#000000', '--vscode-input-foreground': '#ffffff', '--vscode-input-border': '#6fc3df',
    '--vscode-input-placeholderForeground': '#ffffffb3', '--vscode-dropdown-background': '#000000', '--vscode-dropdown-foreground': '#ffffff', '--vscode-dropdown-border': '#6fc3df',
    '--vscode-charts-red': '#f48771', '--vscode-charts-blue': '#3794ff', '--vscode-charts-purple': '#b180d7', '--vscode-inputValidation-infoBackground': '#063b49', '--vscode-inputValidation-infoBorder': '#6fc3df',
  },
};

export async function openBrowser(): Promise<Browser> {
  return chromium.launch({ channel: existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe') ? 'msedge' : 'chrome' });
}

/** The real panel, with the same CSP, driven by the real engine. No request leaves the computer. */
export class Panel {
  readonly errors: string[] = [];

  private constructor(readonly page: Page, private readonly sim: Sim) {}

  static async open(browser: Browser, sim: Sim, theme: string, options: { width?: number; height?: number; reducedMotion?: boolean; scale?: number } = {}): Promise<Panel> {
    const page = await browser.newPage({
      viewport: { width: options.width ?? 250, height: options.height ?? 900 },
      reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference',
      deviceScaleFactor: options.scale ?? 1,
    });
    const panel = new Panel(page, sim);
    page.on('pageerror', (error) => panel.errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && panel.errors.push(message.text()));
    await page.exposeFunction('toHost', (raw: unknown) => {
      const message = parseViewMessage(raw);
      if (message?.type === 'ready') return panel.push([]);
      if (message?.type === 'action') return panel.push(sim.send(message.event));
      panel.errors.push(`rejected message: ${JSON.stringify(raw)}`);
      return undefined;
    });
    const files: Record<string, [string, string]> = {
      '/index.js': ['dist/webview/index.js', 'text/javascript'], '/index.css': ['dist/webview/index.css', 'text/css'], '/atlas.png': ['assets/atlas.png', 'image/png'],
    };
    const vars = Object.entries(THEMES[theme]!).map(([key, value]) => `${key}:${value}`).join(';');
    await page.route('**/*', (route) => {
      const { pathname, origin } = new URL(route.request().url());
      const file = files[pathname];
      if (origin !== ORIGIN) return route.abort();
      if (file) return route.fulfill({ body: readFileSync(file[0]), contentType: file[1] });
      if (pathname === '/theme.css') return route.fulfill({ contentType: 'text/css', body: `:root{${vars}} body{background:var(--vscode-sideBar-background)}` });
      if (pathname !== '/') return route.fulfill({ status: 204 });
      return route.fulfill({
        contentType: 'text/html',
        body: `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${ORIGIN}; style-src ${ORIGIN}; script-src 'nonce-x';">
<link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/index.css"><title>Salchicha RPG</title></head><body><div id="app" data-atlas="/atlas.png"></div>
<script nonce="x">window.acquireVsCodeApi=()=>({postMessage:(m)=>window.toHost(JSON.parse(JSON.stringify(m)))})</script><script nonce="x" src="/index.js"></script></body></html>`,
      });
    });
    await page.goto(ORIGIN);
    await page.waitForSelector('main');
    return panel;
  }

  async push(effects: Effect[]): Promise<void> {
    const message: HostMessage = { type: 'update', snapshot: toSnapshot(this.sim.state, true, { animations: true, sounds: true }), effects };
    await this.page.evaluate((data) => window.postMessage(data, '*'), message as never);
  }

  overflow(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  }

  async shot(name: string): Promise<void> {
    mkdirSync('out/ui', { recursive: true });
    await this.page.screenshot({ path: `out/ui/${name}.png` });
  }
}
