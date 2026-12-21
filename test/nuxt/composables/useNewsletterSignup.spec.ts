import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { failWith } from '~~/test/helpers/api'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { setAnalyticsConsent } from '~~/test/helpers/consent'

const { gtag, toastAdd } = vi.hoisted(() => ({ gtag: vi.fn(), toastAdd: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('useGoogleTag', () => () => ({ gaId: 'G-TEST123456', gtag }))
beforeEach(() => setAnalyticsConsent(true))

/**
 * `useNewsletterSignup` turns what Django answered an accepted request with
 * into one `outcome` a form draws a state for: `pending_confirmation` (check
 * the inbox) or `already_subscribed` (the signed-in account is subscribed).
 * A failed request has no outcome, only a `failure`.
 */
const { useApiMock } = vi.hoisted(() => ({
  useApiMock: vi.fn((_url: string, _options: { key: MaybeRefOrGetter<string>, query: MaybeRefOrGetter<Record<string, unknown>> }) =>
    Promise.resolve({ data: { value: { available: true } } })),
}))
mockNuxtImport('useApi', () => useApiMock)

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const NEWSLETTER_URL = '/api/subscriptions/newsletter'
const BODY = { email: 'visitor@example.com', consent: true }

async function setup(topic?: MaybeRefOrGetter<number | undefined>) {
  let signup!: Awaited<ReturnType<typeof useNewsletterSignup>>
  await mountSuspended(defineComponent({
    async setup() {
      signup = await useNewsletterSignup({ source: topic === undefined ? 'footer' : 'band', consentRequired: vi.fn(), topic })
      return () => null
    },
  }), { route: false })
  return signup
}

describe('useNewsletterSignup', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ newsletter: true })
  })

  it.each([
    [undefined, 'footer'],
    [7, 'band'],
  ] as const)('reports only an accepted request for topic %s from %s', async (topic, source) => {
    const signup = await setup(topic)
    api.routes({ [NEWSLETTER_URL]: failWith(429, {}) })
    await signup.subscribe(BODY)
    expect(gtag).not.toHaveBeenCalled()

    api.routes({ [NEWSLETTER_URL]: { status: 'pending_confirmation' } })
    setAnalyticsConsent(false)
    await signup.subscribe(BODY)
    expect(gtag).not.toHaveBeenCalled()

    setAnalyticsConsent(true)
    await signup.subscribe(BODY)
    expect(gtag.mock.calls).toEqual([['event', 'newsletter_subscribe', { source }]])
  })

  it('reports nothing when the account is subscribed already', async () => {
    api.routes({ [NEWSLETTER_URL]: { detail: 'You are already subscribed.', status: 'already_subscribed' } })
    setAnalyticsConsent(true)
    const signup = await setup()
    await signup.subscribe(BODY)
    await flushPromises()
    expect(signup.outcome.value).toBe('already_subscribed')
    expect(gtag).not.toHaveBeenCalled()
  })

  it('has no outcome before a request', async () => {
    const signup = await setup()

    expect(signup.outcome.value).toBeNull()
    expect(signup.failure.value).toBeNull()
  })

  it('ends as pending_confirmation when Django asks for a confirmation', async () => {
    api.routes({ [NEWSLETTER_URL]: { detail: 'Thank you.', status: 'pending_confirmation' } })
    const signup = await setup()

    await signup.subscribe(BODY)
    await flushPromises()

    expect(signup.outcome.value).toBe('pending_confirmation')
    expect(signup.failure.value).toBeNull()
    expect(signup.submitting.value).toBe(false)
  })

  it('ends as already_subscribed when the signed-in account already is', async () => {
    api.routes({ [NEWSLETTER_URL]: { detail: 'You are already subscribed.', status: 'already_subscribed' } })
    const signup = await setup()

    await signup.subscribe(BODY)
    await flushPromises()

    expect(signup.outcome.value).toBe('already_subscribed')
    expect(signup.failure.value).toBeNull()
  })

  it('has a failure and no outcome when the request fails', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(429, { detail: 'Request was throttled.' }) })
    const signup = await setup()

    await signup.subscribe(BODY)
    await flushPromises()

    expect(signup.outcome.value).toBeNull()
    expect(signup.failure.value).toEqual({ kind: 'rate_limited' })
  })

  // Django's body for a serializer error (`src/core/api/exception_handler.py`):
  // the field keys, plus `code` and `fields`.
  it('reads a field rejection from Django\'s own body', async () => {
    api.routes({
      [NEWSLETTER_URL]: failWith(400, {
        email: ['Enter a valid email address.'],
        code: 'invalid',
        fields: { email: [{ message: 'Enter a valid email address.', code: 'invalid' }] },
      }),
    })
    const signup = await setup()

    await signup.subscribe(BODY)
    await flushPromises()

    expect(signup.failure.value).toEqual({
      kind: 'fields',
      errors: [{ name: 'email', message: 'Enter a valid email address.', code: 'invalid' }],
    })
  })

  it('clears the failure when a retry is accepted', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(502, 'Bad Gateway') })
    const signup = await setup()
    await signup.subscribe(BODY)
    expect(signup.failure.value).toEqual({ kind: 'failed' })

    api.routes({ [NEWSLETTER_URL]: { detail: 'Thank you.', status: 'pending_confirmation' } })
    await signup.subscribe(BODY)

    expect(signup.failure.value).toBeNull()
    expect(signup.outcome.value).toBe('pending_confirmation')
  })

  describe('with the newsletter a band names', () => {
    /** What the form's availability read was asked: its key and query, as `useApi` resolves them. */
    const availabilityRead = () => {
      const [url, options] = useApiMock.mock.lastCall!
      return { url, key: toValue(options.key), query: toValue(options.query) }
    }

    it('asks about the store\'s default under the key every form without a topic shares', async () => {
      await setup()

      expect(availabilityRead()).toEqual({ url: NEWSLETTER_URL, key: 'newsletter-availability', query: {} })
    })

    it('asks about its own newsletter under a key of its own', async () => {
      await setup(7)
      const seven = availabilityRead()
      await setup(8)

      expect(seven).toEqual({ url: NEWSLETTER_URL, key: 'newsletter-availability:7', query: { topic: 7 } })
      expect(availabilityRead()).toEqual({ url: NEWSLETTER_URL, key: 'newsletter-availability:8', query: { topic: 8 } })
    })

    it('follows a topic the editor changes', async () => {
      const topic = ref<number | undefined>(7)
      await setup(topic)

      topic.value = 9
      expect(availabilityRead()).toMatchObject({ key: 'newsletter-availability:9', query: { topic: 9 } })
      topic.value = undefined
      expect(availabilityRead()).toMatchObject({ key: 'newsletter-availability', query: {} })
    })

    it('names it in the request', async () => {
      api.routes({ [NEWSLETTER_URL]: { detail: 'Thank you.', status: 'pending_confirmation' } })
      const signup = await setup(7)

      await signup.subscribe(BODY)

      expect(api.callsTo(NEWSLETTER_URL)[0]!.options).toMatchObject({ method: 'POST', body: { ...BODY, topic: 7 } })
    })

    it('names none when the form names none', async () => {
      api.routes({ [NEWSLETTER_URL]: { detail: 'Thank you.', status: 'pending_confirmation' } })
      const signup = await setup()

      await signup.subscribe(BODY)

      expect(api.callsTo(NEWSLETTER_URL)[0]!.options.body).toEqual(BODY)
    })
  })
})

