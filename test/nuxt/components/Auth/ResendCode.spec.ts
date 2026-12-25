import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import AuthResendCode from '~/components/Auth/ResendCode.vue'
import { asProxiedError, makeDailyLimitError } from '~~/test/fixtures/allauth'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * "Send the code again" under an emailed-code form. The wait is the
 * cooldown the tenant publishes; a tenant that publishes none keeps the
 * action and loses only the timer. A 429 asks the shopper to wait, a 409
 * sends them back to the step that issues a code.
 */
// A real navigation loads the page it lands on; only its address matters here.
vi.mock('~/pages/contact.vue', () => ({ default: { render: () => null } }))

const { navigateToMock, toastAdd } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

/** The component's own `<i18n>` copy (el). */
const COPY = {
  sent: 'Σου στείλαμε νέο κωδικό.',
  wait: 'Περίμενε λίγο πριν ζητήσεις νέο κωδικό.',
  startOver: 'Δεν μπορούμε να στείλουμε άλλον κωδικό. Ξεκίνα από την αρχή.',
  resend: 'Στείλε τον ξανά',
  ready: 'Μπορείς να ζητήσεις νέο κωδικό.',
  resendIn: (time: string) => `Νέα αποστολή σε ${time}`,
}

const send = vi.fn(() => Promise.resolve({ status: 200 }))

const mountResend = () => mountSuspended(AuthResendCode, {
  props: { send, startOver: 'account-login-code' },
})

const button = (wrapper: Awaited<ReturnType<typeof mountResend>>) => wrapper.find('button')

