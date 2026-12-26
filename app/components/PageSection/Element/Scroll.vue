<script lang="ts" setup>
/**
 * What is wider than its place (a table) scrolls in it, so the page never
 * does. While there is something to scroll to it takes the keyboard, and says
 * what it is.
 */
defineProps<{ label: string }>()

const box = useTemplateRef<HTMLElement>('box')
const inside = computed(() => box.value?.firstElementChild as HTMLElement | null | undefined)
const scrolls = ref(false)
const measure = () => {
  scrolls.value = !!box.value && box.value.scrollWidth > box.value.clientWidth
}
useResizeObserver([box, inside], measure)
</script>

<template>
  <div
    ref="box"
    :role="scrolls ? 'region' : undefined"
    :aria-label="scrolls ? label : undefined"
    :tabindex="scrolls ? 0 : undefined"
    class="
      w-full max-w-full overflow-x-auto outline-primary/25
      focus-visible:outline-3
    "
  >
    <slot />
  </div>
</template>
