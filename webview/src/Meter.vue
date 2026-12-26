<script setup lang="ts">
defineProps<{ label: string; kind: 'hp' | 'xp' | 'boss'; value: number; max: number; text?: string | undefined }>();
</script>

<template>
  <div class="meter" :class="kind">
    <div class="meter-text"><span>{{ label }}</span><span>{{ text ?? `${value} / ${max}` }}</span></div>
    <div class="track" role="progressbar" :aria-label="label" aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="value">
      <div class="fill" :style="{ width: `${Math.min(100, (value / max) * 100)}%` }" />
    </div>
  </div>
</template>
