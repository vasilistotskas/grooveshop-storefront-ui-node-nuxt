<script lang="ts" setup>
/** The trail of webside's search page, in the words the store gave it: in the band of its field (`Storefront/Search`), or in a section that holds it. */
const { t } = useStoreI18n('components/variants/webside/Storefront/SearchTrail')

const items = computed(() => [{ label: t('home'), to: '/' }, { label: t('search') }])
</script>

<template>
  <UBreadcrumb :items="items" />
</template>

<i18n lang="yaml">
el:
  home: Αρχική
  search: Αναζήτηση
en:
  home: Home
  search: Search
</i18n>
