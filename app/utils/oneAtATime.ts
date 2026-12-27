/**
 * Runs what a button does one at a time. A run asked for while one is going
 * (a double tap while the session is read, or a tap while the sign-in's own
 * like is on its way) is dropped: the one going does what the shopper asked.
 */
export function oneAtATime() {
  let running = false
  return async (work: () => Promise<void>) => {
    if (running) return
    running = true
    try {
      await work()
    }
    finally {
      running = false
    }
  }
}
