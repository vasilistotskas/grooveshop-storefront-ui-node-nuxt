import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makePayWay } from '~~/test/fixtures/payWay'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The legal texts a gift card is bought under: the purchase names the version
 * of each the page's notice links, and none starts while one changed or has
 * no text in the page's language. `t` answers with the key, so the page's
 * line that was asked for shows.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const PURCHASE = '/api/giftcard/purchase'
const TERMS = 'a'.repeat(64)
const NEW_TERMS = 'c'.repeat(64)
const PRIVACY = 'b'.repeat(64)
const VERSIONS = [{ slug: 'terms', contentHash: TERMS }, { slug: 'privacy', contentHash: PRIVACY }]

const legalPage = (slug: string, contentHashes: Record<string, string>) => ({ page: makeContentPage({ slug, contentHashes }) })

const STARTED = { purchaseUuid: 'a1b2c3d4-0000-4000-8000-000000000001', provider: 'stripe', clientSecret: 'secret_123', amount: 50, currency: 'EUR' }

function routes(extra: Record<string, unknown> = {}) {
  api.routes({
    '/api/settings/public': { settings: {} },
    '/api/pay-way': { count: 1, results: [makePayWay({ providerCode: 'viva_wallet', settlement: 'online' })] },
    '/api/content-pages/terms': legalPage('terms', { el: TERMS }),
    '/api/content-pages/privacy': legalPage('privacy', { el: PRIVACY }),
    [PURCHASE]: STARTED,
    ...extra,
  })
}

const refusedAsChanged = failWith(409, { detail: 'x', code: 'legal_document_changed', error: { type: 'invalid_order_data', documents: ['terms'] } })

async function mount() {
  const form: GiftCardPurchaseForm = { amount: 50, buyerEmail: 'buyer@example.com', recipientEmail: 'eleni@example.com', recipientName: '', senderName: '', message: '' }
  let purchase!: ReturnType<typeof useGiftCardPurchase>
  await mountSuspended(defineComponent({
    setup() {
      purchase = useGiftCardPurchase({ form, onPaid: () => {}, t: ((key: string) => key) as GiftCardPurchaseInputs['t'] })
      return () => null
    },
  }), { route: false })
  await flushPromises()
  return { ...purchase, form }
}

const purchases = () => api.callsTo(PURCHASE)
const sentVersions = () => purchases().map(call => (call.options.body as { legalDocuments: unknown }).legalDocuments)

beforeEach(() => {
  clearNuxtData()
  setTenant({ stripePublishableKey: 'pk_test_123' })
  routes()
})

describe('useGiftCardPurchase, the legal texts', () => {
  it('sends the version of each text the notice links, in the language they were read in', async () => {
    const { startPurchase, step, purchaseError } = await mount()

    await startPurchase()

    expect(sentVersions()).toEqual([VERSIONS])
    expect(new Headers(purchases()[0]!.options.headers as HeadersInit).get('X-Language')).toBe('el')
    expect(purchaseError.value).toBeNull()
    expect(step.value).toBe('payment')
  })

  it('keeps the page from being loaded again from the press until the payment ends, and not after a refusal', async () => {
    const { held } = usePageHold()
    const { promise, reject } = Promise.withResolvers<unknown>()
    routes({ [PURCHASE]: () => promise })
    const { startPurchase } = await mount()
    expect(held.value).toBe(false)
    const refused = startPurchase()
    expect(held.value).toBe(true)
    reject(new Error('refused'))
    await refused
    expect(held.value).toBe(false)

    routes()
    await startPurchase()
    expect(held.value).toBe(true)
  })

  it('links a text Django says changed, and sends its new version on the next press', async () => {
    routes({ [PURCHASE]: refusedAsChanged })
    const { startPurchase, step, purchaseError, legalTextsChanged } = await mount()

    routes({ '/api/content-pages/terms': legalPage('terms', { el: NEW_TERMS }), [PURCHASE]: refusedAsChanged })
    await startPurchase()

    expect(purchaseError.value).toBe('errors.legal_changed')
    expect(legalTextsChanged.value).toEqual(['terms'])
    expect(step.value).toBe('form')

    routes({ '/api/content-pages/terms': legalPage('terms', { el: NEW_TERMS }) })
    await startPurchase()

    expect(sentVersions().at(-1)).toEqual([{ slug: 'terms', contentHash: NEW_TERMS }, VERSIONS[1]])
    expect(purchaseError.value).toBeNull()
    expect(legalTextsChanged.value).toEqual([])
  })

  it('starts no purchase while the store has no text in the page\'s language', async () => {
    routes({ '/api/content-pages/privacy': legalPage('privacy', {}) })
    const { startPurchase, purchaseError, submitting } = await mount()

    await startPurchase()

    expect(purchases()).toEqual([])
    expect(purchaseError.value).toBe('errors.legal_unavailable')
    expect(submitting.value).toBe(false)
  })

  it('says the same when it is Django that finds no text, and reads it again on the next press', async () => {
    routes({ [PURCHASE]: failWith(409, { detail: 'x', code: 'legal_document_unavailable', error: { type: 'legal_document_unavailable', document: 'terms' } }) })
    const { startPurchase, purchaseError } = await mount()

    await startPurchase()
    expect(purchaseError.value).toBe('errors.legal_unavailable')

    const reads = api.callsTo('/api/content-pages/terms').length
    await startPurchase()
    expect(api.callsTo('/api/content-pages/terms')).toHaveLength(reads + 1)
  })

  it('starts no purchase when the texts cannot be read', async () => {
    routes({ '/api/content-pages/terms': failWith(503) })
    const { startPurchase, purchaseError } = await mount()

    await startPurchase()

    expect(purchases()).toEqual([])
    expect(purchaseError.value).toBe('errors.legal_unread')
  })

  // Opening the payment charges nothing, unlike a write left without an answer.
  it('says to simply try again when Django does not answer the purchase', async () => {
    routes({
      [PURCHASE]: () => {
        throw Object.assign(new Error('Gateway Timeout'), { status: 504, request: PURCHASE, options: { method: 'POST' } })
      },
    })
    const { startPurchase, purchaseError, step } = await mount()

    await startPurchase()

    expect(purchaseError.value).toBe('Η σελίδα πληρωμής αργεί να ανοίξει. Δοκίμασε ξανά σε λίγο.')
    expect(step.value).toBe('form')
  })

  // The button named an amount; the texts are read after the press.
  it('buys what the button said when it was pressed, once, whatever changes while the texts are read', async () => {
    const read = Promise.withResolvers<unknown>()
    routes({ '/api/content-pages/terms': failWith(503) })
    const { startPurchase, form, recipientEmailDisplay } = await mount()
    routes({ '/api/content-pages/terms': () => read.promise })

    const first = startPurchase()
    const second = startPurchase()
    await flushPromises()
    Object.assign(form, { amount: 100, recipientEmail: 'other@example.com' })
    read.resolve(legalPage('terms', { el: TERMS }))
    await Promise.all([first, second])

    expect(purchases()).toHaveLength(1)
    expect(purchases()[0]!.options.body).toMatchObject({ amount: 50, recipientEmail: 'eleni@example.com', legalDocuments: VERSIONS })
    expect(recipientEmailDisplay.value).toBe('eleni@example.com')
  })
})
