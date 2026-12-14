<script lang="ts" setup>
/**
 * The footer's entry to the withdrawal function (Directive 2011/83/EU art.
 * 11a): every design's footer draws it, on every page and every width,
 * whatever the store's menus hold, with the locked label. A design dresses
 * it through `class`.
 */
const localePath = useLocalePath()
</script>

<template>
  <ULink :to="localePath('withdrawal')">
    {{ $t('withdrawal.entry') }}
  </ULink>
</template>
