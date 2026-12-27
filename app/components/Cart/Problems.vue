<script lang="ts" setup>
/**
 * What keeps the cart from the checkout, over its lines in every design: the
 * products by name, under what is wrong with them. A long cart has the line
 * itself far below. Drawn while there is something to say
 * (`cartStore.hasProblems`).
 */
const { t, locale } = useStoreI18n('components/Cart/Problems')
const { problemLines } = storeToRefs(useCartStore())

const groups = computed(() => CART_LINE_PROBLEMS.flatMap((kind) => {
  const names = problemLines.value
    .filter(({ problem }) => problem === kind)
    .map(({ item }) => extractTranslated(item.product, 'name', locale.value))
  return names.length ? [{ kind, text: t(kind, { names: names.join(', ') }, names.length) }] : []
}))
</script>

<template>
  <UAlert
    color="warning"
    variant="soft"
    icon="i-lucide-triangle-alert"
    :title="t('title')"
  >
    <template #description>
      <ul class="flex flex-col gap-1">
        <li
          v-for="{ kind, text } in groups"
          :key="kind"
          class="wrap-anywhere"
        >
          {{ text }}
        </li>
      </ul>
    </template>
  </UAlert>
</template>

<i18n lang="yaml">
el:
  title: Κάτι στο καλάθι χρειάζεται αλλαγή
  not_sold: "Δεν πωλείται πια: {names} | Δεν πωλούνται πια: {names}"
  none_available: "Δεν είναι διαθέσιμο αυτή τη στιγμή: {names} | Δεν είναι διαθέσιμα αυτή τη στιγμή: {names}"
  short: "Δεν υπάρχουν τόσα τεμάχια: {names}"
en:
  title: Something in your cart needs a change
  not_sold: "No longer sold: {names}"
  none_available: "Not available right now: {names}"
  short: "Not that many left: {names}"
</i18n>
