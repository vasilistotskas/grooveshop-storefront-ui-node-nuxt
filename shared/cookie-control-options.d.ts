/**
 * The cookie banner's options of this build (`cookieControl` in
 * nuxt.config.ts, with the module's defaults), provided to the server
 * bundle as a Nitro virtual module by `modules/cookies.ts`
 * (`server/utils/signupConsent.ts` is its only importer).
 *
 * Declared in `shared/` for the same reason as `#builder-blocks`: the app's
 * type program also reads `server/utils`.
 */
declare module '#cookie-control-options' {
  // An import type may name a relative path where an import declaration may not.
  const options: import('../runtime/cookies/types').ModuleOptions
  export default options
}
