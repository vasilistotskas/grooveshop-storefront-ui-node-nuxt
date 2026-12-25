import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import ActivateForm from '~/components/Account/2Fa/Totp/ActivateForm.vue'
import WebsideActivateForm from '~/components/variants/webside/Account/2Fa/Totp/ActivateForm.vue'
import { trees } from '~~/test/helpers/trees'
import { asProxiedError, makeBadResponse } from '~~/test/fixtures/allauth'
import { boxedCode, codeBoxes, typeInBoxes } from '~~/test/helpers/codeBoxes'

/**
 * Turning on TOTP: allauth hands back a secret and a QR code SVG (as a
 * 404 meta, before activation), the shopper confirms one code from their
 * app. The SVG is rendered with `v-html`, so it goes through DOMPurify
 * (`useTotpActivation`, shared by both trees); both go back to the Security
 * page. The webside tree shows the secret as one string, where the default
 * groups it. Mocked at
 * `useAllAuthAccount`.
 */
const { totpAuthenticatorStatus, activateTotp, navigateToMock, toastAdd, copy } = vi.hoisted(() => ({
  totpAuthenticatorStatus: vi.fn(),
  activateTotp: vi.fn((_body: unknown) => Promise.resolve({ status: 200 })),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
  copy: vi.fn((_text: string) => Promise.resolve(true)),
}))
mockNuxtImport('useAllAuthAccount', () => () => ({ totpAuthenticatorStatus, activateTotp }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('useCopy', () => () => ({ copy, isSupported: ref(true), copied: ref(false) }))

const SECRET = 'JBSWY3DPEHPK3PXP'
const setup = (totpSvg: string) => ({ status: 404, meta: { secret: SECRET, totp_svg: totpSvg } })

beforeEach(() => {
  clearNuxtData('totpAuthenticatorStatus')
  totpAuthenticatorStatus.mockResolvedValue(setup('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'))
})

const WRONG_CODE = asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'code', message: 'Incorrect code.' }))

/** The page's last button is the one that activates. */
const activateButton = (wrapper: VueWrapper) => wrapper.findAll('button').at(-1)!

async function enterCode(wrapper: VueWrapper, digits: number[]) {
  await wrapper.findComponent({ name: 'UPinInput' }).setValue(digits)
  await activateButton(wrapper).trigger('click')
  await flushPromises()
}

