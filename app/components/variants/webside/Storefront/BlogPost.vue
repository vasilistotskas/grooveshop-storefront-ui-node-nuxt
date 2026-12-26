<script lang="ts" setup>
// Webside's drawing of the post page. The post, its category and author,
// the 404/503, the head and the view count are `useBlogPostPage`'s, the
// same as the default page's; only webside's own column width differs.
/** The post drawn (`useBlogPostPage`'s `postId`). */
const props = defineProps<{ postId: number }>()

const { t, locale } = useStoreI18n('components/variants/webside/Storefront/BlogPost')
const localePath = useLocalePath()
const { blogAuthorUrl, blogCategoryUrl } = useUrls()
const coverPosition = useBlogCoverPosition()
const articleEnd = useTemplateRef<HTMLElement>('articleEnd')
const articleTitle = useTemplateRef<HTMLElement>('articleTitle')
const articleBody = useTemplateRef<HTMLElement>('articleBody')
const readingAids = useStorePreference('blogReadingAids')
const listen = useStorePreference('blogListen')
/** The sign-in a guest may open from the finished quiz. */
const quizSignInOpen = ref(false)

const {
  canonicalUrl,
  blogPostId,
  blogPost,
  refresh,
  blogPostAuthor,
  blogAuthorFullName,
  blogPostCategoryName,
  blogPostTitle,
  blogPostSubtitle,
  blogPostBody,
  blogPostLanguage,
  blogPostSeries,
  blogPostQuiz,
  relatedPosts,
  relatedPostsStatus,
} = await useBlogPostPage({ postId: props.postId, articleMaxWidth: WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH, articleEnd })

await useLikedBlogPost(blogPostId)

// The store's own sections above and below the post (a promo banner, a
// signup, a CTA): the published 'blog-post' page, whose anchor is the article.
const { sections } = await useBuilderSections('blog-post')
const { above, anchor, below } = useSectionsAroundAnchor(() => sections.value, 'blog-post')
const { sections: middleSections } = await useBuilderSections('blog-post-middle')
const split = computed(() => middleSections.value.length ? splitBlogArticle(blogPostBody.value) : null)
// What `page_contents` lists, in page order; the middle ones stand only where the article is split for them.
provideHeadingSections(() => [...above.value, ...(split.value ? middleSections.value : []), ...below.value])

// An "updated" line only earns its place when the post really changed
// after going live. `updatedAt` is set on every save, so a
// just-published post has the two stamps within milliseconds of each
// other; a 60s floor keeps that noise out without hiding a genuine
// same-day correction.
const UPDATED_AFTER_PUBLISH_THRESHOLD_MS = 60_000

// The cover spans the article column (`max-w-2xl`), the same HTML for every
// visitor: a phone draws it narrower at the same shape. `sizes` is
// @nuxt/image's `breakpoint:width` list (a media-query string is not read):
// up to `sm` the column is the screen less its gutter, at most
// `PHONE_COVER_WIDTH`; from `sm` it is the column.
const COVER_SIZE = { width: WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH, height: 340 } as const
const PHONE_COVER_WIDTH = 400
const COVER_SIZES = `xs:${PHONE_COVER_WIDTH}px sm:${COVER_SIZE.width}px`

const hasBeenUpdatedSincePublish = computed(() => {
  const post = blogPost.value
  if (!post?.publishedAt || !post?.updatedAt) return false

  const published = new Date(post.publishedAt).getTime()
  const updated = new Date(post.updatedAt).getTime()
  if (Number.isNaN(published) || Number.isNaN(updated)) return false

  return updated - published > UPDATED_AFTER_PUBLISH_THRESHOLD_MS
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
  // The post's category, linked to its page; one with no name in this
  // language is left out rather than shown as an empty link.
  ...(blogPost.value?.category && blogPostCategoryName.value
    ? [{
        to: localePath(pathLocation(blogCategoryUrl(blogPost.value.category))),
        label: blogPostCategoryName.value,
      }]
    : []),
  {
    to: localePath({
      name: 'blog-post-id-slug',
      params: {
        id: blogPostId.value ?? '',
        slug: blogPost.value?.slug ?? '',
      },
    }),
    label: blogPostTitle.value,
  },
])

