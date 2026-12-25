<script lang="ts" setup>
/**
 * The products this visitor was just looking at.
 *
 * The history lives in localStorage, so the band is client-only by
 * construction — and it must decide for ITSELF whether there is
 * anything to show, because a band that paints its ground and its
 * padding around an empty rail is a blank screenful on every
 * first-time visitor.
 *
 * How they are drawn is the design's (`recently_viewed`, `resolvePart`).
 *
 * Gated by the store's `recentlyViewed` preference
 * (`TenantConfig.preferences`), which every render already has.
 */
const props = defineProps<{
  heading?: string
}>()

const { t } = useStoreI18n('components/PageSection/RecentlyViewed')

const recentlyViewedEnabled = useStorePreference('recentlyViewed')

const { items } = useRecentlyViewed()

const band = useDesignPart('recently_viewed')
</script>

<template>
  <ClientOnly>
    <component
      :is="band.component"
      v-if="recentlyViewedEnabled && items.length"
      v-bind="band.props({ heading: props.heading, label: props.heading || t('heading') })"
    />
  </ClientOnly>
</template>

<i18n lang="yaml">
el:
  heading: Είδες πρόσφατα
en:
  heading: Recently viewed
</i18n>
