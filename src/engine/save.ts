import { CLASSES, SUBCLASS_LEVEL } from './classes';
import { ACHIEVEMENTS } from './achievements';
import { findItem } from './items';
import { MAX_LEVEL, maxHp, newClassProgress, xpForNextLevel } from './progression';
import { QUESTS } from './quests';
import { createInitialState, emptyBuffs, emptyCharacter, MAX_DOGS, SAVE_VERSION } from './state';
import { emptyStreak, isDate } from './streak';
import { TALENTS } from './talents';
import { CLASS_IDS, COATS, GEAR_SLOTS, type Character, type ClassId, type ClassProgress, type GameState } from './types';

type Json = Record<string, unknown>;

export type ParseResult = { ok: true; state: GameState } | { ok: false; reason: string };

export const NAME_MAX = 20;
export const cleanName = (name: string): string => name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, NAME_MAX);

/** migrations[n] turns a version n save into version n + 1. */
export const migrations: Record<number, (save: Json) => Json> = {
  // Version 2 added abilities, subclasses, talents and loot.
  1: (save) => ({
    ...save,
    classes: Object.fromEntries(Object.entries(object(save['classes'], 'clases')).map(([id, value]) => [
      id, { subclass: null, talents: {}, equipment: { head: null, body: null, weapon: null, collar: null }, cooldowns: { ability: 0, ultimate: 0 }, ...object(value, id) },
    ])),
    limits: { test: 0, commit: 0, ...object(save['limits'], 'límites') },
    counters: { tests: 0, commits: 0, criticals: 0, abilities: 0, ...object(save['counters'], 'contadores') },
    inventory: [],
    buffs: { warCry: 0, imp: 0, vanish: 0, sureCrit: 0 },
  }),
  // Version 3 added bosses, quests and achievements.
  2: (save) => {
    const counters = { hydras: 0, dragons: 0, liches: 0, ...object(save['counters'], 'contadores') };
    return {
      ...save,
      counters,
      limits: { boss: 0, ...object(save['limits'], 'límites') },
      daily: { ...object(save['daily'], 'progreso diario'), start: counters, quests: [] },
      achievements: {},
    };
  },
  // Version 4 added more dogs.
  3: (save) => ({ ...save, dogId: 1, kennel: [] }),
  // Version 5 added the shop, the streak and retirement.
  4: (save) => {
    const upgrade = (dog: Json): Json => ({ ...dog, prestige: 0, buffs: { ...emptyBuffs(), ...object(dog['buffs'], 'efectos') } });
    return { ...upgrade(save), kennel: list(save['kennel'], 'perrera', MAX_DOGS - 1, (dog) => upgrade(object(dog, 'perro'))), kibble: 0, streak: emptyStreak() };
  },
};

class InvalidSave extends Error {}

function fail(reason: string): never {
  throw new InvalidSave(reason);
}

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const object = (value: unknown, name: string): Json => (isObject(value) ? value : fail(`${name} no es válido`));
const number = (value: unknown, name: string, min = 0, max = Number.MAX_SAFE_INTEGER): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fail(`${name} está fuera de rango`);
const integer = (value: unknown, name: string, min = 0, max?: number): number =>
  Number.isInteger(value) ? number(value, name, min, max) : fail(`${name} no es un entero`);
const string = (value: unknown, name: string, maxLength: number): string =>
  typeof value === 'string' && value.length <= maxLength ? value : fail(`${name} no es un texto válido`);
function oneOf<T extends string>(value: unknown, options: readonly T[], name: string): T {
  return options.includes(value as T) ? (value as T) : fail(`${name} es desconocido`);
}
function list<T>(value: unknown, name: string, max: number, parse: (item: unknown) => T): T[] {
  return Array.isArray(value) && value.length <= max ? value.map(parse) : fail(`${name} no es una lista válida`);
}
/** Rebuilds a map of counters or timestamps with exactly the expected keys. */
function numbers<T extends object>(value: unknown, template: T, name: string): T {
  const source = object(value, name);
  return Object.fromEntries(Object.keys(template).map((key) => [key, number(source[key], `${name}.${key}`)])) as T;
}

function parseProgress(classId: ClassId, value: unknown, inventory: readonly string[]): ClassProgress {
  const raw = object(value, classId);
  const level = integer(raw['level'], 'nivel', 1, MAX_LEVEL);
  const progress: ClassProgress = {
    ...newClassProgress(classId),
    level,
    xp: level === MAX_LEVEL ? 0 : integer(raw['xp'], 'xp', 0, xpForNextLevel(level) - 1),
    hp: integer(raw['hp'], 'vida'),
  };
  progress.cooldowns = numbers(raw['cooldowns'], progress.cooldowns, 'enfriamientos');
  if (raw['subclass'] !== null) {
    if (level < SUBCLASS_LEVEL) fail('la subclase llegó antes de tiempo');
    progress.subclass = oneOf(raw['subclass'], CLASSES[classId].subclasses.map(({ id }) => id), 'subclase');
  }
  for (const [key, option] of Object.entries(object(raw['talents'], 'talentos'))) {
    const talentLevel = Number(key);
    if (!Object.hasOwn(TALENTS, key) || talentLevel > level || (option !== 0 && option !== 1)) fail('hay un talento imposible');
    progress.talents[talentLevel] = option as 0 | 1;
  }
  const equipment = object(raw['equipment'], 'equipo');
  for (const slot of GEAR_SLOTS) {
    const id = equipment[slot];
    if (id === null) continue;
    if (typeof id !== 'string' || !inventory.includes(id) || findItem(id)?.slot !== slot) fail('hay un objeto equipado que no corresponde');
    progress.equipment[slot] = id as string;
  }
  progress.hp = Math.min(progress.hp, maxHp(classId, progress));
  return progress;
}

