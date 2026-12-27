/**
 * A failed submit has to take the shopper to the field that failed.
 *
 * Nuxt UI renders the message beside the field and leaves the page
 * where it is, so on a long form (checkout, signup, an address) the
 * submit looks like it did nothing at all.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { scrollToFirstFormError } from '~/utils/formErrors'

function makeField(id: string) {
  const element = document.createElement('input')
  element.id = id
  document.body.appendChild(element)
  element.scrollIntoView = vi.fn()
  element.focus = vi.fn()
  return element
}

function setReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reduce })))
}

beforeEach(() => {
  document.body.innerHTML = ''
  setReducedMotion(false)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('scrollToFirstFormError', () => {
  it('scrolls the first failing field into view and focuses it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const email = makeField('checkout-email')
    makeField('checkout-phone')

    scrollToFirstFormError({
      errors: [
        { id: 'checkout-email', name: 'email', message: 'Required' },
        { id: 'checkout-phone', name: 'phone', message: 'Required' },
      ],
    } as never)

    expect(email.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    })
    expect(email.focus).toHaveBeenCalledWith({ preventScroll: true })
    // And again once the task drains: a failed submit re-renders the
    // form, and a focus set mid-patch is lost with its node.
    expect(email.focus).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(0)
    expect(email.focus).toHaveBeenCalledTimes(2)
  })

  it('leaves the later fields alone', () => {
    makeField('checkout-email')
    const phone = makeField('checkout-phone')

    scrollToFirstFormError({
      errors: [
        { id: 'checkout-email', name: 'email', message: 'Required' },
        { id: 'checkout-phone', name: 'phone', message: 'Required' },
      ],
    } as never)

    expect(phone.scrollIntoView).not.toHaveBeenCalled()
  })

  it('picks the field that comes first on the page, not first in the schema', () => {
    // Default checkout draws email before firstName while the Zod schema
    // declares firstName before email; webside draws firstName first.
    const email = makeField('checkout-email')
    const firstName = makeField('checkout-first-name')

    scrollToFirstFormError({
      errors: [
        { id: 'checkout-first-name', name: 'firstName', message: 'Required' },
        { id: 'checkout-email', name: 'email', message: 'Required' },
      ],
    } as never)

    expect(email.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    })
    expect(email.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(firstName.scrollIntoView).not.toHaveBeenCalled()
    expect(firstName.focus).not.toHaveBeenCalled()
  })

  it('jumps without animation when the reader asked for reduced motion', () => {
    setReducedMotion(true)
    const email = makeField('checkout-email')

    scrollToFirstFormError({
      errors: [{ id: 'checkout-email', name: 'email', message: 'Required' }],
    } as never)

    expect(email.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'center',
    })
  })

  it('skips an error whose field is not on screen for the first one that is', () => {
    // Nuxt UI gives an error no id when its input is not rendered.
    const phone = makeField('checkout-phone')

    scrollToFirstFormError({
      errors: [
        { name: 'region', message: 'Required' },
        { id: 'absent', name: 'email', message: 'Required' },
        { id: 'checkout-phone', name: 'phone', message: 'Required' },
      ],
    })

    expect(phone.scrollIntoView).toHaveBeenCalled()
  })

  it('does nothing when no failing field is on screen', () => {
    // A field that is not rendered has nothing to scroll to: a form
    // that hides fields opens them first (checkout's saved address).
    expect(() => scrollToFirstFormError({
      errors: [{ id: 'absent', name: 'email', message: 'Required' }],
    } as never)).not.toThrow()
  })

  it('does nothing when the form reports no errors', () => {
    const email = makeField('checkout-email')

    scrollToFirstFormError({ errors: [] } as never)
    scrollToFirstFormError({} as never)

    expect(email.scrollIntoView).not.toHaveBeenCalled()
  })
})
