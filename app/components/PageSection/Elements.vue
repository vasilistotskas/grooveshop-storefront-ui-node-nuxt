<script lang="ts" setup>
/**
 * The elements a merchant put in one place (a free section, a card), in their
 * order. Small ones (a button, a badge, an icon) stand side by side and wrap,
 * each as wide as what it says; one that needs the width (a card, a text, a
 * grid) takes a row of its own (`UiBinding.wide`). So two buttons make a row,
 * and no button is ever stretched.
 *
 * One that draws nothing yet is left out of the page, and on the editor's
 * preview stands as a note.
 */
const props = defineProps<{
  elements: readonly ElementItem[] | undefined
  /** Where each row stands: left out, at the edge the text is read from. */
  align?: 'center' | 'end'
  /** The class of the space between them, where the merchant chose one (`elementsGap`). */
  gap?: string
}>()

const onCanvas = useBuilderSurface() === 'canvas'
const draws = useElementDraws()
const shown = computed(() => (props.elements ?? []).filter(item => onCanvas || draws(item)))
const ALIGNED = { center: 'justify-center text-center', end: 'justify-end text-end' } as const
</script>

<template>
  <div
    v-if="shown.length"
    :class="['flex w-full flex-wrap items-center', gap ?? 'gap-x-3 gap-y-5', ELEMENTS_FIT, align && ALIGNED[align]]"
  >
    <PageSectionElement
      v-for="item in shown"
      :key="item.part.nodeId"
      :type="item.type"
      :part="item.part"
      :look="FREE_LOOKS[item.type]"
      noted
      :class="UI_BINDINGS[item.type]?.wide && 'w-full'"
    />
  </div>
</template>
