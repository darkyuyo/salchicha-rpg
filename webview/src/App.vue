<script setup lang="ts">
import { shallowRef } from 'vue';
import type { HostMessage } from '../../src/shared/messages';
import Adventure from './Adventure.vue';
import Creator from './Creator.vue';
import { connect } from './host';

const message = shallowRef<HostMessage | null>(null);
connect((next) => (message.value = next));
</script>

<template>
  <main v-if="message">
    <p v-if="!message.snapshot.owner" class="notice">Tu perro está jugando en otra ventana. Aquí solo miras.</p>
    <Creator v-if="!message.snapshot.state.activeClass" />
    <Adventure v-else :message="message" :class-id="message.snapshot.state.activeClass" />
  </main>
</template>
