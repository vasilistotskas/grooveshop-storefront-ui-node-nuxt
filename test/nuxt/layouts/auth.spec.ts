import { describe, it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Auth from '~/layouts/auth.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The plain `auth` layout (the re-authentication pages of a store with its
 * own design): no site footer, so the cookie settings the banner points to
 * sit under the form.
 */
const NO_SERVICE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }

const mountLayout = async () => {
  const wrapper = await mountSuspended(Auth, { route: false })
  await flushPromises()
  return wrapper
}

describe('layouts/auth', () => {
  it('keeps the way back into the cookie choices under the form, for a store with an optional service', async () => {
    setTenant({ ...NO_SERVICE, metaPixelId: '123456789' })
    useCookieControl().isModalActive.value = false

    const wrapper = await mountLayout()

    const button = wrapper.get('footer button')
    expect(button.text()).toBe('Ρυθμίσεις cookies')
    await button.trigger('click')
    expect(useCookieControl().isModalActive.value).toBe(true)
  })

  it('draws none for a store with no optional service', async () => {
    setTenant(NO_SERVICE)

    const wrapper = await mountLayout()

    expect(wrapper.find('footer button').exists()).toBe(false)
  })
})