// Where the page stands, for search engines: said whether the store shows the trail or not.
useSchemaOrg([
  defineBreadcrumb(computed(() => ({
    itemListElement: items.value.map((crumb, index) => ({
      name: crumb.label,
      item: index === items.value.length - 1 ? canonicalUrl.value : crumb.to,
    })),
  }))),
])

const shareOptions = computed(() => ({
  title: blogPostTitle.value,
  text: blogPostSubtitle.value || '',
  url: import.meta.client ? window.location.href : '',
}))

const { share, isSupported } = useShare(shareOptions)

const startShare = async () => {
  try {
    await share()
  }
  catch (error) {
    log.error({ action: 'share:failed', error })
  }
}

// Hides the comments-count button; the comments section itself
// self-gates inside BlogPostComments.
const blogCommentsEnabled = useStoreFeature('blogComments')

const likeClicked = ({ likesCount }: { blogPostId: number, liked: boolean, likesCount: number }) => {
  if (blogPost.value) blogPost.value = { ...blogPost.value, likesCount }
}

const scrollToComments = () => {
  const comments = document.getElementById(BLOG_POST_COMMENTS_ID)
  if (comments) {
    if (window.location.hash !== `#${BLOG_POST_COMMENTS_ID}`) {
      window.location.hash = `#${BLOG_POST_COMMENTS_ID}`
    }
    comments.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

onReactivated(async () => {
  await refresh()
})
</script>

<template>
  <WebsidePageWrapper>
    <div
      v-if="blogPost"
      class="
        mx-auto max-w-7xl pb-6
        sm:px-6
        md:px-4
        lg:px-8
      "
    >
      <PageTrail>
        <UBreadcrumb
          :items="items"
          class="mx-auto mb-5 max-w-2xl"
        />
      </PageTrail>

      <PageSectionStack
        v-if="above.length"
        :sections="above"
        placement="top"
        class="mx-auto mb-8 max-w-main"
      />

      <PageSectionAnchorMark :section="anchor">
        <article
          class="
            mx-auto flex max-w-2xl flex-col items-start justify-center
            border-primary-500 pb-6
            dark:border-primary-500
          "
        >
          <div
            class="
              mx-auto flex w-full max-w-2xl flex-col items-start justify-center
              gap-4
            "
          >
            <h1
              ref="articleTitle"
              :tabindex="readingAids ? -1 : undefined"
              class="
                text-3xl font-bold tracking-tight wrap-anywhere text-primary-950
                md:text-4xl
                dark:text-primary-50
              "
            >
              {{ blogPostTitle }}
            </h1>

            <div
              v-if="blogAuthorFullName"
              class="flex items-center gap-2 text-sm text-muted"
            >
              <UIcon
                name="i-heroicons-user-circle"
                class="size-5"
                aria-hidden="true"
              />
              <!-- The label was sr-only, so sighted readers saw a bare
                   name with no indication it was the author, and nothing
                   linked anywhere. Both are visible now and the name
                   leads to that author's page. -->
              <span>{{ t('author') }}:</span>
              <Anchor
                v-if="blogPostAuthor?.id"
                :to="{ path: blogAuthorUrl(blogPostAuthor.id) }"
                :title="blogAuthorFullName"
                class="
                  font-medium text-primary-950 underline-offset-4
                  hover:underline
                  dark:text-primary-50
                "
              >
                {{ blogAuthorFullName }}
              </Anchor>
              <span
                v-else
                class="font-medium"
              >{{ blogAuthorFullName }}</span>
            </div>

            <UBadge
              v-if="blogPost.level"
              color="neutral"
              variant="soft"
            >
              <BlogLevel :level="blogPost.level" />
            </UBadge>

            <div
              class="
                flex h-12 flex-row flex-nowrap items-center justify-start gap-3
              "
            >
              <WebsideButtonBlogPostLike
                :blog-post-id="blogPost.id"
                :likes-count="blogPost.likesCount"
                size="xl"
                color="neutral"
                variant="soft"
                :ui="{ base: 'flex-row p-2' }"
                @update="likeClicked"
              />

              <UButton
                v-if="blogCommentsEnabled"
                v-bind="blogCommentCount(blogPost.commentsCount, t)"
                size="xl"
                icon="i-heroicons-chat-bubble-oval-left"
                square
                color="neutral"
                variant="soft"
                :ui="{
                  base: 'gap-1',
                }"
                @click="scrollToComments"
              />

              <ClientOnly>
                <UButton
                  v-if="isSupported"
                  :title="t('share')"
                  size="xl"
                  icon="i-heroicons-share"
                  square
                  color="neutral"
                  variant="soft"
                  @click="startShare"
                />
                <ShareLinks
                  v-else
                  :title="shareOptions.title"
                  :url="shareOptions.url"
                  size="xl"
                  variant="soft"
                />

                <template #fallback>
                  <USkeleton class="size-10" />
                </template>
              </ClientOnly>
            </div>

            <div
              class="
                flex w-full flex-col gap-2
                sm:mx-0
              "
            >
              <div class="sm:mx-0">
                <ImgWithFallback
                  id="blog-post-image"
                  :alt="blogPostTitle"
                  :background="'transparent'"
                  fit="cover"
                  :height="COVER_SIZE.height"
                  :src="blogPost.mainImagePath"
                  :width="COVER_SIZE.width"
                  :modifiers="{ position: coverPosition }"
                  :sizes="COVER_SIZES"
                  class="rounded-lg bg-primary-100"
                  densities="x1 x2"
                  loading="eager"
                  fetchpriority="high"
                  preload
                  style="object-fit: contain"
                />
              </div>

              <!-- These dates were `sr-only`, so a reader saw NO date on
                   a post at all — only screen readers and the JSON-LD
                   carried one. The site owner asked for a visible
                   "updated on" line; showing it next to an invisible
                   published date would have been odd, so both are now
                   visible.

                   `updatedAt` is the post's own last-modified stamp, not
                   today's date. It is trustworthy here: `updated_at` is
                   `auto_now`, which fires only on `Model.save()`, and
                   the two things that touch a post most often do not
                   use it — view counts go through a queryset `.update()`
                   and likes are an m2m, neither of which saves the
                   master row. -->
              <div
                v-if="blogPost.isPublished && blogPost.publishedAt"
                class="
                  flex flex-wrap items-center gap-x-4 gap-y-1 text-sm
                  text-primary-600
                  dark:text-primary-300
                "
              >
                <!-- Each date a block with a real space after its label:
                     the page's Markdown copy reads text, not the flex gap,
                     and ran the labels and dates together. Flex drops the
                     space, so the look is the same. -->
                <p class="flex gap-1.5">
                  <span class="font-semibold">{{ t('published') }}:</span>{{ ' ' }}
                  <ShopTime
                    :locale="locale"
                    :date-style="'long'"
                    :datetime="blogPost.publishedAt"
                  />
                </p>
                <!-- Only when the content actually changed after
                     publication. Rendering it unconditionally would put
                     "updated" on every brand-new post, where the two
                     stamps are the same instant. -->
                <p
                  v-if="hasBeenUpdatedSincePublish"
                  class="flex gap-1.5"
                >
                  <span class="font-semibold">{{ t('updated') }}:</span>{{ ' ' }}
                  <ShopTime
                    :locale="locale"
                    :date-style="'long'"
                    :datetime="blogPost.updatedAt!"
                  />
                </p>
              </div>
            </div>

            <BlogSeriesPlace
              v-if="blogPostSeries"
              :series="blogPostSeries"
              class="
                text-primary-950
                dark:text-primary-50
              "
            />

            <LazyBlogListen
              v-if="listen"
              :title="articleTitle"
              :body="articleBody"
              :language="blogPostLanguage"
            />

            <div
              ref="articleBody"
              :data-reading-body="readingAids ? '' : undefined"
              class="
                mx-auto w-full max-w-2xl text-primary-950
                dark:text-primary-50
              "
            >
              <!-- `article-lg` is applied HERE, not inside BlogContent:
                   that component also renders CMS info pages
                   (`/info/[slug]`), and the larger long-form size was
                   asked for on blog posts specifically. Vue merges this
                   onto the component's root, which already carries
                   `.article`. -->
              <LazyWebsideBlogContent
                class="article-lg"
                hydrate-never
                :html="split?.before ?? blogPostBody"
                :embedded-videos="blogPost.embeddedVideos"
                open-first-faq
              />
              <template v-if="split">
                <PageSectionStack
                  :data-listen-skip="listen ? '' : undefined"
                  :sections="middleSections"
                  placement="below-content"
                />
                <LazyWebsideBlogContent
                  class="article-lg"
                  hydrate-never
                  :html="split.after"
                  :embedded-videos="blogPost.embeddedVideos"
                  :open-first-faq="!hasFaqAccordion(split.before)"
                />
              </template>
              <div
                ref="articleEnd"
                aria-hidden="true"
              />
              <!-- After the text, so Tab from its last link reaches the button. -->
              <LazyBlogReadingAids
                v-if="readingAids"
                :title="articleTitle"
              />
            </div>

            <!-- Live a screen before it is reached: a press on it before that is lost. -->
            <LazyBlogQuiz
              v-if="blogPostQuiz.length"
              v-model:sign-in-open="quizSignInOpen"
              :hydrate-on-visible="{ rootMargin: '600px' }"
              :post-id="blogPost.id"
              :questions="blogPostQuiz"
              class="w-full rounded-lg border border-default p-4"
            />
            <LazyWebsideAccountLoginFormModal
              v-if="quizSignInOpen"
              v-model="quizSignInOpen"
            />
            <BlogSeriesNext
              v-if="blogPostSeries?.next"
              :series="blogPostSeries"
              :next="blogPostSeries.next"
              class="
                w-full rounded-lg bg-primary-100 text-primary-950
                dark:bg-primary-900 dark:text-primary-50
              "
            />
          </div>
        </article>

        <LazyWebsideBlogPostComments
          hydrate-on-visible
          :blog-post-id="String(blogPost.id)"
          :comments-count="blogPost.commentsCount"
          display-image-of="user"
        />

        <LazyWebsideBlogPostsCarousel
          v-if="relatedPostsStatus !== 'pending' && relatedPosts?.length"
          hydrate-on-visible
          :posts="relatedPosts"
          :title="t('related.sections')"
        />

        <!-- The carousel's own box (`Blog/Posts/Carousel.vue` and UCarousel's
             theme: its width, its `ps-4` items, a half each from md), so a
             skeleton is as wide as the card it stands in for and so as tall. -->
        <div
          v-if="relatedPostsStatus === 'pending'"
          class="
            relative mx-auto max-w-4xl overflow-hidden
            md:w-172
          "
        >
          <div class="-ms-4 flex items-start">
            <div
              v-for="index in 2"
              :key="index"
              class="
                min-w-0 shrink-0 basis-full ps-4
                md:basis-1/2
              "
            >
              <WebsideBlogPostCardSkeleton />
            </div>
          </div>
        </div>
      </PageSectionAnchorMark>

      <PageSectionStack
        v-if="below.length"
        :sections="below"
        placement="below-content"
        class="mx-auto mt-8 max-w-main"
      />
    </div>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  author: Συντάκτης
  published: Δημοσιεύθηκε
  updated: Ενημερώθηκε στις
  related:
    sections: Σχετικές ενότητες
  breadcrumb:
    items:
      blog:
        label: Blog
en:
  author: Author
  published: Published
  updated: Updated on
  related:
    sections: Related sections
  breadcrumb:
    items:
      blog:
        label: Blog
</i18n>
