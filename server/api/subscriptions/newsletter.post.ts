import { newsletterConsentText } from '~~/shared/i18n/newsletterConsent'
import { defineEventHandler, readValidatedBody, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * The newsletter forms: subscribe an address to the newsletter topic
 * `topic` names (a newsletter band's), else the store's default
 * newsletter topic (double opt-in — Django emails the link). A topic
 * that is gone, inactive or no newsletter is Django's 404
 * `newsletter_unavailable`, the same answer as a store without a default.
 *
 * The browser sends the address and the ticked box; the consent
 * SENTENCE is added here, in the request's locale, from the same
 * module the form label renders (`shared/i18n/newsletterConsent.ts`) —
 * a consent record the client composed would be only as trustworthy as
 * the client. A request that names a topic consents to THAT newsletter,
 * by name: the route asks Django for the topic's availability and name
 * (`GET ...?topic=`, in the request's locale, uncached, so the name is the
 * topic's own now; never a name from the browser) and composes the sentence
 * with it. A topic Django calls unavailable is refused here as Django
 * refuses it, 404 `newsletter_unavailable`, and nothing is posted. The client calls this
 * route through `$api`, which states the page's locale — the one the
 * label was rendered in — in `X-Language`; `1.locale.ts` resolves the
 * same one, so the stored sentence is the one that was on screen.
 *
 * `createHeaders()`: Django records the visitor's IP and user agent as
 * part of the consent, and keys its per-caller throttle on the IP — both
 * need the client-identity headers, not this pod's.
 *
 * Django answers 202 for every accepted address (it never says whether
 * one is known). Its 400/404/429 bodies are RETURNED with their status
 * (`handleError`), as the contact form does, so the band
 * can say what went wrong.
 */
const zNewsletterFormBody = zSubscribeToNewsletterBody.omit({ consentText: true })

/**
 * Django's refusal of a topic it cannot subscribe to (`newsletter_unavailable`), which this route gives for it without asking Django to subscribe.
 * Composed here because no POST is made to answer it; its `detail` is in English since no form shows it (each words a failure itself), and `code` is Django's.
 */
const NEWSLETTER_UNAVAILABLE = {
  detail: 'This store has no such newsletter to subscribe to.',
  code: 'newsletter_unavailable',
} as const

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  const backendFetch = useBackendFetch(event)
  const url = `${config.apiBaseUrl}/user/subscription/newsletter`
  try {
    const body = await readValidatedBody(event, zNewsletterFormBody)
    // The client-identity headers on the read too: Django throttles the
    // availability read per caller, which must be the visitor, not this pod.
    const headers = createHeaders(event)
    let newsletter: string | undefined
    if (body.topic !== undefined) {
      const availability = await parseDataAs(
        await backendFetch(url, { method: 'GET', headers, query: { topic: body.topic } }),
        zGetNewsletterAvailabilityResponse,
      )
      if (!availability.available || typeof availability.name !== 'string') {
        // Typed `never` as `handleError` types Django's 4xx: the status makes
        // `$fetch` reject, so this body is never the route's success result.
        setResponseStatus(event, 404)
        return NEWSLETTER_UNAVAILABLE as never
      }
      newsletter = availability.name
    }
    const response = await backendFetch(url, {
      method: 'POST',
      headers,
      body: {
        ...body,
        consentText: newsletterConsentText(requestLocale(event), newsletter),
      },
    })
    return await parseDataAs(response, zSubscribeToNewsletterResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
