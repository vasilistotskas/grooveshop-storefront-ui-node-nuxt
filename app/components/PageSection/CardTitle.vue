<script lang="ts" setup>
/**
 * The words of a card's title. With somewhere to go they are the card's one
 * link, whose area is the whole card: it lies over all the card holds,
 * positioned or not (`UAlert` is), so the card is `relative isolate`. A
 * control in the card stands above it (`PageSection/CardElements`), beside the
 * link and never inside it. The focus line is drawn inside the card: a framed
 * grid and a phone's swipe row clip what is outside one. A class on it, such as
 * the card's corners for the focus line, is the link's.
 */
defineOptions({ inheritAttrs: false })

defineProps<{
  title: string
  /** The address, as `useLinkTo` gives it. */
  to?: string
}>()
</script>

<template>
  <NuxtLink
    v-if="to"
    v-bind="$attrs"
    :to="to"
    class="
      after:absolute after:inset-0 after:z-1
      focus-visible:outline-none
      focus-visible:after:outline-3 focus-visible:after:-outline-offset-4
    "
  >
    {{ title }}
  </NuxtLink>
  <template v-else>
    {{ title }}
  </template>
</template>
