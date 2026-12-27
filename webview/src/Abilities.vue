<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { abilityBlock } from '../../src/engine/abilities';
import { CLASSES } from '../../src/engine/classes';
import type { AbilitySlot, ClassId } from '../../src/engine/types';
import type { Snapshot } from '../../src/shared/messages';
import { act } from './host';

const props = defineProps<{ snapshot: Snapshot; classId: ClassId }>();
const now = ref(Date.now());
const timer = window.setInterval(() => (now.value = Date.now()), 1000);
onBeforeUnmount(() => window.clearInterval(timer));

const buttons = computed(() => (['ability', 'ultimate'] as AbilitySlot[]).map((slot) => {
  const { state, enemyTotal, owner } = props.snapshot;
  const scene = { now: now.value, asleep: state.sleepUntil !== null, hasTarget: state.boss !== null || enemyTotal > 0 };
  const block = owner ? abilityBlock(props.classId, state.classes[props.classId]!, slot, scene) : 'En otra ventana';
  return { slot, block, ...CLASSES[props.classId][slot] };
}));

const BUFF_NAMES = { warCry: 'Ladrido de Guerra', imp: 'Diablillo', vanish: 'Desaparecido', feast: 'Festín' } as const;
const buffs = computed(() => {
  const { buffs: active } = props.snapshot.state;
  const timed = (Object.keys(BUFF_NAMES) as (keyof typeof BUFF_NAMES)[])
    .filter((key) => active[key] > now.value)
    .map((key) => {
      const left = active[key] - now.value;
      return `${BUFF_NAMES[key]}: ${left > 60_000 ? `${Math.ceil(left / 60_000)} min` : `${Math.ceil(left / 1000)} s`}`;
    });
  return active.sureCrit > 0 || active.luckyBone > 0 ? [...timed, 'Próxima tirada: crítico'] : timed;
});
// The button stays focusable while blocked, so its reason can be read.
const use = (slot: AbilitySlot, block: string | null): void => {
  if (!block) act({ type: 'USE_ABILITY', slot });
};
</script>

<template>
  <section class="abilities" aria-label="Habilidades">
    <button v-for="{ slot, name, text, block } in buttons" :key="slot" type="button" class="ability" :aria-disabled="block !== null" :title="text" @click="use(slot, block)">
      <strong>{{ name }}</strong><span>{{ block ?? 'Lista' }}</span>
    </button>
  </section>
  <p v-if="buffs.length > 0" class="buffs">{{ buffs.join(' · ') }}</p>
</template>
