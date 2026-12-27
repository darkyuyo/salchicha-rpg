import { describe, expect, it } from 'vitest';
import { ITEM_ART } from '../../scripts/sprites/items.ts';
import rects from '../../assets/atlas.json';
import { cooldownFor } from '../../src/engine/abilities';
import { CLASSES } from '../../src/engine/classes';
import { COMMIT_LIMIT_MS, TEST_LIMIT_MS } from '../../src/engine/engine';
import { ITEMS, RARITIES, RARITY_WEIGHTS, rollRarity } from '../../src/engine/items';
import { maxHp } from '../../src/engine/progression';
import { seededRng } from '../../src/engine/rng';
import { parseSave, serializeSave } from '../../src/engine/save';
import { isNewCommit, isTestCommand } from '../../src/engine/signals';
import { TALENTS } from '../../src/engine/talents';
import { CLASS_IDS, type ClassId, type Rarity } from '../../src/engine/types';
import { ANIMATIONS, dogOps, type Animation } from '../../src/shared/dog';
import { Sim, T0, xpOf } from './helpers';

const hero = (classId: ClassId, level: number): Sim => {
  const sim = new Sim(classId);
  sim.ctx.dailyXpCap = 1e9;
  sim.hero.level = level;
  sim.hero.hp = maxHp(classId, sim.hero);
  return sim;
};
const use = (sim: Sim, slot: 'ability' | 'ultimate') => sim.send({ type: 'USE_ABILITY', slot });
const cast = (sim: Sim, slot: 'ability' | 'ultimate') => use(sim, slot).some(({ type }) => type === 'ability');

describe('pasivas', () => {
  it('el pícaro saca crítico con 19 y el guerrero no', () => {
    expect(xpOf(new Sim('rogue').roll(19).fight())).toBe(50);
    expect(xpOf(new Sim('warrior').roll(19).fight())).toBe(31);
  });

  it('el clérigo se cura cuando pasan los tests, aunque la XP esté en espera', () => {
    for (const [classId, healed] of [['cleric', 7], ['warrior', 0]] as const) {
      const sim = new Sim(classId);
      sim.hero.hp = 5;
      expect(xpOf(sim.send({ type: 'TESTS_PASSED' }))).toBe(40);
      expect(sim.hero.hp).toBe(5 + healed);
      expect(xpOf(sim.send({ type: 'TESTS_PASSED' }))).toBe(0);
      expect(sim.hero.hp).toBe(5 + healed * 2);
      expect(xpOf(sim.wait(TEST_LIMIT_MS).send({ type: 'TESTS_PASSED' }))).toBe(40);
    }
  });

  it('los commits pagan una vez cada 5 minutos', () => {
    const sim = new Sim();
    expect(xpOf(sim.send({ type: 'COMMIT_CREATED' }, { type: 'COMMIT_CREATED' }))).toBe(50);
    expect(xpOf(sim.wait(COMMIT_LIMIT_MS).send({ type: 'COMMIT_CREATED' }))).toBe(50);
  });
});

describe('habilidades', () => {
  it('se desbloquean en los niveles 3 y 10', () => {
    expect(cast(hero('rogue', 2), 'ability')).toBe(false);
    expect(cast(hero('rogue', 3), 'ability')).toBe(true);
    expect(cast(hero('rogue', 9), 'ultimate')).toBe(false);
    expect(cast(hero('rogue', 10), 'ultimate')).toBe(true);
  });

  it('respetan los enfriamientos de 60 s y 10 min', () => {
    const sim = hero('rogue', 10);
    for (const [slot, ms] of [['ability', 60_000], ['ultimate', 600_000]] as const) {
      expect(cast(sim, slot)).toBe(true);
      expect(cast(sim.wait(ms - 1), slot)).toBe(false);
      expect(cast(sim.wait(1), slot)).toBe(true);
    }
  });

  it('el cronomante espera 30 % menos y la reducción tiene tope', () => {
    const sim = hero('mage', 20);
    sim.send({ type: 'CHOOSE_SUBCLASS', subclass: 'chronomancer' });
    expect(cooldownFor('mage', sim.hero, 'ability')).toBe(42_000);
    sim.send({ type: 'CHOOSE_TALENT', level: 12, option: 0 });
    sim.hero.equipment = { head: null, body: 'starMantle', weapon: null, collar: 'coffeeAmulet' };
    expect(cooldownFor('mage', sim.hero, 'ability')).toBe(30_000);
  });

  it('Mordida por la Espalda asegura un solo crítico', () => {
    const sim = hero('rogue', 3).roll(5);
    use(sim, 'ability');
    expect(xpOf(sim.fight())).toBe(50);
    expect(xpOf(sim.fight())).toBeLessThan(50);
  });

  it('Torbellino marca a todos y Bola de Fuego a uno solo', () => {
    const warrior = hero('warrior', 3).roll(3);
    const [a, b] = [warrior.spawn(), warrior.spawn()];
    use(warrior, 'ability');
    expect([a, b].map((id) => xpOf(warrior.send({ type: 'ENEMY_DEFEATED', id })))).toEqual([31, 31]);
    const mage = hero('mage', 3).roll(3);
    const [slime, goblin] = [mage.spawn('slime'), mage.spawn('goblin')];
    use(mage, 'ability');
    expect([slime, goblin].map((id) => xpOf(mage.send({ type: 'ENEMY_DEFEATED', id })))).toEqual([10, 50]);
  });

  it('no se gastan sin enemigos', () => {
    const sim = hero('mage', 10);
    expect(cast(sim, 'ability')).toBe(false);
    expect(sim.hero.cooldowns.ability).toBe(0);
  });

  it('el pacto nunca mata y Desaparecer evita el daño', () => {
    const warlock = hero('warlock', 10);
    warlock.hero.hp = 3;
    warlock.spawn();
    use(warlock, 'ultimate');
    expect(warlock.hero.hp).toBe(1);
    const rogue = hero('rogue', 10);
    rogue.spawn();
    rogue.wait(59_000);
    use(rogue, 'ultimate');
    expect(rogue.wait(1000).send({ type: 'TICK', active: true })).toEqual([{ type: 'dodge' }]);
  });

  it('el milagro despierta y cura por completo; el lamido no funciona dormido', () => {
    const sim = hero('cleric', 10);
    sim.hero.hp = 0;
    sim.state.sleepUntil = sim.ctx.now + 60_000;
    expect(cast(sim, 'ability')).toBe(false);
    expect(cast(sim, 'ultimate')).toBe(true);
    expect(sim.state.sleepUntil).toBeNull();
    expect(sim.hero.hp).toBe(maxHp('cleric', sim.hero));
  });
});

