import { flushPromises } from '@vue/test-utils'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import FooterGroup from '~/components/Chrome/FooterGroup.vue'
import type { FooterSettings, NavColumn } from '~~/shared/types/navigation'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The footer region as every design draws it. Whatever a store saved, what the
 * law wants on every page stays: the seller's identity (N. 4919/2022 art. 22
 * §4) with a phone and an email (Directive 2000/31/EC art. 5(1)(c)), the way to
 * withdraw (Directive 2011/83/EU art. 11a), the legal texts, and the consent
 * settings, as easy to reach as the banner was (GDPR art. 7(3)).
 */
const state = vi.hoisted(() => ({
  columns: null as unknown,
  settings: {} as Record<string, boolean>,
  above: [] as unknown[],
  below: [] as unknown[],
  phone: false,
  route: { meta: {} as Record<string, unknown>, fullPath: '/' },
  surface: null as string | null,
}))

mockNuxtImport('useNavigation', () => () => ({
  headerItems: computed(() => null),
  mobileLinks: computed(() => null),
  footerColumns: computed(() => state.columns as NavColumn[] | null),
  footerSettings: computed(() => state.settings as FooterSettings),
  footerAbove: computed(() => state.above),
  footerBelow: computed(() => state.below),
}))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: state.phone, isMobile: state.phone, isDesktop: !state.phone }))
mockNuxtImport('useRoute', original => () => ({ ...original(), meta: state.route.meta, fullPath: state.route.fullPath }))
mockNuxtImport('useBuilderSurface', () => () => state.surface)

registerEndpoint('/api/tenant/legal-identity', () => ({
  name: 'ΚΑΤΑΣΤΗΜΑ ΙΚΕ', distinctiveTitle: '', legalForm: 'ΙΚΕ', vatId: '801234567', registrationNumber: '123456701000',
  addressLine1: 'Ερμού 1', city: 'Αθήνα', phone: '2310000000', email: 'hello@shop.test',
}))
registerEndpoint('/api/content-pages', () => ({ count: 0, next: null, previous: null, results: [] }))
registerEndpoint('/api/pay-way', () => ({ results: [] }))
registerEndpoint('/api/settings/public', () => ({
  fundingBanner: { enabled: true, label: 'Με τη συγχρηματοδότηση της Ευρωπαϊκής Ένωσης' }, storeOffices: [], values: makePublicValues(),
}))

const DESIGNS = ['test', 'webside', 'ekfyseosfyteias'] as const
const EVERYTHING: Required<FooterSettings> = { hideIntro: true, hideNewsletter: true, hideSocials: true, hideHours: true, hidePayments: true, hideLanguages: true, hideColorMode: true }
const LINKS_ALONE: NavColumn[] = [{ label: 'Κατάστημα', children: [{ label: 'Προϊόντα', to: '/products' }] }]

const SECTION = { PageSectionRenderer: { props: ['section'], template: '<div data-test="section">{{ section.id }}</div>' } }

async function mount(schemaName: string, { alone = false, stubs = SECTION }: { alone?: boolean, stubs?: Partial<typeof SECTION> } = {}) {
  setTenant({ schemaName, metaPixelId: '123', socialsFacebook: 'https://www.facebook.com/store', availableLocales: ['el', 'en'] })
  clearNuxtData(['tenant-legal-identity', 'footer-content-pages', 'store-settings'])
  const wrapper = await mountSuspended(FooterGroup, { route: false, props: { alone }, global: { stubs } })
  await vi.waitFor(() => expect(wrapper.find('address').exists()).toBe(true))
  await flushPromises()
  return wrapper
}

// Each design's footer is a chunk of its own: loaded here, no test pays for the first load of one.
beforeAll(async () => {
  await Promise.all([
    import('~/components/Chrome/Footer.vue'),
    import('~/components/Chrome/FooterSections.vue'),
    import('~/components/Chrome/variants/ekfyseosfyteias/Footer.vue'),
    import('~/components/variants/webside/Chrome/Footer.vue'),
    import('~/components/variants/webside/Footer/Desktop.vue'),
    import('~/components/variants/webside/Footer/Mobile.vue'),
  ])
}, 30_000)

beforeEach(() => {
  Object.assign(state, { columns: null, settings: {}, above: [], below: [], phone: false, surface: null })
  state.route = { meta: {}, fullPath: '/' }
})

