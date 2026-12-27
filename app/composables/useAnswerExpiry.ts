/** The longest delay `setTimeout` keeps (a signed 32-bit count of ms); a longer one fires at once. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1

/** How long to wait before the one further request for an answer Django still gave as it was. */
export const ANSWER_RETRY_MS = 10_000

/** A moment as the API gives it; none where an answer states no end. */
type AnswerMoment = string | null | undefined

/** The answer, as `useApi` returns it. */
interface KeptAnswer<T> {
  data: Ref<T>
  error: Readonly<Ref<unknown>>
  refresh: () => Promise<unknown>
}

/**
 * For an answer that says until when it holds (a delivery date, the price an
 * offer makes), on a page that stays open past that moment: whether one of its
 * moments has passed, and the refetch that follows.
 *
 * - Judged in the browser once the page is mounted, so hydration agrees with
 *   the server's render, and turned at that very moment by a timer, never by a
 *   clock that ticks past it. A timer stands still while the device sleeps or the
 *   browser keeps the page away, so it is judged again when the page is shown.
 * - Then the answer is asked for again. The refetch reaches Django: the app's
 *   fetcher keeps the browser's cache out (`bypassBrowserCache`), and the route
 *   keeps no answer past its moment (`defineCachedRoute`'s `validUntil`). For a
 *   page kept past it, once that page has hydrated.
 * - A shopper's clock a little ahead of the server's asks before the moment and
 *   gets the same answer: it is asked for once more, after a pause, and then
 *   never in a loop. So is one that did not come, and what the page had stays
 *   meanwhile, but for what has passed. A refusal of Django's is an answer:
 *   there is nothing of it left to show.
 *
 * Call it before the first `await` of an async composable: what it returns may
 * be called after one, and is disposed with the component.
 */
export function useAnswerExpiry() {
  const nuxtApp = useNuxtApp()
  const mounted = useMounted()
  const inPageScope = useSetupScope()

  /** *moments* are all the answer states now; the result says of each whether it has passed. */
  return <T>(moments: () => readonly AnswerMoment[], { data, error, refresh }: KeptAnswer<T>) => {
    /** The clock when the last of them passed. */
    const passedAt = shallowRef(-Infinity)
    const hasPassed = (moment: AnswerMoment) => !!moment && Date.parse(moment) <= passedAt.value

    const next = computed(() => {
      if (!mounted.value) return undefined
      const ahead = moments().flatMap(moment => moment && !hasPassed(moment) ? [Date.parse(moment)] : [])
      return ahead.length ? Math.min(...ahead) : undefined
    })

    /** Asks again; says whether what is there now is no better. Nuxt puts the default in place of an answer that did not come. */
    const ask = async () => {
      const had = data.value
      await refresh()
      if (error.value && !wasRefused(error.value)) {
        data.value = had
        return true
      }
      return moments().some(hasPassed)
    }

    inPageScope(() => {
      const tab = useDocumentVisibility()
      /** How often the browser has brought the page back as it was. */
      const kept = shallowRef(0)
      useEventListener('pageshow', ({ persisted }) => {
        if (persisted) kept.value++
      })

      watch([next, tab, kept] as const, ([at], _before, onCleanup) => {
        if (at === undefined) return
        let timer: ReturnType<typeof setTimeout> | undefined
        const judge = () => {
          const left = at - Date.now()
          // A delay past setTimeout's limit fires at once: wait the limit, then judge again.
          if (left > 0) timer = setTimeout(judge, Math.min(left, MAX_TIMER_DELAY_MS))
          else passedAt.value = Date.now()
        }
        onCleanup(() => clearTimeout(timer))
        judge()
      }, { immediate: true })

      watch(passedAt, async (_at, _before, onCleanup) => {
        let left = false
        let retry: ReturnType<typeof setTimeout> | undefined
        onCleanup(() => {
          left = true
          clearTimeout(retry)
        })
        // While a page hydrates, Nuxt answers a refresh from that page's own payload.
        if (nuxtApp.isHydrating) await new Promise<void>(resolve => onNuxtReady(resolve))
        if (left) return
        if (await ask() && !left) retry = setTimeout(() => void ask(), ANSWER_RETRY_MS)
      })
    })
    return hasPassed
  }
}
