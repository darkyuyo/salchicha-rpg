import type { Counters, GameState } from './types';

export const QUEST_XP = 50;
export const QUESTS_PER_DAY = 3;

export interface QuestDef {
  id: string;
  name: string;
  text: string;
  goal: number;
  /** Progress made today, from the counters of today and the experience earned. */
  progress: (today: Counters, xp: number) => number;
}

export const QUESTS: readonly QuestDef[] = [
  { id: 'saves', name: 'Enterrar huesos', text: 'Guarda cambios en 10 minutos distintos', goal: 10, progress: (c) => c.saves },
  { id: 'goblins', name: 'Plaga en la cocina', text: 'Derrota 5 goblins', goal: 5, progress: (c) => c.goblins },
  { id: 'slimes', name: 'Trapear el piso', text: 'Derrota 5 slimes', goal: 5, progress: (c) => c.slimes },
  { id: 'hunt', name: 'Ronda del barrio', text: 'Derrota 8 enemigos de cualquier tipo', goal: 8, progress: (c) => c.goblins + c.slimes },
  { id: 'critical', name: 'Golpe de hocico', text: 'Consigue un crítico', goal: 1, progress: (c) => c.criticals },
  { id: 'tests', name: 'Inspección sanitaria', text: 'Pasa los tests 2 veces', goal: 2, progress: (c) => c.tests },
  { id: 'commits', name: 'Dejar huella', text: 'Haz 2 commits', goal: 2, progress: (c) => c.commits },
  { id: 'xp', name: 'Paseo largo', text: 'Gana 200 XP', goal: 200, progress: (_, xp) => xp },
];

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

/** The date alone decides the quests, so every window agrees. */
export function questsFor(date: string): QuestDef[] {
  return [...QUESTS].map((quest) => ({ quest, order: hash(`${date}/${quest.id}`) })).sort((a, b) => a.order - b.order).slice(0, QUESTS_PER_DAY).map(({ quest }) => quest);
}

export function questProgress({ counters, daily }: Pick<GameState, 'counters' | 'daily'>, quest: QuestDef): number {
  const today = Object.fromEntries(Object.entries(counters).map(([key, value]) => [key, value - daily.start[key as keyof Counters]])) as unknown as Counters;
  return Math.min(quest.goal, Math.max(0, quest.progress(today, daily.xp)));
}
