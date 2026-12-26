<script lang="ts" setup>
/**
 * The store's own sections over or under its header or its footer, on every
 * page: a region of their own, since they are neither the page's content nor
 * the header or footer, named for their place. Those under the footer end the
 * page, so they keep clear of the bars along the bottom of the screen where the
 * design's footer does (`footerDockClearance`).
 */
defineProps<{ sections: readonly BuilderSection[], place: `${AnchoredGroup}_${'above' | 'below'}` }>()

const { t } = useStoreI18n('components/Chrome/GroupSections')
const tenantStore = useTenantStore()
const mobileBottomNavEnabled = useStorePreference('mobileBottomNav')
const ownsClearance = computed(() => resolveDesign(tenantStore.schemaName) !== null)
</script>

<template>
  <section
    :aria-label="t(place)"
    :class="place === 'footer_below' && ownsClearance && footerDockClearance(mobileBottomNavEnabled)"
  >
    <PageSectionRenderer
      v-for="(section, position) in sections"
      :key="section.id"
      :section="section"
      :position="position"
      :placement="place === 'header_above' ? 'above-header' : 'below-content'"
    />
  </section>
</template>

<i18n lang="yaml">
el:
  header_above: Πάνω από την κεφαλίδα
  header_below: Κάτω από την κεφαλίδα
  footer_above: Πάνω από το υποσέλιδο
  footer_below: Κάτω από το υποσέλιδο
en:
  header_above: Above the header
  header_below: Below the header
  footer_above: Above the footer
  footer_below: Below the footer
</i18n>
