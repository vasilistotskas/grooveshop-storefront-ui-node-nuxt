import { newsletterConsentText } from '~~/shared/i18n/newsletterConsent'
import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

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
 * the client. The client calls this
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

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zNewsletterFormBody)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/user/subscription/newsletter`, {
      method: 'POST',
      headers: createHeaders(event),
      body: {
        ...body,
        consentText: newsletterConsentText(requestLocale(event)),
      },
    })
    return await parseDataAs(response, zSubscribeToNewsletterResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
