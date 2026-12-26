import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import NewsletterSignup from '~/components/PageSection/NewsletterSignup.vue'
import { newsletterConsent, newsletterConsentText } from '~~/shared/i18n/newsletterConsent'
import { failWith } from '~~/test/helpers/api'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The newsletter band. What matters:
 *
 * - it appears only when the store can honour a submission — the
 *   merchant toggle on AND a default newsletter topic to land in;
 * - consent is an unticked box the visitor must tick, labelled with
 *   the sentence from `shared/i18n/newsletterConsent.ts` (the module
 *   the server route stores as proof, so they cannot drift);
 * - the locale the label was rendered in travels in `$api`'s page-locale
 *   header (`pageLocaleHeader`, tested separately), not in the request;
 * - its states: idle, submitting, the two accepted outcomes (check your
 *   inbox, already subscribed) and error (429 → "later").
 */
const flags = vi.hoisted(() => ({ available: true }))

/** The availability lookup; a `vi.fn` so the request gate can be asserted. */
const { useApiMock } = vi.hoisted(() => ({
  useApiMock: vi.fn((_url: string, _options: { enabled?: MaybeRefOrGetter<boolean>, key?: MaybeRefOrGetter<string>, query?: MaybeRefOrGetter<Record<string, unknown>> }) =>
    Promise.resolve({ data: ref({ available: flags.available }) })),
}))
mockNuxtImport('useApi', () => useApiMock)

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const NEWSLETTER_URL = '/api/subscriptions/newsletter'

/** The component's own `<i18n>` copy (el), which the global `$i18n` cannot reach. */
const COPY = {
  failed: 'Η εγγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά.',
  sent: 'Έλεγξε τα εισερχόμενά σου',
  sentDescription: 'Σου στείλαμε ένα email για την εγγραφή σου.',
  emailLabel: 'Το email σου',
  alreadyTitle: 'Είσαι ήδη εγγεγραμμένος',
  alreadyManage: 'Διαχείριση εγγραφών',
}

/** What Django answers an accepted request with, per outcome. */
const PENDING = { detail: 'Thank you.', status: 'pending_confirmation' }
const ALREADY = { detail: 'You are already subscribed to the newsletter.', status: 'already_subscribed' }

const mountBand = (props: Record<string, unknown> = {}) =>
  mountSuspended(NewsletterSignup, { route: false, props })

