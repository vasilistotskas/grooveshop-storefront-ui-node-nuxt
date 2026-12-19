import { describe, it, expect, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SettingsButton from '~/components/Cookie/SettingsButton.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The cookie settings entry of the pages that have no site footer: it opens
 * the preferences, only a store that sets an optional service draws it, and
 * the caller's classes land on the button.
 */
const LABEL = 'Ρυθμίσεις cookies'
const NO_SERVICE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }

const mount = async () => {
  const wrapper = await mountSuspended(SettingsButton, { route: false, attrs: { class: 'from-the-caller' } })
  await flushPromises()
  return wrapper
}

describe('Cookie/SettingsButton', () => {
  beforeEach(() => {
    useCookieControl().isModalActive.value = false
  })

  it('opens the cookie preferences and takes the caller\'s classes', async () => {
    setTenant({ ...NO_SERVICE, metaPixelId: '123456789' })
    const wrapper = await mount()

    const button = wrapper.get('button')
    expect(button.text()).toBe(LABEL)
    expect(button.classes()).toContain('from-the-caller')
    await button.trigger('click')

    expect(useCookieControl().isModalActive.value).toBe(true)
  })

  it('draws nothing for a store with no optional service', async () => {
    setTenant(NO_SERVICE)
    const wrapper = await mount()

    expect(wrapper.find('button').exists()).toBe(false)
  })
})
