<script lang="ts" setup>
import type { PropType } from 'vue'

defineProps({
  posts: {
    type: Array as PropType<BlogPost[]>,
    required: true,
  },
  title: {
    type: String,
    required: false,
    default: undefined,
  },
})

const { isMobileOrTablet } = useDevice()

const BlogPostCard = computed(() =>
  isMobileOrTablet.value ? resolveComponent('WebsideBlogPostCardMobile') : resolveComponent('WebsideBlogPostCardDesktop'),
)
</script>

<template>
  <div
    class="grid"
    :class="title ? 'gap-4' : ''"
  >
    <h2
      v-if="title"
      class="
        mx-auto flex max-w-2xl text-2xl font-semibold text-primary-950
        dark:text-primary-50
      "
    >
      {{ title }}
    </h2>
    <!-- The arrows are pinned INSIDE the box. UCarousel hangs them
         outside from sm up (sm:-start-12 / sm:-end-12), and this
         carousel is 43rem wide inside a 43rem content box at 768 — zero
         margin — so the prev button sat at x=-8 and the next one ended
         at 776 in a 753px viewport. Measured on staging.webside.gr: a
         blog post scrolled sideways on a tablet. The sm: twins are what
         displace the library default; a negative inset is what
         overhang-is-clipped.spec.ts forbids outright.

         This is a webside-only bug fix, not a restyle: the render
         changes only where it was already broken.

         `w-full min-w-0`, and it needs both, as in the default design's
         copy (it says why): without them the column of this `grid` is as
         wide as the whole row of slides, and in a window under `md` on a
         computer, whose card is the wide one, the post was 912px wide. -->
    <UCarousel
      v-slot="{ item }"
      :items="posts"
      :ui="{
        item: `
          basis-full place-items-center justify-center
          md:basis-1/2
        `,
        next: `
          inset-e-2 top-2/5
          sm:inset-e-2
          md:top-1/2
        `,
        prev: `
          inset-s-2 top-2/5
          sm:inset-s-2
          md:top-1/2
        `,
      }"
      :prev="{
        color: 'neutral',
        icon: 'i-heroicons-chevron-left',
      }"
      :next="{
        color: 'neutral',
        icon: 'i-heroicons-chevron-right',
      }"
      arrows
      wheel-gestures
      class="
        relative mx-auto w-full max-w-4xl min-w-0
        md:w-172
      "
    >
      <Component
        :is="BlogPostCard"
        :as="'div'"
        :post="item"
        :img-loading="'lazy'"
        class="container"
      />
    </UCarousel>
  </div>
</template>
