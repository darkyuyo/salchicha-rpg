import assert from 'node:assert';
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
  console.log('ui: ok');
} finally {
  await browser.close();
}
