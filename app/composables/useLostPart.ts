/** Whether a part of the page has no script and the page stays all the same (`plugins/chunk-reload.client.ts`). */
export const useLostPart = () => useState('lost-part', () => false)

/**
 * Tells the visitor that a part of the page did not load, with a button that
 * loads the page again: a menu that never opens says nothing by itself. One
 * notice for every design, in the toaster `app.vue` gives them all, until it is
 * closed or used, or nothing is missing any more; what is lost after that is told
 * again. While something is under way on the page (`usePageHold`) it has no button,
 * which would cut that off. Itself lost with a script it needs, it says nothing.
 */
export function useLostPartNotice(): void {
  if (import.meta.server) return
  const lost = useLostPart()
  const { held } = usePageHold()
  const toast = useToast()
  const { t } = useNuxtApp().$i18n
  const told = () => held.value
    ? { description: t('error.part_lost.under_way'), actions: [] }
    : {
        description: t('error.part_lost.description'),
        actions: [{ label: t('error.part_lost.reload'), color: 'neutral' as const, variant: 'outline' as const, onClick: () => reloadNuxtApp({ force: true }) }],
      }
  // Each notice has an id of its own: `remove` takes away what has the id 200 ms later, a notice made since too.
  let shown: ReturnType<typeof toast.add>['id'] | undefined
  watch(held, () => {
    if (shown !== undefined) toast.update(shown, { ...told(), duration: 0 })
  })
  onNuxtReady(() => watch(lost, (isLost) => {
    if (!isLost) {
      if (shown !== undefined) toast.remove(shown)
      shown = undefined
      return
    }
    const notice = toast.add({
      'title': t('error.part_lost.title'),
      'icon': 'i-lucide-unplug',
      'color': 'warning',
      'duration': 0,
      ...told(),
      'onUpdate:open': (open: boolean) => {
        if (!open && shown === notice.id) lost.value = false
      },
    })
    shown = notice.id
  }, { immediate: true }))
}
