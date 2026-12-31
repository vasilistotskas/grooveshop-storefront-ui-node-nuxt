import { expect, it, onTestFinished, vi } from 'vitest'
import type { Window as HappyDomWindow } from 'happy-dom'

/** What `test/fixtures/setup/nuxt.ts` does for every spec. */
it('keeps nothing a test wrote to happy-dom\'s console once the test is over', () => {
  const printer = (window as unknown as HappyDomWindow).happyDOM.virtualConsolePrinter
  const printed = vi.fn()
  printer.addEventListener('print', printed)
  // After the shared setup's `afterEach` hooks.
  onTestFinished(() => {
    printer.removeEventListener('print', printed)
    expect(printer.read()).toEqual([])
  })

  const frame = document.createElement('iframe')
  frame.src = '/framed'
  document.body.append(frame)
  frame.remove()

  expect(printed).toHaveBeenCalledOnce()
})
