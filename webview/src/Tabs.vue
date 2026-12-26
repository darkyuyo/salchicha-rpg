<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';

export interface Tab { id: string; label: string; badge?: boolean }
const props = defineProps<{ tabs: Tab[] }>();
const selected = defineModel<string>({ required: true });
const buttons = useTemplateRef<HTMLButtonElement[]>('buttons');

async function move(event: KeyboardEvent): Promise<void> {
  const last = props.tabs.length - 1;
  const at = props.tabs.findIndex(({ id }) => id === selected.value);
  const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  selected.value = props.tabs[next]!.id;
  await nextTick();
  buttons.value?.[next]?.focus();
}
</script>

<template>
  <div class="tabs" role="tablist" @keydown="move">
    <button
      v-for="tab in tabs" :id="`tab-${tab.id}`" :key="tab.id" ref="buttons" type="button" role="tab" aria-controls="tab-panel"
      :aria-selected="tab.id === selected" :tabindex="tab.id === selected ? 0 : -1" @click="selected = tab.id"
    >
      {{ tab.label }}<span v-if="tab.badge" class="badge" role="img" aria-label="hay algo por elegir" />
    </button>
  </div>
</template>
