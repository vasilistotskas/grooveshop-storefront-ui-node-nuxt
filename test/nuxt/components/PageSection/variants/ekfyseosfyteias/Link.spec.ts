import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Link from '~/components/PageSection/variants/ekfyseosfyteias/Link.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The tenant's one link. Its destination arrives resolved by the caller
 * (`useLinkTo`, `localePath`, a part's button), so the link draws it as it
 * is: it never resolves it a second time.
 */
const mountLink = (props: { to: string, arrow?: boolean }) =>
  mountSuspended(Link, { route: false, props, slots: { default: 'Διαβάστε' } })

describe('ekfyseosfyteias Link', () => {
  it('draws a resolved destination as it is, query and hash kept, in another language too', async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    const i18n = useNuxtApp().$i18n
    await i18n.setLocale('en')
    try {
      const resolved = await mountLink({ to: '/en/products?category=2#top' })
      const unprefixed = await mountLink({ to: '/products' })

      expect(resolved.find('a').attributes('href')).toBe('/en/products?category=2#top')
      // Nothing is added to what the caller resolved.
      expect(unprefixed.find('a').attributes('href')).toBe('/products')
    }
    finally {
      await i18n.setLocale('el')
    }
  })

  it('leaves an https URL untouched', async () => {
    const wrapper = await mountLink({ to: 'https://example.org/page' })

    expect(wrapper.find('a').attributes('href')).toBe('https://example.org/page')
  })

  it('hides the arrow from assistive technology and adds none by default', async () => {
    const plain = await mountLink({ to: '/about' })
    const arrowed = await mountLink({ to: '/about', arrow: true })

    expect(plain.find('[aria-hidden="true"]').exists()).toBe(false)
    expect(arrowed.find('a [aria-hidden="true"]').exists()).toBe(true)
    expect(arrowed.find('a').text()).toBe('Διαβάστε')
  })
})
