<script setup lang="ts">
import { computed } from 'vue';
import { MAX_LEVEL, MAX_PRESTIGE_BONUS, PRESTIGE_XP, prestigeXp } from '../../src/engine/progression';
import { COATS, type ClassId, type Coat } from '../../src/engine/types';
import type { Snapshot } from '../../src/shared/messages';
import { COAT_NAMES } from './coats';
import { act } from './host';

const props = defineProps<{ snapshot: Snapshot; classId: ClassId }>();
const state = computed(() => props.snapshot.state);
const ready = computed(() => state.value.classes[props.classId]!.level >= MAX_LEVEL);
const percent = (share: number): string => `+${Math.round(share * 100)} % de XP`;
const changeCoat = (event: Event): void => act({ type: 'CHANGE_COAT', coat: (event.target as HTMLSelectElement).value as Coat });
</script>

<template>
  <section class="retirement">
    <h2>Jubilación</h2>
    <p v-if="state.prestige > 0"><strong>{{ state.prestige === 1 ? '1 jubilación' : `${state.prestige} jubilaciones` }}</strong>. {{ percent(prestigeXp(state.prestige)) }} para siempre.</p>
    <p class="muted">Al nivel {{ MAX_LEVEL }}, el perro puede volver al nivel 1 con la misma clase y ganar {{ percent(PRESTIGE_XP) }} permanente (cuentan hasta {{ MAX_PRESTIGE_BONUS }} jubilaciones). La primera da el pelaje dorado.</p>
    <button v-if="ready" type="button" @click="act({ type: 'RETIRE' })">Jubilar a {{ state.dog?.name }}</button>
    <label v-if="state.prestige > 0" class="field">
      <span>Pelaje</span>
      <select :value="state.dog?.coat" @change="changeCoat">
        <option v-for="coat in COATS" :key="coat" :value="coat">{{ COAT_NAMES[coat] }}</option>
      </select>
    </label>
  </section>
</template>
