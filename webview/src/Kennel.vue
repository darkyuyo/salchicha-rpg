<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import { CLASSES } from '../../src/engine/classes';
import { MAX_DOGS } from '../../src/engine/state';
import type { Snapshot } from '../../src/shared/messages';
import Creator from './Creator.vue';
import DogPreview from './DogPreview.vue';
import { act } from './host';
import { lookOf } from './scene';

const props = defineProps<{ snapshot: Snapshot }>();
const emit = defineEmits<{ close: [] }>();
const title = useTemplateRef('title');
const adding = ref(false);

const dogs = computed(() => {
  const { state } = props.snapshot;
  return [{ ...state, id: state.dogId }, ...state.kennel].map((entry) => ({
    id: entry.id,
    name: entry.dog?.name ?? '',
    look: lookOf(entry)!,
    active: entry.id === state.dogId,
    text: entry.activeClass ? `${CLASSES[entry.activeClass].name}, nivel ${entry.classes[entry.activeClass]?.level ?? 1}` : '',
  })).sort((a, b) => a.id - b.id);
});
// The host decides: the list closes only when another dog is really playing.
watch(() => props.snapshot.state.dogId, () => emit('close'));
onMounted(() => title.value?.focus());
</script>

<template>
  <Creator v-if="adding" adding @cancel="adding = false" />
  <section v-else class="kennel">
    <div class="hero">
      <h1 ref="title" tabindex="-1">Tus perros</h1>
      <button type="button" class="secondary" @click="emit('close')">Volver</button>
    </div>
    <p class="muted">Cada perro tiene su clase, nivel y objetos. El tope diario, las misiones, los logros, las croquetas y la racha son de todos.</p>
    <ul>
      <li v-for="dog in dogs" :key="dog.id" class="card">
        <DogPreview :look="dog.look" :scale="2" still />
        <strong>{{ dog.name }}</strong>
        <small>{{ dog.text }}</small>
        <p v-if="dog.active" class="muted">Jugando ahora</p>
        <div class="choices">
          <button v-if="!dog.active" type="button" :aria-label="`Jugar con ${dog.name}`" @click="act({ type: 'SWITCH_DOG', id: dog.id })">Jugar</button>
          <button type="button" class="secondary" :aria-label="`Eliminar a ${dog.name}`" @click="act({ type: 'REMOVE_DOG', id: dog.id })">Eliminar</button>
        </div>
      </li>
    </ul>
    <button v-if="dogs.length < MAX_DOGS" type="button" @click="adding = true">Adoptar otro perro</button>
    <p v-else class="muted">No caben más de {{ MAX_DOGS }} perros en la casa.</p>
  </section>
</template>
