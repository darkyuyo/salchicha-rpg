<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { FRAME_H, FRAME_W, type DogLook } from '../../src/shared/dog';
import { animate, reducedMotion } from './motion';
import { atlasReady, drawDog } from './sprites';

const props = withDefaults(defineProps<{ look: DogLook; scale?: number; still?: boolean }>(), { scale: 2, still: false });
const canvas = useTemplateRef('canvas');
let frame = 0;
let stop: (() => void) | undefined;

function draw(): void {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  drawDog(ctx, props.look, 'idle', Math.floor(frame / 3), 0, 1);
}
function restart(): void {
  stop?.();
  stop = undefined;
  if (!props.still && !reducedMotion.value && canvas.value) {
    stop = animate(canvas.value, () => {
      frame++;
      draw();
    });
  }
  draw();
}
watch(() => props.look, draw, { deep: true });
watch(reducedMotion, restart);
onMounted(async () => {
  await atlasReady;
  if (!canvas.value) return;
  canvas.value.style.width = `${FRAME_W * props.scale}px`;
  restart();
});
onBeforeUnmount(() => stop?.());
</script>

<template>
  <canvas ref="canvas" class="dog" :width="FRAME_W" :height="FRAME_H" aria-hidden="true" />
</template>
