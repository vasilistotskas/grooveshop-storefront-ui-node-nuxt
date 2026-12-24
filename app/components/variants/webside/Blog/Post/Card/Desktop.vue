<script lang="ts" setup>
const { blogPostUrl } = useUrls()
const coverPosition = useBlogCoverPosition()

const localLikesCount = ref(0)

const props = defineProps({
  post: { type: Object as PropType<BlogPost>, required: true },
  imgWidth: {
    type: Number,
    required: false,
    default() {
      const { isMobileOrTablet } = useDevice()
      return isMobileOrTablet.value ? 480 : WEBSIDE_DESKTOP_CARD_PICTURE.width
    },
  },
  imgHeight: {
    type: Number,
    required: false,
    default() {
      const { isMobileOrTablet } = useDevice()
      return isMobileOrTablet.value ? 315 : WEBSIDE_DESKTOP_CARD_PICTURE.height
    },
  },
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

const { t, locale } = useStoreI18n('components/variants/webside/Blog/Post/Card/Desktop')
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
  <Component
    :is="as"
    class="
      container grid w-full gap-6 rounded-lg bg-primary-100 p-0!
      text-primary-950
      dark:bg-primary-900 dark:text-primary-50
    "
  >
    <div class="grid">
      <Anchor
        :to="{ path: blogPostUrl(post.id, post.slug) }"
        :text="alt"
      >
        <ImgWithFallback
          :loading="imgLoading"
          :fetchpriority="imgFetchPriority"
          :preload="preload"
          class="h-auto w-full rounded-t-lg bg-primary-100"
          :style="{ objectFit: 'cover', contentVisibility: 'auto' }"
          :src="post.mainImagePath"
          :height="imgHeight"
          :width="imgWidth"
          sizes="md:360px lg:480px xl:480px xxl:520px"
          fit="cover"
          :modifiers="{
            position: coverPosition,
          }"
          :background="'transparent'"
          :alt="t('image.of', { title: alt })"
        />
      </Anchor>
    </div>
    <div class="grid gap-2 p-4">
      <div
        class="
          flex flex-col gap-4
          md:gap-x-12
          lg:gap-x-6
        "
      >
        <h2 class="grid h-20 wrap-anywhere">
          <Anchor
            :to="{ path: blogPostUrl(post.id, post.slug) }"
            :text="extractTranslated(post, 'title', locale)"
            class="
              line-clamp-2 text-2xl font-bold tracking-tight text-primary-950
              md:text-3xl
              dark:text-primary-50
            "
          />
        </h2>
      </div>
      <!-- As tall with counts as without: a count under an icon makes its
           button 52px (the icon's 24px, the 4px gap, the count's 24px line),
           and the row keeps that room on its content box for a post without
           counts too, so the loading block (`Skeleton.vue`) can reserve it. -->
      <div class="box-content flex min-h-13 justify-end gap-6 pt-5">
        <!-- In the row of buttons, so a card with a level is no taller. -->
        <BlogLevel
          v-if="post.level"
          :level="post.level"
          class="me-auto text-sm font-medium"
        />
        <WebsideButtonBlogPostLike
          :blog-post-id="post.id"
          :likes-count="localLikesCount"
          @update="likeClicked"
        />
        <UButton
          icon="i-heroicons-chat-bubble-oval-left"
          size="xl"
          square
          color="neutral"
          variant="ghost"
          v-bind="blogCommentCount(post.commentsCount, t)"
          :to="localePath({ path: blogPostUrl(post.id, post.slug), hash: '#blog-post-comments' })"
          :ui="{
            base: `
              flex cursor-pointer flex-col items-center gap-1 p-0
              hover:bg-transparent
            `,
          }"
        />
        <ClientOnly>
          <UButton
            v-if="isSupported && showShareButton"
            :disabled="!isSupported"
            icon="i-heroicons-share"
            size="xl"
            square
            color="neutral"
            variant="ghost"
            :title="t('share')"
            :aria-label="t('share')"
            :ui="{
              base: `
                flex cursor-pointer flex-col items-center gap-1 p-0
                hover:bg-transparent
              `,
            }"
            @click="startShare"
          />
          <template #fallback>
            <USkeleton
              class="size-6"
            />
          </template>
        </ClientOnly>
      </div>
    </div>
  </Component>
</template>

<i18n lang="yaml">
el:
  image:
    # No "Εικόνα - " prefix: a screen reader already announces the
    # element as an image, so the word is repeated noise in the
    # accessible name and dead weight in the alt text Google reads.
    of: "{title}"
  comments:
    count: "{count} σχόλια | {count} σχόλιο | {count} σχόλια"
  share: Κοινοποίηση
en:
  image:
    of: "{title}"
  comments:
    count: "{count} comments | {count} comment | {count} comments"
  share: Share
</i18n>
