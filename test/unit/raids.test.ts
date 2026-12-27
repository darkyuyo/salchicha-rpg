import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/engine/achievements';
import { BOSS_LIMIT_MS } from '../../src/engine/engine';
import { findItem } from '../../src/engine/items';
import { QUEST_XP, QUESTS, questProgress, questsFor } from '../../src/engine/quests';
import { seededRng } from '../../src/engine/rng';
import { parseSave, serializeSave } from '../../src/engine/save';
import { CLASS_IDS, type ClassId, type Effect, type GameEvent } from '../../src/engine/types';
import { Sim, xpOf } from './helpers';

const has = (effects: Effect[], type: Effect['type']) => effects.some((effect) => effect.type === type);
const errors = (count: number, prefix = 'e'): GameEvent[] =>
  Array.from({ length: count }, (_, i) => ({ type: 'ENEMY_SPAWNED', enemy: { id: `${prefix}${i}`, hash: `${prefix}${i}`, kind: 'goblin' } }));
const raid = (classId: ClassId = 'mage', count = 10) => {
  const sim = new Sim(classId).roll(5);
  return { sim, effects: sim.send(...errors(count)) };
};

describe('jefes', () => {
  it('aparecen con 10 errores, no con 9, y tienen 20 de vida por error', () => {
    expect(has(raid('mage', 9).effects, 'bossSpawn')).toBe(false);
    const { sim, effects } = raid('mage', 12);
    expect(has(effects, 'bossSpawn')).toBe(true);
    expect(sim.state.boss).toMatchObject({ hp: 240, maxHp: 240 });
  });

  it('los warnings no los invocan', () => {
    const sim = new Sim();
    for (let i = 0; i < 15; i++) sim.spawn('slime');
    expect(sim.state.boss).toBeNull();
  });

  it('siempre caen al resolver todos los errores, con cualquier clase y suerte', () => {
    for (const classId of CLASS_IDS) {
      for (let seed = 1; seed <= 20; seed++) {
        const { sim } = raid(classId, 10 + seed);
        sim.ctx.rng = seededRng(seed);
        // The boss may also grow stronger than the player: it does not matter.
        sim.state.boss!.hp = sim.state.boss!.maxHp = 1e6;
        const last = sim.send(...Array.from({ length: 10 + seed }, (_, i): GameEvent => ({ type: 'ENEMY_DEFEATED', id: `e${i}` })));
        expect(has(last, 'bossDown')).toBe(true);
        expect(sim.state.boss).toBeNull();
      }
    }
  });

  it('cada error quita 20 más el daño de clase, y el guerrero pega 20 % más', () => {
    const hit = (classId: ClassId) => raid(classId).sim.send({ type: 'ENEMY_DEFEATED', id: 'e0' }).find((e) => e.type === 'bossHit');
    expect(hit('mage')).toMatchObject({ damage: 32 });
    expect(hit('warrior')).toMatchObject({ damage: 38 });
  });

  it('pagan 200 XP y botín raro o mejor, una vez por hora', () => {
    const { sim } = raid();
    const fall = () => {
      sim.state.boss!.hp = 1;
      return sim.send({ type: 'ENEMY_DEFEATED', id: Object.keys(sim.state.enemies)[0]! });
    };
    const first = fall();
    expect(xpOf(first)).toBe(225);
    const loot = first.find((effect) => effect.type === 'loot');
    expect(['rare', 'epic', 'legendary']).toContain(loot && findItem(loot.itemId)?.rarity);
    sim.send(...errors(10, 'again'));
    expect(xpOf(fall())).toBeLessThan(200);
    sim.state.enemies = {};
    sim.wait(BOSS_LIMIT_MS).send({ type: 'TICK', active: false });
    sim.send(...errors(10, 'later'));
    expect(xpOf(fall())).toBeGreaterThanOrEqual(200);
  });

  it('no vuelve otro hasta bajar de 10 errores', () => {
    const { sim } = raid('mage', 15);
    sim.state.boss!.hp = 1;
    sim.send({ type: 'ENEMY_DEFEATED', id: 'e0' });
    expect(sim.state.boss).toBeNull();
    expect(has(sim.send({ type: 'TICK', active: true }), 'bossSpawn')).toBe(false);
  });

  it('se retiran sin pagar si los errores solo se escondieron', () => {
    const { sim } = raid();
    const effects = sim.send(...Array.from({ length: 10 }, (_, i): GameEvent => ({ type: 'ENEMY_FLED', id: `e${i}` })));
    expect(has(effects, 'bossFlee')).toBe(true);
    expect(xpOf(effects)).toBe(0);
  });

  it('solo el brujo daña con el tiempo, y solo con actividad', () => {
    const pulse = (classId: ClassId, active: boolean) => has(raid(classId).sim.wait(5000).send({ type: 'TICK', active }), 'bossHit');
    expect(pulse('warlock', true)).toBe(true);
    expect(pulse('warlock', false)).toBe(false);
    expect(pulse('mage', true)).toBe(false);
  });

  it('la Bola de Fuego golpea al jefe', () => {
    const { sim } = raid();
    sim.hero.level = 3;
    expect(has(sim.send({ type: 'USE_ABILITY', slot: 'ability' }), 'bossHit')).toBe(true);
  });
});

