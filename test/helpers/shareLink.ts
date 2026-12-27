import { mountSuspended } from '@nuxt/test-utils/runtime'
import SharePreviewPage from '~/pages/_builder-preview/[token].vue'

/**
 * A share link opened. Its middleware reads the link on the way to it, so the way starts elsewhere each time. In a browser
 * that way is the document's own load, which is what `0.share-preview.global.ts` sees to; a test has one document, so the
 * spec that calls this mocks that middleware to let it by.
 */
export async function openShareLink(link: string) {
  await useRouter().push('/')
  return mountSuspended(SharePreviewPage, { route: link })
}
