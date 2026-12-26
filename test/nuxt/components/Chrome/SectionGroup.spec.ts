import { flushPromises } from '@vue/test-utils'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import SectionGroup from '~/components/Chrome/SectionGroup.vue'
import type { FooterSettings, HeaderSettings, NavColumn, NavLink } from '~~/shared/types/navigation'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The header and the footer region as every design draws them. Whatever a store saved, what the
 * law wants on every page stays: the seller's identity (N. 4919/2022 art. 22
 * §4) with a phone and an email (Directive 2000/31/EC art. 5(1)(c)), the way to
 * withdraw (Directive 2011/83/EU art. 11a), the legal texts, and the consent
 * settings, as easy to reach as the banner was (GDPR art. 7(3)), in the footer;
 * and in the header the ways through the store.
 */
const state = vi.hoisted(() => ({
  columns: null as unknown,
  links: null as unknown,
  settings: {} as Record<string, boolean>,
  above: [] as unknown[],
  below: [] as unknown[],
  phone: false,
  route: { meta: {} as Record<string, unknown>, fullPath: '/' },
  surface: null as string | null,
}))

mockNuxtImport('useNavigation', () => () => ({
  headerItems: computed(() => state.links as NavLink[] | null),
  mobileLinks: computed(() => state.links as NavLink[] | null),
  footerColumns: computed(() => state.columns as NavColumn[] | null),
  regions: Object.fromEntries((['header', 'footer'] as const).map(group => [group, {
    settings: computed(() => state.settings),
    above: computed(() => state.above),
    below: computed(() => state.below),
  }])),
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

const SECTION = { PageSectionRenderer: { props: ['section', 'placement'], template: '<div data-test="section" :data-placement="placement">{{ section.id }}</div>' } }

async function mountGroup(group: AnchoredGroup, schemaName: string, { alone = false, stubs = SECTION }: { alone?: boolean, stubs?: Partial<typeof SECTION> } = {}) {
  setTenant({ schemaName, metaPixelId: '123', socialsFacebook: 'https://www.facebook.com/store', availableLocales: ['el', 'en'] })
  // webside's favourites are the posts a reader saved.
  setTenantFeatures({ blog: true })
  clearNuxtData(['tenant-legal-identity', 'footer-content-pages', 'store-settings'])
  const wrapper = await mountSuspended(SectionGroup, { props: { group, alone }, route: false, global: { stubs } })
  await vi.waitFor(() => expect(wrapper.find(group === 'footer' ? 'address' : 'header').exists()).toBe(true))
  await flushPromises()
  return wrapper
}
const mount = (schemaName: string, how?: Parameters<typeof mountGroup>[2]) => mountGroup('footer', schemaName, how)

// Each design's header and footer is a chunk of its own: loaded here, no test pays for the first load of one.
beforeAll(async () => {
  await Promise.all([
    import('~/components/Chrome/Footer.vue'),
    import('~/components/Chrome/GroupSections.vue'),
    import('~/components/Chrome/Navbar.vue'),
    import('~/components/Chrome/variants/ekfyseosfyteias/Navbar.vue'),
    import('~/components/variants/webside/Chrome/Navbar.vue'),
    import('~/components/Chrome/variants/ekfyseosfyteias/Footer.vue'),
    import('~/components/variants/webside/Chrome/Footer.vue'),
    import('~/components/variants/webside/Footer/Desktop.vue'),
    import('~/components/variants/webside/Footer/Mobile.vue'),
  ])
}, 30_000)

beforeEach(() => {
  Object.assign(state, { columns: null, links: null, settings: {}, above: [], below: [], phone: false, surface: null })
  state.route = { meta: {}, fullPath: '/' }
})

describe('Chrome/SectionGroup, the footer', () => {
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
    state.route.meta = { groupSections: false }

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
    '/newsletter/confirm/abc/#/x',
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

    await vi.waitFor(() => expect(wrapper.text()).toContain('Κενό στοιχείο: πατήστε το για να το συμπληρώσετε'))
  })

  it.each(['header', 'footer'] as const)('opens a window that stands under the %s from a button over it, and lists the store\'s menu', async (group) => {
    Object.assign(state, { columns: LINKS_ALONE, links: LINKS_ALONE[0]!.children })
    const free = (id: string, elements: ElementItem[]) => makeBuilderSection({ id, componentType: 'free_section', props: { elements } })
    state.above = [free('one', [{ type: 'button', part: { nodeId: 'go', label: 'Πότε έρχεται', action: { kind: 'openWindow', window: 'w' } } }])]
    state.below = [free('two', [
      { type: 'modal', part: { nodeId: 'w', title: 'Παράδοση', description: 'Σε δύο ημέρες', trigger: { nodeId: 'w-trigger' } } },
      { type: 'store_menu', part: { nodeId: 'menu', menu: group } },
    ])]

    const wrapper = await mountGroup(group, 'test', { stubs: {} })
    const opener = () => wrapper.findAll('section[aria-label] button').find(button => button.text() === 'Πότε έρχεται')
    await vi.waitFor(() => expect(opener()).toBeDefined())
    await vi.waitFor(() => expect(wrapper.find('section[aria-label] nav a[href="/products"]').exists()).toBe(true))
    await opener()!.trigger('click')

    // The header's own menu waits in the page as a dialog too.
    await vi.waitFor(() => expect([...document.querySelectorAll('[role="dialog"]')].filter(dialog => dialog.textContent.includes('Σε δύο ημέρες'))).toHaveLength(1))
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

/** Everything the header's settings can leave out or change. */
const BARE_HEADER: Required<HeaderSettings> = { hideFavourites: true, hideLanguages: true, hideColorMode: true, scrollsAway: true }

describe('Chrome/SectionGroup, the header', () => {
  const header = (schemaName: string, how?: Parameters<typeof mountGroup>[2]) => mountGroup('header', schemaName, how)
  const names = (wrapper: Awaited<ReturnType<typeof header>>) => wrapper.findAll('a, button').map(control => control.attributes('aria-label') || control.text())

  it.each([
    ['test', false, ['Μενού', 'Αναζήτηση', 'Καλάθι', 'Σύνδεση']],
    ['test', true, ['Μενού', 'Αναζήτηση', 'Καλάθι']],
    ['webside', false, ['Αναζήτηση', 'Καλάθι', 'Σύνδεση']],
    ['webside', true, ['Μενού', 'Αναζήτηση']],
    // Nothing is sold online there: the call is what the header is for.
    ['ekfyseosfyteias', false, ['Μενού', '2310000000']],
    ['ekfyseosfyteias', true, ['Μενού', '2310000000']],
  ] as const)('keeps the ways through the store in the design %s, whatever it leaves out (phone %s)', async (design, phone, ways) => {
    Object.assign(state, { phone, settings: BARE_HEADER })

    const wrapper = await header(design)

    await vi.waitFor(() => {
      expect(wrapper.find('a[href="/"]').exists()).toBe(true)
      const drawn = names(wrapper).join(' | ')
      for (const way of ways) expect(drawn).toContain(way)
    }, { timeout: 4000 })
  })

  it.each([
    ['test', 'a[aria-label="Αγαπημένα"]'],
    ['webside', 'a[aria-label="Αγαπημένα"]'],
  ])('leaves out the favourites of the design %s only when the store says so', async (design, favourites) => {
    expect((await header(design)).find(favourites).exists()).toBe(true)
    state.settings = { hideFavourites: true }
    expect((await header(design)).find(favourites).exists()).toBe(false)
  })

  it.each(['test', 'webside'])('follows the page in the design %s, or goes up with it where the store says so', async (design) => {
    const held = (await header(design)).find('.sticky.top-0')
    expect(held.exists()).toBe(true)
    expect(held.attributes('data-scrolls-away')).toBeUndefined()

    state.settings = { scrollsAway: true }
    const wrapper = await header(design)
    expect(wrapper.find('.sticky').exists()).toBe(false)
    // The page's anchors and sticky columns leave no room for it then (`main.css`).
    expect(wrapper.find('[data-scrolls-away]').exists()).toBe(true)
  })

  it.each(DESIGNS)('draws the store\'s sections over and under the header of the design %s', async (design) => {
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section' })]
    state.below = [makeBuilderSection({ id: 'two', componentType: 'free_section' })]

    const wrapper = await header(design)
    await vi.waitFor(() => expect(wrapper.findAll('[data-test="section"]')).toHaveLength(2))

    const html = wrapper.html()
    const places = ['>one<', '<header', '>two<'].map(mark => html.indexOf(mark))
    expect(places.every(place => place >= 0)).toBe(true)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    // Named for their place; only what ends the page keeps clear of the bars at the foot of the screen.
    const regions = wrapper.findAll('section[aria-label]')
    expect(regions.map(region => region.attributes('aria-label'))).toEqual(['Πάνω από την κεφαλίδα', 'Κάτω από την κεφαλίδα'])
    // Over the header is the first thing on the page: its pictures are asked for at once.
    expect(wrapper.findAll('[data-test="section"]').map(section => section.attributes('data-placement'))).toEqual(['above-header', 'below-content'])
    expect(regions.every(region => !region.classes().some(name => name.includes('data-action-bar')))).toBe(true)
  })

  it.each(['webside', 'ekfyseosfyteias'])('takes a setting the design %s does not draw as nothing, not as an attribute', async (design) => {
    state.settings = { ...BARE_HEADER, ...EVERYTHING }

    expect((await header(design)).html()).not.toMatch(/ hide-?[a-z]+="/i)
    expect((await mount(design)).html()).not.toMatch(/ hide-?[a-z]+="/i)
  })

  it('stands alone on an address that holds a secret, on a page that takes no sections, and on an error that is not a 404', async () => {
    state.above = [makeBuilderSection({ id: 'one', componentType: 'free_section' })]
    const regions = async (how?: { alone: boolean }) => (await header('test', how)).findAll('section[aria-label]').length

    expect(await regions()).toBe(1)
    expect(await regions({ alone: true })).toBe(0)
    state.route = { meta: { groupSections: false }, fullPath: '/gift-cards/success' }
    expect(await regions()).toBe(0)
    state.route = { meta: {}, fullPath: '/email/unsubscribe/k3y' }
    expect(await regions()).toBe(0)
  })

  it('marks the header on the editor\'s preview without a box of its own, so it still follows the page', async () => {
    state.surface = 'canvas'
    useBuilderCanvasPreview().value = { pages: {}, navigation: { nodes: { header: 'menu' } } }
    try {
      const marked = (await header('test')).find('[data-builder-node="menu"]')
      expect(marked.classes()).toEqual(['contents'])
      expect(marked.find('header').exists()).toBe(true)
    }
    finally {
      useBuilderCanvasPreview().value = null
    }
  })
})
