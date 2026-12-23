import { getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

/**
 * Whether a newsletter form can be offered: true when the store has the
 * newsletter it signs up to for a submission to land in — the topic
 * `topic` names (a newsletter band's), else the store's default
 * newsletter topic.
 *
 * Cached per tenant and per topic — the answer is store configuration,
 * never per-visitor — with a short window so a topic the merchant just
 * created shows the form within a minute. Django 404s the endpoint
 * while NEWSLETTER_ENABLED is off; the band checks that flag first and
 * does not ask.
 */
export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  try {
    const query = await getValidatedQuery(event, zGetNewsletterAvailabilityQuery)
    // useBackendFetch: the answer is per tenant, so Django must see
    // X-Forwarded-Host — including on an SWR revalidation.
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/user/subscription/newsletter`,
      { method: 'GET', query },
    )
    return await parseDataAs(response, zGetNewsletterAvailabilityResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'NewsletterAvailability',
  maxAge: 60,
  staleMaxAge: 60 * 10,
  swr: true,
  getKey: (event) => {
    const { topic } = getQuery(event)
    return tenantCacheKey(event, topic === undefined ? 'newsletter:availability' : `newsletter:availability:${encodeURIComponent(String(topic))}`)
  },
})
