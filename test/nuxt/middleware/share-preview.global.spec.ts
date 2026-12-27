import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import sharePreview from '~/middleware/0.share-preview.global'

/** A page a share link shows is a document of its own, in and out; `test/browser/sharePreview.spec.ts` follows one. */
const surface = vi.hoisted(() => ({ is: null as string | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.is)
const { navigate, abort } = vi.hoisted(() => ({ navigate: vi.fn(), abort: vi.fn() }))
mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('abortNavigation', () => abort)

const LINK = '/_builder/preview/share-token-for-tests-0000'
const go = async (from: string, to: string) => {
  await sharePreview(useRouter().resolve(to), useRouter().resolve(from))
  return { loaded: navigate.mock.calls, stopped: abort.mock.calls.length }
}

beforeEach(() => {
  navigate.mockReset()
  abort.mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('a page of a share link', () => {
  const outside: [string, string][] = [['the store', '/contact?topic=order#form']]
  const within: [string, string][] = [
    ['another page of the link', `${LINK}/about`],
    ['the same page in another language', `/en${LINK}/products`],
  ]

  it.each([...outside, ...within])('is left for %s with a document of its own', async (_place, to) => {
    surface.is = 'share'
    expect(await go(`${LINK}/products`, to)).toEqual({ loaded: [[to, { external: true }]], stopped: 0 })
  })

  it.each([null, 'canvas'])('is entered from another page with a document of its own (%s)', async (is) => {
    surface.is = is
    expect(await go('/products', `${LINK}/about`)).toEqual({ loaded: [[`${LINK}/about`, { external: true }]], stopped: 0 })
  })

  it('stays the document for the pages and the filters of its own list', async () => {
    surface.is = 'share'
    expect(await go(`${LINK}/products`, `${LINK}/products?page=2`)).toEqual({ loaded: [], stopped: 0 })
  })

  it.each([null, 'canvas'])('is the only place where a link to the store does (%s)', async (is) => {
    surface.is = is
    expect(await go('/products', '/contact')).toEqual({ loaded: [], stopped: 0 })
  })

  it('in a frame goes nowhere the store would refuse to be framed, and to the link\'s own pages as ever', async () => {
    surface.is = 'share'
    vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window)

    expect(await go(`${LINK}/products`, outside[0]![1])).toEqual({ loaded: [], stopped: 1 })
    expect(await go(`${LINK}/products`, within[0]![1])).toEqual({ loaded: [[within[0]![1], { external: true }]], stopped: 1 })
  })
})
