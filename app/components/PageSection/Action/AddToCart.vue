<script lang="ts" setup>
/**
 * A section's button that adds a product to the cart: the store's one way to
 * do it (`useProductAddToCart`), so the stock, the toast or the drawer and the
 * analytics are those of every buy button. It draws nothing itself
 * (`PageSection/Button`).
 */
const props = defineProps<{
  action: ProductButtonAction
  /** The merchant's words, or none. */
  label?: string
}>()

defineSlots<{ default(props: ButtonActionDrawing): unknown }>()

const { t } = useStoreI18n('components/PageSection/Action/AddToCart')
const { productName, disabled, addToCart } = useProductAddToCart({
  t,
  product: computed(() => props.action.product),
  quantity: ref(1),
})

const text = computed(() => disabled.value ? t('unavailable') : props.label || t('label'))
</script>

<template>
  <!-- The section may not name the product, so the button's name does; it
       starts with the visible label (WCAG 2.5.3). -->
  <slot
    :label="text"
    :control="{
      'onClick': addToCart,
      'loadingAuto': true,
      disabled,
      'aria-label': `${text}: ${productName}`,
    }"
  />
</template>

<i18n lang="yaml">
el:
  label: Στο καλάθι
  unavailable: Μη διαθέσιμο
  toast:
    adding_title: Προσθήκη στο καλάθι…
    added_title: Προστέθηκε στο καλάθι
    added_many: Προστέθηκαν {count} προϊόντα στο καλάθι
    view: Προβολή
    failed_title: Δεν προστέθηκε στο καλάθι
    failed_description: Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο.
en:
  label: Add to cart
  unavailable: Unavailable
  toast:
    adding_title: Adding to cart…
    added_title: Added to cart
    added_many: '{count} items added to cart'
    view: View
    failed_title: Not added to your cart
    failed_description: Something went wrong. Try again in a moment.
</i18n>
