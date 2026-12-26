import { describe, expect, it } from 'vitest';
import { applyEvents, MINUTE, SLEEP_MS } from '../../src/engine/engine';
import { bodyExtra, MAX_LEVEL, maxHp, statModifier, statsFor, xpForNextLevel } from '../../src/engine/progression';
import { rollDie, seededRng } from '../../src/engine/rng';
import { Sim, xpOf } from './helpers';

describe('progresión', () => {
  it('sigue la curva de XP', () => {
    expect([1, 2, 5, 10, 19].map(xpForNextLevel)).toEqual([100, 283, 1118, 3162, 8282]);
  });

  it('calcula stats, modificadores, vida y largo', () => {
    expect(statsFor('warrior', 1)).toMatchObject({ str: 16, con: 14, int: 10 });
    expect(statsFor('mage', 8).int).toBe(18);
    expect([1, 10, 14, 16, 17].map(statModifier)).toEqual([-5, 0, 2, 3, 3]);
    expect(maxHp('warrior', new Sim().hero)).toBe(27);
    expect([1, 2, 20].map(bodyExtra)).toEqual([0, 1, 10]);
  });

  it('sube varios niveles de una vez y se detiene en el 20', () => {
    const sim = new Sim();
    sim.ctx.dailyXpCap = 1e9;
    sim.hero.xp = 99;
    sim.fight();
    expect(sim.hero.level).toBe(2);
    sim.hero.level = MAX_LEVEL - 1;
    sim.hero.xp = xpForNextLevel(MAX_LEVEL - 1) - 1;
    sim.fight();
    expect(sim.hero).toMatchObject({ level: MAX_LEVEL, xp: 0 });
    expect(xpOf(sim.fight())).toBe(0);
  });

  it('respeta el tope diario y lo renueva al día siguiente', () => {
    const sim = new Sim();
    sim.ctx.dailyXpCap = 30;
    expect(xpOf(sim.fight())).toBe(25);
    expect(xpOf(sim.fight())).toBe(5);
    expect(xpOf(sim.fight())).toBe(0);
    sim.ctx.today = '2026-12-27';
    expect(xpOf(sim.fight())).toBe(25);
  });
});

describe('tiradas', () => {
  it('un d20 siempre cae entre 1 y 20 y puede sacar todas las caras', () => {
    const rng = seededRng(1);
    const faces = new Set(Array.from({ length: 2000 }, () => rollDie(rng, 20)));
    expect([...faces].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('1 natural: mitad de XP y 2 de daño', () => {
    const sim = new Sim().roll(1);
    const effects = sim.fight();
    expect(xpOf(effects)).toBe(13);
    expect(effects).toContainEqual({ type: 'hurt', amount: 2 });
  });

  it('8 + 3 no llega a 12, 9 + 3 sí', () => {
    expect(xpOf(new Sim().roll(8).fight())).toBe(25);
    expect(xpOf(new Sim().roll(9).fight())).toBe(31);
  });

  it('20 natural: el doble de XP', () => {
    const effects = new Sim().roll(20).fight();
    expect(xpOf(effects)).toBe(50);
    expect(effects).toContainEqual(expect.objectContaining({ type: 'roll', quality: 'critical' }));
  });
});

describe('reglas de XP', () => {
  it('guardar paga una vez por minuto y el mago recibe 15 % más', () => {
    const warrior = new Sim();
    expect(xpOf(warrior.send({ type: 'FILE_SAVED' }, { type: 'FILE_SAVED' }))).toBe(5);
    expect(xpOf(warrior.wait(MINUTE).send({ type: 'FILE_SAVED' }))).toBe(5);
    expect(xpOf(new Sim('mage').send({ type: 'FILE_SAVED' }))).toBe(6);
  });

  it('el mismo problema no vuelve a pagar por 10 minutos', () => {
    const sim = new Sim();
    expect(xpOf(sim.fight('slime', 'same'))).toBe(10);
    expect(xpOf(sim.fight('slime', 'same'))).toBe(0);
    expect(xpOf(sim.wait(10 * MINUTE).fight('slime', 'same'))).toBe(10);
  });

  it('un enemigo que huye no paga', () => {
    const sim = new Sim();
    expect(xpOf(sim.send({ type: 'ENEMY_FLED', id: sim.spawn() }))).toBe(0);
    expect(sim.state.enemies).toEqual({});
  });
});

describe('vida', () => {
  it('los enemigos pegan una vez por minuto y solo si hay actividad', () => {
    const sim = new Sim();
    sim.spawn();
    const tick = (active: boolean) => sim.send({ type: 'TICK', active }).filter(({ type }) => type === 'hurt').length;
    expect(tick(true)).toBe(0);
    sim.wait(MINUTE);
    expect(tick(true)).toBe(1);
    expect(tick(true)).toBe(0);
    sim.wait(MINUTE);
    expect(tick(false)).toBe(0);
    expect(tick(true)).toBe(0);
  });

  it('con vida cero duerme 5 minutos, gana la mitad y no pierde nada', () => {
    const sim = new Sim();
    sim.hero.hp = 1;
    sim.hero.xp = 40;
    sim.spawn();
    sim.wait(MINUTE).send({ type: 'TICK', active: true });
    expect(sim.state.sleepUntil).toBe(sim.ctx.now + SLEEP_MS);
    expect(sim.hero).toMatchObject({ level: 1, xp: 40, hp: 0 });
    expect(xpOf(sim.fight())).toBe(13);
    sim.wait(SLEEP_MS);
    expect(sim.send({ type: 'TICK', active: true })).toContainEqual({ type: 'wake' });
    expect(sim.hero.hp).toBe(maxHp('warrior', sim.hero));
  });
});

describe('clases', () => {
  it('cambiar de clase conserva el progreso de cada una', () => {
    const sim = new Sim();
    sim.fight();
    const before = { ...sim.hero };
    sim.send({ type: 'SWITCH_CLASS', classId: 'mage' });
    expect(sim.hero).toMatchObject({ level: 1, xp: 0 });
    sim.send({ type: 'SWITCH_CLASS', classId: 'warrior' });
    expect(sim.hero).toEqual(before);
  });

  it('nunca modifica el estado que recibe', () => {
    const sim = new Sim();
    const frozen = structuredClone(sim.state);
    const input = sim.state;
    applyEvents(input, [{ type: 'FILE_SAVED' }], sim.ctx);
    expect(input).toEqual(frozen);
  });
});
