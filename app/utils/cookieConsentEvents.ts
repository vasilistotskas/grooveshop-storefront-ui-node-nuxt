/**
 * Reports a cookie banner event (`banner_shown` or `consent_decision`) to
 * the server-side analytics endpoint. Fire-and-forget: telemetry failures
 * never block or surface to the visitor.
 */
export function postCookieConsentEvent(body: CookieConsentEventBody) {
  return $api('/api/analytics/cookie-consent', {
    method: 'POST',
    body,
    // ``keepalive`` lets the browser flush the request even if the
    // user navigates away immediately after clicking accept/decline.
    keepalive: true,
  }).catch(() => {})
}
