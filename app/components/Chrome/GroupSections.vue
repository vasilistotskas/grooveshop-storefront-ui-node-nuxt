<script lang="ts" setup>
/**
 * The store's own sections over or under its header or its footer, on every
 * page: a region of their own, since they are neither the page's content nor
 * the header or footer. The `last` ones end the page, so they keep clear of the bars along the bottom of
 * the screen where the design's footer does (`footerDockClearance`).
 */
defineProps<{ sections: readonly BuilderSection[], last?: boolean }>()

const { t } = useStoreI18n('components/Chrome/GroupSections')
const tenantStore = useTenantStore()
const mobileBottomNavEnabled = useStorePreference('mobileBottomNav')
const ownsClearance = computed(() => resolveDesign(tenantStore.schemaName) !== null)
</script>

<template>
  <section
    :aria-label="t('label')"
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
  label: Περισσότερα από το κατάστημα
en:
  label: More from the store
</i18n>