/** UForm validates asynchronously; `flushPromises` drains it and the mocked request. */
async function fillAndSubmit(
  wrapper: Awaited<ReturnType<typeof mountBand>>,
  { tick = true } = {},
) {
  await wrapper.find('input[type="email"]').setValue('visitor@example.com')
  if (tick) await wrapper.find('[role="checkbox"]').trigger('click')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

const postCalls = () => api.callsTo(NEWSLETTER_URL)

describe('NewsletterSignup', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ newsletter: true })
    flags.available = true
  })

  // The class is the contract, the browser the real check: a store's heading
  // word wider than a 320px phone breaks instead of widening the page.
  it('breaks a heading word wider than the screen', async () => {
    const wrapper = await mountBand({ heading: 'Μείνε ενημερωμένος' })

    expect(wrapper.get('h2').classes()).toContain('wrap-break-word')
  })

  // The class is the contract: the theme's heading colour, or its accent
  // (the token the hero's accent line paints with), which is AA on both
  // grounds in both designs.
  it.each([
    [undefined, 'text-highlighted', 'text-accent'],
    ['accent', 'text-accent', 'text-highlighted'],
  ] as const)('paints the heading in the colour the block sets: %s', async (headingColor, painted, not) => {
    const classes = (await mountBand({ heading: 'Μάθε τα νέα μας', headingColor })).get('h2').classes()

    expect(classes).toContain(painted)
    expect(classes).not.toContain(not)
  })

  it('renders the form with an UNTICKED consent box labelled by the shared sentence', async () => {
    const wrapper = await mountBand()

    expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    const checkbox = wrapper.find('[role="checkbox"]')
    expect(checkbox.attributes('aria-checked')).toBe('false')
    expect(wrapper.find('form').text()).toContain(newsletterConsentText('el'))
    // The privacy policy is a link inside the sentence.
    const link = wrapper.find('form a[href*="privacy-policy"]')
    expect(link.exists()).toBe(true)
    expect(link.text()).toBe(newsletterConsent('el').privacy)
    // The old signed-out fallback is gone.
    expect(wrapper.find('a[href*="/account/signup"]').exists()).toBe(false)
  })

  /**
   * The label IS the consent Django stores as proof, so it must be
   * exactly the shared sentence's three parts, in order — the privacy
   * policy as the link between them — and nothing else.
   */
  it('labels the consent box with exactly the shared sentence, privacy policy linked', async () => {
    const wrapper = await mountBand()
    const { before, privacy, after } = newsletterConsent('el')

    const link = wrapper.find('form a[href*="privacy-policy"]')
    const label = link.element.parentElement!
    // Vue's fragment anchors are empty text and comment nodes; skip them.
    const parts = [...label.childNodes]
      .filter(node => node.nodeType !== Node.COMMENT_NODE && node.textContent !== '')
      .map(node => node.textContent)
    expect(parts).toEqual([before, privacy, after])
    expect(label.textContent).toBe(newsletterConsentText('el'))
  })

  // The class is the contract: the action colour's text shade (`--ui-primary-text`),
  // never the fill token (`text-primary`), so the link stays AA on any store ground
  // or light action colour.
  it.each([undefined, 'bold'] as const)('paints the privacy and manage links in --ui-primary-text (look %s)', async (look) => {
    const wrapper = await mountBand({ look })
    const privacy = wrapper.get('form a[href*="privacy-policy"]')
    expect(privacy.classes()).toContain('text-(--ui-primary-text)')
    expect(privacy.classes()).not.toContain('text-primary')

    api.routes({ [NEWSLETTER_URL]: ALREADY })
    await fillAndSubmit(wrapper)
    const manage = wrapper.get('[role="status"] a[href*="subscriptions"]')
    expect(manage.classes()).toContain('text-(--ui-primary-text)')
    expect(manage.classes()).not.toContain('text-primary')
  })

  it('uses the operator placeholder and button text', async () => {
    const wrapper = await mountBand({ placeholder: 'you@shop', buttonText: 'Join us' })

    expect(wrapper.find('input[type="email"]').attributes('placeholder')).toBe('you@shop')
    expect(wrapper.find('button[type="submit"]').text()).toContain('Join us')
  })

  it('renders nothing when the store has no default newsletter topic', async () => {
    flags.available = false
    const wrapper = await mountBand()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })

  describe('naming its newsletter', () => {
    /**
     * Django's answer, in the page's language: newsletter 7 is «Εβδομαδιαίο»; 9 cannot
     * take sign-ups (gone, inactive or no newsletter); the store's default is «Νέα».
     */
    const NAMES: Record<string, string | null> = { 7: 'Εβδομαδιαίο', 9: null, default: 'Νέα' }
    beforeEach(() => {
      useApiMock.mockImplementation((_url, options) => {
        const name = NAMES[String(toValue(options.query)?.topic ?? 'default')] ?? null
        return Promise.resolve({ data: ref({ available: name !== null, name }) })
      })
    })

    it('asks consent to that newsletter by the name Django gives it', async () => {
      const wrapper = await mountBand({ topic: 7 })

      expect(wrapper.find('form').text()).toContain(newsletterConsentText('el', 'Εβδομαδιαίο'))
    })

    it('keeps the store\'s newsletter sentence on a band that names none', async () => {
      const wrapper = await mountBand()

      expect(wrapper.find('form').text()).toContain(newsletterConsentText('el'))
      expect(wrapper.find('form').text()).not.toContain('«Νέα»')
    })

    it('draws nothing when Django gives the newsletter no name to ask consent to', async () => {
      useApiMock.mockImplementation(() => Promise.resolve({ data: ref({ available: true, name: null }) }))

      const wrapper = await mountBand({ topic: 7 })

      expect(wrapper.text()).toBe('')
    })

    it.each([undefined, 'bold'] as const)('asks about that newsletter, and draws the form when it can take sign-ups (look %s)', async (look) => {
      const wrapper = await mountBand({ topic: 7, look })

      expect(wrapper.find('form').exists()).toBe(true)
      const [, options] = useApiMock.mock.lastCall!
      expect([toValue(options.key), toValue(options.query)]).toEqual(['newsletter-availability:7', { topic: 7 }])
    })

    it.each([undefined, 'bold'] as const)('draws nothing when that newsletter cannot take sign-ups, though the store\'s default can (look %s)', async (look) => {
      const wrapper = await mountBand({ topic: 9, look })

      expect(wrapper.find('form').exists()).toBe(false)
      expect(wrapper.text()).toBe('')
    })

    it('signs the visitor up to that newsletter', async () => {
      api.routes({ [NEWSLETTER_URL]: PENDING })
      const wrapper = await mountBand({ topic: 7 })

      await fillAndSubmit(wrapper)

      expect(postCalls()[0]!.options.body).toEqual({ email: 'visitor@example.com', consent: true, topic: 7 })
    })
  })

  it('renders nothing, and never asks, when the newsletter feature is off', async () => {
    setTenantFeatures({ newsletter: false })
    const wrapper = await mountBand()

    expect(wrapper.find('form').exists()).toBe(false)
    // Django 404s the lookup while the toggle is off: the REQUEST is gated,
    // with `enabled`, which blocks every run (the first fetch, refreshes
    // and watch triggers), not only the first.
    expect(useApiMock.mock.calls.map(([url, options]) => [url, toValue(options.enabled)]))
      .toEqual([[NEWSLETTER_URL, false]])
  })

  it('refuses to submit without consent', async () => {
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper, { tick: false })

    expect(postCalls()).toHaveLength(0)
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('names the email field by what it takes', async () => {
    const wrapper = await mountBand()

    const input = wrapper.find('input[type="email"]')
    expect(wrapper.find(`label[for="${input.attributes('id')}"]`).text()).toBe(COPY.emailLabel)
    // Its name is its state key, by which an address typed before the
    // band hydrated is kept (`useKeepTypedBeforeHydration`).
    expect(input.attributes('name')).toBe('email')
  })

  it('posts email + consent through $api, then shows "check your inbox"', async () => {
    api.routes({ [NEWSLETTER_URL]: PENDING })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)

    const calls = postCalls()
    expect(calls).toHaveLength(1)
    const opts = calls[0]!.options as { method: string, query?: unknown, body: Record<string, unknown> }
    expect(opts.method).toBe('POST')
    // The locale travels in `$api`'s page-locale header, not the query.
    expect(opts).not.toHaveProperty('query')
    expect(opts.body).toEqual({ email: 'visitor@example.com', consent: true })
    // The browser never supplies the consent sentence: the server does.
    expect(opts.body).not.toHaveProperty('consentText')

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').text()).toContain(COPY.sent)
    expect(wrapper.find('[role="status"]').text()).toContain(COPY.sentDescription)
  })

  it('tells a signed-in subscriber the account is already subscribed, with a link to manage it', async () => {
    api.routes({ [NEWSLETTER_URL]: ALREADY })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)

    expect(wrapper.find('form').exists()).toBe(false)
    const status = wrapper.find('[role="status"]')
    expect(status.text()).toContain(COPY.alreadyTitle)
    expect(status.text()).not.toContain(COPY.sent)
    expect(status.find('a[href*="subscriptions"]').text()).toBe(COPY.alreadyManage)
  })

  it('on /en shows the English sentence and sends no locale query', async () => {
    const { $i18n } = useNuxtApp()
    $i18n.locale.value = 'en'
    try {
      const wrapper = await mountBand()

      expect(wrapper.find('form').text()).toContain(newsletterConsentText('en'))
      await fillAndSubmit(wrapper)

      const opts = postCalls()[0]!.options as { query?: unknown }
      expect(opts).not.toHaveProperty('query')
    }
    finally {
      $i18n.locale.value = 'el'
    }
  })

  it('disables the button while the request is in flight, and sends it once', async () => {
    let resolve!: (value: object) => void
    api.routes({
      [NEWSLETTER_URL]: () => new Promise<object>((r) => {
        resolve = r
      }),
    })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    resolve(PENDING)
    await flushPromises()
    expect(postCalls()).toHaveLength(1)
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
  })

  it('tells a throttled visitor to try again later', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(429, { detail: 'Request was throttled.' }) })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)

    const alert = wrapper.find('[role="alert"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toBe(useNuxtApp().$i18n.t('error.rate_limited'))
    // Still the form: the visitor can try again.
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('shows a field rejection inline', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(400, {
      email: ['Enter a valid email address.'],
      code: 'invalid',
      fields: { email: [{ message: 'Enter a valid email address.', code: 'invalid' }] },
    }) })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)

    expect(wrapper.find('[role="alert"]').text()).toContain('Enter a valid email address.')
  })

  it('says a plain failure failed, and keeps the form for a retry', async () => {
    api.routes({ [NEWSLETTER_URL]: failWith(502, 'Bad Gateway') })
    const wrapper = await mountBand()

    await fillAndSubmit(wrapper)

    expect(wrapper.find('[role="alert"]').text()).toBe(COPY.failed)
    expect(wrapper.find('form').exists()).toBe(true)
  })

  // The classes are the contract: a phone's tap target is at least 44px
  // (WCAG 2.5.5), measured in the real layout at 390px, while from `sm` up
  // the control keeps the size it had. happy-dom lays nothing out.
  it('makes the field and the button 44px targets on a phone', async () => {
    const wrapper = await mountBand()

    expect(wrapper.get('input[type="email"]').classes()).toEqual(expect.arrayContaining(['min-h-11', 'sm:min-h-0']))
    expect(wrapper.get('button[type="submit"]').classes()).toEqual(expect.arrayContaining(['min-h-11', 'sm:min-h-0']))
  })
})

/**
 * A store's edited wording is the band's, whatever its look: the bold look
 * draws the same component's texts (`useStoreI18n('components/PageSection/NewsletterSignup')`),
 * so switching to it keeps what the store wrote.
 */
describe('NewsletterSignup, a store\u2019s edited texts in either look', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ newsletter: true })
    flags.available = true
    useTextOverrides().value = { el: { 'components/PageSection/NewsletterSignup': { submit: 'Γράψου τώρα', heading: 'Τα νέα μας' } } }
  })

  afterEach(() => {
    useTextOverrides().value = undefined
  })

  it.each([
    ['the band as it was', {}],
    ['the bold look', { look: 'bold' }],
  ])('shows them in %s', async (_case, props) => {
    const wrapper = await mountBand(props)

    expect(wrapper.get('button[type="submit"]').text()).toBe('Γράψου τώρα')
    expect(wrapper.get('h2').text()).toBe('Τα νέα μας')
  })
})
