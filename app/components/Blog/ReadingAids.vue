<script setup lang="ts">
/**
 * The reading aids of a long post: a bar at the top edge that fills as the
 * article is read, and a button back to the top after the first screen.
 * Drawn by every design's post page, inside the element that holds the
 * article's text and is marked `data-reading-body`, and only for a store with
 * the `blogReadingAids` preference.
 *
 * The bar is CSS alone, a view timeline of that element; a browser without
 * one, and a reader who asks for less motion, gets no bar.
 */
const props = defineProps<{
  /** The post's heading, where the keyboard focus goes. It takes focus (`tabindex="-1"`). */
  title: HTMLElement | null
}>()

const { t } = useStoreI18n('components/Blog/ReadingAids')

const { y } = useWindowScroll()
const { height } = useWindowSize()
const systemMotion = usePreferredReducedMotion()
const { preferences } = useAccessibilityPreferences()

// Kept while it has the focus: a button that hides would drop it.
const focused = ref(false)
const shown = computed(() => focused.value || y.value > height.value)

function toTop() {
  const still = systemMotion.value === 'reduce' || preferences.value.motion
  window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' })
  focused.value = false
  props.title?.focus({ preventScroll: true })
}
</script>

<template>
  <div
    data-reading-progress
    aria-hidden="true"
    class="
      pointer-events-none fixed inset-x-0 top-0 z-60 hidden h-1 origin-left
      bg-secondary
    "
  />
  <ClientOnly>
    <UButton
      v-show="shown"
      :label="t('top')"
      :aria-label="t('label')"
      icon="i-lucide-arrow-up"
      color="neutral"
      class="
        fixed bottom-(--dock-stack) left-1/2 z-40 min-h-11 -translate-x-1/2
        rounded-full shadow-lg
      "
      @focus="() => { focused = true }"
      @blur="() => { focused = false }"
      @click="toTop"
    />
  </ClientOnly>
</template>

<style>
@supports (animation-timeline: view()) {
  [data-reading-body] {
    view-timeline: --reading-body block;
  }

  @media (prefers-reduced-motion: no-preference) {
    :root:not(.a11y-motion) [data-reading-progress] {
      display: block;
      animation-name: reading-progress;
      animation-timing-function: linear;
      animation-fill-mode: both;
      animation-timeline: --reading-body;
      /* From the text's top at the screen's top to its end at the bottom. */
      animation-range: contain 0% contain 100%;
    }
  }

  @keyframes reading-progress {
    from { scale: 0 1; }
    to { scale: 1 1; }
  }
}
</style>

<i18n lang="yaml">
el:
  top: Πάνω
  label: Πάνω, στην αρχή του άρθρου
en:
  top: Top
  label: Top, back to the start of the article
</i18n>
