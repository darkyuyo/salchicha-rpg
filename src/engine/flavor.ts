import type { BossKind, EnemyKind, RollQuality } from './types';

/** Texts never include anything taken from the user's code. */
export const ENEMY_NAMES: Record<EnemyKind, readonly string[]> = {
  slime: ['un slime de Variable Sin Usar', 'un slime pegajoso', 'un slime de Import Olvidado', 'un slime quejumbroso', 'un slime con opiniones de estilo'],
  goblin: ['un goblin del Punto y Coma', 'un goblin de Tipos', 'un goblin de Paréntesis Huérfano', 'un goblin con casco prestado', 'un goblin de Undefined'],
};

export const BOSS_NAMES: Record<BossKind, string> = { hydra: 'la Hidra de Dependencias', dragon: 'el Dragón Legacy', lich: 'el Liche del Null' };
export const BOSS_ARRIVES: Record<BossKind, string> = {
  hydra: 'Por cada paquete que actualizas le salen dos cabezas.',
  dragon: 'Nadie sabe quién lo escribió. Nadie se atreve a borrarlo.',
  lich: 'Busca tu alma y encuentra undefined.',
};

export const ROLL_LINES: Record<RollQuality, readonly string[]> = {
  fumble: ['Se pisa las orejas y cae rodando.', 'Tropieza con su propia oreja izquierda.', 'Las patas delanteras y traseras no se pusieron de acuerdo.'],
  normal: ['Cumplió. Pide galleta igual.', 'Nada elegante, pero sirve.', 'El bug cae más por lástima que por fuerza.'],
  good: ['¡Golpe digno de sofá prohibido!', 'Hasta el gato aplaudió.', 'Impecable, de hocico a cola.'],
  critical: ['¡CRÍTICO! Los bardos ladrarán esta hazaña.', '¡CRÍTICO! La cola alcanza velocidad de despegue.', '¡CRÍTICO! Quedó en modo leyenda.'],
};

export const FLEE_LINES = ['huyó entre los matorrales. Sin XP.', 'se escapó por la gatera. Sin XP.', 'fingió ser un comentario y se fue. Sin XP.'];
export const REPEAT_LINES = ['ya era cliente frecuente. Sin XP por ahora.', 'olía a conocido. Sin XP por ahora.'];
export const DODGE_LINES = ['pasa por debajo del golpe. Ventajas de medir 20 cm', 'se agacha. Nadie nota la diferencia', 'esquiva el golpe y lo convierte en estiramiento'];
export const TEST_LINES = ['Todos los tests en verde. Mueve la cola a 60 Hz.', 'Los tests pasan. El perro sospecha, pero celebra.', 'Suite aprobada. Exige un premio por aserción.'];
export const COMMIT_LINES = ['Entierra un commit en el jardín de la historia.', 'Commit firmado con la pata. Es legible.', 'Commit nuevo. Olió el diff y lo aprobó.'];
export const HURT_LINES = ['Mordisco en la cola', 'Pellizco en la oreja', 'Pisotón en una patita'];
