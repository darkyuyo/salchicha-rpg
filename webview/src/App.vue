<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { SUBCLASS_LEVEL } from '../../src/engine/classes';
import { TALENTS } from '../../src/engine/talents';
import type { HostMessage } from '../../src/shared/messages';
import Adventure from './Adventure.vue';
import Character from './Character.vue';
import Creator from './Creator.vue';
import { connect } from './host';
import Kennel from './Kennel.vue';
import Quests from './Quests.vue';
import Shop from './Shop.vue';
import Tabs from './Tabs.vue';

const message = shallowRef<HostMessage | null>(null);
const tab = ref('adventure');
const choosingDog = ref(false);
connect((next) => (message.value = next));

const classId = computed(() => message.value?.snapshot.state.activeClass ?? null);
// Without dogs the panel starts over, and the new one goes straight to the adventure.
watch(classId, (id) => {
  if (id) return;
  choosingDog.value = false;
  tab.value = 'adventure';
});
const pendingChoice = computed(() => {
  const progress = classId.value && message.value?.snapshot.state.classes[classId.value];
  if (!progress) return false;
  const talent = Object.keys(TALENTS).map(Number).some((level) => level <= progress.level && progress.talents[level] === undefined);
  return talent || (progress.level >= SUBCLASS_LEVEL && progress.subclass === null);
});
const tabs = computed(() => [{ id: 'adventure', label: 'Aventura' }, { id: 'character', label: 'Personaje', badge: pendingChoice.value }, { id: 'quests', label: 'Misiones' }, { id: 'shop', label: 'Tienda' }]);
</script>

<template>
  <main v-if="message">
    <p v-if="!message.snapshot.owner" class="notice">Tu perro está jugando en otra ventana. Aquí solo miras.</p>
    <Creator v-if="!classId" />
    <Kennel v-else-if="choosingDog" :snapshot="message.snapshot" @close="choosingDog = false" />
    <template v-else>
      <Tabs v-model="tab" :tabs="tabs" />
      <div id="tab-panel" class="panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <Adventure v-if="tab === 'adventure'" :message="message" :class-id="classId" @dogs="choosingDog = true" />
        <Character v-else-if="tab === 'character'" :snapshot="message.snapshot" :class-id="classId" />
        <Quests v-else-if="tab === 'quests'" :snapshot="message.snapshot" />
        <Shop v-else :snapshot="message.snapshot" />
      </div>
    </template>
  </main>
</template>
