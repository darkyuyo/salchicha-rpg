import assert from 'node:assert';
import { CLASSES } from '../../src/engine/classes';
import { ITEMS } from '../../src/engine/items';
import { maxHp } from '../../src/engine/progression';
import { BOSS_KINDS, CLASS_IDS } from '../../src/engine/types';
import { Sim } from '../unit/helpers';
import { createInitialState } from '../../src/engine/state';
import { openBrowser, Panel, THEMES } from './harness';

const browser = await openBrowser();
const check = async (panel: Panel, what: string): Promise<void> => {
  assert.equal(await panel.overflow(), 0, `${what}: horizontal overflow`);
  assert.deepEqual(panel.errors, [], what);
};
try {
  await Promise.all(Object.keys(THEMES).map(async (theme) => {
    const sim = new Sim();
    sim.state = createInitialState();
    const panel = await Panel.open(browser, sim, theme);
    const { page } = panel;
    await page.waitForTimeout(300);
    await panel.shot(`${theme}-create`);
    // The whole creation works with the keyboard alone.
    await page.keyboard.press('Tab');
    await page.keyboard.type('Frank');
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.log');
    assert.equal(sim.state.dog?.coat, 'blackTan');
    assert.equal(sim.state.activeClass, 'mage');
    await check(panel, `${theme} create`);
    const id = sim.spawn('goblin');
    sim.spawn('slime');
    await panel.push([{ type: 'spawn', enemyId: id, kind: 'goblin' }]);
    await page.waitForTimeout(800);
    await panel.push(sim.roll(20).send({ type: 'ENEMY_DEFEATED', id }));
    await page.waitForTimeout(700);
    await panel.shot(`${theme}-roll`);
    await page.waitForTimeout(950);
    await panel.shot(`${theme}-attack`);
    await check(panel, `${theme} main`);
    await page.close();
  }));
  await Promise.all(BOSS_KINDS.map(async (kind, i) => {
    const sim = new Sim((['warrior', 'warlock', 'mage'] as const)[i]!);
    sim.ctx.now = Date.now();
    sim.ctx.rng = { next: () => (i + 0.5) / 3 };
    const ids = Array.from({ length: 12 }, (_, n) => ({ id: `b${n}`, hash: `b${n}`, kind: 'goblin' as const }));
    sim.state.daily.quests = [];
    const effects = sim.send(...ids.map((enemy) => ({ type: 'ENEMY_SPAWNED' as const, enemy })));
    assert.equal(sim.state.boss?.kind, kind);
    const panel = await Panel.open(browser, sim, Object.keys(THEMES)[i]!);
    await panel.page.waitForTimeout(400);
    await panel.push(effects);
    await panel.push(sim.roll(12).send({ type: 'ENEMY_DEFEATED', id: 'b0' }));
    await panel.page.waitForTimeout(4600);
    await panel.shot(`boss-${kind}`);
    await check(panel, kind);
    await panel.page.getByRole('tab', { name: 'Misiones' }).click();
    await panel.page.waitForTimeout(150);
    await panel.shot(`quests-${kind}`);
    await check(panel, `${kind} quests`);
    await panel.page.close();
  }));
  {
    const sim = new Sim('cleric');
    sim.ctx.now = Date.now();
    sim.hero.hp = 1;
    sim.roll(1).fight();
    const panel = await Panel.open(browser, sim, 'dark', { reducedMotion: true });
    await panel.page.waitForTimeout(400);
    await panel.shot('sleep');
    // With reduced motion two moments must look exactly the same.
    const before = await panel.page.locator('.scene').screenshot();
    await panel.page.waitForTimeout(700);
    assert.ok(before.equals(await panel.page.locator('.scene').screenshot()), 'reduced motion');
    await check(panel, 'sleep');
    await panel.page.close();
  }
  await Promise.all(CLASS_IDS.map(async (classId, i) => {
    const theme = Object.keys(THEMES)[i % 3]!;
    const sim = new Sim(classId);
    sim.ctx.now = Date.now();
    Object.assign(sim.hero, { level: 10, xp: 900 });
    sim.hero.hp = maxHp(classId, sim.hero) - 20;
    sim.state.inventory = ITEMS.slice(i, i + 15).map(({ id }) => id);
    sim.spawn('goblin');
    const panel = await Panel.open(browser, sim, theme);
    const { page } = panel;
    await page.waitForTimeout(500);
    await page.locator('.ability').nth(i % 2 ? 1 : 0).click();
    await page.waitForTimeout(600);
    await panel.shot(`class-${classId}`);
    await check(panel, `${classId} main`);
    // Tabs answer to the arrow keys.
    await page.getByRole('tab', { name: 'Aventura' }).focus();
    await page.keyboard.press('ArrowRight');
    await page.locator('.choice').first().click();
    await page.locator('.item').nth(1).click();
    await page.waitForTimeout(200);
    assert.equal(sim.hero.subclass, CLASSES[classId].subclasses[0].id);
    assert.equal(Object.values(sim.hero.equipment).filter(Boolean).length, 1);
    await panel.shot(`character-${classId}`);
    await check(panel, `${classId} character`);
    await page.close();
  }));
  await Promise.all(Object.keys(THEMES).map(async (theme) => {
    const sim = new Sim();
    const panel = await Panel.open(browser, sim, theme);
    const { page } = panel;
    await page.getByRole('button', { name: 'Perros (1)' }).click();
    await page.getByRole('button', { name: 'Adoptar otro perro' }).click();
    await page.locator('input[type=text]').fill('Señor Bigotes Largos');
    await page.getByText('Crema').click();
    await page.getByText('Clérigo').click();
    await page.getByRole('button', { name: 'Salir de aventura' }).click();
    await page.getByRole('button', { name: 'Perros (2)' }).click();
    assert.equal(sim.state.dog?.name, 'Señor Bigotes Largos');
    await page.waitForTimeout(200);
    await panel.shot(`${theme}-kennel`);
    await check(panel, `${theme} kennel`);
    await page.getByRole('button', { name: 'Jugar con Frank' }).click();
    await page.locator('.log').waitFor();
    assert.equal(sim.state.dog?.name, 'Frank');
    await page.close();
  }));
  console.log('ui: ok');
} finally {
  await browser.close();
}
