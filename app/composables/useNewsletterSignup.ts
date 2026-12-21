import * as z from 'zod'
import type { NewsletterSubscribeResponseStatusEnum } from '~~/shared/openapi/types.gen'
import { newsletterConsent } from '~~/shared/i18n/newsletterConsent'

/**
 * What Django answered an accepted request with: a confirmation may
 * follow (`pending_confirmation`, the answer to every visitor), or the
 * signed-in account submitted its own verified address and is already
 * subscribed (`already_subscribed`, no email is sent).
 */
export type NewsletterOutcome = NewsletterSubscribeResponseStatusEnum

/** Why a subscription request did not go through. */
export type NewsletterFailure
  = | { kind: 'rate_limited' }
    | { kind: 'fields', errors: DescribedFieldError[] }
    | { kind: 'failed' }

interface NewsletterSignupOptions {
  source: Exclude<GA4NewsletterSubscribeData['source'], NewsletterOptInSource>
  /** The form's own wording for an unticked consent box. */
  consentRequired: () => string
  /**
   * The newsletter the form signs visitors up to (a subscription topic of
   * the store): a newsletter band's `topic`. Left out, the store's default
   * newsletter, and the form names none.
   */
  topic?: MaybeRefOrGetter<number | undefined>
}

/**
 * The `useApi` key of the availability of `topic`: one key for every form
 * without a topic (the footers, the signup opt-in, a band left on the
 * default), and one per topic, so two bands that name different
 * newsletters never share an answer.
 */
export const newsletterAvailabilityKey = (topic: number | undefined): string =>
  topic === undefined ? 'newsletter-availability' : `newsletter-availability:${topic}`

/**
 * Whether the store can honour a newsletter subscription, and the
 * consent sentence a form must show to ask for one.
 *
 * A form is offered only when the merchant toggle is on AND the store
 * has the newsletter it signs up to: the one `topic` names (an active
 * newsletter topic of the store), else its default newsletter topic.
 * The availability request itself is gated, not just the render —
 * Django 404s it while the toggle is off. Every form reads its key
 * (`newsletterAvailabilityKey`) through here, which is what keeps the
 * request options of one key's readers identical.
 *
 * The consent sentence comes from `shared/i18n/newsletterConsent.ts` —
 * the module the server route also reads, so the sentence Django stores
 * as proof of consent is the sentence the label showed. A form that names
 * a topic asks consent to that newsletter by the name the availability
 * answer gives it (Django's, in the page's language), and is offered only
 * with one: the server route composes the stored sentence from the same
 * answer, read from Django itself.
 *
 * The label's name may lag a rename: it comes through the cached
 * availability route (60 s, served stale for up to 10 min while it
 * revalidates), while the route reads Django uncached when it stores the
 * consent. That window is accepted: the stored record names the topic the
 * visitor is actually subscribed to. Never send the label's name to the
 * server to close it; a consent the client composed proves nothing.
 */
export async function useNewsletterAvailability(topic?: MaybeRefOrGetter<number | undefined>) {
  const { $i18n } = useNuxtApp()
  const newsletterEnabled = useStoreFeature('newsletter')

  const { data: availability } = await useApi('/api/subscriptions/newsletter', {
    key: () => newsletterAvailabilityKey(toValue(topic)),
    query: computed(() => {
      const id = toValue(topic)
      return id === undefined ? {} : { topic: id }
    }),
    dedupe: 'defer',
    enabled: newsletterEnabled,
    // The band hydrates when it scrolls into view, after the app has
    // finished hydrating — see app/utils/payloadCachedData.ts.
    getCachedData: payloadCachedData,
  })

  const named = computed(() => toValue(topic) !== undefined)
  /** The name of the newsletter a form that names one asks consent to. */
  const newsletterName = computed(() => named.value ? availability.value?.name ?? undefined : undefined)

  const available = computed(
    () => newsletterEnabled.value && availability.value?.available === true
      && (!named.value || newsletterName.value !== undefined),
  )

  const consent = computed(() => newsletterConsent($i18n.locale.value, newsletterName.value))

  return { available, consent }
}

/**
 * Ask Django to subscribe an address. Subscribing is double opt-in: this
 * only asks, Django emails a confirmation link, and the subscription
 * starts when that link's page is confirmed
 * (`app/pages/newsletter/confirm/[token].vue`). `$api` states the page's
 * locale on the request (`pageLocaleHeader`) — the locale the consent
 * label was rendered in — so the server stores the same sentence. A
 * `topic` names the newsletter; a body without one subscribes to the
 * store's default. GA4 hears of a request that asked for a subscription,
 * never of one Django answers as `already_subscribed`.
 */
