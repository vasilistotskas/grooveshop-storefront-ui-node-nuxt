import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { resolve } from 'node:path'
import YAML from 'yaml'
import EmailManage from '~/components/Account/EmailManage.vue'
import WebsideEmailManage from '~/components/variants/webside/Account/EmailManage.vue'
import type { AllAuthEmailAddress } from '~~/shared/openapi-allauth/types.gen'
import { asProxiedError, makeBadResponse, makeEmailAddress } from '~~/test/fixtures/allauth'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'
import { trees } from '~~/test/helpers/trees'
import { ADDED_EMAIL_STATE } from '~/composables/useAddedEmail'
import { AUTH_ADDRESS_STATE } from '~/composables/useAuthAddress'

/**
 * The account's email addresses, through allauth's `/account/email`: the
 * address list, what can be done to each (enter or resend its code, make it
 * primary, remove it) and an add form. Adding and resending go on to the code
 * page. Mocked at `useAllAuthAccount`; the
 * list is `useEmailAddresses`' `useAsyncData` (`emailAddresses`), read
 * again after every change that alters it. The two trees share that
 * logic; the default draws rows with buttons, the webside copy a table with
 * a row menu and its own add form.
 */
const { getEmailAddresses, addEmailAddress, requestEmailVerification, removeEmailAddress, changePrimaryEmailAddress, toastAdd } = vi.hoisted(() => ({
  getEmailAddresses: vi.fn((): Promise<{ status: number, data: AllAuthEmailAddress[] }> => Promise.resolve({ status: 200, data: [] })),
  addEmailAddress: vi.fn((_body: { email: string }) => Promise.resolve({ status: 200 })),
  requestEmailVerification: vi.fn((_body: { email: string }) => Promise.resolve({ status: 200 })),
  removeEmailAddress: vi.fn((_body: { email: string }) => Promise.resolve({ status: 200 })),
  changePrimaryEmailAddress: vi.fn((_body: { email: string, primary: boolean }) => Promise.resolve({ status: 200 })),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAccount', () => () => ({
  getEmailAddresses,
  addEmailAddress,
  requestEmailVerification,
  removeEmailAddress,
  changePrimaryEmailAddress,
}))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
// This browser's notices: `useWebPush.spec.ts` holds what a resend does.
const { resendPush } = vi.hoisted(() => ({ resendPush: vi.fn(() => Promise.resolve()) }))
mockNuxtImport('useWebPush', () => () => ({ resend: resendPush }))
const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<{ id: number } | null>({ id: 5 }), session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))
const { navigateToMock } = vi.hoisted(() => ({ navigateToMock: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateToMock)

const messagesOf = (path: string) => YAML.parse(
  parseSfc(resolve(REPO, path)).customBlocks.find(block => block.type === 'i18n')!.content,
).el

/** The words of each tree's toasts: the default's own `<i18n>` (el), the webside copy's global keys. */
const COPY = {
  default: () => {
    const messages = messagesOf('app/components/Account/EmailManage.vue')
    return { added: messages.added, resent: messages.resent, resendRefused: messages.resend_refused, madePrimary: messages.made_primary, removed: messages.removed }
  },
  webside: () => {
    const { t } = useNuxtApp().$i18n
    return { added: t('email.added'), resent: t('email.verification_requested'), resendRefused: t('email.resend_refused'), madePrimary: t('email.marked_as_primary'), removed: t('email.removed') }
  },
}

const PRIMARY = makeEmailAddress()
const WORK = makeEmailAddress({ email: 'work@example.com', primary: false })
const NEW = makeEmailAddress({ email: 'new@example.com', primary: false, verified: false })

const REFUSED = asProxiedError(makeBadResponse({ code: 'email_taken', param: 'email', message: 'A user is already registered with this email address.' }))

beforeEach(() => {
  session.user.value = { id: 5 }
  clearNuxtState([ADDED_EMAIL_STATE, AUTH_ADDRESS_STATE])
  clearNuxtData('emailAddresses')
  getEmailAddresses.mockResolvedValue({ status: 200, data: [PRIMARY, WORK, NEW] })
})

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.attributes('aria-label') === label || candidate.text() === label)!

describe.each(trees(EmailManage, WebsideEmailManage))('$tree Account/EmailManage', ({ tree, C }) => {
  const copy = COPY[tree]

  async function mountEmails() {
    const wrapper = await mountSuspended(C, { route: false })
    // The rows sit in `<ClientOnly>`.
    await flushPromises()
    return wrapper
  }

  async function addAddress(wrapper: VueWrapper, email: string) {
    // The default opens its form on "Add email"; the webside copy always shows it.
    if (tree === 'default') await button(wrapper, messagesOf('app/components/Account/EmailManage.vue').add).trigger('click')
    await wrapper.find('input[type="email"]').setValue(email)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  /** Chooses a row's action: the default's button, or the webside row menu's item. */
  async function choose(wrapper: VueWrapper, email: string, action: 'enterCode' | 'resend') {
    if (tree === 'default') {
      const messages = messagesOf('app/components/Account/EmailManage.vue')
      const label = action === 'enterCode' ? messages.enter_code_for : messages.resend_to
      await button(wrapper, label.replace('{email}', email)).trigger('click')
    }
    else {
      const rowEl = wrapper.findAll('tr').find(item => item.text().includes(email))!
      await rowEl.get('button[aria-haspopup="menu"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()
      const label = useNuxtApp().$i18n.t(action === 'enterCode' ? 'email.enter_code' : 'email.request_verification')
      ;[...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(item => item.textContent?.includes(label))!.click()
    }
    await flushPromises()
  }

  /** The code page was opened; `email` is the address it names. */
  function expectCodePage(email: string) {
    expect(navigateToMock).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-verify-email'))
    expect(useAddedEmail().value).toBe(email)
  }

  it('goes on to enter the code of an added address', async () => {
    const wrapper = await mountEmails()

    await addAddress(wrapper, 'added@example.com')

    expectCodePage('added@example.com')
    // The sign-in forms' address is not a signed-in shopper's new one.
    expect(useAuthAddress().value).toBe('')
  })

  it('sends a new code and goes on to enter it, without reading the list again', async () => {
    const wrapper = await mountEmails()
    getEmailAddresses.mockClear()

    await choose(wrapper, NEW.email, 'resend')

    expect(requestEmailVerification).toHaveBeenCalledExactlyOnceWith({ email: NEW.email })
    expect(getEmailAddresses).not.toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().resent, color: 'success' })
    expectCodePage(NEW.email)
  })

  // allauth's 403: the resends are spent. The code mailed still works.
  it('goes on to enter the code already mailed when the resends are spent', async () => {
    requestEmailVerification.mockRejectedValue(asProxiedError({ status: 403 as const }))
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'resend')

    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().resendRefused, color: 'warning' })
    expectCodePage(NEW.email)
  })

  // Within half a minute of a code, Django answers a resend 429.
  it('goes on to enter the code just mailed when a resend comes too soon', async () => {
    requestEmailVerification.mockRejectedValue(asProxiedError({ status: 429 as const }))
    useAddedEmail().value = NEW.email
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'resend')

    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().resendRefused, color: 'warning' })
    expectCodePage(NEW.email)
  })

  // Django lists the address in lower case, whatever was typed.
  it('knows the address it asked for in another case', async () => {
    requestEmailVerification.mockRejectedValue(asProxiedError({ status: 429 as const }))
    useAddedEmail().value = NEW.email.toUpperCase()
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'resend')

    expectCodePage(NEW.email)
  })

  // Where the table's box is narrow, its two state columns are hidden (the
  // classes are the contract: happy-dom lays out nothing) and each state is
  // said under the address, so the row's menu stays on screen.
  // Webside draws these as tables: an empty header cell names nothing.
  it.runIf(tree === 'webside')('names every column', async () => {
    const wrapper = await mountEmails()

    const headers = wrapper.findAll('th').map(header => header.text())
    expect(headers.length).toBeGreaterThanOrEqual(3)
    expect(headers.filter(header => header === '')).toEqual([])
  })

  it.runIf(tree === 'webside')('says each address\'s state under it for where the state columns are hidden', async () => {
    const { t } = useNuxtApp().$i18n
    const wrapper = await mountEmails()

    const underAddress = (email: string) => wrapper.findAll('tbody tr')
      .find(row => row.text().includes(email))!
      .get('[data-slot="under"]')
      .findAll(':scope > span')
      .map(state => state.text())

    expect(underAddress(PRIMARY.email)).toEqual([t('verified'), t('primary')])
    expect(underAddress(NEW.email)).toEqual([t('unverified')])
    expect(wrapper.findAll('thead th').filter(th => th.classes().includes('@max-lg:hidden')).map(th => th.text()))
      .toEqual([t('verified'), t('primary')])
    expect(wrapper.get(`tbody button[aria-label="${t('email.actions', { email: NEW.email })}"]`).attributes('aria-haspopup')).toBe('menu')
  })

  it('says making another address primary signs the other devices out', async () => {
    const note = tree === 'default'
      ? messagesOf('app/components/Account/EmailManage.vue').primary_signs_out
      : useNuxtApp().$i18n.t('email.primary_signs_out')

    expect((await mountEmails()).text()).toContain(note)

    getEmailAddresses.mockResolvedValue({ status: 200, data: [PRIMARY, NEW] })
    clearNuxtData('emailAddresses')
    expect((await mountEmails()).text()).not.toContain(note)
  })

  // The same 429 is the limit on the addresses themselves: nothing says a code
  // is pending for this one.
  it('stays on the list at a rate limit for an address no code was asked for here', async () => {
    requestEmailVerification.mockRejectedValue(asProxiedError({ status: 429 as const }))
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'resend')

    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: useNuxtApp().$i18n.t('error.rate_limited'), color: 'warning' })
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  // The list does not say which unverified address the pending code is for.
  it('opens the code page for a code already mailed, sending and naming nothing', async () => {
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'enterCode')

    expect(requestEmailVerification).not.toHaveBeenCalled()
    expectCodePage('')
  })

  /** A request held in flight until the test lets it go. */
  function held<T>(answer: () => Promise<T>) {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    return { run: () => gate.then(answer), release }
  }

  // One code is pending: a row whose code this tab did not ask for is not
  // the address the page should name.
  it.each([
    ['the address it asked for', NEW.email, NEW.email],
    ['no address for another row', 'other@example.com', ''],
  ])('names %s when a row\'s code is entered', async (_case, asked, named) => {
    useAddedEmail().value = asked
    const wrapper = await mountEmails()

    await choose(wrapper, NEW.email, 'enterCode')

    expectCodePage(named)
  })

  describe.each([
    ['signed out', null],
    ['was replaced by another account', { id: 9 }],
  ])('an answer that comes back after the shopper %s', (_how, after) => {
    it('keeps nothing of an added address and opens no page', async () => {
      const request = held(() => Promise.resolve({ status: 200 }))
      addEmailAddress.mockImplementationOnce(request.run)
      const wrapper = await mountEmails()
      await addAddress(wrapper, 'added@example.com')

      session.user.value = after
      request.release()
      await flushPromises()

      expect(useAddedEmail().value).toBe('')
      expect(navigateToMock).not.toHaveBeenCalled()
    })

    it.each([
      ['a resent code', () => Promise.resolve({ status: 200 })],
      ['a refused resend', () => Promise.reject(asProxiedError({ status: 403 as const }))],
    ])('keeps nothing after %s and opens no page', async (_case, answer) => {
      const request = held(answer)
      requestEmailVerification.mockImplementationOnce(request.run)
      const wrapper = await mountEmails()
      await choose(wrapper, NEW.email, 'resend')

      session.user.value = after
      request.release()
      await flushPromises()

      expect(useAddedEmail().value).toBe('')
      expect(navigateToMock).not.toHaveBeenCalled()
    })
  })

  it('sends no subscription again when allauth refuses the change of address', async () => {
    changePrimaryEmailAddress.mockRejectedValue(REFUSED)
    const wrapper = await mountEmails()

    if (tree === 'default') {
      await button(wrapper, 'Ορισμός ως κύριο: work@example.com').trigger('click')
    }
    else {
      await wrapper.findAll('tbody tr').find(row => row.text().includes(WORK.email))!
        .get('button[aria-haspopup="menu"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()
      const label = useNuxtApp().$i18n.t('email.mark_as_primary')
      ;[...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(item => item.textContent?.includes(label))!.click()
    }
    await flushPromises()

    expect(changePrimaryEmailAddress).toHaveBeenCalledOnce()
    expect(resendPush).not.toHaveBeenCalled()
  })

  it('lists every address the account has', async () => {
    const wrapper = await mountEmails()

    for (const address of [PRIMARY, WORK, NEW]) expect(wrapper.text()).toContain(address.email)
  })

  it('adds an address and reads the list again', async () => {
    const wrapper = await mountEmails()
    getEmailAddresses.mockResolvedValue({ status: 200, data: [PRIMARY, WORK, NEW, makeEmailAddress({ email: 'added@example.com', primary: false, verified: false })] })

    await addAddress(wrapper, 'added@example.com')

    expect(addEmailAddress).toHaveBeenCalledExactlyOnceWith({ email: 'added@example.com' })
    expect(wrapper.text()).toContain('added@example.com')
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().added, color: 'success' })
  })

  it('refuses an address that is not one, without asking allauth', async () => {
    const wrapper = await mountEmails()

    await addAddress(wrapper, 'not-an-address')

    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.email.valid'))
    expect(addEmailAddress).not.toHaveBeenCalled()
  })

  it('says what allauth refused', async () => {
    addEmailAddress.mockRejectedValue(REFUSED)
    const wrapper = await mountEmails()

    await addAddress(wrapper, 'taken@example.com')

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it.runIf(tree === 'default')('keeps what was typed when allauth refuses', async () => {
    addEmailAddress.mockRejectedValue(REFUSED)
    const wrapper = await mountEmails()

    await addAddress(wrapper, 'taken@example.com')

    expect(wrapper.find<HTMLInputElement>('input[type="email"]').element.value).toBe('taken@example.com')
  })

  describe.runIf(tree === 'webside')('row menu', () => {
    /** The menu items of the row for `email`, a teleported popup opened from the row's trigger. */
    async function openMenu(wrapper: VueWrapper, email: string) {
      const rowEl = wrapper.findAll('tr').find(item => item.text().includes(email))!
      await rowEl.get('button[aria-haspopup="menu"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()
      return [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    }

    it('makes an address primary from its menu, then reads the list again', async () => {
      const readSession = vi.spyOn(useAuthStore(), 'setupSession').mockResolvedValue(undefined)
      const wrapper = await mountEmails()
      getEmailAddresses.mockClear()

      const items = await openMenu(wrapper, WORK.email)
      items.find(item => item.textContent?.includes(useNuxtApp().$i18n.t('email.mark_as_primary')))!.click()
      await flushPromises()

      expect(changePrimaryEmailAddress).toHaveBeenCalledExactlyOnceWith({ email: WORK.email, primary: true })
      expect(getEmailAddresses).toHaveBeenCalledOnce()
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().madePrimary, color: 'success' })
      // The account's email changed with it.
      expect(readSession).toHaveBeenCalledOnce()
      // And with it Django removed the account's devices, this one's too.
      expect(resendPush).toHaveBeenCalledOnce()
    })
  })

  describe.runIf(tree === 'default')('row actions', () => {
    const messages = messagesOf('app/components/Account/EmailManage.vue')
    const rows = (wrapper: VueWrapper) => wrapper.findAll('li')
    const row = (wrapper: VueWrapper, email: string) => rows(wrapper).find(item => item.text().includes(email))!
    /** A row's actions by their accessible names. */
    const actions = (wrapper: VueWrapper, email: string) =>
      row(wrapper, email).findAll('button').map(candidate => candidate.attributes('aria-label'))

    it('lists the primary marked, with whether each is verified', async () => {
      const wrapper = await mountEmails()

      expect(rows(wrapper).map(item => item.find('.font-medium').text())).toEqual([PRIMARY.email, WORK.email, NEW.email])
      expect(row(wrapper, PRIMARY.email).text()).toContain(messages.primary)
      expect(row(wrapper, WORK.email).text()).not.toContain(messages.primary)
      expect(row(wrapper, WORK.email).text()).toContain(messages.verified)
      expect(row(wrapper, NEW.email).text()).toContain(messages.unverified)
    })

    it('offers each address only what applies to it', async () => {
      getEmailAddresses.mockResolvedValue({ status: 200, data: [PRIMARY, WORK, NEW, makeEmailAddress({ email: 'old@example.com', verified: false })] })

      const wrapper = await mountEmails()

      expect(actions(wrapper, PRIMARY.email)).toEqual([])
      expect(actions(wrapper, WORK.email)).toEqual(['Ορισμός ως κύριο: work@example.com', 'Αφαίρεση του work@example.com'])
      expect(actions(wrapper, NEW.email)).toEqual(['Εισαγωγή κωδικού: new@example.com', 'Νέα αποστολή επαλήθευσης στο new@example.com', 'Αφαίρεση του new@example.com'])
      // An unverified primary can be verified, never removed.
      expect(actions(wrapper, 'old@example.com')).toEqual(['Εισαγωγή κωδικού: old@example.com', 'Νέα αποστολή επαλήθευσης στο old@example.com'])
    })

    it('makes an address primary, then reads the list again', async () => {
      const readSession = vi.spyOn(useAuthStore(), 'setupSession').mockResolvedValue(undefined)
      const wrapper = await mountEmails()
      getEmailAddresses.mockClear()

      await button(wrapper, 'Ορισμός ως κύριο: work@example.com').trigger('click')
      await flushPromises()

      expect(changePrimaryEmailAddress).toHaveBeenCalledExactlyOnceWith({ email: WORK.email, primary: true })
      expect(getEmailAddresses).toHaveBeenCalledOnce()
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().madePrimary, color: 'success' })
      // The account's email changed with it.
      expect(readSession).toHaveBeenCalledOnce()
      // And with it Django removed the account's devices, this one's too.
      expect(resendPush).toHaveBeenCalledOnce()
    })

    it('takes one change at a time', async () => {
      changePrimaryEmailAddress.mockReturnValue(new Promise(() => {}))
      const wrapper = await mountEmails()

      await button(wrapper, 'Ορισμός ως κύριο: work@example.com').trigger('click')
      await button(wrapper, 'Αφαίρεση του new@example.com').trigger('click')

      expect(removeEmailAddress).not.toHaveBeenCalled()
      expect(button(wrapper, 'Αφαίρεση του new@example.com').attributes('disabled')).toBeDefined()
    })

    it('forgets the added address once it is removed', async () => {
      useAddedEmail().value = WORK.email
      const wrapper = await mountEmails()

      await button(wrapper, 'Αφαίρεση του work@example.com').trigger('click')
      await flushPromises()

      expect(useAddedEmail().value).toBe('')
    })

    it('removes an address and shows the list allauth has left', async () => {
      const wrapper = await mountEmails()
      getEmailAddresses.mockResolvedValue({ status: 200, data: [PRIMARY, NEW] })

      await button(wrapper, 'Αφαίρεση του work@example.com').trigger('click')
      await flushPromises()

      expect(removeEmailAddress).toHaveBeenCalledExactlyOnceWith({ email: WORK.email })
      expect(rows(wrapper).map(item => item.find('.font-medium').text())).toEqual([PRIMARY.email, NEW.email])
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy().removed, color: 'success' })
    })

    it('closes the add form once the address is added', async () => {
      const wrapper = await mountEmails()

      await addAddress(wrapper, 'added@example.com')

      expect(wrapper.find('form').exists()).toBe(false)
    })
  })
})
