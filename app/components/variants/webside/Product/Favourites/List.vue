<script lang="ts" setup>
import type { PropType } from 'vue'

const props = defineProps({
  displayTotal: {
    type: Boolean,
    required: false,
    default: true,
  },
  favourites: {
    type: Array as PropType<ProductFavourite[] | null>,
    required: true,
  },
  favouritesTotal: {
    type: Number,
    required: false,
    default: 0,
  },
  /** How many favourites earlier pages hold. */
  offset: {
    type: Number,
    required: true,
  },
})

const emit = defineEmits([
  'refresh-favourites',
])

const { t } = useStoreI18n('components/variants/webside/Product/Favourites/List')

useItemListTracking(() => 'favourites', () => 'Favourites', () => props.favourites?.map(row => row.product) ?? [], () => props.offset)
</script>

<template>
  <div
    class="grid w-full items-start gap-4"
  >
    <div
      v-if="displayTotal"
      class="flex items-center justify-center gap-1"
    >
      <span class="text-sm font-semibold">
        {{ t('total.count', favouritesTotal) }}
      </span>
    </div>
    <ul
      ref="listElement"
      class="
        grid grid-cols-2 gap-4
        md:grid-cols-3
        xl:grid-cols-4
      "
    >
      <template
        v-for="favourite in favourites"
        :key="favourite.id"
      >
        <LazyWebsideAccountAreaProductCard
          :img-height="150"
          :img-width="260"
          :product="favourite.product"
          :show-add-to-cart-button="false"
          @favourite-delete="() => emit('refresh-favourites')"
        />
      </template>
    </ul>
  </div>
</template>

<i18n lang="yaml">
el:
  total:
    count: Κανένα Αγαπημένο | 1 Αγαπημένο | {count} Αγαπημένα
en:
  total:
    count: No favourites | 1 favourite | {count} favourites
</i18n>
