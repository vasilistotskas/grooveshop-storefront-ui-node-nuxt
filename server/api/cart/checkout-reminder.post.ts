import { checkoutReminderConsentText } from '~~/shared/i18n/checkoutReminderConsent'
import { defineEventHandler, readValidatedBody, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * A guest ticked the checkout's reminder box: Django keeps the address and
 * the consent on the session's cart (`204` whatever the address).
 *
 * The browser sends the address and the ticked box; the consent SENTENCE is
 * added here, in the request's locale, from the module the box's label
 * renders (`shared/i18n/checkoutReminderConsent.ts`), as the newsletter
 * route does: a record the client composed would prove nothing.
 *
 * `createHeaders()`: Django records the visitor's IP and user agent with
 * the consent and throttles this per visitor, so both must be theirs.
 */
const zCheckoutReminderFormBody = zRequestCheckoutReminderBody.omit({ consentText: true })

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'cart')
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zCheckoutReminderFormBody)
    await useBackendFetch(event)(`${config.apiBaseUrl}/cart/checkout-reminder`, {
      method: 'POST',
      headers: { ...createHeaders(event), ...await getCartIdentityHeaders(event) },
      body: { ...body, consentText: checkoutReminderConsentText(requestLocale(event)) },
    })
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
