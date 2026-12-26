import { createFetch } from 'ofetch'
import type { $Fetch } from '#app'
import { localeFromPath } from '~~/shared/i18n/localeFromPath'
import { guardPrivatePreview } from './guard'
import { privatePreviewFetch } from './requests'
import { privateSamples } from './samples'

/**
 * A private page's preview while the server draws it (`PRIVATE_PAGES`): the
 * guard as the page's first script, and the fetcher the app's own answer through
 * (`app/plugins/api.ts`).
 *
 * Only a render Nitro caches goes on: that is the first rule, by which the
 * render is handed no cookie. Asked for another way (a `Range` header, a POST,
 * a route rule that went missing) there is no page at all.
 */
export function drawPrivatePreview(key: PrivatePageKey): $Fetch {
  const event = useRequestEvent()!
  useHead({
    script: [{
      innerHTML: `(${guardPrivatePreview.toString()})(${JSON.stringify(BUILDER_CANVAS_CHANNEL)})`,
      // Before every other script of the head, whatever registers it.
      tagPriority: -1000,
    }],
  })
  // After the guard, which the page that says so carries too.
  if (!event.context.cache) throw pageError({ status: 404 })

  const refused = usePrivatePreviewRefused()
  const fetch = privatePreviewFetch({
    origin: useRequestURL().origin,
    samples: privateSamples(key, localeFromPath(event.path), privatePreviewState(event.path)),
    read: ((input: string, init?: RequestInit) => event.fetch(input, init)) as typeof fetch,
    onRefused: (request) => {
      if (!refused.value.includes(request)) refused.value.push(request)
      log.error({ action: 'private-preview:refused', page: key, request })
    },
  })
  return createFetch({ fetch }) as $Fetch
}

/** Who the page is drawn for: the stores a visitor's own page has, filled from the samples through their own actions. */
export async function seatSampleVisitor(key: PrivatePageKey): Promise<void> {
  const { session } = useUserSession()
  const { path } = useRequestEvent()!
  session.value = privateSamples(key, localeFromPath(path), privatePreviewState(path)).session
  const auth = useAuthStore()
  await Promise.all([auth.setupConfig(), auth.setupSession(), useUserStore().setupAccount(), useCartStore().setupCart()])
}
