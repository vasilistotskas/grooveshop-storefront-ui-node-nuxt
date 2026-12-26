<script lang="ts" setup>
/**
 * The store's header or footer region (`group:header`, `group:footer`): the
 * header or the footer itself, drawn by its design (`resolveChrome`), and the
 * sections of the store's own above and below it. It is the group's working
 * part (`groupAnchor`), so it is here once whatever the store saved, and with
 * nothing saved, or nothing readable, it is the design's standard one.
 *
 * Only a store that added sections loads what draws them. They stay off a page
 * a mail or a payment opens, which takes no section that may load another site
 * or sell: every address that holds a secret (`isPrivateUrl`), and a page that
 * says so itself (`groupSections: false`). The checkout and the
 * sign-in have layouts of their own, with neither region.
 */
const { group, alone = false } = defineProps<{
  group: AnchoredGroup
  /** The header or the footer alone, without the store's sections: an error that is not a 404. */
  alone?: boolean
}>()

const { settings, above: sectionsAbove, below: sectionsBelow } = useNavigation().regions[group]
const tenantStore = useTenantStore()
const route = useRoute()

const CHROME = { header: 'navbar', footer: 'footer' } as const satisfies Record<AnchoredGroup, ChromeKey>
const part = computed(() => resolveChrome(CHROME[group], tenantStore.schemaName))
const takesSections = computed(() => !alone && route.meta.groupSections !== false && !isPrivateUrl(route.fullPath))
const above = computed(() => takesSections.value ? sectionsAbove.value : [])
const below = computed(() => takesSections.value ? sectionsBelow.value : [])
// One document, over and under the header or the footer: a button in one opens a window of another (`usePageWindows`), and a menu of the store is read for them.
providePageSections(() => [...above.value, ...below.value])

// On the editor's preview a click on the header or the footer picks it; the sections beside it mark themselves.
// The mark has no box of its own (`contents`): a header that follows the page is held by the page, and a design's may be more than one element.
const surface = useBuilderSurface()
const preview = useBuilderCanvasPreview()
const mark = computed(() => {
  const node = preview.value?.navigation.nodes?.[group]
  return surface === 'canvas' && node ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node } : undefined
})
</script>

<template>
  <LazyChromeGroupSections
    v-if="above.length"
    :sections="above"
    :place="`${group}_above`"
  />
  <div
    v-if="mark"
    v-bind="mark"
    class="contents"
  >
    <component
      :is="part"
      v-bind="settings"
    />
  </div>
  <component
    :is="part"
    v-else
    v-bind="settings"
  />
  <LazyChromeGroupSections
    v-if="below.length"
    :sections="below"
    :place="`${group}_below`"
  />
</template>
