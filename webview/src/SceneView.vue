<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { CLASSES } from '../../src/engine/classes';
import { BOSS_NAMES } from '../../src/engine/flavor';
import type { HostMessage } from '../../src/shared/messages';
import { animate, reducedMotion } from './motion';
import { Scene, SCENE_H } from './scene';
import { playSound } from './sound';
import { atlasReady, fitCanvas } from './sprites';

const props = defineProps<{ message: HostMessage }>();
const box = useTemplateRef('box');
const canvas = useTemplateRef('canvas');
const scene = new Scene();
scene.onEffect = (type) => {
  if (props.message.snapshot.sounds) playSound(type);
};
const animated = computed(() => props.message.snapshot.animations && !reducedMotion.value);
const MIN_WIDTH = 112;
let stop: (() => void) | undefined;
let clearTimer: number | undefined;
let resizer: ResizeObserver | undefined;

const label = computed(() => {
  const { state, enemyTotal } = props.message.snapshot;
  const who = `${state.dog?.name ?? 'Tu perro'}, ${state.activeClass ? CLASSES[state.activeClass].name : ''}`;
  if (state.sleepUntil !== null) return `${who}, durmiendo`;
  if (state.boss) return `${who}, frente a ${BOSS_NAMES[state.boss.kind]}`;
  return enemyTotal === 0 ? `${who}, sin enemigos a la vista` : `${who}, frente a ${enemyTotal} ${enemyTotal === 1 ? 'enemigo' : 'enemigos'}`;
});

function draw(): void {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  scene.draw(ctx);
}

function restart(): void {
  stop?.();
  stop = undefined;
  if (animated.value && canvas.value) {
    stop = animate(canvas.value, () => {
      scene.step();
      draw();
    });
  }
  draw();
}

watch(() => props.message, ({ snapshot, effects }) => {
  scene.update(snapshot, effects, animated.value);
  if (animated.value) return;
  draw();
  if (effects.length === 0) return;
  window.clearTimeout(clearTimer);
  clearTimer = window.setTimeout(() => {
    scene.clearStill();
    draw();
  }, 3000);
});
watch(animated, restart);

onMounted(async () => {
  await atlasReady;
  if (!box.value) return;
  resizer = new ResizeObserver(() => {
    if (!box.value || !canvas.value) return;
    scene.width = fitCanvas(canvas.value, box.value.clientWidth, MIN_WIDTH, SCENE_H);
    if (!scene.busy) scene.update(props.message.snapshot, [], animated.value);
    draw();
  });
  resizer.observe(box.value);
  restart();
});
onBeforeUnmount(() => {
  stop?.();
  resizer?.disconnect();
  window.clearTimeout(clearTimer);
});
</script>

<template>
  <div ref="box" class="scene"><canvas ref="canvas" role="img" :aria-label="label" /></div>
</template>
