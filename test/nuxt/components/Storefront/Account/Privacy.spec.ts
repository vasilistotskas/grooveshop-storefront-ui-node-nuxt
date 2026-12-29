import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import Privacy from '~/components/Storefront/Account/Privacy.vue'
import WebsidePrivacy from '~/components/variants/webside/Storefront/Account/Privacy.vue'
import { failWith } from '~~/test/helpers/api'
import type { InlineCopy } from '~~/test/helpers/inlineCopy'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { trees } from '~~/test/helpers/trees'

/**
 * The account's "Your data" page: the data export with its latest status
 * (polled while it is being built), and the account deletion behind a typed
 * confirmation, with a warning when the shopper would lose points or a
 * gift-card balance (`useAccountPrivacy`, shared by both trees; the warning
 * is the default's alone). Copy is read from each tree's own `<i18n>`
 * block, so the specs pin what the shopper reads, not the Greek string.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const toastAdd = vi.hoisted(() => vi.fn())
mockNuxtImport('useToast', () => () => ({ add: toastAdd, update: vi.fn(), remove: vi.fn(), toasts: ref([]) }))

const session = vi.hoisted(() => ({ clear: vi.fn(() => Promise.resolve()) }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(true),
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  fetch: () => Promise.resolve(),
  clear: session.clear,
}))

const EXPORTS = '/api/user/account/7/data-exports'
const DOWNLOAD = '/api/user/account/7/data-exports/1/download'
const REQUEST = '/api/user/account/7/request-data-export'
const DELETE = '/api/user/account/7/delete-account'
const SUMMARY = '/api/user/account/summary'

const COPY = {
  default: inlineCopy('app/components/Storefront/Account/Privacy.vue'),
  webside: inlineCopy('app/components/variants/webside/Storefront/Account/Privacy.vue'),
}

/** The copy of the tree under test, set before each test. */
let messages: InlineCopy

/**
 * The page's Greek copy at `key`, with `{name}` placeholders filled; for
 * a plural ("one | many"), the form `count` picks (vue-i18n's two-form
 * rule: 1 is the first, anything else the second).
 */
const text = (key: string, params: Record<string, string> = {}, count?: number): string => {
  const copy = String(key.split('.').reduce((node, part) => node[part], messages))
  const forms = copy.split(' | ')
  const chosen = count === undefined || forms.length === 1 ? copy : forms[count === 1 ? 0 : 1]!
  return Object.entries(params).reduce((filled, [name, value]) => filled.replace(`{${name}}`, value), chosen)
}

function makeExport(overrides: Partial<UserDataExport> = {}): UserDataExport {
  return {
    id: 1,
    status: 'ready',
    fileSize: 2048,
    expiresAt: '2026-10-11T10:00:00Z',
    createdAt: '2026-10-04T10:00:00Z',
    ...overrides,
  }
}

function makeSummary(overrides: Partial<AccountSummary> = {}): AccountSummary {
  return {
    ordersCount: 3,
    loyalty: { pointsBalance: 0, tier: null },
    giftCardBalance: null,
    businessStatus: null,
    ...overrides,
  }
}

function given({
  exports = [] as UserDataExport[],
  summary = makeSummary(),
  download = (() => new Blob(['{}'])) as Parameters<typeof api.routes>[0][string],
} = {}) {
  api.routes({
    [EXPORTS]: () => ({ results: exports }),
    [SUMMARY]: () => summary,
    [DOWNLOAD]: download,
  })
}

const buttonByText = (root: ParentNode, label: string) =>
  [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === label)

const deleteSection = (wrapper: VueWrapper) => wrapper.findAll('section')[1]!
const words = (value: string) => value.replace(/\s+/g, ' ').trim()

beforeEach(() => {
  clearNuxtData('account-summary')
  given()
})

afterEach(() => {
  vi.useRealTimers()
})

