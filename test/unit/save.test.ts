import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseSave, serializeSave } from '../../src/engine/save';
import { SAVE_VERSION } from '../../src/engine/state';
import { LOCK_TTL_MS, WindowLock } from '../../src/extension/lock';
import { SaveStore } from '../../src/extension/store';
import { Sim, T0 } from './helpers';

const played = () => {
  const sim = new Sim('mage');
  sim.fight();
  return sim.state;
};
const change = (edit: (save: any) => void): string => {
  const save = JSON.parse(serializeSave(played()));
  edit(save);
  return JSON.stringify(save);
};

describe('partida', () => {
  it('se guarda y se lee sin perder progreso', () => {
    const state = played();
    const result = parseSave(serializeSave(state));
    expect(result).toMatchObject({ ok: true, state: { dog: state.dog, classes: state.classes, log: state.log, daily: state.daily } });
  });

  it.each([
    ['texto que no es JSON', '{"version":'],
    ['una lista', '[]'],
    ['nivel imposible', change((s) => (s.classes.mage.level = 99))],
    ['XP negativa', change((s) => (s.classes.mage.xp = -1))],
    ['clase desconocida', change((s) => (s.activeClass = 'gato'))],
    ['clase heredada de Object', change((s) => (s.classes = { constructor: {} }))],
    ['falta el registro', change((s) => delete s.log)],
    ['versión futura', change((s) => (s.version = SAVE_VERSION + 1))],
  ])('rechaza: %s', (_, text) => {
    expect(parseSave(text)).toMatchObject({ ok: false, reason: expect.any(String) });
  });

  it('descarta los campos desconocidos', () => {
    const result = parseSave(change((s) => (s.hacked = true)));
    expect(result.ok && 'hacked' in result.state).toBe(false);
  });
});

describe('archivos', () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'salchicha-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('recupera el respaldo si la partida principal se corrompe, y no lo pisa', () => {
    const store = new SaveStore(dir, 'a');
    expect(store.load().status).toBe('new');
    const state = played();
    store.save(state);
    store.save(state);
    writeFileSync(store.file, '{"version":1,"dog"');
    const again = new SaveStore(dir, 'b');
    const loaded = again.load();
    expect(loaded.status).toBe('recovered');
    expect(loaded.state.dog?.name).toBe('Frank');
    expect(existsSync(join(dir, 'save.damaged.json'))).toBe(true);
    again.save(loaded.state);
    expect(parseSave(readFileSync(again.backup, 'utf8')).ok).toBe(true);
  });

  it('solo una ventana es dueña y el bloqueo vence', () => {
    const [a, b] = [new WindowLock(dir, 'a'), new WindowLock(dir, 'b')];
    expect(a.update(T0, true)).toBe(true);
    expect(b.update(T0 + 1, false)).toBe(false);
    expect(a.update(T0 + 5000, false)).toBe(true);
    expect(b.update(T0 + 5000 + LOCK_TTL_MS + 1, false)).toBe(true);
    expect(a.update(T0 + 5000 + LOCK_TTL_MS + 2, false)).toBe(false);
  });

  it('la ventana con foco recibe el turno', () => {
    const [a, b] = [new WindowLock(dir, 'a'), new WindowLock(dir, 'b')];
    a.update(T0, false);
    expect(b.update(T0 + 1, true)).toBe(false);
    expect(a.update(T0 + 2, false)).toBe(false);
    expect(a.update(T0 + 3, false)).toBe(false);
    expect(b.update(T0 + 4, true)).toBe(true);
  });
});