describe('misiones', () => {
  it('son tres distintas, iguales para la misma fecha, y cambian con los días', () => {
    const ids = (date: string) => questsFor(date).map(({ id }) => id).join();
    expect(new Set(questsFor('2026-12-26')).size).toBe(3);
    expect(ids('2026-12-26')).toBe(ids('2026-12-26'));
    const month = Array.from({ length: 30 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`);
    expect(new Set(month.map(ids)).size).toBeGreaterThan(10);
    expect(new Set(month.flatMap((date) => questsFor(date).map(({ id }) => id))).size).toBe(QUESTS.length);
  });

  it('pagan una vez y se renuevan al cambiar la fecha local', () => {
    const quest = QUESTS.find(({ id }) => id === 'goblins')!;
    const dates = Array.from({ length: 60 }, (_, i) => `2027-02-${i}`).filter((date) => questsFor(date).includes(quest));
    const sim = new Sim().roll(5);
    sim.ctx.today = dates[0]!;
    const paid = Array.from({ length: 7 }, () => sim.fight()).map((effects) => effects.some((e) => e.type === 'quest' && e.id === 'goblins'));
    expect(paid).toEqual([false, false, false, false, true, false, false]);
    sim.ctx.today = dates[1]!;
    sim.send({ type: 'TICK', active: true });
    expect(sim.state.daily.quests).toEqual([]);
    expect(questProgress(sim.state, quest)).toBe(0);
    for (let i = 0; i < 4; i++) sim.fight();
    expect(xpOf(sim.fight())).toBeGreaterThanOrEqual(25 + QUEST_XP);
  });
});

describe('logros', () => {
  it('se ganan una sola vez', () => {
    const sim = new Sim();
    expect(sim.fight()).toContainEqual({ type: 'achievement', id: 'firstGoblin' });
    expect(has(sim.fight(), 'achievement')).toBe(false);
    for (const classId of CLASS_IDS.slice(1)) {
      expect(sim.state.achievements).not.toHaveProperty('allClasses');
      sim.send({ type: 'ADD_DOG', name: classId, coat: 'cream', classId });
    }
    expect(sim.state.achievements).toHaveProperty('allClasses');
    expect(new Set(ACHIEVEMENTS.map(({ id }) => id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('se guardan junto a las misiones, y la versión 2 se migra', () => {
    const sim = new Sim();
    sim.fight();
    const text = serializeSave(sim.state);
    expect(parseSave(text)).toMatchObject({ ok: true, state: { achievements: sim.state.achievements, daily: sim.state.daily } });
    const { achievements: _, ...old } = JSON.parse(text);
    const v2 = { ...old, version: 2, daily: { date: '2026-12-26', xp: 10 }, limits: { save: 0, test: 0, commit: 0 } };
    for (const key of ['hydras', 'dragons', 'liches']) delete v2.counters[key];
    expect(parseSave(JSON.stringify(v2))).toMatchObject({ ok: true, state: { counters: { goblins: 1, hydras: 0 }, daily: { start: { goblins: 1 }, quests: [] }, achievements: {} } });
  });
});