describe.each(trees(Privacy, WebsidePrivacy))('$tree Storefront/Account/Privacy', ({ tree, C }) => {
  beforeEach(() => {
    messages = COPY[tree]
  })

  const mountPage = async () => {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }

  it.runIf(tree === 'default')('draws the heading and states that the export is a JSON file', async () => {
    const wrapper = await mountPage()

    expect(wrapper.get('h1').text()).toBe(text('title'))
    expect(wrapper.findAll('h2').map(heading => heading.text())).toEqual([text('export.title'), text('delete.title')])
    expect(wrapper.text()).toContain('JSON')
    expect(wrapper.text()).not.toMatch(/\bZIP\b/i)
  })

  it('shows no status before an export has been requested', async () => {
    const wrapper = await mountPage()

    expect(wrapper.text()).not.toContain(text('export.status.ready'))
    expect(wrapper.text()).not.toContain(text('export.status.pending'))
    expect(buttonByText(wrapper.element, text('export.request'))).toBeTruthy()
  })

  it('requests an export, then shows it as pending', async () => {
    const wrapper = await mountPage()
    api.routes({
      [EXPORTS]: () => ({ results: [makeExport({ status: 'pending', fileSize: null, expiresAt: null })] }),
      [REQUEST]: () => ({}),
      [SUMMARY]: () => makeSummary(),
    })

    await wrapper.findAll('button').find(button => button.text() === text('export.request'))!.trigger('click')
    await flushPromises()

    expect(api.callsTo(REQUEST)).toEqual([{ url: REQUEST, options: expect.objectContaining({ method: 'POST' }) }])
    expect(wrapper.text()).toContain(text('export.status.pending'))
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
    expect(wrapper.findAll('button').find(button => button.text() === text('export.request'))!.attributes('disabled')).toBeDefined()
  })

  it('polls while the export is processing and stops once it is ready', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    given({ exports: [makeExport({ status: 'processing', fileSize: null, expiresAt: null })] })
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain(text('export.status.processing'))
    expect(api.callsTo(EXPORTS)).toHaveLength(1)

    given({ exports: [makeExport({ status: 'ready' })] })
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(api.callsTo(EXPORTS)).toHaveLength(2)
    expect(wrapper.text()).toContain(text('export.status.ready'))

    await vi.advanceTimersByTimeAsync(9000)
    expect(api.callsTo(EXPORTS)).toHaveLength(2)
  })

  it.runIf(tree === 'default')('shows a ready export with its date, expiry and size', async () => {
    given({ exports: [makeExport()] })
    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(text('export.status.ready'))
    expect(wrapper.text()).toContain(text('export.requested_at'))
    expect(wrapper.text()).toContain(text('export.expires_at'))
    expect(wrapper.findAll('time').map(time => time.attributes('datetime'))).toEqual(['2026-10-04T10:00:00.000Z', '2026-10-11T10:00:00.000Z'])
    expect(wrapper.text()).toContain('2 KB')
    expect(buttonByText(wrapper.element, text('export.request_again'))).toBeTruthy()
  })

  it('shows a ready export with a download that saves the file', async () => {
    const bundle = new Blob(['{}'], { type: 'application/json' })
    given({ exports: [makeExport()], download: () => bundle })
    const createObjectURL = vi.fn(() => 'blob:bundle')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }))
    const saved: { href: string, download: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push({ href: this.href, download: this.download })
    })
    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(text('export.status.ready'))
    expect(wrapper.text()).toContain('2 KB')

    await wrapper.findAll('button').find(button => button.text() === text('export.download'))!.trigger('click')

    await flushPromises()

    expect(createObjectURL).toHaveBeenCalledWith(bundle)
    expect(saved).toEqual([{ href: 'blob:bundle', download: 'data-export-1.json' }])
  })

  it('tells the shopper on the page when the download is refused', async () => {
    // As the browser's fetch holds it: Django's body is a Blob, not its fields.
    given({ exports: [makeExport()], download: failWith(410, new Blob(['{}'])) })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const wrapper = await mountPage()

    await wrapper.findAll('button').find(button => button.text() === text('export.download'))!.trigger('click')
    await flushPromises()

    expect(click).not.toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: text('export.download_error_title'),
      description: text('export.download_expired'),
    }))
    expect(wrapper.text()).toContain(text('export.status.expired'))
    expect(buttonByText(wrapper.element, text('export.download'))).toBeUndefined()
  })

  it('says a failed export failed and lets the shopper ask again', async () => {
    given({ exports: [makeExport({ status: 'failed', fileSize: null, expiresAt: null })] })

    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(text('export.status.failed'))
    expect(buttonByText(wrapper.element, text('export.request'))!.hasAttribute('disabled')).toBe(false)
    expect(buttonByText(wrapper.element, text('export.download'))).toBeUndefined()
  })

  it.runIf(tree === 'default')('explains a failed export in an alert', async () => {
    given({ exports: [makeExport({ status: 'failed', fileSize: null, expiresAt: null })] })

    const wrapper = await mountPage()

    expect(wrapper.get('[role="alert"]').text()).toBe(text('export.failed_description'))
  })

  it('says an expired export expired and offers no download', async () => {
    given({ exports: [makeExport({ status: 'expired' })] })

    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(text('export.status.expired'))
    expect(buttonByText(wrapper.element, text('export.download'))).toBeUndefined()
    expect(buttonByText(wrapper.element, text('export.request'))!.hasAttribute('disabled')).toBe(false)
  })

  describe.runIf(tree === 'default')('the deletion warning', () => {
    it('names the points and the gift-card balance the shopper would lose', async () => {
      given({ summary: makeSummary({ loyalty: { pointsBalance: 2340, tier: null }, giftCardBalance: 42 }) })
      const { $i18n } = useNuxtApp()

      const wrapper = await mountPage()

      expect(words(deleteSection(wrapper).text())).toContain(words(text('delete.lost_both', { points: $i18n.n(2340), balance: $i18n.n(42, 'currency') }, 2340)))
    })

    it('names only the points when there is no balance', async () => {
      given({ summary: makeSummary({ loyalty: { pointsBalance: 2340, tier: null }, giftCardBalance: 0 }) })
      const { $i18n } = useNuxtApp()

      const wrapper = await mountPage()

      expect(words(deleteSection(wrapper).text())).toContain(words(text('delete.lost_points', { points: $i18n.n(2340) }, 2340)))
    })

    it('says one point in the singular', async () => {
      given({ summary: makeSummary({ loyalty: { pointsBalance: 1, tier: null }, giftCardBalance: 0 }) })

      const wrapper = await mountPage()

      expect(words(deleteSection(wrapper).text())).toContain('Έχεις 1 πόντο, που χάνεται όταν διαγραφεί ο λογαριασμός')
    })

    it('names only the balance when there are no points', async () => {
      given({ summary: makeSummary({ loyalty: { pointsBalance: 0, tier: null }, giftCardBalance: 42 }) })
      const { $i18n } = useNuxtApp()

      const wrapper = await mountPage()

      expect(words(deleteSection(wrapper).text())).toContain(words(text('delete.lost_balance', { balance: $i18n.n(42, 'currency') })))
    })

    it.each([
      ['both absent', makeSummary({ loyalty: { pointsBalance: 0, tier: null }, giftCardBalance: null })],
      ['both features off', makeSummary({ loyalty: null, giftCardBalance: null })],
    ])('shows no warning when %s', async (_name, summary) => {
      given({ summary })

      const wrapper = await mountPage()

      expect(words(deleteSection(wrapper).text())).toBe(words(
        `${text('delete.title')}${text('delete.description')}${text('delete.open_modal')}`,
      ))
    })
  })

  describe('deleting the account', () => {
    const openModal = async (wrapper: VueWrapper) => {
      await wrapper.findAll('button').find(button => button.text() === text('delete.open_modal'))!.trigger('click')
      await flushPromises()
    }
    const confirmButton = () => buttonByText(document.body, text('delete.confirm_button'))!
    const typeConfirmation = async (value: string) => {
      const input = document.body.querySelector<HTMLInputElement>('input[placeholder="DELETE"]')!
      input.value = value
      input.dispatchEvent(new Event('input'))
      await flushPromises()
    }

    it('keeps the confirm button disabled until DELETE is typed exactly', async () => {
      const wrapper = await mountPage()
      await openModal(wrapper)

      expect(confirmButton().hasAttribute('disabled')).toBe(true)

      await typeConfirmation('delete')
      expect(confirmButton().hasAttribute('disabled')).toBe(true)

      await typeConfirmation('DELETE')
      expect(confirmButton().hasAttribute('disabled')).toBe(false)
    })

    it('posts the confirmation, signs the shopper out and sends them home', async () => {
      const router = useRouter()
      const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
      api.routes({ [EXPORTS]: () => ({ results: [] }), [SUMMARY]: () => makeSummary(), [DELETE]: () => ({}) })
      const wrapper = await mountPage()
      await openModal(wrapper)
      await typeConfirmation('DELETE')

      confirmButton().click()
      await flushPromises()

      expect(api.callsTo(DELETE)).toEqual([
        { url: DELETE, options: expect.objectContaining({ method: 'POST', body: { confirmation: 'DELETE' } }) },
      ])
      expect(session.clear).toHaveBeenCalledOnce()
      expect(push).toHaveBeenCalledOnce()
    })

    it('leaves nothing of the account in the tab, and says only that the deletion is scheduled', async () => {
      vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      api.routes({ [EXPORTS]: () => ({ results: [] }), [SUMMARY]: () => makeSummary(), [DELETE]: () => ({}) })
      useState('shop-chat-messages').value = [{ id: 'm1', role: 'user', text: 'γεια' }]
      useState('shop-chat-conversation').value = 'c1'
      useUserStore().blogLikedPosts = [5]
      const wrapper = await mountPage()
      await openModal(wrapper)
      await typeConfirmation('DELETE')

      confirmButton().click()
      await flushPromises()

      expect(useState('shop-chat-messages').value).toEqual([])
      expect(useState('shop-chat-conversation').value).toBe('')
      expect(useUserStore().blogLikedPosts).toEqual([])
      expect(toastAdd).toHaveBeenCalledTimes(1)
    })

    it('says only this tab\'s session is left when clearing it fails after deletion, and finishes on retry', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      api.routes({ [EXPORTS]: () => ({ results: [] }), [SUMMARY]: () => makeSummary(), [DELETE]: () => ({}) })
      useUserStore().blogLikedPosts = [5]
      session.clear.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      const wrapper = await mountPage()
      await openModal(wrapper)
      await typeConfirmation('DELETE')

      confirmButton().click()
      await flushPromises()

      const { t } = useNuxtApp().$i18n
      expect(useUserStore().blogLikedPosts).toEqual([5])
      expect(push).not.toHaveBeenCalled()
      const failureToast = toastAdd.mock.calls.find(([arg]) => arg?.id === 'auth:sign-out')?.[0]
      expect(failureToast).toEqual(expect.objectContaining({
        title: t('auth.account_deleted_sign_out_failed_title'),
        description: t('auth.account_deleted_sign_out_failed_description'),
        color: 'error',
        actions: [expect.objectContaining({ label: t('auth.sign_out_retry') })],
      }))

      failureToast.actions[0].onClick()
      await flushPromises()

      expect(useUserStore().blogLikedPosts).toEqual([])
      expect(push).toHaveBeenCalledOnce()
    })

    it('hands a refusal for want of a confirmation to the auth flow, as allauth\'s own', async () => {
      const callHook = vi.spyOn(useNuxtApp(), 'callHook').mockResolvedValue(undefined as never)
      const refusal = { detail: 'Confirm it is you.', code: 'reauthentication_required', flows: [{ id: 'reauthenticate' }] }
      api.routes({ [EXPORTS]: () => ({ results: [] }), [SUMMARY]: () => makeSummary(), [DELETE]: failWith(403, refusal) })
      const wrapper = await mountPage()
      await openModal(wrapper)
      await typeConfirmation('DELETE')

      confirmButton().click()
      await flushPromises()

      expect(callHook).toHaveBeenCalledWith('auth:change', {
        detail: { status: 401, data: { flows: [{ id: 'reauthenticate' }] }, meta: { is_authenticated: true } },
      })
      expect(session.clear).not.toHaveBeenCalled()
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('stays signed in when the deletion fails', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      api.routes({ [EXPORTS]: () => ({ results: [] }), [SUMMARY]: () => makeSummary(), [DELETE]: failWith(403) })
      const wrapper = await mountPage()
      await openModal(wrapper)
      await typeConfirmation('DELETE')

      confirmButton().click()
      await flushPromises()

      expect(api.callsTo(DELETE)).toHaveLength(1)
      expect(session.clear).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
    })
  })
})