describe('useNewsletterOptIn', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ newsletter: true })
  })

  it.each(['signup', 'checkout'] as const)('reads the default newsletter and subscribes to it from %s, naming no topic', async (source) => {
    api.routes({ [NEWSLETTER_URL]: { detail: 'Thank you.', status: 'pending_confirmation' } })
    let optIn!: Awaited<ReturnType<typeof useNewsletterOptIn>>
    await mountSuspended(defineComponent({
      async setup() {
        optIn = await useNewsletterOptIn({ source, failureTitle: vi.fn() })
        return () => null
      },
    }), { route: false })
    const [, options] = useApiMock.mock.lastCall!

    await optIn.subscribeIfAsked(BODY.email)
    expect(gtag).not.toHaveBeenCalled()
    optIn.wants.value = true
    await optIn.subscribeIfAsked('visitor@example.com')

    expect(gtag.mock.calls).toEqual([['event', 'newsletter_subscribe', { source }]])
    api.routes({ [NEWSLETTER_URL]: failWith(429, {}) })
    await optIn.subscribeIfAsked(BODY.email)
    expect(gtag).toHaveBeenCalledOnce()
    expect([toValue(options.key), toValue(options.query)]).toEqual(['newsletter-availability', {}])
    expect(api.callsTo(NEWSLETTER_URL)[0]!.options.body).toEqual({ email: 'visitor@example.com', consent: true })
  })

  // The account or the order the box rode on exists already: a failed
  // request is said in the form's words and never reaches its caller.
  it('says a failed request in the form\'s words, as a warning, and resolves', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(502, {}) })
    let optIn!: Awaited<ReturnType<typeof useNewsletterOptIn>>
    await mountSuspended(defineComponent({
      async setup() {
        optIn = await useNewsletterOptIn({ source: 'checkout', failureTitle: () => 'Η εγγραφή δεν ολοκληρώθηκε.' })
        return () => null
      },
    }), { route: false })
    optIn.wants.value = true

    await expect(optIn.subscribeIfAsked(BODY.email)).resolves.toBeUndefined()

    expect(toastAdd.mock.calls).toEqual([[{ title: 'Η εγγραφή δεν ολοκληρώθηκε.', color: 'warning' }]])
  })
})
