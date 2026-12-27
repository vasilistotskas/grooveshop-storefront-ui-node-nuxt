/**
 * The place of something the browser draws below a page once the page is there,
 * kept from the server's HTML on, so that nothing a visitor sees moves when it
 * comes: `attrs` for the box around it, `fill` for when it is drawn.
 *
 * The box is a window high, so what follows it (the footer) starts below the
 * fold. Once filled it is as high as what it holds, and at least what of it was
 * in the window, so that what follows does not come up into it; and a visitor
 * already scrolled to where the box ends keeps it as it is until its end is out
 * of their sight. What was in the window is that page's: where the box stays
 * from one page to the next (the account's), the next one measures its own.
 *
 * The editor's preview keeps none: what it draws changes with every edit.
 */
export function useKeptPlace(box: Readonly<Ref<HTMLElement | null>>) {
  const kept = ref(useBuilderSurface() !== 'canvas')
  const minHeight = ref<string>()
  let filled = false

  function letGo(): void {
    if (!kept.value || !filled || !box.value) return
    const { top, height } = box.value.getBoundingClientRect()
    /** How much of the window is below the top of the box. */
    const room = window.innerHeight - top
    if (room > height) return
    kept.value = false
    if (room > 0) minHeight.value = `${room}px`
  }
  useEventListener('scroll', letGo, { passive: true })
  const route = useRoute()
  watch(() => route.path, () => {
    minHeight.value = undefined
    letGo()
  }, { flush: 'post' })

  return {
    attrs: computed(() => ({
      class: kept.value ? 'h-lvh overflow-clip' : undefined,
      style: minHeight.value ? { minHeight: minHeight.value } : undefined,
    })),
    fill: () => {
      filled = true
      letGo()
    },
  }
}
