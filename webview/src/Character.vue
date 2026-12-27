<script setup lang="ts">
import { computed } from 'vue';
import { ABILITY_LEVEL, CLASSES, STAT_NAMES, SUBCLASS_LEVEL, ULTIMATE_LEVEL } from '../../src/engine/classes';
import { findItem, RARITY_NAMES, SLOT_NAMES } from '../../src/engine/items';
import { describeMods } from '../../src/engine/mods';
import { statModifier, statsFor } from '../../src/engine/progression';
import { TALENTS } from '../../src/engine/talents';
import { GEAR_SLOTS, STAT_IDS, type ClassId } from '../../src/engine/types';
import type { Snapshot } from '../../src/shared/messages';
import DogPreview from './DogPreview.vue';
import { act } from './host';
import { dogLook } from './scene';
import Retirement from './Retirement.vue';
import SpriteIcon from './SpriteIcon.vue';

const props = defineProps<{ snapshot: Snapshot; classId: ClassId }>();
const def = computed(() => CLASSES[props.classId]);
const progress = computed(() => props.snapshot.state.classes[props.classId]!);
const stats = computed(() => {
  const values = statsFor(props.classId, progress.value.level);
  return STAT_IDS.map((id) => ({ id, name: STAT_NAMES[id], value: values[id], mod: statModifier(values[id]), main: id === def.value.mainStat }));
});
const subclass = computed(() => def.value.subclasses.find(({ id }) => id === progress.value.subclass));
const talents = computed(() => Object.entries(TALENTS).map(([key, options]) => {
  const level = Number(key);
  return { level, options, chosen: progress.value.talents[level], open: progress.value.level >= level };
}));
const slots = computed(() => GEAR_SLOTS.map((slot) => {
  const equipped = progress.value.equipment[slot];
  const owned = props.snapshot.state.inventory.map(findItem).filter((item) => item?.slot === slot).map((item) => item!);
  return { slot, equipped, owned };
}));
const look = computed(() => dogLook(props.snapshot));
</script>

<template>
  <div v-if="look" class="stage"><DogPreview :look="look" :scale="3" /></div>
  <p><strong>{{ def.name }}</strong>. {{ def.passive.text }}.</p>
  <Retirement :snapshot="snapshot" :class-id="classId" />

  <section>
    <h2>Stats</h2>
    <dl class="stats">
      <div v-for="stat in stats" :key="stat.id" :class="{ main: stat.main }">
        <dt>{{ stat.name }}</dt><dd>{{ stat.value }} ({{ stat.mod >= 0 ? '+' : '−' }}{{ Math.abs(stat.mod) }})</dd>
      </div>
    </dl>
  </section>

  <section>
    <h2>Habilidades</h2>
    <p><strong>{{ def.ability.name }}</strong> (nivel {{ ABILITY_LEVEL }})<small>{{ def.ability.text }}</small></p>
    <p><strong>{{ def.ultimate.name }}</strong> (nivel {{ ULTIMATE_LEVEL }})<small>{{ def.ultimate.text }}</small></p>
  </section>

  <section>
    <h2>Subclase</h2>
    <p v-if="subclass"><strong>{{ subclass.name }}</strong><small>{{ subclass.text }}</small></p>
    <p v-else-if="progress.level < SUBCLASS_LEVEL" class="muted">Se elige en el nivel {{ SUBCLASS_LEVEL }}.</p>
    <div v-else class="choices">
      <button v-for="option in def.subclasses" :key="option.id" type="button" class="secondary choice" @click="act({ type: 'CHOOSE_SUBCLASS', subclass: option.id })">
        <strong>{{ option.name }}</strong><span>{{ option.text }}</span>
      </button>
    </div>
  </section>

  <section>
    <h2>Equipo</h2>
    <div v-for="{ slot, equipped, owned } in slots" :key="slot" class="slot">
      <h3>{{ SLOT_NAMES[slot] }}</h3>
      <p v-if="owned.length === 0" class="muted">Sin objetos todavía.</p>
      <ul v-else>
        <li v-for="item in owned" :key="item.id">
          <button
            type="button" class="secondary item" :class="item.rarity" :aria-pressed="item.id === equipped"
            @click="act(item.id === equipped ? { type: 'UNEQUIP', slot } : { type: 'EQUIP', itemId: item.id })"
          >
            <SpriteIcon :sprite="`item.${item.id}`" />
            <span class="item-text"><strong>{{ item.name }}</strong><small>{{ RARITY_NAMES[item.rarity] }}{{ item.id === equipped ? ' · equipado' : '' }}</small><small>{{ describeMods(item.mods) }}</small><small><em>{{ item.text }}</em></small></span>
          </button>
        </li>
      </ul>
    </div>
  </section>

  <section>
    <h2>Talentos</h2>
    <div v-for="{ level, options, chosen, open } in talents" :key="level" class="talent">
      <h3>Nivel {{ level }}</h3>
      <div class="choices" role="group" :aria-label="`Talento de nivel ${level}`">
        <button
          v-for="(option, i) in options" :key="option.name" type="button" class="secondary choice"
          :aria-pressed="chosen === i" :disabled="!open || (chosen !== undefined && chosen !== i)"
          @click="chosen === undefined && act({ type: 'CHOOSE_TALENT', level, option: i as 0 | 1 })"
        >
          <strong>{{ option.name }}</strong><span>{{ option.text }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