describe('subclases y talentos', () => {
  it('se eligen una sola vez y solo con el nivel necesario', () => {
    const sim = hero('warrior', 4);
    sim.send({ type: 'CHOOSE_SUBCLASS', subclass: 'guardian' }, { type: 'CHOOSE_TALENT', level: 6, option: 0 });
    expect(sim.hero).toMatchObject({ subclass: null, talents: {} });
    sim.send({ type: 'CHOOSE_TALENT', level: 4, option: 0 }, { type: 'CHOOSE_TALENT', level: 4, option: 1 });
    expect(sim.hero.talents).toEqual({ 4: 0 });
    sim.hero.level = 5;
    sim.send({ type: 'CHOOSE_SUBCLASS', subclass: 'pyromancer' });
    expect(sim.hero.subclass).toBeNull();
    sim.send({ type: 'CHOOSE_SUBCLASS', subclass: 'guardian' }, { type: 'CHOOSE_SUBCLASS', subclass: 'berserker' });
    expect(sim.hero.subclass).toBe('guardian');
  });

  it('hay una elección entre dos en cada nivel par', () => {
    expect(Object.keys(TALENTS).map(Number)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
  });

  it('cada perro conserva talentos, equipo y enfriamientos', () => {
    const sim = hero('rogue', 6);
    sim.state.inventory = ['stick'];
    sim.send({ type: 'CHOOSE_TALENT', level: 2, option: 1 }, { type: 'CHOOSE_SUBCLASS', subclass: 'assassin' }, { type: 'EQUIP', itemId: 'stick' }, { type: 'USE_ABILITY', slot: 'ability' });
    const before = structuredClone(sim.hero);
    sim.send({ type: 'ADD_DOG', name: 'Luna', coat: 'cream', classId: 'cleric' });
    expect(sim.hero).toMatchObject({ level: 1, subclass: null, talents: {}, equipment: { weapon: null } });
    expect(sim.state.buffs.sureCrit).toBe(0);
    sim.send({ type: 'SWITCH_DOG', id: 1 });
    expect(sim.hero).toEqual(before);
  });
});

describe('botín', () => {
  it('respeta las probabilidades 60, 25, 10, 4 y 1', () => {
    const rng = seededRng(42);
    const N = 100_000;
    const seen = Object.fromEntries(RARITIES.map((rarity) => [rarity, 0])) as Record<Rarity, number>;
    for (let i = 0; i < N; i++) seen[rollRarity(rng)]++;
    for (const rarity of RARITIES) expect(Math.abs((seen[rarity] / N) * 100 - RARITY_WEIGHTS[rarity])).toBeLessThan(0.6);
    for (let i = 0; i < 2000; i++) expect(['rare', 'epic', 'legendary']).toContain(rollRarity(rng, 'rare'));
  });

  it('un crítico siempre suelta algo; una victoria normal, cerca del 10 %', () => {
    const drops = (effects: { type: string }[]) => effects.filter(({ type }) => type === 'loot').length;
    expect(drops(new Sim().roll(20).fight())).toBe(1);
    const sim = new Sim();
    sim.ctx.dailyXpCap = 0;
    sim.ctx.rng = seededRng(7);
    let normal = 0;
    let found = 0;
    for (let i = 0; i < 8_000; i++) {
      const effects = sim.fight();
      if (effects.some((effect) => effect.type === 'roll' && effect.quality === 'critical')) continue;
      normal++;
      found += drops(effects);
      sim.state.recentHashes = {};
    }
    expect(found / normal).toBeGreaterThan(0.09);
    expect(found / normal).toBeLessThan(0.11);
  });

  it('un objeto repetido no ocupa espacio', () => {
    const sim = new Sim().roll(20);
    for (let i = 0; i < 3; i++) sim.fight();
    expect(sim.state.inventory).toHaveLength(1);
  });

  it('solo se equipa lo que se tiene', () => {
    const sim = new Sim();
    sim.send({ type: 'EQUIP', itemId: 'crown' });
    expect(sim.hero.equipment.head).toBeNull();
  });

  it('hay al menos 25 objetos, todos con dibujo y texto', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(25);
    expect(new Set(ITEMS.map(({ id }) => id))).toEqual(new Set(Object.keys(ITEM_ART)));
    for (const { text, name } of ITEMS) expect(name && text).toBeTruthy();
  });
});