async function tick(seconds: number) {
  await vi.advanceTimersByTimeAsync(seconds * 1000)
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers()
  send.mockResolvedValue({ status: 200 })
  setTenant({ codeResendCooldownSeconds: 30 })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Auth/ResendCode', () => {
  it.each(['code_attempts_used_up', 'sign_up_mails_used_up'] as const)('leaves a daily limit to the page (%s)', async (limit) => {
    setTenant({ codeResendCooldownSeconds: undefined })
    send.mockRejectedValue(makeDailyLimitError(limit))
    const wrapper = await mountResend()

    await button(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.emitted('limited')).toEqual([[limit]])
    expect(toastAdd).not.toHaveBeenCalled()
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  describe('with a published cooldown', () => {
    it('opens on the full wait, with the action off', async () => {
      const wrapper = await mountResend()

      expect(button(wrapper).text()).toBe(COPY.resendIn('0:30'))
      expect(button(wrapper).attributes('aria-disabled')).toBe('true')
    })

    it('ignores a press while the wait runs, without disabling the button', async () => {
      const wrapper = await mountResend()

      await button(wrapper).trigger('click')
      await flushPromises()

      expect(send).not.toHaveBeenCalled()
      expect(button(wrapper).attributes('disabled')).toBeUndefined()
    })

    it('keeps keyboard focus on the button through a send and the wait that follows', async () => {
      const wrapper = await mountSuspended(AuthResendCode, {
        props: { send, startOver: 'account-login-code' },
        attachTo: document.body,
      })
      await tick(30)
      const resendButton = button(wrapper).element as HTMLButtonElement
      resendButton.focus()

      await button(wrapper).trigger('click')
      await flushPromises()

      expect(send).toHaveBeenCalledTimes(1)
      expect(document.activeElement).toBe(resendButton)
      wrapper.unmount()
    })

    it('stays enabled for focus, marked busy, while the send is in flight', async () => {
      let finish: (value: { status: number }) => void = () => {}
      send.mockReturnValue(new Promise((resolve) => {
        finish = resolve
      }))
      const wrapper = await mountResend()
      await tick(30)

      await button(wrapper).trigger('click')

      expect(button(wrapper).attributes('disabled')).toBeUndefined()
      expect(button(wrapper).attributes('aria-busy')).toBe('true')
      await button(wrapper).trigger('click')
      expect(send).toHaveBeenCalledTimes(1)

      finish({ status: 200 })
      await flushPromises()
      expect(button(wrapper).attributes('aria-busy')).toBe('false')
    })

    it('announces once, politely, when the wait is over, and not on the ticks before', async () => {
      const wrapper = await mountResend()
      const status = () => wrapper.get('[role="status"]').text()

      expect(status()).toBe('')
      await tick(29)
      expect(status()).toBe('')

      await tick(1)
      expect(status()).toBe(COPY.ready)

      await button(wrapper).trigger('click')
      await flushPromises()
      expect(status()).toBe('')
    })

    it('counts down in whole seconds and unlocks the action at zero', async () => {
      const wrapper = await mountResend()

      await tick(12)
      expect(button(wrapper).text()).toBe(COPY.resendIn('0:18'))

      await tick(18)
      expect(button(wrapper).text()).toBe(COPY.resend)
      expect(button(wrapper).attributes('aria-disabled')).toBe('false')
    })

    it('counts the time the page slept while the shopper read their mail', async () => {
      const wrapper = await mountResend()
      vi.setSystemTime(Date.now() + 60_000)

      await tick(1)

      expect(button(wrapper).text()).toBe(COPY.resend)
    })

    it('uses the tenant\'s number, not a fixed one', async () => {
      setTenant({ codeResendCooldownSeconds: 75 })
      const wrapper = await mountResend()

      expect(button(wrapper).text()).toBe(COPY.resendIn('1:15'))
    })

    it('sends again, confirms it, and starts the wait over', async () => {
      const wrapper = await mountResend()
      await tick(30)

      await button(wrapper).trigger('click')
      await flushPromises()

      expect(send).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: COPY.sent, color: 'success' }))
      expect(wrapper.emitted('sent')).toHaveLength(1)
      expect(button(wrapper).text()).toBe(COPY.resendIn('0:30'))
    })

    it('restarts the wait when the page sent a code by other means', async () => {
      const wrapper = await mountResend()
      await tick(30)

      ;(wrapper.vm as unknown as { restart: () => void }).restart()
      await flushPromises()

      expect(button(wrapper).text()).toBe(COPY.resendIn('0:30'))
    })
  })

  describe('without a published cooldown', () => {
    beforeEach(() => {
      setTenant({ codeResendCooldownSeconds: undefined })
    })

    it('keeps the action on and shows no timer', async () => {
      const wrapper = await mountResend()

      expect(button(wrapper).text()).toBe(COPY.resend)
      expect(button(wrapper).attributes('aria-disabled')).toBe('false')
    })

    it('still sends', async () => {
      const wrapper = await mountResend()

      await button(wrapper).trigger('click')
      await flushPromises()

      expect(send).toHaveBeenCalledTimes(1)
      expect(button(wrapper).text()).toBe(COPY.resend)
    })
  })

  it('asks the shopper to wait on a 429, and waits the cooldown again', async () => {
    send.mockRejectedValue({ status: 429, data: { statusCode: 429 } })
    const wrapper = await mountResend()
    await tick(30)

    await button(wrapper).trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: COPY.wait, color: 'warning' }))
    expect(wrapper.emitted('sent')).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
    expect(button(wrapper).text()).toBe(COPY.resendIn('0:30'))
  })

  it('sends the shopper back to the start on a 409', async () => {
    send.mockRejectedValue(asProxiedError({ status: 409 as const }))
    const wrapper = await mountResend()
    await tick(30)

    await button(wrapper).trigger('click')
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: COPY.startOver, color: 'warning' }))
    // With the destination the shopper had (`useAuthLinks().authLink`);
    // at `/` that is the page itself.
    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()({ name: 'account-login-code', query: { next: '/' } }))
    expect(wrapper.emitted('sent')).toBeUndefined()
  })

  it('names the step to go back to', async () => {
    send.mockRejectedValue(asProxiedError({ status: 409 as const }))
    const wrapper = await mountSuspended(AuthResendCode, {
      props: { send, startOver: 'account-signup' },
    })
    await tick(30)

    await button(wrapper).trigger('click')
    await flushPromises()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()({ name: 'account-signup', query: { next: '/' } }))
  })

  it('sends a re-authentication back to its first step with the destination it came with, not the page itself', async () => {
    send.mockRejectedValue(asProxiedError({ status: 409 as const }))
    // The navigation to the page waits on real timers, so there is no wait to run out.
    vi.useRealTimers()
    setTenant({ codeResendCooldownSeconds: 0 })
    const wrapper = await mountSuspended(AuthResendCode, {
      props: { send, startOver: 'account-reauthenticate-code' },
      // A page that is not a sign-in page, which carries a destination: the
      // link is built from it, not from the page itself. (A re-authentication
      // page would be sent to sign in, as this shopper is not.)
      route: '/contact?next=/account/settings',
    })

    await button(wrapper).trigger('click')
    await flushPromises()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()({ name: 'account-reauthenticate-code', query: { next: '/account/settings' } }))
  })
})
