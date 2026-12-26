<script lang="ts" setup>
/**
 * The store's own sections over or under its footer, on every page: a region
 * of their own, since they are neither the page's content nor the footer. The
 * `last` ones end the page, so they keep clear of the bars along the bottom of
 * the screen where the design's footer does (`footerDockClearance`).
 */
defineProps<{ sections: readonly BuilderSection[], last?: boolean }>()

const { t } = useStoreI18n('components/Chrome/FooterSections')
const tenantStore = useTenantStore()
const mobileBottomNavEnabled = useStorePreference('mobileBottomNav')
const ownsClearance = computed(() => resolveDesign(tenantStore.schemaName) !== null)
</script>

<template>
  <section
    :aria-label="t(last ? 'below' : 'above')"
    :class="last && ownsClearance && footerDockClearance(mobileBottomNavEnabled)"
  >
    <PageSectionRenderer
      v-for="(section, position) in sections"
      :key="section.id"
      :section="section"
      :position="position"
      placement="below-content"
    />
  </section>
</template>

<i18n lang="yaml">
el:
  above: Πάνω από το υποσέλιδο
  below: Κάτω από το υποσέλιδο
en:
  above: Above the footer
  below: Below the footer
</i18n>
