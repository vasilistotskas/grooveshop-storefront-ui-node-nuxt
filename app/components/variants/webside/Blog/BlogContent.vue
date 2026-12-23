<script lang="ts" setup>
/**
 * BlogContent - A wrapper component for blog post HTML content
 *
 * This component is designed to be used with lazy hydration strategies
 * (hydrate-never, hydrate-on-visible) since blog content is static HTML
 * that doesn't require client-side interactivity.
 *
 * @example
 * ```vue
 * <LazyBlogContent hydrate-never :html="transformedHtml" />
 * ```
 */
const props = defineProps<{
  /** The transformed HTML content to render */
  html: string
  /** What Django knows of the videos in `html` (the record's `embeddedVideos`). */
  embeddedVideos: readonly EmbeddedVideo[]
  /** Open the first FAQ accordion when the store's `blogFaqFirstOpen` preference is on. */
  openFirstFaq?: boolean
}>()

const { sanitizeArticle } = useHtmlContent()

// ``sanitizeRichHtml``, not a bare ``DOMPurify.sanitize``: the bare
// call drops embedded video, because ``iframe`` is not in
// DOMPurify's default allow-list. See shared/utils/embeds.ts.
const sanitizedHtml = computed(() => sanitizeArticle(props.html, props.embeddedVideos, { openFirstFaq: props.openFirstFaq }))
</script>

<template>
  <div
    class="article"
    v-html="sanitizedHtml"
  />
</template>
