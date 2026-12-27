<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { RARITY_NAMES, SLOT_NAMES } from '../../src/engine/items';
import { describeMods } from '../../src/engine/mods';
import { BOSS_KIBBLE, buyBlock, ITEM_PRICES, offerFor, PRODUCT_IDS, PRODUCTS } from '../../src/engine/shop';
import type { Snapshot } from '../../src/shared/messages';
import { act } from './host';
import SpriteIcon from './SpriteIcon.vue';

const props = defineProps<{ snapshot: Snapshot }>();
const now = ref(Date.now());
const timer = window.setInterval(() => (now.value = Date.now()), 1000);
onBeforeUnmount(() => window.clearInterval(timer));

const block = (id: string): string | null => (props.snapshot.owner ? buyBlock(props.snapshot.state, id, now.value) : 'En otra ventana');
const products = computed(() => PRODUCT_IDS.map((id) => ({ id, ...PRODUCTS[id], block: block(id) })));
const offer = computed(() => offerFor(props.snapshot.state).map((item) => ({ ...item, price: ITEM_PRICES[item.rarity], block: block(item.id) })));
// The button stays focusable while blocked, so its reason can be read.
const buy = (id: string, reason: string | null): void => {
  if (!reason) act({ type: 'BUY', id });
};
</script>

<template>
  <section>
    <p class="purse"><SpriteIcon sprite="kibble" /><strong role="status">{{ snapshot.state.kibble }} croquetas</strong></p>
    <p class="muted">Se ganan con los objetos repetidos, la racha de días y los jefes ({{ BOSS_KIBBLE }} cada uno). Son de todos tus perros.</p>
  </section>
  <section>
    <h2>Provisiones</h2>
    <ul>
      <li v-for="item in products" :key="item.id">
        <button type="button" class="ability product" :aria-disabled="item.block !== null" @click="buy(item.id, item.block)">
          <strong>{{ item.name }}</strong><span>{{ item.text }}</span><span class="price">{{ item.price }} croquetas<template v-if="item.block"> · {{ item.block }}</template></span>
        </button>
      </li>
    </ul>
  </section>
  <section>
    <h2>Oferta de hoy</h2>
    <p v-if="offer.length === 0" class="muted">Ya tienes todos los objetos. El tendero te pide un autógrafo.</p>
    <ul v-else>
      <li v-for="item in offer" :key="item.id">
        <button type="button" class="ability product item" :class="item.rarity" :aria-disabled="item.block !== null" @click="buy(item.id, item.block)">
          <SpriteIcon :sprite="`item.${item.id}`" />
          <span class="item-text"><strong>{{ item.name }}</strong><small>{{ SLOT_NAMES[item.slot] }} · {{ RARITY_NAMES[item.rarity] }}</small><small>{{ describeMods(item.mods) }}</small><small class="price">{{ item.price }} croquetas<template v-if="item.block"> · {{ item.block }}</template></small></span>
        </button>
      </li>
    </ul>
  </section>
</template>
