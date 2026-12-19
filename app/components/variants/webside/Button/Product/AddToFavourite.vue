<script lang="ts" setup>
import type { PropType } from 'vue'

import type { ButtonProps } from '#ui/types'

// One gate here covers every call site (product cards, detail page,
// favourites lists).
const favouritesEnabled = useStoreFeature('favourites')

const props = defineProps({
  productId: {
    type: Number as PropType<number>,
    required: true,
  },
  /** Names the heart, so a list of them tells its products apart. */
  productName: {
    type: String,
    required: true,
  },
  userId: {
    type: Number as PropType<number | null | undefined>,
    required: false,
    default: undefined,
  },
  /** The store's `getFavouriteIdByProductId`: none, the favourite's id, or that there is one (`FAVOURITE_ID_UNKNOWN`). */
  favouriteId: {
    type: [Number, String] as PropType<FavouriteId | null>,
    required: false,
    default: null,
  },
  size: {
    type: String as PropType<ButtonProps['size']>,
    default: 'md',
  },
})

// A guest's tap opens this design's sign-in (`signInOpen`); the favourite
// is added once they have signed in. That second root stops the caller's
// attributes falling through, so the button takes them itself, bound LAST:
// a later binding wins, and a caller's `variant` (the product page's
// `outline`) must beat the heart's own, as it did when they fell through.
// Listeners are merged, not replaced, so a caller's `@click` adds to ours.
defineOptions({ inheritAttrs: false })

const emit = defineEmits<{
  (e: 'favourite-delete'): void
}>()

const { t } = useStoreI18n('components/variants/webside/Button/Product/AddToFavourite')

// What the heart draws comes from the toggle, which holds it at the
// guest's until mount (the server's render); `props.favouriteId` is the
// store's state, for the click.
const { isLoading, drawnFavouriteId, toggle: toggleFavourite, signInOpen } = useProductFavouriteToggle({
  productId: () => props.productId,
  userId: () => props.userId,
  favouriteId: () => props.favouriteId,
  t,
  onDeleted: () => emit('favourite-delete'),
})

// A toggle button (WAI-ARIA): ONE name, the product's, whatever its state,
// and the state in `aria-pressed`. A name that changed with the state was
// announced twice ("remove from favourites, pressed"). The tooltip says
// what a click does.
const name = computed(() => t('name', { name: props.productName }))
const action = computed(() => (drawnFavouriteId.value ? t('remove') : t('add')))
</script>

<template>
  <UButton
    v-if="favouritesEnabled"
    :size="size"
    :icon="drawnFavouriteId ? 'i-heroicons-heart-solid' : 'i-heroicons-heart'"
    :color="drawnFavouriteId ? 'error' : 'neutral'"
    variant="subtle"
    :aria-label="name"
    :aria-pressed="drawnFavouriteId ? 'true' : 'false'"
    :title="action"
    :loading="isLoading"
    :disabled="isLoading"
    :ui="{
      base: `
        cursor-pointer
        hover:bg-transparent
      `,
    }"
    v-bind="$attrs"
    @click="toggleFavourite"
  />
  <LazyWebsideAccountLoginFormModal
    v-if="signInOpen"
    v-model="signInOpen"
  />
</template>

<i18n lang="yaml">
el:
  added: Προστέθηκε στα αγαπημένα
  removed: Αφαιρέθηκε από τα αγαπημένα
  add: Προσθήκη στα αγαπημένα
  remove: Αφαίρεση από τα αγαπημένα
  name: 'Αγαπημένο: {name}'
en:
  added: Added to your favourites
  removed: Removed from your favourites
  add: Add to favourites
  remove: Remove from favourites
  name: 'Favourite: {name}'
</i18n>
