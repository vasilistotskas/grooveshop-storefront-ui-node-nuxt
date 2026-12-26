<script lang="ts" setup>
/**
 * The store's sections of an account page, at the width of the account's column
 * (`PageSection/Stack`). Nothing waits for them: the server has their document
 * for a second at most, for their place to be in its HTML, and the browser
 * draws the page without it. One nobody saved, or that cannot be read, or that
 * is late, is no section. The document is the store's and the same for
 * everybody: nothing of the customer is in it. A video in a text stays a link,
 * so no other site is on the page.
 */
const props = defineProps<{ pageType: 'account' | 'account-page' }>()

// What the parent reads is there before the wait: nothing is exposed after one.
const saved = shallowRef<Pick<Awaited<ReturnType<typeof useBuilderSections>>, 'sections'>>()
const { anchor, below } = useSectionsAroundAnchor(() => saved.value?.sections.value ?? [], props.pageType)
const drawn = computed(() => videosAsLinks(below.value))
defineExpose({ anchor })

saved.value = await useBuilderSections(props.pageType, { hold: false, within: PRIVATE_SECTIONS_WITHIN_MS })
</script>

<template>
  <StorefrontSectionsBelow v-if="drawn.length">
    <!-- Lazy: an account no store saved loads nothing of the sections. -->
    <LazyPageSectionStack
      :sections="drawn"
      placement="below-content"
    />
  </StorefrontSectionsBelow>
</template>
