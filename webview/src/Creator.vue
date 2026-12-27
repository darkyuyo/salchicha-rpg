<script setup lang="ts">
import { computed, ref } from 'vue';
import { CLASSES } from '../../src/engine/classes';
import { cleanName, NAME_MAX } from '../../src/engine/save';
import { CLASS_IDS, COATS, type ClassId, type Coat } from '../../src/engine/types';
import DogPreview from './DogPreview.vue';
import { act } from './host';

const props = defineProps<{ adding?: boolean }>();
const emit = defineEmits<{ cancel: [] }>();
const COAT_NAMES: Record<Coat, string> = { brown: 'Café', blackTan: 'Negro con fuego', cream: 'Crema' };
const name = ref('');
const coat = ref<Coat>('brown');
const classId = ref<ClassId>('warrior');
const ready = computed(() => cleanName(name.value).length > 0);

function create(): void {
  if (ready.value) act({ type: props.adding ? 'ADD_DOG' : 'CREATE_DOG', name: cleanName(name.value), coat: coat.value, classId: classId.value });
}
</script>

<template>
  <form class="creator" @submit.prevent="create">
    <h1>{{ adding ? 'Adopta otra salchicha' : 'Crea tu salchicha' }}</h1>
    <div class="stage"><DogPreview :look="{ coat, classId, extra: 0 }" :scale="3" /></div>
    <label class="field">
      <span>Nombre</span>
      <input v-model="name" type="text" :maxlength="NAME_MAX" placeholder="Sir Ladra-a-Lot" autocomplete="off" required>
    </label>
    <fieldset>
      <legend>Pelaje</legend>
      <label v-for="option in COATS" :key="option" class="option">
        <input v-model="coat" type="radio" name="coat" :value="option"> {{ COAT_NAMES[option] }}
      </label>
    </fieldset>
    <fieldset>
      <legend>Clase</legend>
      <label v-for="id in CLASS_IDS" :key="id" class="option card">
        <input v-model="classId" type="radio" name="class" :value="id">
        <span><strong>{{ CLASSES[id].name }}</strong><small>{{ CLASSES[id].tagline }}</small><small>{{ CLASSES[id].passive.text }}</small></span>
      </label>
    </fieldset>
    <button type="submit" :disabled="!ready">Salir de aventura</button>
    <button v-if="adding" type="button" class="secondary" @click="emit('cancel')">Cancelar</button>
  </form>
</template>
