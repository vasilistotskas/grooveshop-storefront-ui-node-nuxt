<script lang="ts" setup>
/**
 * What is wrong with one cart line, and what to do about it, over the line
 * wherever one is drawn: the cart page of every design and the drawer.
 * Nothing for a line the checkout takes.
 */
const props = defineProps<{ cartItem: CartItem }>()

const { t } = useStoreI18n('components/Cart/LineProblem')

const problem = computed(() => cartLineProblem(props.cartItem))
/** Fewer units may still be bought; the other two can only be removed. */
const short = computed(() => problem.value === 'short')
</script>

<template>
  <UAlert
    v-if="problem"
    :color="short ? 'warning' : 'error'"
    variant="soft"
    :icon="short ? 'i-lucide-triangle-alert' : 'i-lucide-circle-x'"
    :title="t(`${problem}.title`)"
    :description="t(`${problem}.description`, { available: cartItem.availableQuantity, requested: cartItem.quantity })"
  />
</template>

<i18n lang="yaml">
el:
  not_sold:
    title: Δεν πωλείται πια
    description: Αφαίρεσέ το για να ολοκληρώσεις την αγορά σου.
  sold_out:
    title: Εξαντλήθηκε
    description: Αφαίρεσέ το για να ολοκληρώσεις την αγορά σου.
  short:
    title: Δεν υπάρχουν τόσα τεμάχια
    description: "Διαθέσιμα: {available}. Στο καλάθι σου: {requested}."
en:
  not_sold:
    title: No longer sold
    description: Remove it to complete your purchase.
  sold_out:
    title: Sold out
    description: Remove it to complete your purchase.
  short:
    title: Not that many left
    description: "Available: {available}. In your cart: {requested}."
</i18n>
