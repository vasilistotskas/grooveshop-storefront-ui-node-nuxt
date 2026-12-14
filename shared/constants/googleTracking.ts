/**
 * Constants shared by the GA4 client-context reader (`useGA4`) and the
 * first-party Google Ads click-id store (`useGoogleAdsClickId`).
 */

/**
 * How long checkout waits for `gtag('get', gaId, 'client_id' | 'session_id')`
 * before giving up. A blocked or slow-loading `gtag.js` queues the call and
 * never invokes the callback, so a short cap guarantees order submission is
 * never delayed by a missing tag.
 */
export const GA4_GET_TIMEOUT_MS = 300

/**
 * First-party retention window for Google Ads click ids (`gclid`, `gbraid`,
 * `wbraid`), matching Google's "capture and store the GCLID" guide
 * (support.google.com/google-ads/answer/7012522).
 */
export const GOOGLE_ADS_CLICK_ID_TTL_DAYS = 90
export const GOOGLE_ADS_CLICK_ID_TTL_MS = GOOGLE_ADS_CLICK_ID_TTL_DAYS * 24 * 60 * 60 * 1000

/**
 * The Google Ads URL click-id parameters the storefront captures and forwards
 * on order creation (`GoogleAdsContextRequest`).
 */
export const GOOGLE_ADS_CLICK_ID_KINDS = ['gclid', 'gbraid', 'wbraid'] as const
export type GoogleAdsClickIdKind = typeof GOOGLE_ADS_CLICK_ID_KINDS[number]

/**
 * Validation patterns matching Django's `Ga4ContextRequest` and
 * `GoogleAdsContextRequest` serializers (refused with 400 when malformed):
 * never send a value that would fail validation and reject the order.
 */
export const GOOGLE_ADS_CLICK_ID_PATTERN = /^[A-Za-z0-9_-]{1,512}$/
export const GA4_CLIENT_ID_PATTERN = /^[0-9]{1,15}\.[0-9]{1,15}$/
export const GA4_SESSION_ID_PATTERN = /^[1-9][0-9]{0,14}$/
