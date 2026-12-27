import type { NuxtApp } from '#app'
import { localeFromPath } from '~~/shared/i18n/localeFromPath'
import { privatePreviewFetch } from './requests'
import { privateSamples } from './samples'

/**
 * A private page's preview in the browser (`PRIVATE_PAGES`): everything on the
 * page that fetches, a module's own calls included, is answered from the table
 * (`app/private-preview/requests.ts`), whose reads of the store go out through
 * the guard's `fetch`, without a cookie. The editor is told of each request the
 * table has no answer for, those of the server's render first.
 *
 * And it stays where it is: the router knows the page by its name, so even a
 * change of the query would lead to the page's own address.
 */
export function openPrivatePreview(nuxtApp: NuxtApp, key: PrivatePageKey): void {
  const { origin, pathname, search } = window.location
  const refused = usePrivatePreviewRefused()
  const tell = (request: string) => {
    if (window.parent === window) return
    const event: BuilderCanvasEvent = { channel: BUILDER_CANVAS_CHANNEL, type: 'refused', request }
    window.parent.postMessage(event, origin)
  }
  const samples = privateSamples(key, localeFromPath(pathname), privatePreviewState(`${pathname}${search}`))
  // The order confirmation reads from the tab which order it is for; the guard has given the page a storage of its own.
  // Not `placed`: an order just placed would be reported as a purchase, and its cart let go.
  if (key === 'checkout-success') writeCheckoutArrival({ orderUuid: samples.order.uuid })
  window.fetch = privatePreviewFetch({
    origin,
    samples,
    read: window.fetch,
    onRefused: (request) => {
      if (!refused.value.includes(request)) refused.value.push(request)
      tell(request)
      log.error({ action: 'private-preview:refused', page: key, request })
    },
  })
  refused.value.forEach(tell)
  nuxtApp.hook('app:mounted', () => {
    useRouter().beforeEach(() => false)
  })
}
