/** The longest delay `setTimeout` keeps (a signed 32-bit count of ms); a longer one fires at once. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1

/**
 * Whether a moment the data names (the end of an offer, the last hour of a
 * delivery date) has passed, for a page that stays open past it.
 *
 * Judged in the browser once the page is mounted, so hydration agrees with
 * the server's render, and turned at that very moment by a timer, never by a
 * clock that ticks past it.
 *
 * Call it before the first `await` of an async composable: what it returns
 * may be called after one, and is disposed with the component.
 */
export function useMomentPassed() {
  const mounted = useMounted()
  const inPageScope = useSetupScope()

  /** *moment* in ms, or `undefined` while there is none. */
  return (moment: () => number | undefined): Readonly<ShallowRef<boolean>> => {
    const passed = shallowRef(false)
    let timer: ReturnType<typeof setTimeout> | undefined
    const judge = (at: number) => {
      const left = at - Date.now()
      passed.value = left <= 0
      // A delay past setTimeout's limit fires at once: wait the limit, then judge again.
      if (left > 0) timer = setTimeout(() => judge(at), Math.min(left, MAX_TIMER_DELAY_MS))
    }
    inPageScope(() => {
      watchEffect((onCleanup) => {
        const at = moment()
        if (!mounted.value || at === undefined) {
          passed.value = false
          return
        }
        judge(at)
        onCleanup(() => clearTimeout(timer))
      })
    })
    return passed
  }
}
