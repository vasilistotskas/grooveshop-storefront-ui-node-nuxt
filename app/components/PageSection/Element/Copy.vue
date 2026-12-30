<script lang="ts" setup>
/**
 * A copy of what a moving row holds, there to fill it: for the eye alone.
 * A screen reader and the keyboard meet the first only, but a press on a copy
 * works, since the visitor cannot tell it from the first.
 */
const box = useTemplateRef<HTMLElement>('box')
// Copies are hidden from screen readers and carry no editor text marks.
provideBuilderMark(false)
const started = ref(false)
const passOver = () => box.value?.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex]').forEach((node) => {
  node.tabIndex = -1
})

onMounted(() => {
  passOver()
  started.value = true
})
useMutationObserver(box, passOver, { childList: true, subtree: true })
</script>

<template>
  <div
    ref="box"
    aria-hidden="true"
    :inert="!started || undefined"
    class="contents"
  >
    <slot />
  </div>
</template>
