<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/SearchPage')

/** How many guides sit beside the products. */
const ASIDE_GUIDES = 3

const [search, { page, sections }] = await Promise.all([useStorefrontSearch({ asideGuides: ASIDE_GUIDES }), useBuilderSections('search')])
provideSearchPage(search)
</script>

<template>
  <StorefrontAnchoredPage
    page-type="search"
    :page="page"
    :sections="sections"
  >
    <template #trail>
      <PageTrail
        contained
        class="
          pt-5
          lg:pt-10
        "
      >
        <PageBreadcrumb :items="[{ label: t('title') }]" />
      </PageTrail>
    </template>

    <StorefrontSearch />
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Αναζήτηση
en:
  title: Search
</i18n>
