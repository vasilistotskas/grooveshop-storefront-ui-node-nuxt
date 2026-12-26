<script lang="ts" setup>
/**
 * The store's footer region (`group:footer`): its footer, drawn by its design
 * (`resolveChrome('footer')`), and the sections of its own above and below it.
 * The footer is the group's working part (`groupAnchor`), so it is here once
 * whatever the store saved, and with nothing saved, or nothing readable, it is
 * the design's standard one.
 *
 * Only a store that added sections loads what draws them. They stay off a page
 * a mail or a payment opens, which takes no section that may load another site
 * or sell: every address that holds a secret (`isPrivateUrl`), and a page that
 * says so itself (`footerSections: false`).
 */
const props = defineProps<{
  /** The footer alone, without the store's sections: an error that is not a 404. */
  alone?: boolean
}>()

const { footerSettings, footerAbove, footerBelow } = useNavigation()
const tenantStore = useTenantStore()
const route = useRoute()
const surface = useBuilderSurface()

const footer = computed(() => resolveChrome('footer', tenantStore.schemaName))
const takesSections = computed(() => !props.alone && route.meta.footerSections !== false && !isPrivateUrl(route.fullPath))
const above = computed(() => takesSections.value ? footerAbove.value : [])
const below = computed(() => takesSections.value ? footerBelow.value : [])
// One document, over and under the footer: a button in one opens a window of another (`usePageWindows`), and a menu of the store is read for them.
providePageSections(() => [...above.value, ...below.value])

// On the editor's preview a click on the footer picks it; the sections beside it mark themselves.
const preview = useBuilderCanvasPreview()
const mark = computed(() => {
  const node = preview.value?.navigation.nodes?.footer
  return surface === 'canvas' && node ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node } : undefined
})
</script>

<template>
  <LazyChromeFooterSections
    v-if="above.length"
    :sections="above"
  />
  <div
    v-if="mark"
    v-bind="mark"
  >
    <component
      :is="footer"
      v-bind="footerSettings"
    />
  </div>
  <component
    :is="footer"
    v-else
    v-bind="footerSettings"
  />
  <LazyChromeFooterSections
    v-if="below.length"
    :sections="below"
    last
  />
</template>
