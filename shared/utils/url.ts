/**
 * `value` as an absolute URL, or undefined when it is not one.
 *
 * The browser runs this too, and `URL.canParse` (Chrome 120, Safari 17) and
 * `URL.parse` (Chrome 126, Safari 18) are missing in browsers that run the
 * rest of the page: calling one threw while a product's text rendered on
 * older phones (storefront#685). ESLint refuses both in `app/` and
 * `shared/`.
 */
export function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value)
  }
  catch {
    return undefined
  }
}
