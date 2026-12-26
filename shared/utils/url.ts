/**
 * `value` as an absolute URL, resolved against `base` where there is one, or
 * undefined when it is not one.
 *
 * The browser runs this too, and `URL.canParse` (Chrome 120, Safari 17) and
 * `URL.parse` (Chrome 126, Safari 18) are missing in browsers that run the
 * rest of the page: calling one threw while a product's text rendered on
 * older phones (storefront#685). ESLint refuses both in `app/` and
 * `shared/`.
 */
export function parseUrl(value: string, base?: string): URL | undefined {
  try {
    return new URL(value, base)
  }
  catch {
    return undefined
  }
}

/** A stand-in origin no real link can carry (`.invalid` is reserved). */
export const SAME_SITE = 'https://same-site.invalid'

/**
 * An address of this site as the browser follows it: dot segments walked,
 * the space around it and the tabs and newlines in it dropped, `\` read as `/`.
 * One that leads to another site has its origin, not `SAME_SITE`; one that is
 * no address is `undefined`.
 */
export const siteUrl = (address: string): URL | undefined => parseUrl(address, SAME_SITE)
