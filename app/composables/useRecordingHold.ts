/**
 * What a page says while it shows something the store has promised not to read
 * (the answers of a post's quiz): nothing on it is recorded. Microsoft Clarity
 * follows `held` (`setupClarityConsent`), so the page needs to know nothing of
 * the trackers.
 *
 * The hold is for the whole page, not for the part's own component: a part that
 * hydrates late is drawn, and can be pressed, before its code runs.
 */
export function useRecordingHold() {
  /** How many parts ask for it now: the next page's may begin before the last one's ends. */
  const holds = useState('recording-holds', () => 0)
  const held = computed(() => holds.value > 0)

  /** Holds while `active` is true, until the scope it is called in ends. At once: before the part is drawn. */
  function holdWhile(active: () => boolean) {
    if (import.meta.server) return
    watch(active, (on, _, onCleanup) => {
      if (!on) return
      holds.value++
      onCleanup(() => {
        holds.value--
      })
    }, { immediate: true, flush: 'sync' })
  }

  return { held, holdWhile }
}
