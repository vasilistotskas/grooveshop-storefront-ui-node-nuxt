<script lang="ts" setup>
const props = defineProps<{
  /** The page's slug: its route's, or a preview's. */
  slug: string
}>()

const { t } = useStoreI18n('components/variants/webside/Storefront/Info')
const localePath = useLocalePath()

const [
  { contentPage, pageTitle, pageBody, documentLocale, isFallback, fallbackLanguageName },
  { page, sections },
] = await Promise.all([
  useInfoPage(() => props.slug),
  useBuilderSections('content-page'),
])

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  {
    to: localePath({
      name: 'info-slug',
      params: { slug: contentPage.value?.slug ?? '' },
    }),
    label: pageTitle.value,
    current: true,
  },
])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="content-page"
    :page="page"
    :sections="sections"
    contained
    class="
      mt-2 mb-6
      md:mt-4 md:mb-12
    "
  >
    <template #trail>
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
          class="relative mb-5 min-w-0"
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
        <WebsidePageTitle
          :text="pageTitle"
          class="mb-4"
        />

        <UAlert
          v-if="isFallback"
          color="neutral"
          variant="subtle"
          icon="i-heroicons-language"
          :title="t('document.fallbackNotice', { language: fallbackLanguageName })"
          class="mb-4"
        />

        <article
          :lang="documentLocale"
          class="
            article text-primary-950
            dark:text-primary-50
          "
        >
          <LazyWebsideBlogContent
            hydrate-never
            :html="pageBody"
            :embedded-videos="contentPage?.embeddedVideos ?? []"
          />
        </article>
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  document:
    fallbackNotice: 'Το έγγραφο αυτό διατίθεται μόνο στα {language}.'
en:
  document:
    fallbackNotice: 'This document is available in {language} only.'
</i18n>
