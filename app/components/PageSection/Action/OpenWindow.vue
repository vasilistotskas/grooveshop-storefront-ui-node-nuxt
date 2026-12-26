<script lang="ts" setup>
/**
 * A button that opens a window of the page (`modal`, `slideover`), wherever on
 * it either stands: its own button and any other the merchant points at it.
 * The window itself is drawn here, over the page, once it is first asked for:
 * a page carries no more of it than what the merchant wrote. One that has
 * nothing to show is not opened, so its button is not there either; on the
 * editor's preview it says why.
 */
const props = defineProps<{
  action: WindowButtonAction
  /** The merchant's words, or none: then the title of the window. */
  label?: string
}>()

defineSlots<{ default(props: ButtonActionDrawing): unknown }>()

const { t } = useI18n({ useScope: 'global' })
const { windowOf } = usePageWindows()
const draws = useElementDraws()
const onCanvas = useBuilderSurface() === 'canvas'

const target = computed(() => {
  const found = props.action.window === undefined ? undefined : windowOf(props.action.window)
  return found && draws.opens(found) ? found : undefined
})
const title = computed(() => target.value?.part.title as string | undefined)

const { opened, asked, loading, opener, ask, prepare } = useWindowOpening(() => target.value?.type)
</script>

<template>
  <slot
    v-if="target"
    :label="label || title!"
    :control="{
      'onClick': ask,
      'onPointerenter': prepare,
      'onFocus': prepare,
      loading,
      'aria-haspopup': 'dialog',
      'aria-expanded': opened ? 'true' : 'false',
    }"
  />
  <slot
    v-else-if="onCanvas"
    :label="[label, t('builder_canvas.lost_window')].filter(Boolean).join(': ')"
    :control="{ onClick: async () => {}, icon: 'i-lucide-triangle-alert' }"
  />
  <LazyPageSectionWindow
    v-if="target && asked"
    v-model:open="opened"
    :type="target.type"
    :part="target.part"
    :opener="opener"
  />
</template>
