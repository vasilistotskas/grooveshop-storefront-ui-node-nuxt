import type { BrowserContext } from 'playwright-core'
import type { Design } from './store'
import { hostOf } from './store'

/** The pixels of a store, as its tenant names them. */
export const PIXELS = { metaPixelId: '1234567890', tiktokPixelId: 'TIKTOK123' }
/** The categories of the banner of this build, as `test/e2e/signupConsent.ts` names them, and the services of the store. */
const DECISION = {
  ncc_c: ['n', 'functionality_storage', 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage'].join(''),
  ncc_s: 'Meta~TikTok',
}
export const ALLOWS_ADS = 'n~ad_storage'
export const ALLOWS_NOTHING = 'n'

/** Has `visitor` answer the cookie banner of the store `word` of `design` with `allowed`. */
export const decide = (visitor: BrowserContext, design: Design, word: string | undefined, allowed: string) =>
  visitor.addCookies(Object.entries({ ...DECISION, ncc_e: allowed })
    .map(([name, value]) => ({ name, value, domain: word ? `${word}.${hostOf(design)}` : hostOf(design), path: '/' })))

/** The vendors' scripts, as far as a queued call reaching them: each tells `received` and nothing leaves this machine. */
const META = `{
  const take = (...call) => window.received('Meta', JSON.stringify(call))
  const queued = window.fbq.queue.splice(0)
  window.fbq.callMethod = take
  for (const call of queued) take(...call)
}`
const TIKTOK = `{
  const take = call => window.received('TikTok', JSON.stringify([...call]))
  const queued = window.ttq.splice(0)
  window.ttq.push = take
  for (const call of queued) take(call)
}`

/** What the pixels of all the tabs of `visitor` are told of the events `names`, each with the id Meta's carries, and the vendors whose script loaded. */
export async function heardBy(visitor: BrowserContext, names: readonly string[]) {
  const events: unknown[] = []
  const loaded = new Set<string>()
  await visitor.exposeFunction('received', (vendor: string, call: string) => {
    const [command, name, , options] = JSON.parse(call) as [string, string, unknown, { eventID?: string }?]
    loaded.add(vendor)
    if (command === 'track' && names.includes(name)) events.push(vendor === 'Meta' ? [vendor, options?.eventID] : [vendor])
  })
  await visitor.route('https://connect.facebook.net/**', route => route.fulfill({ contentType: 'text/javascript', body: META }))
  await visitor.route('https://analytics.tiktok.com/**', route => route.fulfill({ contentType: 'text/javascript', body: TIKTOK }))
  return { events, loaded }
}
