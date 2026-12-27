<script setup lang="ts">
import { computed } from 'vue';
import { ACHIEVEMENTS } from '../../src/engine/achievements';
import { QUEST_XP, questProgress, questsFor } from '../../src/engine/quests';
import { currentStreak, REST_DAYS, streakKibble } from '../../src/engine/streak';
import type { Snapshot } from '../../src/shared/messages';
import Meter from './Meter.vue';

const props = defineProps<{ snapshot: Snapshot }>();
const state = computed(() => props.snapshot.state);
const quests = computed(() => questsFor(state.value.daily.date).map((quest) => ({
  ...quest, done: state.value.daily.quests.includes(quest.id), now: questProgress(state.value, quest),
})));
const achievements = computed(() => ACHIEVEMENTS.map((entry) => ({ ...entry, at: state.value.achievements[entry.id] })));
const earned = computed(() => achievements.value.filter(({ at }) => at !== undefined).length);
const streak = computed(() => currentStreak(state.value.streak, state.value.daily.date));
const today = computed(() => state.value.streak.last === state.value.daily.date);
const days = (count: number): string => (count === 1 ? '1 día' : `${count} días`);
const day = (at: number): string => new Date(at).toLocaleDateString('es');
</script>

<template>
  <section>
    <h2>Racha: {{ days(streak) }}</h2>
    <p>{{ today ? 'Hoy ya cuenta. Mañana' : 'Si programas hoy' }}: +{{ streakKibble(streak + 1) }} croquetas.</p>
    <p class="muted">Descansar hasta {{ REST_DAYS }} días seguidos no la rompe. Mejor racha: {{ days(state.streak.best) }}.</p>
  </section>
  <section>
    <h2>Misiones de hoy</h2>
    <p class="muted">Cada una da {{ QUEST_XP }} XP. Se renuevan a medianoche.</p>
    <ul class="quests">
      <li v-for="quest in quests" :key="quest.id" class="card">
        <strong>{{ quest.name }}</strong>
        <Meter :label="quest.text" kind="xp" :value="quest.done ? quest.goal : quest.now" :max="quest.goal" :text="quest.done ? 'Cumplida' : undefined" />
      </li>
    </ul>
  </section>
  <section>
    <h2>Logros ({{ earned }} de {{ achievements.length }})</h2>
    <ul>
      <li v-for="entry in achievements" :key="entry.id" class="achievement" :class="{ earned: entry.at !== undefined }">
        <span class="mark" aria-hidden="true">{{ entry.at === undefined ? '○' : '★' }}</span>
        <span><strong>{{ entry.name }}</strong><small>{{ entry.text }}{{ entry.at === undefined ? '' : ` · ${day(entry.at)}` }}</small></span>
      </li>
    </ul>
  </section>
</template>