function useNewsletterRequest(source: GA4NewsletterSubscribeData['source']) {
  const { trackNewsletterSubscribe } = useGA4()
  return async (body: { email: string, consent: boolean, topic?: number }) => {
    const response = await $api('/api/subscriptions/newsletter', {
      method: 'POST',
      body,
    })
    // `already_subscribed`: the account's subscription is confirmed already,
    // nothing new was asked for and no email goes out.
    if (response.status === 'already_subscribed') return response
    try {
      trackNewsletterSubscribe({ source })
    }
    catch {
      // A tag failure must never invite a second subscription request.
      log.warn('newsletter', 'Could not report subscription to GA4')
    }
    return response
  }
}

/**
 * The newsletter signup form — its state, validation and request —
 * shared by the forms that are only that: the newsletter band and the
 * footer.
 *
 * The API answers the same way whether or not it knows an address, so
 * a visitor always gets "check your inbox" (`pending_confirmation`). Only
 * a signed-in account that submits one of its own verified addresses,
 * with its subscription already active, is told it is already subscribed
 * (`already_subscribed`): a form draws one inline state per `outcome`.
 * The consent box is never pre-ticked, and its label is the consent
 * sentence from `useNewsletterAvailability`.
 *
 * Each call holds its own form state. Copy stays with each form: a
 * failure comes back as a kind for the form to word. Every form it draws
 * hydrates after a visitor can type into it (the band on scroll,
 * webside's footer on scroll, the default footer with the page), so the
 * state keeps what was typed before (`useKeepTypedBeforeHydration`),
 * registered before the first `await`.
 */
export async function useNewsletterSignup(options: NewsletterSignupOptions) {
  const { $i18n } = useNuxtApp()
  const t = $i18n.t.bind($i18n)

  const schema = z.object({
    email: z.email({ error: () => t('validation.email.valid') }).max(254),
    consent: z.boolean().refine(value => value, {
      error: options.consentRequired,
    }),
  })

  const state = reactive<z.input<typeof schema>>({
    email: '',
    consent: false,
  })
  useKeepTypedBeforeHydration(state)

  const requestNewsletterSubscription = useNewsletterRequest(options.source)
  const { available, consent } = await useNewsletterAvailability(options.topic)

  const submitting = ref(false)
  const outcome = ref<NewsletterOutcome | null>(null)
  const failure = ref<NewsletterFailure | null>(null)

  async function subscribe(body: z.output<typeof schema>) {
    if (submitting.value) return
    submitting.value = true
    failure.value = null
    try {
      const topic = toValue(options.topic)
      const response = await requestNewsletterSubscription(topic === undefined ? body : { ...body, topic })
      outcome.value = response.status
    }
    catch (error) {
      // The proxy returns Django's 4xx body with its status. A throttled
      // visitor is told to wait; a field rejection says which field; the
      // rest is a plain failure.
      const fieldErrors = apiFieldErrorsOf(apiErrorBodyOf(error))
      failure.value = isRateLimitedClientError(error)
        ? { kind: 'rate_limited' }
        : fieldErrors.length
          ? { kind: 'fields', errors: fieldErrors }
          : { kind: 'failed' }
    }
    finally {
      submitting.value = false
    }
  }

  return { available, consent, schema, state, submitting, outcome, failure, subscribe }
}

/** The forms whose newsletter box rides on another request: a sign-up, an order. */
type NewsletterOptInSource = 'signup' | 'checkout'

/**
 * The newsletter opt-in of a form that does something else first: an
 * unticked, optional box beside the terms of a registration
 * (`source: 'signup'`) or of an order (`'checkout'`), offered when the
 * store can honour it. It starts unticked, always: a box ticked for the
 * shopper is no consent.
 *
 * `subscribeIfAsked` runs once the account or the order exists
 * (`useSignup`'s `onCreated`, `useCheckoutSubmit`'s `onOrderCreated`):
 * it asks for the double opt-in the footer form asks for, with the same
 * consent sentence. It never rejects: a failure is a warning toast worded
 * by the form (`failureTitle`) and never undoes or blocks the account or
 * the order.
 */
export async function useNewsletterOptIn(options: { source: NewsletterOptInSource, failureTitle: () => string }) {
  const toast = useToast()
  const requestNewsletterSubscription = useNewsletterRequest(options.source)
  const { available, consent } = await useNewsletterAvailability()

  const wants = ref(false)

  async function subscribeIfAsked(email: string) {
    if (!wants.value || !available.value) return
    try {
      await requestNewsletterSubscription({ email, consent: true })
    }
    catch {
      toast.add({ title: options.failureTitle(), color: 'warning' })
    }
  }

  return { available, consent, wants, subscribeIfAsked }
}
