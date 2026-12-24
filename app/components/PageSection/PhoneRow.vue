<script lang="ts" setup>
/**
 * The frame of a list that runs as a row to swipe on a phone (`row`) and is
 * its own grid from `sm` up. The row reaches the viewport's edges, taking the
 * container's gutters back as its own padding (`--band-gutter` where a band's
 * are not `UContainer`'s), and the next item peeks in
 * (`PHONE_ROW_ITEM` on each). Its items may hold nothing focusable, so the row
 * itself takes the keyboard: a named, focusable region, as WCAG's
 * scrollable-region rule asks.
 *
 * `relative`: an overflow clips only the absolute boxes whose containing block
 * it is, and a card's screen-reader text would widen the page otherwise.
 */
defineProps<{
  row: boolean
  /** Names the region. */
  label?: string
}>()

const { t } = useStoreI18n('components/PageSection/PhoneRow')
</script>

<template>
  <div
    v-if="row"
    role="region"
    :aria-label="label || t('label')"
    tabindex="0"
    class="
      focus-visible:outline-2 focus-visible:-outline-offset-2
      focus-visible:outline-current
      max-sm:relative max-sm:-mx-(--band-gutter,1rem) max-sm:snap-x
      max-sm:snap-mandatory max-sm:scroll-px-(--band-gutter,1rem)
      max-sm:scrollbar-none max-sm:overflow-x-auto
      max-sm:px-(--band-gutter,1rem)
    "
  >
    <slot />
  </div>
  <slot v-else />
</template>

<i18n lang="yaml">
el:
  label: Λίστα
en:
  label: List
</i18n>
