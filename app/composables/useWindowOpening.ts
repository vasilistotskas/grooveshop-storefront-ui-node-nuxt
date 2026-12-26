/** The scripts a window is drawn with; the browser asks for each once. */
const load = (type: string) => Promise.all([import('~/components/PageSection/Window.vue'), UI_LOADERS[type]!()])

/**
 * Opening a window at the press of a button: its script is asked for when the
 * visitor heads for the button, and once more at the press, which waits for
 * it. The button has the focus when the window opens, whichever browser this
 * is (Safari gives a pressed button none), and gets it back when it closes.
 * A window closes when the page goes elsewhere, as by a link in it.
 */
export function useWindowOpening(type: () => string | undefined) {
  const opened = ref(false)
  /** Opened once: the window stays then, closed, so it can leave as it came. */
  const asked = ref(false)
  const loading = ref(false)
  const opener = shallowRef<HTMLElement>()
  const route = useRoute()

  /** What fails here fails at the press too, which is when it matters. */
  const prepare = () => {
    const name = type()
    if (name !== undefined) load(name).catch(() => undefined)
  }

  async function ask(event: MouseEvent): Promise<void> {
    const name = type()
    if (name === undefined || loading.value) return
    opener.value = event.currentTarget as HTMLElement
    loading.value = true
    try {
      await load(name)
    }
    finally {
      loading.value = false
    }
    // The button was off while it waited, and one that is off takes no focus.
    await nextTick()
    opener.value.focus()
    asked.value = true
    opened.value = true
  }

  watch(() => route.fullPath, () => {
    opened.value = false
  })

  return { opened, asked, loading, opener, ask, prepare }
}
