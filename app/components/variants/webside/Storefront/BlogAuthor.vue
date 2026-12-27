<script lang="ts" setup>
// Webside's drawing of the author page; the author, their posts and the
// head are useBlogAuthorPage's, the same as the default page's.
const props = defineProps<{
  /** The author drawn: the one the route names, or the one a builder preview draws the page on. */
  authorId: string
}>()

const { t } = useStoreI18n('components/variants/webside/Storefront/BlogAuthor')
const route = useRoute()
const { isMobileOrTablet } = useDevice()
const localePath = useLocalePath()

const BlogPostCard = computed(() =>
  isMobileOrTablet.value
    ? resolveComponent('WebsideBlogPostCardMobile')
    : resolveComponent('WebsideBlogPostCardDesktop'),
)

// The store's sections are read beside the author, never with their id: one
// answer serves every author.
const [{
  author,
  posts,
  postStatus,
  authorName,
  authorBioHtml,
  totalPosts,
  totalLikes,
  avatarSrc,
  pagination,
  ordering,
  orderingOptions,
  paginationType,
}, { page, sections }] = await Promise.all([
  useBlogAuthorPage({ authorId: props.authorId, documentTitle: name => t('page.title', { name }) }),
  useBuilderSections('blog-author'),
])

const authorInitials = computed(() => {
  const user = author.value?.user
  if (!user) return ''
  return `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
})

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  {
    to: localePath('blog'),
    label: t('breadcrumb.items.blog.label'),
  },
  {
    to: localePath({ path: route.fullPath }),
    label: authorName.value || '',
    current: true,
  },
])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="blog-author"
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
        <!-- Author identity. Stacks centred on a phone and goes side-by-side
             from `sm` up, so the portrait never eats the fold on mobile
             while desktop still reads as a proper profile header.

             Built from UAvatar + a native h1 rather than UUser: the author's
             name IS this page's heading, and UUser renders its name in a
             non-heading element. -->
        <header
          class="
            mb-8 flex flex-col items-center gap-5 text-center
            sm:flex-row sm:items-start sm:gap-6 sm:text-left
          "
        >
          <UAvatar
            :src="avatarSrc"
            :alt="authorName"
            :text="authorInitials"
            size="3xl"
            class="
              size-20 shrink-0 ring-2 ring-(--ui-border-accented)
              sm:size-24
            "
          />

          <div
            class="
              flex w-full min-w-0 flex-col items-center gap-3
              sm:items-start
            "
          >
            <h1
              class="
                text-2xl font-bold text-primary-950
                md:text-3xl
                dark:text-primary-50
              "
            >
              {{ authorName }}
            </h1>

            <div class="flex flex-wrap items-center justify-center gap-2">
              <UBadge
                color="neutral"
                variant="subtle"
                icon="i-heroicons-document-text"
              >
                {{ t('stats.posts', { count: totalPosts }) }}
              </UBadge>
              <UBadge
                v-if="totalLikes"
                color="neutral"
                variant="subtle"
                icon="i-heroicons-heart"
              >
                {{ t('stats.likes', { count: totalLikes }) }}
              </UBadge>
            </div>

            <div
              v-if="authorBioHtml"
              class="
                article w-full max-w-2xl text-sm text-pretty text-muted
                md:text-base
              "
              v-html="authorBioHtml"
            />

            <UButton
              v-if="author?.website"
              :to="author.website"
              :external="true"
              target="_blank"
              rel="noopener noreferrer nofollow"
              color="neutral"
              variant="link"
              size="sm"
              icon="i-heroicons-globe-alt"
              class="px-0"
            >
              {{ t('website') }}
            </UButton>
          </div>
        </header>

        <div class="flex w-full flex-col gap-4">
          <h2 class="sr-only">
            {{ t('articles') }}
          </h2>

          <div
            v-if="pagination"
            class="flex flex-row flex-wrap items-center gap-2"
          >
            <WebsidePagination
              :count="pagination.count"
              :links="pagination.links"
              :loading="postStatus === 'pending'"
              :page="pagination.page"
              :page-size="pagination.pageSize"
              :page-total-results="pagination.pageTotalResults"
              :pagination-type="paginationType"
              :total-pages="pagination.totalPages"
            />
            <WebsideOrdering
              :ordering="String(ordering)"
              :ordering-options="orderingOptions.orderingOptionsArray.value"
            />
          </div>

          <ol
            v-if="postStatus === 'success' && posts?.results?.length"
            class="
              grid grid-cols-1 items-center justify-center gap-4
              sm:grid-cols-2
              md:grid-cols-3
            "
          >
            <Component
              :is="BlogPostCard"
              v-for="(post, index) in posts?.results"
              :key="index"
              :img-loading="index > 7 ? 'lazy' : 'eager'"
              :post="post"
            />
          </ol>

          <div
            v-else-if="postStatus === 'pending'"
            class="
              grid grid-cols-1 items-center justify-center gap-4
              sm:grid-cols-2
              md:grid-cols-3
            "
          >
            <WebsideBlogPostCardSkeleton
              v-for="i in 6"
              :key="i"
            />
          </div>

          <LazyWebsideEmptyState
            v-else
            class="w-full"
            :title="t('empty.title')"
            :description="t('empty.description')"
          >
            <template #icon>
              <UIcon
                name="i-heroicons-document-text"
                size="xl"
              />
            </template>
          </LazyWebsideEmptyState>
        </div>
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  page:
    title: "{name}: Άρθρα"
  articles: Άρθρα
  website: Ιστοσελίδα
  stats:
    posts: "{count} άρθρα"
    likes: "{count} μου αρέσει"
  empty:
    title: Κανένα άρθρο ακόμα
    description: Ο συντάκτης δεν έχει δημοσιεύσει άρθρα.
en:
  page:
    title: "{name}: Articles"
  articles: Articles
  website: Website
  stats:
    posts: "{count} articles"
    likes: "{count} likes"
  empty:
    title: No articles yet
    description: This author has not published any articles.
</i18n>
