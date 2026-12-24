<script lang="ts" setup>
const { blogPostUrl } = useUrls()
const coverPosition = useBlogCoverPosition()

const localLikesCount = ref(0)

const props = defineProps({
  post: { type: Object as PropType<BlogPost>, required: true },
  // The picture's shape is 16:10 (landscape, see `WEBSIDE_PHONE_CARD_PICTURE`).
  // The portrait 575x670 it replaced made a card 1.17 times as tall as it is
  // wide, and the list ran far down a phone. The two sizes set the rendition
  // Media Stream is asked for (every srcset candidate keeps this ratio) and
  // the element's `aspect-ratio`, so the layout holds the room before the
  // image loads.
  imgWidth: { type: Number, required: false, default: WEBSIDE_PHONE_CARD_PICTURE.width },
  imgHeight: { type: Number, required: false, default: WEBSIDE_PHONE_CARD_PICTURE.height },
  showShareButton: { type: Boolean, required: false, default: true },
  imgLoading: {
    type: String as PropType<ImageLoading>,
    required: false,
    default: undefined,
    validator: (value: string) => ['lazy', 'eager'].includes(value),
  },
  imgFetchPriority: {
    type: String,
    required: false,
    default: 'auto',
    validator: (value: string) => ['high', 'low', 'auto'].includes(value),
  },
  preload: {
    type: Boolean,
    required: false,
    default: false,
  },
  as: {
    type: String,
    default: 'li',
  },
})

const { t, locale } = useI18n()
const localePath = useLocalePath()

const { post } = toRefs(props)

const postUrl = computed(() => {
  if (!post.value) return ''
  return localePath({ name: 'blog-post-id-slug', params: { id: post.value.id, slug: post.value.slug } })
})

const alt = computed(() => {
  return extractTranslated(post.value, 'title', locale.value)
})

const shareOptions = reactive({
  title: extractTranslated(post.value, 'title', locale.value),
  text: extractTranslated(post.value, 'subtitle', locale.value) || '',
  url: import.meta.client ? postUrl : '',
})
const { share, isSupported } = useShare(shareOptions)
const startShare = async () => {
  try {
    await share()
  }
  catch (error) {
    log.error({ action: 'share:failed', error })
  }
}

watchEffect(() => {
  if (post.value?.likesCount !== undefined) {
    localLikesCount.value = post.value.likesCount
  }
})

const likeClicked = (event: { blogPostId: number, liked: boolean, likesCount: number }) => {
  localLikesCount.value = event.likesCount
}
</script>

<template>
  <!-- The card is no wider than its picture, which stops at its own width:
       in a single column wider than that (640px to 767px) the buttons and
       the title, placed in the card, would fall off the picture. -->
  <Component
    :is="as"
    class="
      container grid w-full gap-4 rounded-lg bg-primary-100 p-0!
      dark:bg-primary-900 dark:text-primary-950
    "
    :style="{ maxWidth: `${imgWidth}px` }"
  >
    <div class="relative grid">
      <Anchor
        :to="{ path: blogPostUrl(post.id, post.slug) }"
        :text="alt"
      >
        <!-- Decorative: the link is named by the title the heading below
             prints on the picture. An `alt` of the same words would be
             counted into the link's text a second time, so its name (the
             title once) would not hold what is on screen (WCAG 2.5.3). -->
        <ImgWithFallback
          :loading="imgLoading"
          :fetchpriority="imgFetchPriority"
          :preload="preload"
          class="rounded-lg bg-primary-100"
          :style="{ objectFit: 'contain', contentVisibility: 'auto' }"
          :src="post.mainImagePath"
          :width="imgWidth"
          :height="imgHeight"
          sizes="xs:382px sm:352px md:545px lg:562px xl:387px xxl:387px"
          fit="cover"
          :modifiers="{
            position: coverPosition,
          }"
          :background="'transparent'"
          alt=""
        />
        <!-- The title keeps clear of the button column on its right
             (`right-28`: the 48px icons, a count beside them and the
             column's own 16px inset), and stops at five lines, so a long
             title stays on the 16:10 picture of a 320px phone. -->
        <h2
          class="
            absolute right-28 bottom-4 left-4 grid justify-items-start
            wrap-anywhere
          "
        >
          <span
            class="
              line-clamp-5 text-start text-xl font-bold tracking-tight
              text-primary-50
              sm:text-2xl
              md:text-3xl
              dark:text-primary-50
            "
          >
            {{ extractTranslated(post, 'title', locale) }}
          </span>
        </h2>
      </Anchor>
      <!-- A tab in the picture's corner, 20px tall: a title of five lines
           starts 24px down on a 320px phone's picture. Outside the link,
           whose name is the title alone; a press on it falls through. -->
      <BlogLevel
        v-if="post.level"
        :level="post.level"
        class="
          pointer-events-none absolute top-0 left-0 rounded-tl-lg rounded-br-lg
          bg-primary-50 px-2.5 text-xs/5 font-medium text-primary-950
        "
      />
      <!-- Each count sits beside its icon, not under it, so the column is
           three 48px buttons tall whatever the counts: it fits the 16:10
           picture of a 320px phone (180px) with its 16px inset. The icons
           are white at every width: this card is a tablet's too, and the
           card is as wide as its picture, so its buttons lie on the picture
           (the like button's own `md:text-black` is for the desktop card's
           plain row). -->
      <div class="absolute right-4 bottom-4 grid items-end gap-2">
        <WebsideButtonBlogPostLike
          :blog-post-id="post.id"
          :likes-count="localLikesCount"
          size="3xl"
          :ui="{ base: `
            flex-row-reverse
            md:text-white
          ` }"
          @update="likeClicked"
        />
        <UButton
          icon="i-heroicons-chat-bubble-oval-left"
          size="3xl"
          square
          color="neutral"
          variant="ghost"
          v-bind="blogCommentCount(post.commentsCount, t)"
          :to="localePath({ path: blogPostUrl(post.id, post.slug), hash: '#blog-post-comments' })"
          :ui="{
            base: `
              flex cursor-pointer flex-row-reverse items-center gap-1 p-0
              text-white
              hover:bg-transparent
            `,
          }"
        />
        <ClientOnly>
          <UButton
            v-if="isSupported && showShareButton"
            :disabled="!isSupported"
            icon="i-heroicons-share"
            size="3xl"
            square
            color="neutral"
            variant="ghost"
            :title="t('share')"
            :aria-label="t('share')"
            :ui="{
              base: `
                flex cursor-pointer flex-row-reverse items-center gap-1 p-0
                text-white
                hover:bg-transparent
              `,
            }"
            @click="startShare"
          />
          <template #fallback>
            <USkeleton
              class="size-12"
            />
          </template>
        </ClientOnly>
      </div>
    </div>
  </Component>
</template>
