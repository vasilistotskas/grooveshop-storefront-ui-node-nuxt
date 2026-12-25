<script lang="ts" setup>
/**
 * The posts of a band in webside's own cards (`blog_post_list`, `resolvePart`),
 * in the grid the blog's own list draws.
 *
 * Below the fold of the page it sits on, so every card lazy-loads at the
 * default priority and keeps the real LCP's bandwidth.
 */
const props = defineProps<{
  posts: readonly BlogPost[]
}>()

const { isMobileOrTablet } = useDevice()

const BlogPostCard = computed(() =>
  isMobileOrTablet.value ? resolveComponent('WebsideBlogPostCardMobile') : resolveComponent('WebsideBlogPostCardDesktop'),
)

// The shopper's likes among the posts on screen, for each card's button.
useLikedBlogPosts(() => props.posts.map(post => post.id))
</script>

<template>
  <ol
    class="
      grid w-full grid-cols-1 items-center justify-center gap-8
      sm:grid-cols-1
      md:grid-cols-2 md:p-0!
      lg:grid-cols-2
      xl:grid-cols-3
    "
  >
    <Component
      :is="BlogPostCard"
      v-for="post in posts"
      :key="post.id"
      img-loading="lazy"
      :post="post"
    />
  </ol>
</template>
