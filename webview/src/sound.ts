import type { Effect } from '../../src/engine/types';

type Note = [frequency: number, start: number, length: number, wave?: OscillatorType, slideTo?: number];

/** Every sound is a short list of notes: there are no audio files. */
const SOUNDS: Partial<Record<Effect['type'], Note[]>> = {
  roll: [[900, 0, 0.03], [700, 0.12, 0.03], [820, 0.24, 0.03], [600, 0.4, 0.04]],
  attack: [[320, 0.25, 0.12, 'sawtooth', 90]],
  flee: [[300, 0, 0.18, 'triangle', 620]],
  hurt: [[220, 0, 0.18, 'square', 110]],
  heal: [[523, 0, 0.1, 'triangle'], [784, 0.1, 0.16, 'triangle']],
  xp: [[880, 0, 0.06, 'triangle']],
  levelUp: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]],
  loot: [[988, 0, 0.08, 'triangle'], [1319, 0.08, 0.25, 'triangle']],
  ability: [[260, 0, 0.35, 'sawtooth', 1040]],
  bossSpawn: [[110, 0, 0.5, 'sawtooth', 70], [104, 0.5, 0.6, 'sawtooth', 55]],
  bossHit: [[160, 0, 0.12, 'square', 60]],
  bossDown: [[392, 0, 0.12], [392, 0.14, 0.12], [523, 0.28, 0.12], [784, 0.42, 0.5]],
  quest: [[659, 0, 0.1, 'triangle'], [988, 0.12, 0.25, 'triangle']],
  achievement: [[784, 0, 0.1, 'triangle'], [1175, 0.12, 0.3, 'triangle']],
  kibble: [[1175, 0, 0.05, 'triangle'], [1568, 0.06, 0.1, 'triangle']],
  retire: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.2], [1319, 0.56, 0.5]],
  sleep: [[330, 0, 0.4, 'sine', 165]],
};

let audio: AudioContext | undefined;
// Browsers keep audio paused until the first interaction with the page.
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => void audio?.resume());

export function playSound(effect: Effect['type']): void {
  const notes = SOUNDS[effect];
  if (!notes) return;
  audio ??= new AudioContext();
  if (audio.state !== 'running') {
    void audio.resume();
    return;
  }
  for (const [frequency, start, length, wave = 'square', slideTo] of notes) {
    const from = audio.currentTime + start;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, from);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, from + length);
    volume.gain.setValueAtTime(0.05, from);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + length);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(from);
    oscillator.stop(from + length);
  }
}
