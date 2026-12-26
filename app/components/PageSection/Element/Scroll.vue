<script lang="ts" setup>
/**
 * What is larger than its place scrolls in it: what is wider (a table), so the
 * page never does, or what is taller (`upright`, a window's inside). While
 * there is something to scroll to it takes the keyboard, and says what it is.
 */
const props = defineProps<{ label: string, upright?: boolean }>()

const box = useTemplateRef<HTMLElement>('box')
const inside = computed(() => box.value?.firstElementChild as HTMLElement | null | undefined)
const scrolls = ref(false)
const measure = () => {
  const { scrollWidth = 0, clientWidth = 0, scrollHeight = 0, clientHeight = 0 } = box.value ?? {}
  scrolls.value = props.upright ? scrollHeight > clientHeight : scrollWidth > clientWidth
}
useResizeObserver([box, inside], measure)
</script>

<template>
  <div
    ref="box"
    :role="scrolls ? 'region' : undefined"
    :aria-label="scrolls ? label : undefined"
    :tabindex="scrolls ? 0 : undefined"
    :class="[
      `
        w-full max-w-full outline-primary/25
        focus-visible:outline-3
      `,
      upright ? 'min-h-0 overflow-y-auto -outline-offset-3' : `overflow-x-auto`,
    ]"
  >
    <slot />
  </div>
</template>
