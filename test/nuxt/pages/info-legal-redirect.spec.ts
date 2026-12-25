/**
 * A legal text has a page of its own (`/privacy-policy`): `/info/privacy`
 * moves there for good before the page is read or drawn, so that a read of it
 * that fails cannot put the error page over the text (storefront #866).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteMiddleware } from '#app'
import type { RouteLocationNormalized } from 'vue-router'

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateTo)

/** What the page's own middleware does with an address of it. */
function open(address: string) {
  const to = useRouter().resolve(address) as unknown as RouteLocationNormalized
  const guard = [to.meta.middleware ?? []].flat().find((entry): entry is RouteMiddleware => typeof entry === 'function')!
  return guard(to, useRouter().resolve('/') as unknown as RouteLocationNormalized)
}

beforeEach(() => {
  navigateTo.mockReset()
})

describe('/info/<slug> of a text with a page of its own', () => {
  it.each([
    ['privacy', '/privacy-policy'],
    ['terms', '/terms-of-use'],
  ])('moves %s to %s', (slug, page) => {
    open(`/info/${slug}`)

    expect(navigateTo).toHaveBeenCalledExactlyOnceWith(page, { redirectCode: 301, replace: true })
  })

  it('leaves every other text where it is', () => {
    expect(open('/info/shipping')).toBeUndefined()
    expect(navigateTo).not.toHaveBeenCalled()
  })
})
