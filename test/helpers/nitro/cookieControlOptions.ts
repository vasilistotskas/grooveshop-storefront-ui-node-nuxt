import { DEFAULTS, type ModuleOptions } from '../../../runtime/cookies/types'

/**
 * `#cookie-control-options` for the `unit` project (`vitest.config.mts`
 * aliases the build's virtual module here): a banner of one necessary and
 * two optional categories, with the module's cookie names. The build's own
 * list is `cookieControl` in nuxt.config.ts, which `test/e2e/signupConsent.ts`
 * reads through a real server.
 */
const options: ModuleOptions = {
  ...DEFAULTS,
  cookies: {
    necessary: [{ id: 'n', name: 'cookies.necessary' }],
    optional: [
      { id: 'ad_storage', name: 'cookies.ad_storage' },
      { id: 'analytics_storage', name: 'cookies.analytics_storage' },
    ],
  },
}

export default options
