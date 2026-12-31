import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * Downgrade client (4xx) errors from evlog's default `error` level to `warn`.
 *
 * evlog records every errored request as a wide event whose level is
 * `manualLevel ?? (hasError ? 'error' : …)` — it makes no distinction between
 * a server fault (5xx) and a client error (4xx). So benign client behaviour —
 * an unknown-route 404 (e.g. a bot probing `/meta.json`) or an allauth 401
 * ("not authenticated, here are your flows") — surfaces at `error` level and
 * drowns out genuine 5xx faults in monitoring/alerting.
 *
 * 4xx becomes `warn` (still kept/visible via the `evlog.sampling.keep`
 * config); 5xx stays `error`. Uses evlog's documented
 * `useLogger(event).setLevel()` on the request's wide-event logger, called
 * inside Nitro's `error` hook — which fires before the wide event is emitted
 * at request end, so the downgraded level takes effect. Which level a failure
 * gets is `errorLevel`'s rule (`server/utils/httpStatus`).
 *
 * A request its client closed is a 499 by the time this hook reads it, in
 * every route (`server/early-plugins/client-abort-status.ts`), so it is a
 * 4xx here like any other.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('error', (error, { event }) => {
    // useLogger throws if evlog's request logger isn't initialised (an error
    // raised before the evlog plugin ran). Guard on it being present.
    if (!event?.context.log || errorLevel(error) !== 'warn') return
    useLogger(event).setLevel('warn')
  })
})