function parseCharacter(raw: Json): Character {
  const state = emptyCharacter();
  state.prestige = integer(raw['prestige'], 'jubilaciones');
  if (raw['dog'] !== null) {
    const dog = object(raw['dog'], 'perro');
    const name = cleanName(string(dog['name'], 'nombre', 200));
    state.dog = { name: name || fail('el nombre está vacío'), coat: oneOf(dog['coat'], COATS, 'pelaje') };
    if (state.dog.coat === 'golden' && state.prestige === 0) fail('el pelaje dorado llegó antes de tiempo');
    state.activeClass = oneOf(raw['activeClass'], CLASS_IDS, 'clase');
  }
  state.inventory = list(raw['inventory'], 'inventario', 500, (id) => findItem(string(id, 'objeto', 64))?.id ?? fail('hay un objeto desconocido'));
  if (new Set(state.inventory).size !== state.inventory.length) fail('hay objetos repetidos');
  state.buffs = numbers(raw['buffs'], state.buffs, 'efectos');
  for (const [id, value] of Object.entries(object(raw['classes'], 'clases'))) {
    const classId = oneOf(id, CLASS_IDS, 'clase');
    state.classes[classId] = parseProgress(classId, value, state.inventory);
  }
  if (state.activeClass && !state.classes[state.activeClass]) fail('falta el progreso de la clase activa');
  state.sleepUntil = raw['sleepUntil'] === null ? null : number(raw['sleepUntil'], 'siesta');
  return state;
}

/** Validates field by field and rebuilds the state, so unknown data never gets in. */
function parseCurrent(raw: Json): GameState {
  const state: GameState = { ...createInitialState(), ...parseCharacter(raw) };
  state.dogId = integer(raw['dogId'], 'perro');
  state.kennel = list(raw['kennel'], 'perrera', MAX_DOGS - 1, (value) => {
    const entry = object(value, 'perro');
    const resting = { id: integer(entry['id'], 'perro'), ...parseCharacter(entry) };
    return resting.dog ? resting : fail('hay un perro sin nombre');
  });
  if (!state.dog && state.kennel.length > 0) fail('ningún perro está jugando');
  if (new Set([state.dogId, ...state.kennel.map(({ id }) => id)]).size !== state.kennel.length + 1) fail('hay perros repetidos');
  state.kibble = integer(raw['kibble'], 'croquetas');
  const streak = object(raw['streak'], 'racha');
  const last = string(streak['last'], 'fecha de la racha', 10);
  if (last !== '' && !isDate(last)) fail('la fecha de la racha no es válida');
  state.streak = { days: integer(streak['days'], 'racha'), best: integer(streak['best'], 'racha'), last };
  const daily = object(raw['daily'], 'progreso diario');
  state.daily = {
    date: string(daily['date'], 'fecha', 10), xp: number(daily['xp'], 'xp diaria'),
    start: numbers(daily['start'], state.daily.start, 'contadores del día'),
    quests: list(daily['quests'], 'misiones', 50, (id) => oneOf(id, QUESTS.map((quest) => quest.id), 'misión')),
  };
  for (const [id, at] of Object.entries(object(raw['achievements'], 'logros'))) {
    state.achievements[oneOf(id, ACHIEVEMENTS.map((entry) => entry.id), 'logro')] = number(at, 'logros');
  }
  state.limits = numbers(raw['limits'], state.limits, 'límites');
  state.counters = numbers(raw['counters'], state.counters, 'contadores');
  for (const [hash, until] of Object.entries(object(raw['recentHashes'], 'antitrampa'))) {
    if (/^[\w-]{1,64}$/.test(hash)) state.recentHashes[hash] = number(until, 'antitrampa');
  }
  state.log = list(raw['log'], 'registro', 100, (item) => {
    const entry = object(item, 'registro');
    return { id: integer(entry['id'], 'registro'), at: number(entry['at'], 'registro'), text: string(entry['text'], 'registro', 400) };
  });
  return state;
}

export function parseSave(text: string): ParseResult {
  try {
    let raw = object(JSON.parse(text), 'la partida');
    let version = integer(raw['version'], 'versión', 1);
    if (version > SAVE_VERSION) return { ok: false, reason: 'la partida es de una versión más nueva de la extensión' };
    for (; version < SAVE_VERSION; version++) {
      const migrate = migrations[version] ?? fail(`no hay migración desde la versión ${version}`);
      raw = { ...migrate(raw), version: version + 1 };
    }
    return { ok: true, state: parseCurrent(raw) };
  } catch (error) {
    return { ok: false, reason: error instanceof InvalidSave ? error.message : 'el archivo no es un JSON de partida' };
  }
}

export function serializeSave(state: GameState): string {
  const { enemies: _enemies, lastEnemyAttackAt: _attack, lastRegenAt: _regen, boss: _boss, bossArmed: _armed, ...saved } = state;
  return JSON.stringify(saved, null, 2);
}
