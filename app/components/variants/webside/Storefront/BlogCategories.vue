<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/BlogCategories')

useHead({
  // seo.title, not title: `title` is also the page's h1 (see /blog).
  title: t('seo.title'),
})

// Without one this page fell back to the site-wide description, which is
// the same 62 characters on every static page.
useSeoMeta({
  description: () => t('seo.description'),
  ogDescription: () => t('seo.description'),
})

const { page, sections } = await useBuilderPage('blog-categories')
</script>

<template>
  <StorefrontAnchoredPage
    page-type="blog-categories"
    :page="page"
    :sections="sections"
    contained
    class="
      mt-2 mb-6
      md:mt-4 md:mb-12
    "
  >
    <template #trail>
      <!-- Every page owns exactly one h1. This one is visually hidden
           because the design has no heading slot here — the navbar logo
           used to supply the h1, which put the store name in the h1 of
           several unrelated URLs. -->
      <WebsidePageTitle
        v-if="!sectionsProvideHeading(sections)"
        :text="t('title')"
        class="sr-only"
      />
      <PageTrail>
        <WebsidePageBreadcrumb />
      </PageTrail>
    </template>

    <template #default="{ above, below }">
      <!-- Room between it and a section of the store above or below it. -->
      <UContainer
        class="flex flex-col"
        :class="[
          above && `
            pt-4
            md:pt-8
          `,
          below && `
            pb-4
            md:pb-8
          `,
        ]"
      >
        <WebsideBlogCategoriesList class="w-full" />
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Κατηγορίες
  seo:
    title: Κατηγορίες άρθρων και οδηγών
    description: Περιήγηση στις κατηγορίες του blog — βρες γρήγορα τα άρθρα και τους οδηγούς που σε ενδιαφέρουν, ταξινομημένα ανά θέμα.
en:
  title: Categories
  seo:
    title: Article and guide categories
    description: Browse the blog categories — find the articles and guides you are looking for, sorted by subject.
</i18n>