describe('sprites', () => {
  it('ninguna pose de ninguna clase pide un dibujo que no existe', () => {
    for (const classId of CLASS_IDS) {
      for (const [animation, frames] of Object.entries(ANIMATIONS)) {
        for (let frame = 0; frame < frames; frame++) {
          for (const { sprite } of dogOps({ coat: 'cream', classId, extra: 3 }, animation as Animation, frame)) expect(rects).toHaveProperty([sprite]);
        }
      }
    }
  });
});

describe('señales del editor', () => {
  const previous = { branch: 'main', commit: 'a', ahead: 0 };
  const next = { branch: 'main', commit: 'b', ahead: 1 };
  const info = { parents: ['a'], date: T0 };

  it('acepta un commit recién hecho, con o sin remoto', () => {
    expect(isNewCommit(previous, next, info, T0 + 1000)).toBe(true);
    expect(isNewCommit(previous, { ...next, ahead: undefined }, info, T0)).toBe(true);
  });

  it.each([
    ['checkout a otra rama', { ...next, branch: 'dev' }, info],
    ['pull de un commit', { ...next, ahead: 0 }, info],
    ['pull de varios commits', next, { parents: ['x'], date: T0 }],
    ['pull con merge', next, { parents: ['a', 'x'], date: T0 }],
    ['amend', next, { parents: ['z'], date: T0 }],
    ['commit antiguo', next, { parents: ['a'], date: T0 - 3_600_000 }],
    ['fecha desconocida', next, { parents: ['a'], date: undefined }],
  ])('no cuenta: %s', (_, head, commit) => {
    expect(isNewCommit(previous, head, commit, T0)).toBe(false);
  });

  it('reconoce comandos de test completos', () => {
    const commands = ['npm test', 'pytest'];
    for (const line of ['npm test', '  npm   test -- --watch', 'pytest -q']) expect(isTestCommand(line, commands)).toBe(true);
    for (const line of ['npm testing', 'echo npm test', 'pytester', '']) expect(isTestCommand(line, commands)).toBe(false);
  });
});

describe('partida de la fase 2', () => {
  it('migra una partida de la versión 1 sin perder nada', () => {
    const v1 = {
      version: 1, dog: { name: 'Frank', coat: 'cream' }, activeClass: 'mage', classes: { mage: { level: 4, xp: 12, hp: 30 } }, sleepUntil: null,
      daily: { date: '2026-12-26', xp: 90 }, limits: { save: 5 }, recentHashes: { abc: 9 }, counters: { saves: 3, slimes: 2, goblins: 1, naps: 0 }, log: [],
    };
    const result = parseSave(JSON.stringify(v1));
    expect(result).toMatchObject({ ok: true, state: { classes: { mage: { level: 4, xp: 12, hp: 30, subclass: null } }, counters: { saves: 3, tests: 0 }, inventory: [] } });
    expect(parseSave(JSON.stringify({ ...v1, classes: 3 })).ok).toBe(false);
  });

  it('conserva todo lo nuevo y rechaza equipo imposible', () => {
    const sim = hero('rogue', 6);
    sim.state.inventory = ['stick', 'crown'];
    sim.send({ type: 'EQUIP', itemId: 'crown' }, { type: 'CHOOSE_TALENT', level: 4, option: 1 }, { type: 'CHOOSE_SUBCLASS', subclass: 'assassin' });
    const text = serializeSave(sim.state);
    expect(parseSave(text)).toMatchObject({ ok: true, state: { classes: sim.state.classes, inventory: sim.state.inventory } });
    for (const [from, to] of [['"head": "crown"', '"head": "stick"'], ['"head": "crown"', '"head": "pot"'], ['"assassin"', '"guardian"'], ['"4": 1', '"8": 1']] as const) {
      expect(text).toContain(from);
      expect(parseSave(text.replace(from, to)).ok).toBe(false);
    }
  });

  it('cada clase tiene habilidades y dos subclases propias', () => {
    expect(new Set(CLASS_IDS.flatMap((id) => [CLASSES[id].ability.name, CLASSES[id].ultimate.name])).size).toBe(10);
    expect(new Set(CLASS_IDS.flatMap((id) => CLASSES[id].subclasses.map((s) => s.id))).size).toBe(10);
  });
});
