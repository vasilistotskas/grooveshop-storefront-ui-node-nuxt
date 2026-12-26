/** The scripts a window is drawn with; the browser asks for each once. */
const load = (type: string) => Promise.all([import('~/components/PageSection/Window.vue'), UI_LOADERS[type]!()])

/**
 * Opening a window at the press of a button, which waits for its script. Not
 * asked for sooner: a script that cannot be had loads the page again
 * (`chunk-reload.client.ts`), which nobody's pointer may do in passing. Where the
 * page has been loaded again already, `failed` is told. The button has the
 * focus when the window opens, whichever browser this is (Safari gives a
 * pressed button none), and gets it back when it closes. A window closes when
 * the page goes elsewhere, as by a link in it.
 */
export function useWindowOpening(type: () => string | undefined, failed: () => void) {
  const opened = ref(false)
  /** Opened once: the window stays then, closed, so it can leave as it came. */
  const asked = ref(false)
  const loading = ref(false)
  const opener = shallowRef<HTMLElement>()
  const route = useRoute()
  let request = 0

  function cancel() {
    request++
    loading.value = false
    opened.value = false
  }

  async function ask(event: MouseEvent): Promise<void> {
    const name = type()
    if (name === undefined || loading.value) return
    const current = ++request
    opener.value = event.currentTarget as HTMLElement
    loading.value = true
    try {
      await load(name)
    }
    catch (error) {
      if (!isChunkLoadError(serializeClientError(error))) throw error
      if (current === request) failed()
      return
    }
    finally {
      if (current === request) loading.value = false
    }
    // The button was off while it waited, and one that is off takes no focus.
    await nextTick()
    if (current !== request) return
    opener.value.focus()
    asked.value = true
    opened.value = true
  }

  watch(() => route.fullPath, cancel, { flush: 'sync' })
  onBeforeUnmount(cancel)

  return { opened, asked, loading, opener, ask }
}
