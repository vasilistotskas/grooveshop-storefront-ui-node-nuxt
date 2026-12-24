<script lang="ts" setup>
/**
 * One post, wherever posts are listed.
 *
 * ONE component at every width. The blog used to ship a desktop card
 * and a phone card and pick between them by device class; the phone
 * one set its title in white over the photograph (unreadable over light
 * artwork), and both put `content-visibility: auto` on a lazily loaded
 * `<img>`, which kept the image from ever loading — measured on the
 * demo store, 2026-09-22: every lazy card image in the homepage rail and
 * on `/blog` stayed blank. The picture sits above the words here, on
 * the page's own surface, and the grid decides how many fit a row.
 *
 * Structured like `Product/Card`: the title's link stretches over the
 * whole card, so the card is one target, and the controls sit on a
 * higher layer and stay clickable.
 */
const props = withDefaults(defineProps<{
  post: BlogPost
  /** `li` inside a list; `div` inside a carousel or a grid that is not one. */
  as?: 'li' | 'div' | 'article'
  /**
   * The level the title takes in the page's outline: `h2` on a page
   * whose `h1` is the listing, `h3` inside a band that already has its
   * own `h2`.
   */
  headingLevel?: 'h2' | 'h3'
  imgLoading?: 'lazy' | 'eager'
  imgFetchPriority?: 'high' | 'low' | 'auto'
  preload?: boolean
  showShareButton?: boolean
  /**
   * The post's category, named. The post carries only the category's id,
   * so a list that knows its categories passes the name; without it the
   * card shows no category.
   */
  categoryName?: string
}>(), {
  as: 'li',
  headingLevel: 'h2',
  imgLoading: 'lazy',
  imgFetchPriority: 'auto',
  preload: false,
  showShareButton: true,
})

const { t, locale } = useStoreI18n('components/Blog/Post/Card')
const localePath = useLocalePath()
const { blogPostUrl } = useUrls()
const coverPosition = useBlogCoverPosition()
const blogCommentsEnabled = useStoreFeature('blogComments')

const commentButton = computed(() => {
  const count = props.post.commentsCount
  return blogPostCount(count, t('comments.label'), t('comments', { count }, count))
})

const title = computed(() => extractTranslated(props.post, 'title', locale.value) ?? '')
const subtitle = computed(() => extractTranslated(props.post, 'subtitle', locale.value) ?? '')
const url = computed(() => localePath({ path: blogPostUrl(props.post.id, props.post.slug) }))

/**
 * The count the like button shows. Seeded from the post and moved by
 * the button's own event, so a like is visible at once rather than
 * after the listing refetches.
 */
const likesCount = ref(props.post.likesCount)
watch(() => props.post.likesCount, (count) => {
  likesCount.value = count
})
const onLike = ({ likesCount: count }: { blogPostId: number, liked: boolean, likesCount: number }) => {
  likesCount.value = count
}

// Web Share support and the page's own URL are only knowable in the
// browser, so the button is client-only.
const shareOptions = computed(() => ({
  title: title.value,
  text: subtitle.value,
  url: import.meta.client ? new URL(url.value, window.location.origin).href : '',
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
</script>

<template>
  <component
    :is="as"
    class="group relative flex size-full flex-col gap-4"
  >
    <div class="aspect-4/3 overflow-hidden rounded-[1.25rem] bg-elevated">
      <ImgWithFallback
        :src="post.mainImagePath"
        :alt="title"
        :width="640"
        :height="480"
        fit="cover"
        :modifiers="{ position: coverPosition }"
        densities="x1 x2"
        sizes="xs:100vw md:50vw xl:33vw"
        :loading="imgLoading"
        :fetchpriority="imgFetchPriority"
        :preload="preload"
        class="
          size-full object-cover transition-transform duration-300
          group-hover:scale-105
        "
      />
    </div>

    <div class="flex flex-1 flex-col gap-2.5">
      <p
        class="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-toned"
      >
        <UBadge
          v-if="categoryName"
          :label="categoryName"
          color="neutral"
          variant="soft"
          size="sm"
        />
        <NuxtTime
          v-if="post.publishedAt"
          :datetime="post.publishedAt"
          :locale="locale"
          day="numeric"
          month="short"
          year="numeric"
        />
        <template v-if="post.readingTime">
          <span aria-hidden="true">·</span>
          <span>{{ t('reading_time', { minutes: post.readingTime }, post.readingTime) }}</span>
        </template>
        <UBadge
          v-if="post.level"
          color="neutral"
          variant="soft"
          size="sm"
        >
          <BlogLevel :level="post.level" />
        </UBadge>
      </p>

      <component
        :is="headingLevel"
        class="
          font-display text-xl/tight font-bold tracking-tight text-pretty
          text-highlighted
        "
      >
        <NuxtLink
          :to="url"
          class="
            line-clamp-3
            after:absolute after:inset-0 after:rounded-[1.25rem]
            focus-visible:outline-none
            focus-visible:after:ring-2 focus-visible:after:ring-secondary
          "
        >
          {{ title }}
        </NuxtLink>
      </component>

      <!-- Above the stretched link, so each control is its own target. -->
      <div class="relative z-10 mt-auto flex items-center gap-4 pt-1">
        <!-- In a row, like the comment count beside it: the button's
             default stacks its count under the icon, which suits the
             post page's toolbar, not a card's footer. -->
        <ButtonBlogPostLike
          :blog-post-id="post.id"
          :likes-count="likesCount"
          size="sm"
          :ui="{ base: 'flex-row gap-1.5' }"
          @update="onLike"
        />
        <UButton
          v-if="blogCommentsEnabled"
          :to="`${url}#${BLOG_POST_COMMENTS_ID}`"
          v-bind="commentButton"
          icon="i-lucide-message-circle"
          size="sm"
          color="neutral"
          variant="link"
          class="p-0"
        />
        <ClientOnly>
          <UButton
            v-if="showShareButton && isSupported"
            :aria-label="t('share')"
            icon="i-lucide-share-2"
            size="sm"
            color="neutral"
            variant="link"
            square
            class="ms-auto p-0"
            @click="startShare"
          />
        </ClientOnly>
      </div>
    </div>
  </component>
</template>

<i18n lang="yaml">
el:
  reading_time: '{minutes} λεπτό ανάγνωσης | {minutes} λεπτά ανάγνωσης'
  comments: '{count} σχόλια | {count} σχόλιο | {count} σχόλια'
  share: Κοινοποίηση
en:
  reading_time: '{minutes} min read'
  comments: '{count} comments | {count} comment | {count} comments'
  share: Share
</i18n>
