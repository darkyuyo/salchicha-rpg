import { expect, it } from 'vitest';
import { SLEEP_MS } from '../../src/engine/engine';
import { maxHp } from '../../src/engine/progression';
import { parseSave, serializeSave } from '../../src/engine/save';
import { MAX_DOGS } from '../../src/engine/state';
import type { GameEvent } from '../../src/engine/types';
import { parseViewMessage } from '../../src/shared/messages';
import { Sim } from './helpers';

const add = (name: string): GameEvent => ({ type: 'ADD_DOG', name, coat: 'cream', classId: 'mage' });

it('cada perro conserva lo suyo y comparten el tope diario', () => {
  const sim = new Sim().roll(20);
  sim.fight();
  const { classes, inventory } = structuredClone(sim.state);
  expect(inventory).toHaveLength(1);
  sim.send(add('Luna'));
  expect(sim.state).toMatchObject({ dog: { name: 'Luna' }, activeClass: 'mage', inventory: [], daily: { xp: 50 }, counters: { goblins: 1 } });
  expect(sim.hero).toMatchObject({ level: 1, xp: 0 });
  sim.fight();
  sim.send({ type: 'SWITCH_DOG', id: 1 });
  expect(sim.state).toMatchObject({ dogId: 1, dog: { name: 'Frank' }, classes, inventory, daily: { xp: 100 } });
  expect(sim.state.kennel).toMatchObject([{ id: 2, dog: { name: 'Luna' }, classes: { mage: { xp: 50 } } }]);
});

it('la siesta es de cada perro y avanza mientras descansa', () => {
  const sim = new Sim().roll(1);
  sim.hero.hp = 1;
  sim.fight();
  sim.send(add('Luna'));
  expect(sim.state.sleepUntil).toBeNull();
  sim.send({ type: 'SWITCH_DOG', id: 1 });
  expect(sim.state.sleepUntil).not.toBeNull();
  sim.send({ type: 'SWITCH_DOG', id: 2 });
  sim.wait(SLEEP_MS).send({ type: 'SWITCH_DOG', id: 1 });
  expect(sim.state.sleepUntil).toBeNull();
  expect(sim.hero.hp).toBe(maxHp('warrior', sim.hero));
});

it('hay un máximo, y no se toca a quien no existe', () => {
  const sim = new Sim();
  for (let i = 0; i < 10; i++) sim.send(add(`Perro ${i}`));
  expect(sim.state.kennel).toHaveLength(MAX_DOGS - 1);
  sim.send({ type: 'REMOVE_DOG', id: 99 }, { type: 'SWITCH_DOG', id: 99 });
  expect(sim.state.kennel).toHaveLength(MAX_DOGS - 1);
  sim.send({ type: 'REMOVE_DOG', id: 1 });
  expect(sim.state.kennel.map(({ id }) => id)).not.toContain(1);
});

it('eliminar al que juega da el turno a otro', () => {
  const sim = new Sim();
  sim.fight();
  const { classes } = structuredClone(sim.state);
  sim.send(add('Luna'));
  sim.send({ type: 'REMOVE_DOG', id: 2 });
  expect(sim.state).toMatchObject({ dogId: 1, dog: { name: 'Frank' }, activeClass: 'warrior', classes, kennel: [] });
  expect(sim.state.log.at(-1)?.text).toContain('Luna');
});

it('eliminar al último deja la casa vacía, pero no lo ganado, y se puede empezar otra vez', () => {
  const sim = new Sim().roll(20);
  sim.fight();
  for (let i = 0; i < 10; i++) sim.spawn();
  sim.state.kibble = 40;
  const { achievements, streak, counters } = structuredClone(sim.state);
  sim.send({ type: 'REMOVE_DOG', id: 1 });
  expect(sim.state).toMatchObject({ dog: null, activeClass: null, classes: {}, inventory: [], boss: null, kibble: 40, achievements, streak, counters });
  expect(parseSave(serializeSave(sim.state))).toMatchObject({ ok: true, state: { dog: null, kibble: 40 } });
  sim.send({ type: 'TICK', active: true }, { type: 'FILE_SAVED' }, { type: 'REMOVE_DOG', id: 1 });
  sim.send({ type: 'CREATE_DOG', name: 'Nala', coat: 'cream', classId: 'cleric' });
  expect(sim.state).toMatchObject({ dog: { name: 'Nala' }, activeClass: 'cleric', kennel: [], daily: { xp: 50 } });
  expect(sim.hero).toMatchObject({ level: 1, xp: 0 });
  expect(sim.state.boss).not.toBeNull();
});

it('se guardan, se validan y la versión 3 se migra', () => {
  const sim = new Sim().roll(20);
  sim.fight();
  sim.send(add('Luna'));
  const text = serializeSave(sim.state);
  expect(parseSave(text)).toMatchObject({ ok: true, state: { dogId: 2, kennel: sim.state.kennel } });
  const change = (edit: (save: any) => void) => {
    const save = JSON.parse(text);
    edit(save);
    return parseSave(JSON.stringify(save));
  };
  expect(change((s) => (s.kennel[0].id = 2)).ok).toBe(false);
  expect(change((s) => (s.kennel[0].dog = null)).ok).toBe(false);
  expect(change((s) => (s.kennel[0].classes.warrior.level = 50)).ok).toBe(false);
  const v3 = change((s) => {
    s.version = 3;
    delete s.kennel;
    delete s.dogId;
  });
  expect(v3).toMatchObject({ ok: true, state: { dogId: 1, kennel: [], dog: { name: 'Luna' }, counters: { goblins: 1 } } });
});

it('el panel solo puede pedir acciones bien formadas', () => {
  const parse = (event: unknown) => parseViewMessage({ type: 'action', event });
  expect(parse({ type: 'SWITCH_DOG', id: 2 })).not.toBeNull();
  expect(parse({ type: 'REMOVE_DOG', id: 'x' })).toBeNull();
  expect(parse({ ...add('Luna'), coat: 'azul' })).toBeNull();
});
