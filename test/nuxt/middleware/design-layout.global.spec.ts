import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import designLayout from '~/middleware/design-layout.global'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * Page files fix their layout at build time; this middleware swaps in the
 * layout a store's design draws a kind of page in. Volt stores get the
 * split sign-in layout on every sign-in, sign-up and re-authentication
 * page, in every locale; webside keeps the layout its page file names.
 */
const { setPageLayoutMock } = vi.hoisted(() => ({ setPageLayoutMock: vi.fn() }))
mockNuxtImport('setPageLayout', () => setPageLayoutMock)

/** The layout the page at `path` is drawn in, on its way through the middleware. */
const visit = async (path: string) => {
  const to = useRouter().resolve(path)
  await designLayout(to, to)
  // `setPageLayout` would give it to whichever navigation ends next, one the shopper chose meanwhile included.
  expect(setPageLayoutMock).not.toHaveBeenCalled()
  return to.meta.layout
}
const own = (path: string) => useRouter().resolve(path).meta.layout

describe('design-layout middleware', () => {
  beforeEach(() => {
    setTenant({ schemaName: 'demo' })
  })

  it.each([
    ['account-login'],
    ['account-signup'],
    ['account-2fa-authenticate-totp'],
    ['account-2fa-reauthenticate-webauthn'],
  ] as const)('frames %s in the split layout for a Volt store', async (name) => {
    expect(await visit(useLocalePath()(name))).toBe('auth-split')
  })

  it('frames the English page the same way', async () => {
    expect(await visit(useLocalePath()('account-login', 'en'))).toBe('auth-split')
  })

  it('leaves every other page in its own layout', async () => {
    for (const path of [useLocalePath()('account-orders'), useLocalePath()('index')]) expect(await visit(path)).toBe(own(path))
  })

  it('leaves webside on the layout its webside sign-in pages were captured in', async () => {
    setTenant({ schemaName: 'webside' })

    const path = useLocalePath()('account-login')
    expect(await visit(path)).toBe(own(path))
  })
})
