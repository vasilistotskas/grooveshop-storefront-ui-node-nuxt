import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError } from 'h3'
import type { Component } from 'vue'
import ChromeFooter from '~/components/Chrome/Footer.vue'
import FyteiaFooter from '~/components/Chrome/variants/ekfyseosfyteias/Footer.vue'
import WebsideFooterDesktop from '~/components/variants/webside/Footer/Desktop.vue'
import WebsideFooterMobile from '~/components/variants/webside/Footer/Mobile.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * Art. 11a of Directive 2011/83/EU: the withdrawal function is there
 * throughout the withdrawal period. So every design's footer links it, with
 * the locked label, whatever the store's menus hold or whether they could be
 * read, and a phone shows it without a tap.
 */
const state = vi.hoisted(() => ({ menu: 'none' as 'configured' | 'failed' | 'none' }))

const LABEL = 'Υπαναχώρηση από τη σύμβαση εδώ'

registerEndpoint('/api/builder/navigation', () => {
  if (state.menu === 'failed') throw createError({ statusCode: 500 })
  if (state.menu === 'none') return {}
  return {
    footer: [{
      nodeId: 'column',
      label: 'Βοήθεια του καταστήματος',
      children: [{ nodeId: 'link', label: 'Οδηγός του καταστήματος', to: '/contact' }],
    }],
  }
})
registerEndpoint('/api/texts/overrides', () => ({}))
registerEndpoint('/api/content-pages', () => ({ count: 0, next: null, previous: null, results: [] }))
registerEndpoint('/api/tenant/legal-identity', () => ({ name: 'Κατάστημα' }))

const stubs = {
  TenantLogo: true,
  ChromeFooterNewsletter: true,
  WebsideFooterNewsletter: true,
  FooterHoursBadge: true,
  WebsideFooterHoursBadge: true,
  ChromeFundingBanner: true,
  LanguageSwitcher: true,
}

/** `phone`: the footer is what a phone draws (webside's desk footer is not). */
const DESIGNS: { design: string, Footer: Component, phone: boolean }[] = [
  { design: 'default', Footer: ChromeFooter, phone: true },
  { design: 'ekfyseosfyteias', Footer: FyteiaFooter, phone: true },
  { design: 'webside desktop', Footer: WebsideFooterDesktop, phone: false },
  { design: 'webside phone', Footer: WebsideFooterMobile, phone: true },
]

describe.each(DESIGNS)('$design footer: the withdrawal link', ({ Footer, phone }) => {
  beforeEach(() => {
    setTenant({ availableLocales: ['el'] })
    setTenantFeatures({})
    clearNuxtData('builder-navigation-el')
  })

  it.each(['configured', 'failed', 'none'] as const)('is there with a %s menu, outside anything collapsed', async (menu) => {
    state.menu = menu

    const wrapper = await mountSuspended(Footer, { route: false, global: { stubs } })
    await flushPromises()

    // The menu the case names is the one drawn.
    expect(wrapper.text().includes('Οδηγός του καταστήματος')).toBe(menu === 'configured')

    const links = wrapper.findAll('a').filter(link => link.text() === LABEL)
    expect(links.map(link => link.attributes('href'))).toEqual(['/withdrawal'])

    const link = links[0]!.element
    // Reka marks what an accordion or a collapsible holds with its state.
    expect(link.closest('[data-state], [hidden]')).toBeNull()
    // happy-dom applies no stylesheet: on a phone, a class is what would hide it.
    expect(phone ? link.closest('.hidden') : null).toBeNull()
  })
})
