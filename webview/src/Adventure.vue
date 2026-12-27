<script setup lang="ts">
import { computed } from 'vue';
import { CLASSES } from '../../src/engine/classes';
import { BOSS_NAMES } from '../../src/engine/flavor';
import { MAX_LEVEL, maxHp, xpForNextLevel } from '../../src/engine/progression';
import type { ClassId } from '../../src/engine/types';
import type { HostMessage } from '../../src/shared/messages';
import Abilities from './Abilities.vue';
import Meter from './Meter.vue';
import SceneView from './SceneView.vue';

const props = defineProps<{ message: HostMessage; classId: ClassId }>();
const emit = defineEmits<{ dogs: [] }>();
const state = computed(() => props.message.snapshot.state);
const progress = computed(() => state.value.classes[props.classId]!);
const top = computed(() => progress.value.level >= MAX_LEVEL);
const bossName = computed(() => (state.value.boss ? BOSS_NAMES[state.value.boss.kind].replace(/^(la|el) /, '') : ''));
const log = computed(() => [...state.value.log].reverse());
</script>

<template>
  <SceneView :message="message" />
  <Meter v-if="state.boss" :label="bossName" kind="boss" :value="state.boss.hp" :max="state.boss.maxHp" />
  <header class="hero">
    <h1>{{ state.dog?.name }}</h1>
    <span class="level">{{ CLASSES[classId].name }}, nivel {{ progress.level }}<template v-if="state.prestige > 0"> · <span :aria-label="`Jubilaciones: ${state.prestige}`" role="img">★{{ state.prestige }}</span></template></span>
  </header>
  <Meter label="Vida" kind="hp" :value="progress.hp" :max="maxHp(classId, progress)" />
  <Meter label="XP" kind="xp" :value="top ? 1 : progress.xp" :max="top ? 1 : xpForNextLevel(progress.level)" :text="top ? 'Ya puede jubilarse' : undefined" />
  <Abilities :snapshot="message.snapshot" :class-id="classId" />
  <p v-if="state.sleepUntil !== null" class="notice">Durmiendo. Mientras tanto gana la mitad de XP.</p>
  <button type="button" class="secondary" @click="emit('dogs')">Perros ({{ state.kennel.length + 1 }})</button>
  <section>
    <h2 id="log-title">Registro</h2>
    <ol class="log" role="log" aria-labelledby="log-title" tabindex="0">
      <li v-for="entry in log" :key="entry.id">{{ entry.text }}</li>
    </ol>
  </section>
</template>
