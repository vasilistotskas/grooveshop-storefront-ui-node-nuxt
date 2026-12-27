import { mountSuspended } from '@nuxt/test-utils/runtime'
import SharePreviewPage from '~/pages/_builder-preview/[token].vue'

/**
 * A share link opened, as a browser opens one: its middleware reads the link on the way to it, and only then is the page a
 * share link's (`surface`, what the spec's mock of `useBuilderSurface` answers), which loads a document for every other
 * address (`0.share-preview.global.ts`). A second opening reads the link again.
 */
export async function openShareLink(surface: { is: 'share' | null }, link: string) {
  const router = useRouter()
  surface.is = null
  await router.push('/')
  await router.push(link)
  surface.is = 'share'
  return mountSuspended(SharePreviewPage, { route: router.currentRoute.value.fullPath })
}
