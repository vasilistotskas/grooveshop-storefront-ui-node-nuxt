<script lang="ts" setup>
import { UBreadcrumb } from '#components'

// Webside shows no guides beside the products; its breadcrumb is in the
// anchor's own band, which a section above it is drawn before: a section that
// holds the trail has the same words from here.
const { t } = useI18n()
const localePath = useLocalePath()
const [search, { page, sections, trail }] = await Promise.all([useStorefrontSearch({ asideGuides: 0 }), useBuilderSections('search')])
provideSearchPage(search)
trail.crumbs.value = () => h(UBreadcrumb, { items: [{ label: t('breadcrumb.items.index.label'), to: localePath('index') }, { label: t('search.title') }] })
</script>

<template>
  <StorefrontAnchoredPage
    page-type="search"
    :page="page"
    :sections="sections"
  >
    <WebsideStorefrontSearch />
  </StorefrontAnchoredPage>
</template>
