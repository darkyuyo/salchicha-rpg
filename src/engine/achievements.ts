import { findItem, ITEMS } from './items';
import { CLASS_IDS, type GameState } from './types';

export interface AchievementDef {
  id: string;
  name: string;
  text: string;
  done: (state: GameState) => boolean;
}

export const bossesOf = ({ hydras, dragons, liches }: GameState['counters']): number => hydras + dragons + liches;
const topLevel = ({ classes }: GameState): number => Math.max(0, ...Object.values(classes).map(({ level }) => level));

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'firstGoblin', name: 'Olfato de principiante', text: 'Derrota tu primer goblin', done: (s) => s.counters.goblins >= 1 },
  { id: 'goblins100', name: 'Terror de los errores', text: 'Derrota 100 goblins', done: (s) => s.counters.goblins >= 100 },
  { id: 'slimes100', name: 'Mopa profesional', text: 'Derrota 100 slimes', done: (s) => s.counters.slimes >= 100 },
  { id: 'criticals25', name: 'Dado cargado', text: 'Consigue 25 críticos', done: (s) => s.counters.criticals >= 25 },
  { id: 'firstBoss', name: 'Perro chico, problema grande', text: 'Derrota a un jefe', done: (s) => bossesOf(s.counters) >= 1 },
  { id: 'allBosses', name: 'Arqueólogo del desastre', text: 'Derrota a los tres jefes', done: ({ counters: c }) => c.hydras > 0 && c.dragons > 0 && c.liches > 0 },
  { id: 'level5', name: 'Ya no cabe en la cesta', text: 'Llega al nivel 5', done: (s) => topLevel(s) >= 5 },
  { id: 'level10', name: 'Dobla las esquinas por partes', text: 'Llega al nivel 10', done: (s) => topLevel(s) >= 10 },
  { id: 'level20', name: 'Salchicha infinita', text: 'Llega al nivel 20', done: (s) => topLevel(s) >= 20 },
  { id: 'allClasses', name: 'Crisis vocacional', text: 'Ten un perro de cada clase', done: (s) => CLASS_IDS.every((id) => [s, ...s.kennel].some(({ activeClass }) => activeClass === id)) },
  { id: 'legendary', name: 'No lo muerdas, es legendario', text: 'Consigue un objeto legendario', done: (s) => s.inventory.some((id) => findItem(id)?.rarity === 'legendary') },
  { id: 'collector', name: 'Síndrome del jardín excavado', text: 'Consigue todos los objetos', done: (s) => s.inventory.length >= ITEMS.length },
  { id: 'tests25', name: 'Certificado de vacunas', text: 'Pasa los tests 25 veces', done: (s) => s.counters.tests >= 25 },
  { id: 'commits50', name: 'Historia con patas', text: 'Haz 50 commits', done: (s) => s.counters.commits >= 50 },
  { id: 'streak7', name: 'Perro de costumbres', text: 'Llega a 7 días de racha', done: (s) => s.streak.best >= 7 },
  { id: 'retired', name: 'Reloj de oro y hueso', text: 'Jubila a un perro con honores', done: (s) => s.prestige > 0 },
  { id: 'firstNap', name: 'Pausa activa', text: 'Duerme una siesta forzada', done: (s) => s.counters.naps >= 1 },
];
