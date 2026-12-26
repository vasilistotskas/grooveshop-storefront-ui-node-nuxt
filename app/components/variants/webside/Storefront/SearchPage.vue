<script lang="ts" setup>
import SearchTrail from '~/components/variants/webside/Storefront/SearchTrail.vue'

// Webside shows no guides beside the products; its breadcrumb is in the
// anchor's own band, which a section above it is drawn before: a section that
// holds the trail has the same one from here.
const [search, { page, sections, trail }] = await Promise.all([useStorefrontSearch({ asideGuides: 0 }), useBuilderSections('search')])
provideSearchPage(search)
trail.crumbs.value = () => h(SearchTrail)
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
