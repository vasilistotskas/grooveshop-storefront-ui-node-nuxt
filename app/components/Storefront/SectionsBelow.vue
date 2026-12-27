<script lang="ts" setup>
/**
 * The place of the store's sections below the working part of a page that is
 * somebody's own (the cart, the checkout, the account), which the slot draws and which cannot
 * hold that part up or take it away:
 *
 * - the browser draws them, after the page is there, all together and in a
 *   place the server kept for them (`useKeptPlace`), so nothing moves when they
 *   come;
 * - one that throws takes only itself away (`PageSection/Boundary.vue`), and one
 *   that has not finished in `PRIVATE_SECTIONS_TOGETHER_MS` keeps the others
 *   waiting no longer: from then on each is drawn as it comes. A page the
 *   browser has yet to draw is `awaited`, and they come after it.
 */
const props = defineProps<{ awaited?: boolean }>()
const slots = defineSlots<{ default: (props: object) => VNode[] }>()
const Sections = () => slots.default({})

const { attrs, fill } = useKeptPlace(useTemplateRef<HTMLElement>('place'))
const apart = ref(false)
const { start, stop } = useTimeoutFn(() => {
  apart.value = true
}, PRIVATE_SECTIONS_TOGETHER_MS, { immediate: false })
onMounted(() => {
  whenever(() => !props.awaited, () => start(), { immediate: true })
})

function onTogether(): void {
  stop()
  fill()
}
</script>

<template>
  <div
    ref="place"
    v-bind="attrs"
  >
    <ClientOnly v-if="!awaited">
      <Suspense
        v-if="!apart"
        @resolve="onTogether"
      >
        <Sections />
      </Suspense>
      <Sections
        v-else
        @vue:mounted="fill"
      />
    </ClientOnly>
  </div>
</template>
