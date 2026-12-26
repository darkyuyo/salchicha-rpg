<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue';
import { atlasReady, drawSprite, spriteSize } from './sprites';

const props = defineProps<{ sprite: string; muted?: boolean }>();
const SIZE = 20;
const canvas = useTemplateRef('canvas');
function draw(): void {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;
  const { w, h } = spriteSize(props.sprite);
  ctx.clearRect(0, 0, SIZE, SIZE);
  drawSprite(ctx, props.sprite, Math.floor((SIZE - w) / 2), Math.floor((SIZE - h) / 2));
}
watch(() => props.sprite, draw);
onMounted(async () => {
  await atlasReady;
  draw();
});
</script>

<template>
  <canvas ref="canvas" class="icon" :class="{ muted }" :width="SIZE" :height="SIZE" aria-hidden="true" />
</template>
