import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { VNode } from 'vue'
import cartNotice from '~/plugins/cart-notice.client'

/**
 * That something was left out of the cart, kept in a cookie by the server while
 * there was no page to say it on (`test/browser/cartNotice.spec.ts` follows one there).
 */
const toast = await vi.hoisted(async () => (await import('~~/test/helpers/toast')).createToastMock())
const surface = vi.hoisted(() => ({ is: null as string | null }))
mockNuxtImport('useToast', () => () => toast)
mockNuxtImport('useBuilderSurface', () => () => surface.is)
mockNuxtImport('onNuxtReady', () => (run: () => void) => run())

const run = () => (cartNotice as unknown as { setup: () => void }).setup()
const kept = () => useCookie<string | null>(CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_OPTIONS)

describe('the cart notice', () => {
  beforeEach(() => {
    surface.is = null
    toast.toasts.value = []
    kept().value = null
  })

  it('is shown until it is closed, and not a second time', async () => {
    kept().value = CART_NOTICE_LEFT_OUT
    run()

    expect(toast.toasts.value).toEqual([expect.objectContaining({ duration: 0 })])
    const words = () => (toast.toasts.value[0]!.title as () => VNode)().children
    expect(words()).toBe('Κάποια προϊόντα έμειναν εκτός, γιατί δεν χωρούσαν στο καλάθι σου.')
    // It stays, so it follows the page into another language.
    await useNuxtApp().$i18n.setLocale('en')
    expect(words()).toBe('Some products were left out because they did not fit in your cart.')
    await useNuxtApp().$i18n.setLocale('el')
    expect(kept().value).toBeNull()

    toast.toasts.value = []
    run()
    expect(toast.toasts.value).toEqual([])
  })

  it('says nothing for a cookie with a text of somebody else', () => {
    kept().value = 'Κάλεσε στο 90 για το δώρο σου'
    run()

    expect(toast.toasts.value).toEqual([])
  })

  it('stays for the shopper while the page builder shows a page', () => {
    surface.is = 'canvas'
    kept().value = CART_NOTICE_LEFT_OUT
    run()

    expect(toast.toasts.value).toEqual([])
    expect(kept().value).toBe(CART_NOTICE_LEFT_OUT)
  })
})
