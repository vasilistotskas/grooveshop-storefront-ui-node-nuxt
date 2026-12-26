<script lang="ts" setup>
/**
 * The `blog_posts` element: posts the page route read (`posts`, a data
 * setting), each a card of Nuxt UI in the store's theme, by the room there is
 * and not by the screen. Its picture goes through Media Stream at the store's
 * crop, as every cover does.
 */
const props = defineProps<{ part: UiPart | undefined }>()

const mark = useBuilderMark()
const { locale } = useI18n({ useScope: 'global' })
const localePath = useLocalePath()
const { blogPostUrl } = useUrls()
const { formatDate } = useShopDate()
const coverPosition = useBlogCoverPosition()
const level = useElementHeading(() => false)

const posts = computed(() => (props.part?.posts as ResolvedQuery<BlogPost> | undefined)?.items ?? [])
const rows = computed(() => props.part?.orientation === 'vertical')
const titleOf = (post: BlogPost) => extractTranslated(post, 'title', locale.value) ?? ''

const ui = computed(() => ({
  // In rows down to the width of a phone: half a desk has room for a picture and a title.
  root: rows.value ? 'grid grid-cols-1 items-center gap-x-0 lg:grid-cols-1 @sm:grid-cols-[2fr_3fr]!' : 'h-full',
  header: rows.value ? '@sm:aspect-auto @sm:h-full @sm:min-h-28' : '',
  body: 'p-4 sm:p-4 lg:px-4',
  title: 'text-base wrap-anywhere',
  date: 'text-toned',
}))
</script>

<template>
  <div
    v-if="part && posts.length"
    v-bind="mark(part)"
    class="@container w-full text-start"
  >
    <UBlogPosts
      :orientation="rows ? 'vertical' : 'horizontal'"
      :ui="{ base: rows ? `
        gap-4
        lg:gap-y-4
      ` : `
        grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-6
        sm:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]
        lg:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] lg:gap-y-6
      ` }"
    >
      <UBlogPost
        v-for="post in posts"
        :key="post.id"
        :as="{ title: `h${level}` }"
        :title="titleOf(post)"
        :to="localePath({ path: blogPostUrl(post.id, post.slug) })"
        :date="post.publishedAt ?? undefined"
        :orientation="rows ? 'horizontal' : 'vertical'"
        :variant="(part.variant as 'soft' | 'naked' | undefined)"
        :ui="ui"
      >
        <template #header>
          <ImgWithFallback
            :src="post.mainImagePath"
            alt=""
            :width="400"
            :height="225"
            fit="cover"
            :modifiers="{ position: coverPosition }"
            densities="x1 x2"
            sizes="xs:300px lg:33vw xl:390px"
            loading="lazy"
            class="size-full object-cover"
          />
        </template>
        <!-- The library writes a date in its own time zone: the shop's is the one every other page has. -->
        <template
          v-if="post.publishedAt"
          #date
        >
          {{ formatDate(post.publishedAt, { dateStyle: 'medium' }) }}
        </template>
      </UBlogPost>
    </UBlogPosts>
  </div>
</template>
