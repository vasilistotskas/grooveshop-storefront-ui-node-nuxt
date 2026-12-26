<script lang="ts" setup>
// The category page's drawing; the category, its posts, the head, the
// store's own texts and the structured data are useBlogCategoryPage's.
const props = defineProps<{
  /** The category drawn: the one the route names, or the one a builder preview draws the page on. */
  categoryId: string
}>()

const { t } = useStoreI18n('components/Storefront/BlogCategory')
const localePath = useLocalePath()

// The store's sections are read beside the category, never with its id: one
// answer serves every category.
const [{
  canonicalUrl,
  categoryStatus,
  posts,
  postStatus,
  categoryTitle,
  categoryIntro,
  categoryFooter,
  totalPosts,
  pagination,
  ordering,
  orderingOptions,
  paginationType,
}, { page, sections }] = await Promise.all([
  useBlogCategoryPage({ categoryId: props.categoryId, documentTitle: name => t('page.title', { name }) }),
  useBuilderSections('blog-category'),
])

const breadcrumb = computed(() => [
  { label: t('breadcrumb.items.blog.label'), to: '/blog' },
  { label: t('breadcrumb.items.blog.categories.label'), to: '/blog/categories' },
  { label: categoryTitle.value || '' },
])

// Where the page stands, for search engines, Home first as PageBreadcrumb draws it: said whether the store shows the trail or not.
useSchemaOrg([
  defineBreadcrumb(computed(() => ({
    itemListElement: [
      { name: t('breadcrumb.items.index.label'), item: localePath('index') },
      ...breadcrumb.value.map(crumb => ({
        name: crumb.label,
        item: crumb.to ? localePath(pathLocation(crumb.to)) : canonicalUrl.value,
      })),
    ],
  }))),
])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="blog-category"
    :page="page"
    :sections="sections"
  >
    <template #trail>
      <PageTrail
        contained
        class="pt-6"
      >
        <PageBreadcrumb :items="breadcrumb" />
      </PageTrail>
    </template>

    <template #default>
      <UContainer
        class="
          flex flex-col gap-6 pt-6 pb-14
          lg:gap-8 lg:pt-8 lg:pb-22
        "
      >
        <header class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <!-- h1: this IS the page heading. -->
          <h1
            class="
              flex items-baseline gap-3 font-display text-[1.875rem]/[1.1]
              font-bold tracking-[-0.02em] text-highlighted
              lg:text-[2.25rem]/[1.1]
            "
          >
            <span>{{ categoryTitle }}</span>
            <span
              v-if="totalPosts"
              class="font-mono text-base font-semibold text-toned"
            >({{ totalPosts }})</span>
          </h1>
          <Ordering
            :ordering="String(ordering)"
            :ordering-options="orderingOptions.orderingOptionsArray.value"
          />
        </header>

        <div
          v-if="categoryIntro"
          class="article max-w-none"
          v-html="categoryIntro"
        />

        <ol
          v-if="categoryStatus === 'success' && postStatus === 'success' && posts?.results.length"
          class="
            grid grid-cols-1 gap-x-6 gap-y-10
            sm:grid-cols-2
            lg:grid-cols-3 lg:gap-x-8
          "
        >
          <BlogPostCard
            v-for="(post, index) in posts.results"
            :key="post.id"
            :post="post"
            :category-name="categoryTitle"
            :img-loading="index < 3 ? 'eager' : 'lazy'"
            :img-fetch-priority="index === 0 ? 'high' : 'auto'"
            :preload="index === 0"
          />
        </ol>
        <div
          v-else-if="postStatus === 'pending'"
          class="
            grid grid-cols-1 gap-x-6 gap-y-10
            sm:grid-cols-2
            lg:grid-cols-3 lg:gap-x-8
          "
        >
          <USkeleton
            v-for="i in 3"
            :key="i"
            class="aspect-4/3 w-full rounded-[1.25rem]"
          />
        </div>
        <!-- A category with no published posts used to render a blank area. -->
        <UEmpty
          v-else-if="postStatus === 'success'"
          icon="i-lucide-file-text"
          :title="t('empty.title')"
          :description="t('empty.description')"
          :actions="[{ label: t('empty.cta'), color: 'neutral', to: localePath('blog') }]"
          class="rounded-[1.25rem] bg-default py-12 ring ring-default"
        />

        <div
          v-if="pagination"
          class="flex justify-center"
        >
          <Pagination
            :count="pagination.count"
            :links="pagination.links"
            :loading="postStatus === 'pending'"
            :page="pagination.page"
            :page-size="pagination.pageSize"
            :page-total-results="pagination.pageTotalResults"
            :pagination-type="paginationType"
            :total-pages="pagination.totalPages"
          />
        </div>

        <div
          v-if="categoryFooter"
          class="article max-w-none"
          v-html="categoryFooter"
        />
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  page:
    title: "{name}: Άρθρα και οδηγοί"
  empty:
    title: Δεν υπάρχουν άρθρα εδώ ακόμη
    description: Νέα άρθρα έρχονται σύντομα.
    cta: Όλα τα άρθρα
  breadcrumb:
    items:
      blog:
        label: Blog
        categories:
          label: Κατηγορίες
en:
  page:
    title: "{name}: articles and guides"
  empty:
    title: No articles here yet
    description: New articles are on their way.
    cta: All articles
  breadcrumb:
    items:
      blog:
        label: Blog
        categories:
          label: Categories
</i18n>
