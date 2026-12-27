/** Plays like a person in a real VS Code: creates the dog, fixes a real TypeScript error and checks the reward. */
import assert from 'node:assert';
import { globSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { _electron, type Frame, type Page } from 'playwright-core';

const theme = process.argv[2] ?? 'Dark Modern';
const slug = theme.toLowerCase().replaceAll(' ', '-');
const dir = resolve('.vscode-test', `person-${slug}`);
const workspace = join(dir, 'proyecto');
rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
mkdirSync(join(dir, 'user', 'User'), { recursive: true });
mkdirSync(workspace, { recursive: true });
mkdirSync('out/ui', { recursive: true });
writeFileSync(join(workspace, 'paseo.ts'), "const patas: number = 'cuatro';\n\nexport function pasear(metros: number): string {\n  return `Caminó ${metros} m con ${patas} patas`;\n}\n");
writeFileSync(join(dir, 'user', 'User', 'settings.json'), JSON.stringify({
  'workbench.colorTheme': theme, 'workbench.startupEditor': 'none', 'security.workspace.trust.enabled': false, 'telemetry.telemetryLevel': 'off', 'update.mode': 'none',
  'chat.disableAIFeatures': true, 'workbench.secondarySideBar.defaultVisibility': 'hidden', 'window.commandCenter': false, 'editor.minimap.enabled': false, 'extensions.ignoreRecommendations': true,
}));
const [executablePath] = globSync('.vscode-test/vscode-*/Code.exe');
assert.ok(executablePath, 'run "npm run test:integration" first to download VS Code');

async function panelFrame(page: Page, selector: string): Promise<Frame> {
  for (let i = 0; i < 100; i++) {
    for (const frame of page.frames()) if (await frame.locator(selector).count().catch(() => 0)) return frame;
    await page.waitForTimeout(200);
  }
  throw new Error(`panel without ${selector}`);
}

const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined && !/^(VSCODE|ELECTRON)_/.test(entry[0])));
const app = await _electron.launch({
  executablePath: resolve(executablePath), env,
  args: [workspace, `--extensionDevelopmentPath=${resolve('.')}`, `--user-data-dir=${join(dir, 'user')}`, `--extensions-dir=${join(dir, 'extensions')}`, '--skip-welcome', '--skip-release-notes', '--disable-gpu'],
});
try {
  const page = await app.firstWindow();
  const errors: string[] = [];
  page.on('console', (message) => /Content Security Policy/.test(message.text()) && /salchicha/i.test(message.text()) && errors.push(message.text()));
  await page.waitForSelector('.monaco-workbench', { timeout: 30_000 });
  await page.locator('.activitybar [aria-label="Salchicha RPG"]').first().click();
  let frame = await panelFrame(page, '.creator');
  await frame.locator('input[type=text]').fill('Frank');
  await frame.getByText('Pícaro').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `out/ui/vscode-${slug}-create.png` });
  await frame.getByRole('button', { name: 'Salir de aventura' }).click();
  await frame.locator('.log').waitFor();

  await page.keyboard.press('Control+P');
  // Keys pressed before the box is ready are lost.
  const search = page.locator('.quick-input-widget input[type=text]').first();
  await search.waitFor();
  await search.fill('paseo.ts');
  await page.locator('.quick-input-list .monaco-list-row', { hasText: 'paseo.ts' }).first().waitFor();
  await page.waitForTimeout(600);
  await page.keyboard.press('Enter');
  await page.locator('.squiggly-error').first().waitFor({ state: 'attached', timeout: 40_000 });
  await page.waitForTimeout(8_000);
  assert.match((await frame.locator('.scene canvas').getAttribute('aria-label')) ?? '', /frente a 1 enemigo/);
  await page.screenshot({ path: `out/ui/vscode-${slug}-goblin.png` });

  await page.locator('.monaco-editor .view-line').first().click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('End');
  for (let i = 0; i < "'cuatro';".length; i++) await page.keyboard.press('Backspace');
  await page.keyboard.type('4;');
  await frame.locator('.log li', { hasText: 'd20:' }).waitFor({ timeout: 15_000 });
  await page.waitForTimeout(1_350);
  await page.screenshot({ path: `out/ui/vscode-${slug}-attack.png` });

  // Hiding the view destroys the page; it must come back with the same state.
  await page.keyboard.press('Control+Shift+E');
  await page.waitForTimeout(500);
  await page.locator('.activitybar [aria-label="Salchicha RPG"]').first().click();
  frame = await panelFrame(page, '.log');
  assert.ok((await frame.locator('.log li', { hasText: 'd20:' }).count()) > 0, 'state after hiding');
  assert.deepEqual(errors, []);
  console.log(`vscode (${theme}): ok`);
} finally {
  await app.close();
}
