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

const { t } = useStoreI18n('components/PageSection/Action/OpenWindow')
const toast = useToast()
const { windowOf, sourceOf } = usePageWindows()
const draws = useElementDraws()
const onCanvas = useBuilderSurface() === 'canvas'

const target = computed(() => {
  const found = props.action.window === undefined ? undefined : windowOf(props.action.window)
  return found && draws.opens(found) ? found : undefined
})
provideFormSource(() => props.action.window === undefined ? undefined : sourceOf(props.action.window))
const title = computed(() => target.value?.part.title as string | undefined)

const { opened, asked, loading, opener, ask } = useWindowOpening(() => target.value?.type, () => {
  showOrUpdateToast(toast, 'window:failed', { title: t('failed.title'), description: t('failed.description'), color: 'error', icon: 'i-lucide-circle-alert' })
})
</script>

<template>
  <slot
    v-if="target"
    :label="label || title!"
    :control="{
      'onClick': ask,
      loading,
      'aria-haspopup': 'dialog',
      'aria-expanded': opened ? 'true' : 'false',
    }"
  />
  <slot
    v-else-if="onCanvas"
    :label="[label, t('lost')].filter(Boolean).join(': ')"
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

<i18n lang="yaml">
el:
  lost: δεν ανοίγει τίποτα, το παράθυρο λείπει, είναι κρυφό ή κενό
  failed:
    title: Δεν άνοιξε
    description: Έλεγξε τη σύνδεσή σου και φόρτωσε ξανά τη σελίδα.
en:
  lost: opens nothing, its window is missing, hidden or empty
  failed:
    title: It did not open
    description: Check your connection and load the page again.
</i18n>
