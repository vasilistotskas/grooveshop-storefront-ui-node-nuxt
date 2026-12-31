/**
 * HTTP status classification helpers (auto-imported in the Nitro server).
 */
import { isResponseContractError } from './parser'

/**
 * A 4xx is a client error (e.g. unknown-route 404, allauth 401) — worth a
 * `warn`, not the `error` level evlog assigns to any errored request. A 5xx is
 * a genuine server fault and stays `error`. Mirrors evlog's own Datadog
 * severity mapping (`>=500 → error`, `>=400 → warn`).
 */
export function isClientError(error: unknown): boolean {
  const status
    = (error as { statusCode?: unknown, status?: unknown } | null)?.statusCode
      ?? (error as { statusCode?: unknown, status?: unknown } | null)?.status
  return typeof status === 'number' && status >= 400 && status < 500
}

/**
 * The level a failure is logged at: `warn` for the client's doing (a 4xx), `error` for a fault of ours. A response
 * that failed its own schema (`parseDataAs`) is a 422 and ours: a drift between Django and `shared/openapi`.
 */
export function errorLevel(error: unknown): 'warn' | 'error' {
  return isClientError(error) && !isResponseContractError(error) ? 'warn' : 'error'
}