describe('Chrome/FooterGroup', () => {
  describe.each(DESIGNS)('in the design %s', (design) => {
    it.each([[false, null], [true, null], [false, LINKS_ALONE], [true, LINKS_ALONE]] as const)('keeps what the law wants on every page, whatever the store leaves out (phone %s, menu %j)', async (phone, columns) => {
      Object.assign(state, { phone, columns, settings: EVERYTHING })

      const wrapper = await mount(design)
      const company = wrapper.findAll('button').find(button => button.text() === useNuxtApp().$i18n.t('footer.company_legal'))
      await company?.trigger('click')
      await flushPromises()

      const hrefs = wrapper.findAll('a').map(link => link.attributes('href'))
      expect(hrefs).toEqual(expect.arrayContaining(['/withdrawal', '/terms-of-use', '/privacy-policy', '/cookies-policy', 'tel:2310000000', 'mailto:hello@shop.test']))
      expect(wrapper.find('address').text()).toContain('123456701000')
      expect(wrapper.findAll('button').map(button => button.text())).toContain('Ρυθμίσεις cookies')
    })

    it('leaves out the social networks only when the store says so', async () => {
      const facebook = 'a[href="https://www.facebook.com/store"]'

      expect((await mount(design)).find(facebook).exists()).toBe(true)
      state.settings = { hideSocials: true }
      expect((await mount(design)).find(facebook).exists()).toBe(false)
    })

    it('draws the legal details once, under the column the store chose', async () => {
      state.columns = [{ label: 'Εταιρεία', showsMerchantIdentity: true, children: [{ label: 'Σχετικά', to: '/about' }] }, ...LINKS_ALONE]

      const wrapper = await mount(design)

      expect(wrapper.findAll('address').filter(address => address.text().includes('123456701000'))).toHaveLength(1)
      const place = wrapper.findAll('address').find(address => address.text().includes('123456701000'))!.element.parentElement!
      expect(place.querySelector('a[href="/about"]')).not.toBeNull()
    })

    it('draws the store\'s sections over and under the footer, in their order', async () => {
      state.above = ['one', 'two'].map(id => makeBuilderSection({ id, componentType: 'free_section' }))
      state.below = [makeBuilderSection({ id: 'three', componentType: 'free_section' })]

      const wrapper = await mount(design)
      await vi.waitFor(() => expect(wrapper.findAll('[data-test="section"]')).toHaveLength(3))

      const drawn = wrapper.findAll('[data-test="section"], address').map(node => node.attributes('data-test') ? node.text() : 'footer')
      expect(drawn.filter((name, index) => name !== drawn[index - 1])).toEqual(['one', 'two', 'footer', 'three'])
      // Two regions, so two names: a screen reader lists them side by side.
      expect(wrapper.findAll('[data-test="section"]').map(node => node.element.closest('section')!.getAttribute('aria-label')))
        .toEqual(['Πάνω από το υποσέλιδο', 'Πάνω από το υποσέλιδο', 'Κάτω από το υποσέλιδο'])
    })
  })

  it('keeps the EU funding banner of a design whose footer has it', async () => {
    state.settings = EVERYTHING

    expect((await mount('ekfyseosfyteias')).text()).toContain('Με τη συγχρηματοδότηση της Ευρωπαϊκής Ένωσης')
  })

  it('keeps the store\'s sections off a message a mail or a payment opens', async () => {
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section' })]
    state.route.meta = { footerSections: false }

    const wrapper = await mount('test')

    expect(wrapper.findAll('section[aria-label]')).toHaveLength(0)
    expect(wrapper.find('address').exists()).toBe(true)
  })

  it.each([
    '/checkout/success/8b1f',
    '/checkout/checking?order=1',
    '/account/password/reset/key/abc',
    '/cart/recover/8b1f',
    '/en/newsletter/confirm/abc',
  ])('keeps them off %s, whose address holds a secret', async (fullPath) => {
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section' })]
    state.below = [makeBuilderSection({ id: 'two', componentType: 'free_section' })]
    state.route.fullPath = fullPath

    const wrapper = await mount('test')

    expect(wrapper.findAll('[data-test="section"]')).toHaveLength(0)
    expect(wrapper.find('address').exists()).toBe(true)
  })

  it('draws the footer alone where it is asked to', async () => {
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section' })]
    state.below = [makeBuilderSection({ id: 'two', componentType: 'free_section' })]

    const wrapper = await mount('test', { alone: true })

    expect(wrapper.findAll('[data-test="section"]')).toHaveLength(0)
    expect(wrapper.find('address').exists()).toBe(true)
  })

  it('says on the editor\'s preview that a list of the page\'s contents has nothing to list beside a footer', async () => {
    state.surface = 'canvas'
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section', props: { elements: [{ type: 'page_contents', part: { nodeId: 'contents' } }] } })]

    const wrapper = await mount('test', { stubs: {} })

    await vi.waitFor(() => expect(wrapper.text()).toContain('Κενό στοιχείο: πάτησέ το για να το συμπληρώσεις'))
  })

  it('opens a window that stands under it from a button over it, and lists the store\'s menu', async () => {
    state.columns = LINKS_ALONE
    const free = (id: string, elements: ElementItem[]) => makeBuilderSection({ id, componentType: 'free_section', props: { elements } })
    state.above = [free('one', [{ type: 'button', part: { nodeId: 'go', label: 'Πότε έρχεται', action: { kind: 'openWindow', window: 'w' } } }])]
    state.below = [free('two', [
      { type: 'modal', part: { nodeId: 'w', title: 'Παράδοση', description: 'Σε δύο ημέρες', trigger: { nodeId: 'w-trigger' } } },
      { type: 'store_menu', part: { nodeId: 'menu', menu: 'footer' } },
    ])]

    const wrapper = await mount('test', { stubs: {} })
    const opener = () => wrapper.findAll('section[aria-label] button').find(button => button.text() === 'Πότε έρχεται')
    await vi.waitFor(() => expect(opener()).toBeDefined())
    await vi.waitFor(() => expect(wrapper.find('section[aria-label] nav a[href="/products"]').exists()).toBe(true))
    await opener()!.trigger('click')

    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Σε δύο ημέρες'))
  })

  it('marks the footer on the editor\'s preview, and nothing on a store\'s page', async () => {
    expect((await mount('test')).find('[data-builder-node]').exists()).toBe(false)

    state.surface = 'canvas'
    useBuilderCanvasPreview().value = { pages: {}, navigation: { nodes: { footer: 'menu' } } }
    try {
      const wrapper = await mount('test')
      expect(wrapper.find('[data-builder-node="menu"]').find('address').exists()).toBe(true)
    }
    finally {
      useBuilderCanvasPreview().value = null
    }
  })
})
