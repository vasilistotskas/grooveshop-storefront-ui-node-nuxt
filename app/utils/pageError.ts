import type { NuxtError } from '#app'

/**
 * The error a page answers with when it has nothing to show: the store's error
 * page takes its place. Every page and every route middleware makes its own
 * here (`test/unit/source-rules/page-errors.spec.ts`).
 *
 * Fatal in the browser, where Nuxt shows the error page for no other: a link
 * inside the store to a product that is gone left the header and the footer
 * with nothing between them, and one a middleware refused did nothing at all.
 * Not on the server, which shows any error and writes each fatal one to the log
 * as a fault of its own.
 */
export function pageError(error: Partial<NuxtError>): NuxtError {
  return createError({ ...error, fatal: import.meta.client })
}

/**
 * The same for a page whose record is not there: a 404 for one the store does
 * not have, which is what no `failure` says too, and a 503 when it could not be
 * read. A backend that is down must not look like a page that is gone: a
 * crawler drops a 404, and `error.vue` tries a 5xx once more. A read that got no
 * answer has no status, and is a 503 as well; `failure` stays its cause, by which
 * the browser's report tells the visitor's connection from a fault of ours
 * (`clientErrors.ts`).
 */
export function missingPageError(t: (key: string) => string, failure?: { status?: number } | null): NuxtError {
  const status = failure ? failure.status ?? 503 : 404
  return status >= 500
    ? pageError({ status: 503, message: t('error.service.unavailable'), cause: failure })
    : pageError({ status: 404, message: t('error.page.not.found') })
}
