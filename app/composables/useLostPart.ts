const NOTICE_ID = 'lost-part'

/** Whether a part of the page has no script and the page stays all the same (`plugins/chunk-reload.client.ts`). */
export const useLostPart = () => useState('lost-part', () => false)

/**
 * Tells the visitor that a part of the page did not load, with a button that
 * loads the page again: a menu that never opens says nothing by itself. One
 * notice for every design, in the toaster `app.vue` gives them all, until it is
 * closed or used, or nothing is missing any more; what is lost after that is told
 * again. Itself lost with a script it needs, it says nothing.
 */
export function useLostPartNotice(): void {
  if (import.meta.server) return
  const lost = useLostPart()
  const toast = useToast()
  const { t } = useNuxtApp().$i18n
  onNuxtReady(() => watch(lost, (isLost) => {
    if (!isLost) return toast.remove(NOTICE_ID)
    toast.add({
      'id': NOTICE_ID,
      'title': t('error.part_lost.title'),
      'description': t('error.part_lost.description'),
      'icon': 'i-lucide-unplug',
      'color': 'warning',
      'duration': 0,
      'actions': [{ label: t('error.part_lost.reload'), color: 'neutral', variant: 'outline', onClick: () => reloadNuxtApp({ force: true }) }],
      'onUpdate:open': (open: boolean) => {
        lost.value = open
      },
    })
  }, { immediate: true }))
}
