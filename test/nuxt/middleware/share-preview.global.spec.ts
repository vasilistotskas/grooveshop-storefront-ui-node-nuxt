import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import sharePreview from '~/middleware/0.share-preview.global'

/** What leads out of a page a share link shows loads a document; `test/browser/sharePreview.spec.ts` follows one. */
const surface = vi.hoisted(() => ({ is: null as string | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.is)
const navigate = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigate)

const LINK = '/_builder/preview/share-token-for-tests-0000'
const go = (from: string, to: string) => sharePreview(useRouter().resolve(to), useRouter().resolve(from))

beforeEach(() => {
  navigate.mockReset()
})

describe('a page of a share link', () => {
  it.each([
    ['the store', '/contact?topic=order#form'],
    ['another page of the link', `${LINK}/about`],
    ['the same page in another language', `/en${LINK}/products`],
  ])('is left for %s with a document of its own', async (_place, to) => {
    surface.is = 'share'
    await go(`${LINK}/products`, to)
    expect(navigate.mock.calls).toEqual([[to, { external: true }]])
  })

  it('stays the document for the pages and the filters of its own list', async () => {
    surface.is = 'share'
    await go(`${LINK}/products`, `${LINK}/products?page=2`)
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([null, 'canvas'])('is the only place where a link does (%s)', async (is) => {
    surface.is = is
    await go('/products', '/contact')
    expect(navigate).not.toHaveBeenCalled()
  })
})