describe.each(trees(ActivateForm, WebsideActivateForm))('$tree Account/2Fa/Totp/ActivateForm', ({ tree, C }) => {
  const SETTLED = 'account-security'

  async function mountForm() {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }

  it('shows the QR code and the secret to set the app up with', async () => {
    const wrapper = await mountForm()

    expect(wrapper.find('[role="img"] svg rect').exists()).toBe(true)
    const shown = tree === 'default' ? wrapper.text() : (wrapper.find('input[readonly]').element as HTMLInputElement).value
    expect(shown).toContain(tree === 'default' ? 'JBSW Y3DP EHPK 3PXP' : SECRET)
  })

  it('strips script and event handlers out of the QR code SVG', async () => {
    totpAuthenticatorStatus.mockResolvedValue(setup(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="10" height="10" onload="steal()"/></svg>',
    ))

    const wrapper = await mountForm()
    const qr = wrapper.find('[role="img"]').html()

    expect(qr).toContain('<rect')
    expect(qr).not.toContain('script')
    expect(qr).not.toContain('onload')
  })

  it('copies the raw secret, without the grouping spaces, from the copy button', async () => {
    const wrapper = await mountForm()

    await wrapper.find(tree === 'default' ? 'button[aria-label="Αντιγραφή κλειδιού"]' : 'input[readonly]').trigger('click')

    await flushPromises()

    expect(copy).toHaveBeenCalledWith(SECRET)
    expect(toastAdd).toHaveBeenCalledWith({ title: 'Αντιγράφηκε στο πρόχειρο', color: 'success' })
  })

  it('confirms no copy the browser refused', async () => {
    copy.mockResolvedValueOnce(false)
    toastAdd.mockClear()
    const wrapper = await mountForm()

    await wrapper.find(tree === 'default' ? 'button[aria-label="Αντιγραφή κλειδιού"]' : 'input[readonly]').trigger('click')
    await flushPromises()

    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('activates TOTP with the code from the app, then returns to the Security page', async () => {
    const wrapper = await mountForm()

    await enterCode(wrapper, [1, 2, 3, 4, 5, 6])

    expect(activateTotp).toHaveBeenCalledWith({ code: '123456' })
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success', description: 'Ο έλεγχος ταυτότητας δύο παραγόντων ενεργοποιήθηκε επιτυχώς' }))
    expect(wrapper.emitted('activateTotp')).toHaveLength(1)
    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()(SETTLED))
  })

  it('lets the shopper retry a code containing a zero', async () => {
    // The pin input submits on its own when the sixth digit lands; the
    // button is the way to try again after a request that failed. A
    // number-mode input holds 0 for the digit zero, which a "falsy means
    // empty" test read as a missing digit: for about half of all codes the
    // button stayed disabled and the shopper had to retype.
    activateTotp.mockRejectedValueOnce(Object.assign(new Error('Too Many Requests'), { status: 429 }))
    const wrapper = await mountForm()
    await wrapper.findComponent({ name: 'UPinInput' }).setValue([1, 0, 3, 4, 5, 0])
    await flushPromises()

    const retry = activateButton(wrapper)
    expect(retry.attributes('disabled')).toBeUndefined()
    await retry.trigger('click')
    await flushPromises()

    expect(activateTotp).toHaveBeenLastCalledWith({ code: '103450' })
    expect(activateTotp).toHaveBeenCalledTimes(2)
  })

  it('keeps Activate disabled until all six digits are in', async () => {
    const wrapper = await mountForm()
    expect(activateButton(wrapper).attributes('disabled')).toBeDefined()

    await wrapper.findComponent({ name: 'UPinInput' }).setValue([1, 2, 3, 4, 5])
    await flushPromises()
    expect(activateButton(wrapper).attributes('disabled')).toBeDefined()
    expect(activateTotp).not.toHaveBeenCalled()

    await wrapper.findComponent({ name: 'UPinInput' }).setValue([1, 2, 3, 4, 5, 6])
    await flushPromises()
    expect(activateButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it.runIf(tree === 'default')('offers Cancel as a link back to the security page', async () => {
    const wrapper = await mountForm()

    const cancel = wrapper.findAll('a').find(link => link.text() === 'Ακύρωση')!
    expect(cancel.attributes('href')).toBe(useLocalePath()(SETTLED))
  })

  it('keeps the shopper on the form when allauth rejects the code', async () => {
    activateTotp.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountForm()

    await enterCode(wrapper, [9, 8, 7, 6, 5, 4])

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(navigateToMock).not.toHaveBeenCalled()
    expect(wrapper.emitted('activateTotp')).toBeUndefined()
  })

  it('keeps the code when allauth turns the try away unread', async () => {
    activateTotp.mockRejectedValue(asProxiedError(makeBadResponse({ code: 'rate_limited', message: 'Be patient, you are sending too many requests.' })))
    const wrapper = await mountForm()

    await typeInBoxes(wrapper, '987654')

    expect(boxedCode(wrapper)).toBe('987654')
  })

  it('empties the boxes after a refusal and puts the cursor in the first', async () => {
    activateTotp.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountSuspended(C, { route: false, attachTo: document.body })
    await flushPromises()

    await typeInBoxes(wrapper, '987654')

    expect(activateTotp.mock.calls).toEqual([[{ code: '987654' }]])
    expect(boxedCode(wrapper)).toBe('')
    expect(document.activeElement).toBe(codeBoxes(wrapper)[0]!.element)
    wrapper.unmount()
  })

  it('sends the shopper back to the Security page when the setup cannot be loaded', async () => {
    totpAuthenticatorStatus.mockRejectedValue(new Error('Bad Gateway'))

    await mountForm()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()(SETTLED))
  })

  it('sends a shopper who already has the app back to the Security page, with nothing to enrol', async () => {
    // allauth's status of the authenticator, a 200: no secret, no QR code.
    totpAuthenticatorStatus.mockResolvedValue({ status: 200, data: { type: 'totp', created_at: 1_700_000_000, last_used_at: null } })

    const wrapper = await mountForm()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()(SETTLED))
    expect(wrapper.text()).not.toContain(SECRET)
  })
})
