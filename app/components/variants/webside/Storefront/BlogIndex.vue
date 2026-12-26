<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/BlogIndex')
const localePath = useLocalePath()

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  {
    to: localePath('blog'),
    label: t('breadcrumb.items.blog.label'),
    current: true,
  },
])

useSeoMeta({
  description: t('description'),
  ogDescription: t('description'),
})
useHead({
  // seo.title, not title: `title` is also the page's h1, where the bare
  // word reads correctly. Only the document title needs the qualifier.
  title: t('seo.title'),
})

const { page, sections } = await useBuilderPage('blog')
</script>

<template>
  <StorefrontAnchoredPage
    page-type="blog"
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
        <UBreadcrumb
          :items="items"
          :ui="{
            item: `
              text-primary-950
              dark:text-primary-50
            `,
            root: `
              text-xs
              md:text-base
            `,
          }"
          class="mb-5"
        />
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
        <WebsideBlogPostsList>
          <template #sidebar>
            <WebsideBlogTagsList />
          </template>
        </WebsideBlogPostsList>
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Blog
  seo:
    # Tenant-NEUTRAL: this string ships to every storefront. "τεχνολογίας"
    # would advertise tenant #1's subject matter on a natural-products
    # shop (same class of leak as the old brand links in useFooterLinks).
    title: "Blog: Άρθρα, νέα και οδηγοί"
  # Tenant-NEUTRAL, like seo.title above: no product domain named.
  description: Άρθρα, οδηγοί και νέα από την ομάδα μας — πρακτικές συμβουλές, αναλύσεις και απαντήσεις στις πιο συχνές απορίες.
  breadcrumb:
    items:
      blog:
        label: Blog
en:
  title: Blog
  seo:
    title: "Blog: articles, news and guides"
  description: Articles, guides and news from our team — practical advice, analysis and answers to the questions we are asked most.
  breadcrumb:
    items:
      blog:
        label: Blog
</i18n>
