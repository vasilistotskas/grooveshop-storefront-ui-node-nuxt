<script lang="ts" setup>
/**
 * A section's button that saves a product to the shopper's favourites, or
 * takes it off them: the heart's own behaviour (`useProductFavouriteToggle`),
 * a guest's sign-in in the store's design included. It draws nothing itself
 * (`PageSection/Button`) but that sign-in.
 */
const props = defineProps<{
  action: ProductButtonAction
  /** The merchant's words, or none. */
  label?: string
}>()

defineSlots<{ default(props: ButtonActionDrawing): unknown }>()

const { t, locale } = useStoreI18n('components/PageSection/Action/AddToFavourites')
const { user } = useUserSession()
const { getFavouriteIdByProductId } = useUserStore()
const signIn = resolvePart('sign_in', useTenantStore().schemaName)

const { isLoading, drawnFavouriteId, toggle, signInOpen } = useProductFavouriteToggle({
  productId: () => props.action.product.id,
  userId: () => user.value?.id,
  favouriteId: () => getFavouriteIdByProductId(props.action.product.id),
  t,
  onDeleted: () => undefined,
})

const text = computed(() => props.label || t('label'))
const name = computed(() => extractTranslated(props.action.product, 'name', locale.value))
const pressed = computed(() => Boolean(drawnFavouriteId.value))
</script>

<template>
  <!-- A toggle (WAI-ARIA): one name whatever its state, the state in
       `aria-pressed` and, for the eye, in the heart. -->
  <slot
    :label="text"
    :control="{
      'onClick': toggle,
      'loading': isLoading,
      'disabled': isLoading,
      'icon': pressed ? 'i-heroicons-heart-solid' : 'i-heroicons-heart',
      'aria-label': `${text}: ${name}`,
      'aria-pressed': pressed ? 'true' : 'false',
    }"
  />
  <component
    :is="signIn.component"
    v-if="signInOpen"
    v-model="signInOpen"
  />
</template>

<i18n lang="yaml">
el:
  label: Στα αγαπημένα
  added: Προστέθηκε στα αγαπημένα
  removed: Αφαιρέθηκε από τα αγαπημένα
en:
  label: Add to favourites
  added: Added to your favourites
  removed: Removed from your favourites
</i18n>
