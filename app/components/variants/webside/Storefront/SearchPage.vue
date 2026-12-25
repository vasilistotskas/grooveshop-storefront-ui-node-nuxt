<script lang="ts" setup>
// Webside shows no guides beside the products; its breadcrumb is in the
// anchor's own band.
const [search, { page, sections }] = await Promise.all([useStorefrontSearch({ asideGuides: 0 }), useBuilderSections('search')])
provideSearchPage(search)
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
