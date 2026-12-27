import { describe, expect, it } from 'vitest';
import { SLEEP_MS } from '../../src/engine/engine';
import { ITEMS } from '../../src/engine/items';
import { MAX_LEVEL, maxHp } from '../../src/engine/progression';
import { parseSave, serializeSave } from '../../src/engine/save';
import { BOSS_KIBBLE, DUPLICATE_KIBBLE, FEAST_MS, ITEM_PRICES, offerFor, PRODUCTS } from '../../src/engine/shop';
import { parseViewMessage } from '../../src/shared/messages';
import { Sim, xpOf } from './helpers';

/** The first streak day is already paid, so it does not blur the numbers. */
const rich = (kibble = 0, classId: ConstructorParameters<typeof Sim>[0] = 'warrior') => {
  const sim = new Sim(classId);
  sim.state.streak = { days: 1, best: 1, last: sim.ctx.today };
  sim.state.kibble = kibble;
  return sim;
};
const buy = (sim: Sim, id: string) => sim.send({ type: 'BUY', id });
const work = (sim: Sim, today: string) => {
  sim.ctx.today = today;
  const before = sim.state.kibble;
  sim.send({ type: 'FILE_SAVED' });
  return sim.state.kibble - before;
};

describe('croquetas', () => {
  it('un objeto repetido da croquetas según su rareza, también en el nivel 20', () => {
    const sim = rich().roll(20);
    sim.hero.level = MAX_LEVEL;
    sim.fight();
    expect(sim.state.kibble).toBe(0);
    sim.fight();
    const { rarity } = ITEMS.find(({ id }) => id === sim.state.inventory[0])!;
    expect(sim.state).toMatchObject({ kibble: DUPLICATE_KIBBLE[rarity], daily: { xp: 0 } });
  });

  it('un jefe paga una vez por hora', () => {
    const sim = rich();
    const raid = () => {
      const ids = Array.from({ length: 10 }, () => sim.spawn());
      sim.state.boss!.hp = 1;
      sim.send({ type: 'ENEMY_DEFEATED', id: ids[0]! });
      sim.send(...ids.map((id) => ({ type: 'ENEMY_FLED' as const, id })));
    };
    raid();
    expect(sim.state.kibble).toBe(BOSS_KIBBLE);
    sim.state.inventory = [];
    raid();
    expect(sim.state.kibble).toBe(BOSS_KIBBLE);
  });
});

describe('tienda', () => {
  it('no vende sin croquetas ni lo que no existe', () => {
    const sim = rich(PRODUCTS.feast.price - 1);
    for (const id of ['feast', 'nada', 'constructor', 'toString']) buy(sim, id);
    expect(sim.state).toMatchObject({ kibble: PRODUCTS.feast.price - 1, buffs: { feast: 0 }, inventory: [] });
  });

  it('la oferta son tres objetos que faltan; al comprar uno entra otro', () => {
    const sim = rich(5000);
    const offer = offerFor(sim.state);
    expect(new Set(offer.map(({ id }) => id)).size).toBe(3);
    buy(sim, ITEMS.find((item) => !offer.includes(item))!.id);
    expect(sim.state.inventory).toEqual([]);
    buy(sim, offer[0]!.id);
    buy(sim, offer[0]!.id);
    expect(sim.state).toMatchObject({ inventory: [offer[0]!.id], kibble: 5000 - ITEM_PRICES[offer[0]!.rarity] });
    expect(offerFor(sim.state)).toHaveLength(3);
    expect(offerFor({ ...sim.state, daily: { ...sim.state.daily, date: '2027-01-15' } })).not.toEqual(offerFor(sim.state));
    expect(offerFor({ ...sim.state, inventory: ITEMS.map(({ id }) => id) })).toEqual([]);
  });

  it('el caldo cura y despierta, y no se gasta con la vida llena', () => {
    const sim = rich(100);
    buy(sim, 'broth');
    expect(sim.state.kibble).toBe(100);
    sim.hero.hp = 1;
    sim.roll(1).fight();
    expect(sim.state.sleepUntil).not.toBeNull();
    buy(sim, 'broth');
    expect(sim.state).toMatchObject({ sleepUntil: null, kibble: 80 });
    expect(sim.hero.hp).toBe(maxHp('warrior', sim.hero));
  });

  it('el festín da 25 % más, dura 30 minutos y sobrevive a la jubilación', () => {
    const sim = rich(500);
    buy(sim, 'feast');
    buy(sim, 'feast');
    expect(sim.state.kibble).toBe(440);
    sim.hero.level = MAX_LEVEL;
    sim.send({ type: 'RETIRE' });
    sim.state.prestige = 0;
    expect(xpOf(sim.fight())).toBe(31);
    sim.wait(FEAST_MS);
    expect(xpOf(sim.fight())).toBe(25);
  });

  it('el hueso asegura un crítico y espera a que se gaste el de la habilidad', () => {
    const sim = rich(500, 'rogue');
    sim.hero.level = 3;
    buy(sim, 'luckyBone');
    sim.send({ type: 'USE_ABILITY', slot: 'ability' });
    const crit = () => sim.fight().some((effect) => effect.type === 'roll' && effect.quality === 'critical');
    expect([crit(), crit(), crit()]).toEqual([true, true, false]);
  });

  it('la pelota permite elegir de nuevo los talentos, no la subclase', () => {
    const sim = rich(500);
    Object.assign(sim.hero, { level: 6, subclass: 'guardian' });
    buy(sim, 'respec');
    expect(sim.state.kibble).toBe(500);
    sim.send({ type: 'CHOOSE_TALENT', level: 4, option: 0 });
    sim.hero.hp = maxHp('warrior', sim.hero);
    buy(sim, 'respec');
    expect(sim.hero).toMatchObject({ talents: {}, subclass: 'guardian', hp: maxHp('warrior', sim.hero) });
    sim.send({ type: 'CHOOSE_TALENT', level: 4, option: 1 });
    expect(sim.hero.talents).toEqual({ 4: 1 });
  });
});

