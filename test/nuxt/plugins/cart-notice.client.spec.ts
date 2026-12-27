import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import cartNotice from '~/plugins/cart-notice.client'

/**
 * What Django said once of the cart while there was no page to show it, kept in
 * a cookie by the server (`test/browser/cartNotice.spec.ts` follows one there).
 */
const toast = await vi.hoisted(async () => (await import('~~/test/helpers/toast')).createToastMock())
const surface = vi.hoisted(() => ({ is: null as string | null }))
mockNuxtImport('useToast', () => () => toast)
mockNuxtImport('useBuilderSurface', () => () => surface.is)
mockNuxtImport('onNuxtReady', () => (run: () => void) => run())

const NOTICE = 'Κάποια προϊόντα έμειναν εκτός.'
const run = () => (cartNotice as unknown as { setup: () => void }).setup()
const kept = () => useCookie<string | null>(CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_OPTIONS)

describe('the cart notice', () => {
  beforeEach(() => {
    surface.is = null
    toast.toasts.value = []
    kept().value = null
  })

  it('is shown until it is closed, and not a second time', async () => {
    kept().value = NOTICE
    run()

    expect(toast.toasts.value).toEqual([expect.objectContaining({ title: NOTICE, duration: 0 })])
    expect(kept().value).toBeNull()

    toast.toasts.value = []
    run()
    expect(toast.toasts.value).toEqual([])
  })

  it('stays for the shopper while the page builder shows a page', () => {
    surface.is = 'canvas'
    kept().value = NOTICE
    run()

    expect(toast.toasts.value).toEqual([])
    expect(kept().value).toBe(NOTICE)
  })
})
