<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A cart its store saved: the design's own (the anchor, always first), and
 * below it the store's sections (`Storefront/SectionsBelow`). A video in a text
 * stays a link, so no other site is on the page.
 */
const props = defineProps<{ body: Component, sections: BuilderSection[] }>()

const { anchor, below } = useSectionsAroundAnchor(() => props.sections, 'cart')
const drawn = computed(() => videosAsLinks(below.value))
/** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
const extras = computed(() => anchor.value.props.extras as ElementGroupProps | undefined)
</script>

<template>
  <div>
    <PageSectionAnchorMark :section="anchor">
      <component
        :is="body"
        saved
        :extras="extras"
      />
    </PageSectionAnchorMark>
    <StorefrontSectionsBelow v-if="drawn.length">
      <StorefrontSectionBands :sections="drawn" />
    </StorefrontSectionsBelow>
  </div>
</template>