describe('racha', () => {
  it('paga una vez al día, crece hasta 25 y descansar el fin de semana no la rompe', () => {
    const sim = new Sim();
    // Monday to Friday, then Monday.
    const paid = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11'].map((date) => work(sim, date));
    expect(paid).toEqual([5, 10, 15, 20, 25, 25]);
    expect(work(sim, '2027-01-11')).toBe(0);
    expect(work(sim, '2027-01-15')).toBe(5);
    expect(sim.state.streak).toEqual({ days: 1, best: 6, last: '2027-01-15' });
  });

  it('solo cuenta trabajar, y un reloj atrasado no paga ni la bloquea', () => {
    const sim = new Sim();
    sim.send({ type: 'TICK', active: true });
    sim.send({ type: 'ENEMY_FLED', id: sim.spawn() });
    expect(sim.state.streak.days).toBe(0);
    expect(work(sim, '2030-01-01')).toBe(5);
    expect(work(sim, '2027-01-01')).toBe(0);
    expect(work(sim, '2027-01-02')).toBe(10);
  });

  it('aguanta el cambio de mes, de año y un 29 de febrero', () => {
    const sim = new Sim();
    for (const date of ['2027-12-31', '2028-01-01', '2028-01-03', '2028-01-06']) work(sim, date);
    expect(sim.state.streak.days).toBe(4);
    for (const date of ['2028-02-28', '2028-02-29', '2028-03-03']) work(sim, date);
    expect(sim.state.streak.days).toBe(3);
  });
});

