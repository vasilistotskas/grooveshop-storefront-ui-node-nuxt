/**
 * A wait counted down in whole seconds, until a moment on the clock. Each tick
 * reads what is left of it, so the time a suspended page spent asleep (a phone
 * locked, or switched to the mail app) counts as waited: VueUse's
 * `useCountdown` takes one second off per tick, and resumes where it stopped.
 * At least one second goes per tick, whatever the clock says: one set back
 * during the wait would otherwise add the difference to it.
 *
 * `initial` is what `remaining` reads until the wait starts, on the server's
 * render too; nothing reads the clock before `start`. `onComplete` runs once
 * when the wait ends. The timer stops then, and with its component.
 */
export function useWaitCountdown(initial = 0, options: { onComplete?: () => void } = {}) {
  const remaining = ref(initial)
  let endsAt = 0

  const { pause, resume } = useIntervalFn(() => {
    const left = Math.ceil((endsAt - Date.now()) / 1000)
    remaining.value = Math.max(0, Math.min(remaining.value - 1, left))
    if (remaining.value > 0) return
    pause()
    options.onComplete?.()
  }, 1000, { immediate: false })

  /** Starts the wait, or starts it over. */
  function start(seconds: number) {
    endsAt = Date.now() + seconds * 1000
    remaining.value = seconds
    resume()
  }

  return { remaining, start }
}
