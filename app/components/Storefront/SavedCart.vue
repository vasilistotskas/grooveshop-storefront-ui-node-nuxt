<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * A cart its store saved: the design's own (the anchor, always first), and
 * below it the store's sections, which cannot hold it up or take it away:
 *
 * - the browser draws them, after the cart is there, all together and in a
 *   place the server kept for them (`useKeptPlace`), so nothing moves when they
 *   come;
 * - one that throws takes only itself away (`PageSection/Boundary.vue`), and one
 *   that has not finished in `PRIVATE_SECTIONS_TOGETHER_MS` keeps the others
 *   waiting no longer: from then on each is drawn as it comes;
 * - a video in a text stays a link, so no other site is on the page.
 */
const props = defineProps<{ body: Component, sections: BuilderSection[] }>()

const tenantStore = useTenantStore()
const { anchor, below } = useSectionsAroundAnchor(() => props.sections, 'cart')
const drawn = computed(() => below.value.map(section => ({ ...section, embeddedVideos: [] })))
/** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
const extras = computed(() => anchor.value.props.extras as ElementGroupProps | undefined)

/** In the design's frame, without a breadcrumb: the cart above has its own. */
const StoreSections = () => h(resolveChrome('page_frame', tenantStore.schemaName), { sections: drawn.value }, { trail: () => [] })

const { attrs, fill } = useKeptPlace(useTemplateRef<HTMLElement>('place'))
const apart = ref(false)
const { start, stop } = useTimeoutFn(() => {
  apart.value = true
}, PRIVATE_SECTIONS_TOGETHER_MS, { immediate: false })
onMounted(() => {
  start()
})

function onTogether(): void {
  stop()
  fill()
}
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
    <div
      v-if="drawn.length"
      ref="place"
      v-bind="attrs"
    >
      <ClientOnly>
        <Suspense
          v-if="!apart"
          @resolve="onTogether"
        >
          <StoreSections />
        </Suspense>
        <StoreSections
          v-else
          @vue:mounted="fill"
        />
      </ClientOnly>
    </div>
  </div>
</template>
