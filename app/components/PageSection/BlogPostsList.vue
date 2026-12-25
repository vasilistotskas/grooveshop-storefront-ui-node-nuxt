<script lang="ts" setup>
/**
 * `blog_posts_list`: the band of posts (`PageSection/BlogPosts`) with its cards
 * drawn by the design (`blog_post_list`, `resolvePart`): the platform's teaser
 * unless the design has cards of its own, as webside does. The magazine look
 * draws its season cards in every design.
 */
const props = defineProps<{
  heading?: string
  subheading?: string
  seeAllButton?: ButtonElementProps
  surface?: 'default' | 'muted'
  colorScheme?: SectionColorScheme
  posts: ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>
  loadMore?: boolean
  look?: 'magazine'
}>()

const list = useDesignPart('blog_post_list')
</script>

<template>
  <PageSectionBlogPosts v-bind="props">
    <template
      v-if="look !== 'magazine'"
      #posts="input"
    >
      <component
        :is="list.component"
        v-bind="list.props(input)"
      />
    </template>
  </PageSectionBlogPosts>
</template>