describe('jubilación', () => {
  const veteran = () => {
    const sim = rich(70);
    sim.state.inventory = ['crown'];
    Object.assign(sim.hero, { level: MAX_LEVEL, talents: { 2: 0 }, subclass: 'guardian' });
    sim.send({ type: 'EQUIP', itemId: 'crown' });
    return sim;
  };

  it('exige el nivel 20', () => {
    const sim = rich();
    sim.hero.level = MAX_LEVEL - 1;
    sim.send({ type: 'RETIRE' }, { type: 'CHANGE_COAT', coat: 'golden' });
    expect(sim.state).toMatchObject({ prestige: 0, dog: { coat: 'brown' } });
    expect(sim.hero.level).toBe(MAX_LEVEL - 1);
  });

  it('vuelve al nivel 1, conserva lo demás y da pelaje y XP', () => {
    const sim = veteran();
    sim.send({ type: 'RETIRE' }, { type: 'RETIRE' });
    expect(sim.state).toMatchObject({ prestige: 1, kibble: 70, inventory: ['crown'], dog: { coat: 'golden' }, activeClass: 'warrior' });
    expect(sim.hero).toMatchObject({ level: 1, xp: 0, talents: {}, subclass: null, equipment: { head: 'crown' }, hp: maxHp('warrior', sim.hero) });
    expect(sim.state.achievements).toHaveProperty('retired');
    expect(xpOf(sim.fight())).toBe(26);
    sim.send({ type: 'CHANGE_COAT', coat: 'cream' });
    sim.hero.level = MAX_LEVEL;
    sim.send({ type: 'RETIRE' });
    expect(sim.state).toMatchObject({ prestige: 2, dog: { coat: 'cream' } });
    sim.state.prestige = 50;
    expect(xpOf(sim.fight())).toBe(31);
  });

  it('es de cada perro y termina la siesta', () => {
    const sim = veteran();
    sim.state.sleepUntil = sim.ctx.now + SLEEP_MS;
    sim.send({ type: 'RETIRE' });
    expect(sim.state.sleepUntil).toBeNull();
    sim.send({ type: 'ADD_DOG', name: 'Luna', coat: 'cream', classId: 'mage' });
    expect(sim.state).toMatchObject({ prestige: 0, kibble: 70, kennel: [{ prestige: 1 }] });
    sim.send({ type: 'SWITCH_DOG', id: 1 });
    expect(sim.state.prestige).toBe(1);
  });
});

describe('partida de la versión 5', () => {
  const saved = () => {
    const sim = rich(33).roll(20);
    sim.fight();
    sim.hero.level = MAX_LEVEL;
    sim.send({ type: 'RETIRE' }, { type: 'ADD_DOG', name: 'Luna', coat: 'cream', classId: 'mage' });
    return sim.state;
  };
  const change = (edit: (save: any) => void) => {
    const save = JSON.parse(serializeSave(saved()));
    edit(save);
    return parseSave(JSON.stringify(save));
  };

  it('conserva lo nuevo y rechaza lo imposible', () => {
    const state = saved();
    expect(parseSave(serializeSave(state))).toMatchObject({ ok: true, state: { kibble: 33, streak: state.streak, kennel: state.kennel } });
    expect(change((s) => (s.kibble = -1)).ok).toBe(false);
    expect(change((s) => (s.streak.last = 'ayer'))).toMatchObject({ ok: false });
    expect(change((s) => (s.streak.last = '2027-13-45')).ok).toBe(false);
    expect(change((s) => (s.dog.coat = 'golden')).ok).toBe(false);
    expect(change((s) => (s.kennel[0].prestige = 0)).ok).toBe(false);
  });

  it('migra la versión 4 sin perder progreso', () => {
    const state = saved();
    const result = change((s) => {
      s.version = 4;
      delete s.kibble;
      delete s.streak;
      for (const dog of [s, ...s.kennel]) {
        delete dog.prestige;
        delete dog.buffs.feast;
        delete dog.buffs.luckyBone;
        dog.dog.coat = 'cream';
        dog.buffs.imp = 7;
      }
    });
    expect(result).toMatchObject({ ok: true, state: {
      kibble: 0, streak: { days: 0, best: 0, last: '' }, prestige: 0, classes: state.classes, counters: state.counters, log: state.log,
      kennel: [{ prestige: 0, inventory: state.kennel[0]!.inventory, buffs: { imp: 7, feast: 0, luckyBone: 0 } }],
    } });
  });
});

it('el panel no puede crear un perro dorado ni comprar basura', () => {
  const parse = (event: unknown) => parseViewMessage({ type: 'action', event });
  expect(parse({ type: 'CREATE_DOG', name: 'Midas', coat: 'golden', classId: 'mage' })).toBeNull();
  expect(parse({ type: 'BUY', id: 3 })).toBeNull();
  expect(parse({ type: 'CHANGE_COAT', coat: 'azul' })).toBeNull();
  expect(parse({ type: 'BUY', id: 'feast' })).toEqual({ type: 'action', event: { type: 'BUY', id: 'feast' } });
  expect(parse({ type: 'RETIRE' })).toEqual({ type: 'action', event: { type: 'RETIRE' } });
});
