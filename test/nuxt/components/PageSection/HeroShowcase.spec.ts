import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import HeroShowcase from '~/components/PageSection/HeroShowcase.vue'
import { makeResolvedAsset } from '~~/test/fixtures/media'
import { makeProductCard } from '~~/test/fixtures/product'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The hero that sells and searches at once. Every part is a setting or live
 * data, and every part it cannot draw is left out without a hole: no picture,
 * no phone version, a removed product, a store without a catalogue or a cart,
 * a button with no link. The product card and the search field are their own
 * components with their own specs (`Product/Spotlight`, `Search/Input`); here
 * they are stand-ins that show what the hero handed them.
 */
const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

// The search field is the DESIGN's (`resolvePart('search_field')`), loaded
// with a bare `import()`: each design's field is a stand-in naming its design
// and showing the props it got.
const searchField = vi.hoisted(() => (design: string) => ({
  __esModule: true,
  default: { props: ['placeholder', 'size'], template: `<div data-test="search" data-design="${design}" :placeholder="placeholder" :size="size" />` },
}))
vi.mock('~/components/Search/Input.vue', () => searchField('default'))
vi.mock('~/components/variants/webside/Search/Input.vue', () => searchField('webside'))

const stubs = {
  ProductSpotlight: { props: ['product', 'showAddToCart'], template: '<div data-test="spotlight" :data-id="product.id" :data-cart="String(showAddToCart)" />' },
}

const DESK = 'media/shop_a/uploads/builder/desk.jpg'
const PHONE = 'media/shop_a/uploads/builder/phone.jpg'
const desk = (overrides: Parameters<typeof makeResolvedAsset>[0] = {}) =>
  ({ status: 'ok', value: makeResolvedAsset({ path: DESK, width: 2048, height: 689, alt: 'Black Friday', ...overrides }) }) as ResolvedImage
const phone = { status: 'ok', value: makeResolvedAsset({ path: PHONE, width: 1650, height: 689, alt: '' }) } as ResolvedImage
const product = { status: 'ok', value: makeProductCard({ id: 7 }) } as ResolvedRef<ProductCard>

const FULL = {
  eyebrow: 'Νέο',
  heading: 'Μπες στο side',
  headingAccent: 'της Τεχνολογίας',
  subheading: 'Οδηγοί και gadgets.',
  image: { image: desk(), mobileImage: phone, link: '/offers' },
  search: {},
  primaryButton: { label: 'Δες το κατάστημα', to: '/products' },
  secondaryButton: { label: 'Διάβασε τα άρθρα', to: '/blog' },
  product,
}

const imagePart = (overrides: Record<string, unknown> = {}) => ({ ...FULL.image, ...overrides })

const EXTRAS: ElementGroupProps = { nodeId: 'hero-extras', elements: [{ type: 'badge', part: { nodeId: 'e1', label: 'Νέο' } }] }

/** The badge the slot was given, among everything else drawn with a Nuxt UI base slot. */
const slotBadge = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="base"]').find(element => element.text() === 'Νέο')

const mountHero = (props: Record<string, unknown> = {}) =>
  mountSuspended(HeroShowcase, { route: false, props: { ...FULL, ...props }, global: { stubs } })

describe('PageSection/HeroShowcase', () => {
  beforeEach(() => {
    device.mobile.value = false
    setTenant()
    setTenantFeatures({ catalogue: true, cart: true })
  })

  it('draws the heading and its accent line as the one h1 of the page', async () => {
    const wrapper = await mountHero()

    const headings = wrapper.findAll('h1')
    expect(headings).toHaveLength(1)
    expect(headings[0]!.text()).toBe('Μπες στο side της Τεχνολογίας')
    expect(headings[0]!.get('span').text()).toBe('της Τεχνολογίας')
  })

  it('reads in the phone order: copy, picture, search, buttons, product', async () => {
    const wrapper = await mountHero()

    const order = [...wrapper.element.querySelectorAll('h1, img, [data-test="search"], a[href="/products"], [data-test="spotlight"]')]
      .map(element => element.tagName === 'A' ? 'buttons' : element.getAttribute('data-test') ?? element.tagName.toLowerCase())
    expect(order).toEqual(['h1', 'img', 'search', 'buttons', 'spotlight'])
  })

  describe('picture', () => {
    it('reserves the asset\'s own proportions, and links where the block says', async () => {
      const wrapper = await mountHero()

      const img = wrapper.get('img')
      expect(img.attributes('width')).toBe('2048')
      expect(img.attributes('height')).toBe('689')
      expect(img.attributes('alt')).toBe('Black Friday')
      expect(img.element.closest('a')?.getAttribute('href')).toBe('/offers')
    })

    it('is not a link when the block names none', async () => {
      const wrapper = await mountHero({ image: imagePart({ link: undefined }) })

      expect(wrapper.get('img').element.closest('a')).toBeNull()
    })

    // A link's name is its content's: a decorative picture (alt="") would leave
    // the link nameless (WCAG 2.4.4, 4.1.2).
    it('names the link of a decorative picture by its description, else the heading', async () => {
      const described = await mountHero({ image: imagePart({ decorative: true }) })
      const undescribed = await mountHero({ image: imagePart({ decorative: true, image: desk({ alt: '' }), mobileImage: undefined }) })

      expect(described.get('img').attributes('alt')).toBe('')
      expect(described.get('a[href="/offers"]').attributes('aria-label')).toBe('Black Friday')
      expect(undescribed.get('a[href="/offers"]').attributes('aria-label')).toBe('Μπες στο side της Τεχνολογίας')
    })

    it('lets a described picture name its own link', async () => {
      const wrapper = await mountHero()

      expect(wrapper.get('a[href="/offers"]').attributes('aria-label')).toBeUndefined()
      expect(wrapper.get('a[href="/offers"] img').attributes('alt')).toBe('Black Friday')
    })

    it('is no link when nothing could name it: no description and no heading', async () => {
      const wrapper = await mountHero({ heading: undefined, headingAccent: undefined, image: imagePart({ image: desk({ alt: '' }), mobileImage: undefined }) })

      expect(wrapper.get('img').element.closest('a')).toBeNull()
    })

    it('shows the phone version on a phone, and the desk picture on a phone that has none', async () => {
      device.mobile.value = true
      const withPhone = await mountHero()
      const withoutPhone = await mountHero({ image: imagePart({ mobileImage: { status: 'missing' } }) })

      expect(withPhone.get('img').attributes('src')).toContain('phone.jpg')
      expect(withPhone.get('img').attributes('width')).toBe('1650')
      // The phone picture has no description of its own: the desk one's is used.
      expect(withPhone.get('img').attributes('alt')).toBe('Black Friday')
      expect(withoutPhone.get('img').attributes('src')).toContain('desk.jpg')
    })

    it('shows a phone-only picture on a phone and nothing on a desk', async () => {
      const props = {
        image: {
          image: { status: 'missing' },
          mobileImage: { status: 'ok', value: makeResolvedAsset({ path: PHONE, width: 1650, height: 689, alt: 'Στο κινητό' }) },
        },
      }

      device.mobile.value = true
      const onPhone = await mountHero(props)
      device.mobile.value = false
      const onDesk = await mountHero(props)

      expect(onPhone.get('img').attributes('src')).toContain('phone.jpg')
      expect(onPhone.get('img').attributes('alt')).toBe('Στο κινητό')
      expect(onDesk.find('img').exists()).toBe(false)
    })

    it('names the picture by the heading when it has no description, and by nothing when it is decorative', async () => {
      const named = await mountHero({ image: imagePart({ image: desk({ alt: '' }) }) })
      const decorative = await mountHero({ image: imagePart({ decorative: true }) })

      expect(named.get('img').attributes('alt')).toBe('Μπες στο side της Τεχνολογίας')
      expect(decorative.get('img').attributes('alt')).toBe('')
    })

    it('loads eagerly at high priority where the hero leads the page, and lazily under a page\'s own content', async () => {
      const leading = await mountHero()
      const Below = defineComponent({
        setup() {
          providePageSectionPlacement('below-content')
          return () => h(HeroShowcase, FULL)
        },
      })
      const below = await mountSuspended(Below, { route: false, global: { stubs } })

      expect(leading.get('img').attributes('loading')).toBe('eager')
      expect(leading.get('img').attributes('fetchpriority')).toBe('high')
      expect(below.get('img').attributes('loading')).toBe('lazy')
      expect(below.get('img').attributes('fetchpriority')).toBeUndefined()
    })

    it.each([{ status: 'missing' }, { status: 'failed' }])('leaves the picture out when it is $status, and keeps the product', async (image) => {
      const wrapper = await mountHero({ image: { image } })

      expect(wrapper.find('img').exists()).toBe(false)
      expect(wrapper.find('[data-test="spotlight"]').exists()).toBe(true)
    })

    it('leaves the picture out when the image part is hidden', async () => {
      const wrapper = await mountHero({ image: undefined })

      expect(wrapper.find('img').exists()).toBe(false)
      expect(wrapper.find('[data-test="spotlight"]').exists()).toBe(true)
    })
  })

  describe('product', () => {
    it('hands the card the product and the add-to-cart setting', async () => {
      const wrapper = await mountHero({ showAddToCart: false })

      const card = wrapper.get('[data-test="spotlight"]')
      expect(card.attributes('data-id')).toBe('7')
      expect(card.attributes('data-cart')).toBe('false')
    })

    it.each([
      ['removed', { product: { status: 'missing' } }],
      ['unreadable', { product: { status: 'failed' } }],
      ['not chosen', { product: undefined }],
    ])('draws no card when the product is %s', async (_, props) => {
      const wrapper = await mountHero(props)

      expect(wrapper.find('[data-test="spotlight"]').exists()).toBe(false)
      expect(wrapper.find('img').exists()).toBe(true)
    })
  })

  // One search per page: the hero's field is the store's own, the one its
  // header opens, never the platform's beside it.
  it.each([
    ['the platform’s', 'shop_a', 'default'],
    ['webside’s own', 'webside', 'webside'],
  ])('mounts %s search field for the store', async (_case, schemaName, design) => {
    setTenant({ schemaName })

    const wrapper = await mountHero()

    await vi.waitFor(() => expect(wrapper.get('[data-test="search"]').attributes('data-design')).toBe(design))
  })

  it('offers the search only while the search part is shown, with its placeholder', async () => {
    const shown = await mountHero({ search: { placeholder: 'Τι ψάχνεις;' } })
    const hidden = await mountHero({ search: undefined })

    expect(shown.get('[data-test="search"]').attributes('placeholder')).toBe('Τι ψάχνεις;')
    expect(hidden.find('[data-test="search"]').exists()).toBe(false)
  })

  it('marks its image and search parts on the canvas only', async () => {
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(HeroShowcase, { ...FULL, image: { ...FULL.image, nodeId: 'hero-image' }, search: { ...FULL.search, nodeId: 'hero-search' } })
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false, global: { stubs } })
    const offCanvas = await mountHero()

    expect(onCanvas.get('img').element.closest('a')?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-image')
    expect(onCanvas.get('[data-test="search"]').element.parentElement?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-search')
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('draws neither search nor product for a store without a catalogue', async () => {
    setTenantFeatures({ catalogue: false, cart: true })

    const wrapper = await mountHero()

    expect(wrapper.find('[data-test="search"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="spotlight"]').exists()).toBe(false)
    expect(wrapper.find('img').exists()).toBe(true)
  })

  it('draws the main call to action in the accent and the second as its outline', async () => {
    const wrapper = await mountHero()

    // The button's colour and variant are the contract: the store's accent,
    // solid for the main call to action and outlined for the second.
    const buttons = wrapper.findAllComponents({ name: 'UButton' })
      .map(button => ({ to: button.props('to'), label: button.text(), color: button.props('color'), variant: button.props('variant'), size: button.props('size') }))
    expect(buttons).toEqual([
      { to: '/products', label: 'Δες το κατάστημα', color: 'secondary', variant: 'solid', size: 'xl' },
      { to: '/blog', label: 'Διάβασε τα άρθρα', color: 'secondary', variant: 'outline', size: 'xl' },
    ])
  })

  // The classes are the contract: a phone's tap target is at least 44px
  // (WCAG 2.5.5), measured in the real layout at 390px, while from `sm` up
  // the control keeps the size it had. happy-dom lays nothing out.
  it('draws its two buttons as equal columns 48px tall on a phone', async () => {
    const wrapper = await mountHero()

    for (const href of ['/products', '/blog']) {
      expect(wrapper.get(`a[href="${href}"]`).classes()).toEqual(expect.arrayContaining(['min-h-12', 'flex-1', 'sm:min-h-0', 'sm:flex-none']))
    }
  })

  // The classes are the contract, and the real check is the browser's
  // (no horizontal scroll at 320, 360 and 390px in every design): happy-dom
  // lays nothing out. Without them the phone's one column took the
  // min-content width of its widest part, the two buttons' labels, and the
  // page scrolled sideways by 30px at 390.
  // Nuxt UI's `md` label (14px) with its `xs` padding (8px a side) on a
  // phone and an 8px gap: a label of about 16 Greek letters keeps one line
  // at 360px (128px of label) and 390px (143px), measured by the browser;
  // `xl` from `sm` up, as before.
  it('sizes its two buttons so an ordinary label keeps one line on a phone', async () => {
    const wrapper = await mountHero()

    expect(wrapper.get('a[href="/products"]').element.parentElement!.classList).toContain('gap-2')
    for (const href of ['/products', '/blog']) {
      expect(wrapper.get(`a[href="${href}"]`).classes()).toEqual(expect.arrayContaining(['max-sm:px-2', 'max-sm:text-sm']))
    }
  })

  it('lets every part shrink to a phone\'s width, wrapping its words rather than widening the page', async () => {
    const wrapper = await mountHero()

    expect(wrapper.get('section > div').classes()).toContain('grid-cols-[minmax(0,1fr)]')
    expect(wrapper.get('h1').classes()).toContain('wrap-break-word')
    for (const href of ['/products', '/blog']) {
      const button = wrapper.get(`a[href="${href}"]`)
      expect(button.classes()).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full', 'wrap-anywhere']))
      // The label wraps: Nuxt UI's own label span truncates.
      expect(button.find('[data-slot="label"]').exists()).toBe(false)
      expect(button.get('span.text-balance').text()).not.toBe('')
    }
  })

  // A builder link is a store path (localised) or an https URL (someone
  // else's page, left as it is): the merchant's partner offer must not turn
  // into a route of the store.
  it('leads an external link to its own address, and localises a store path', async () => {
    const external = 'https://partner.example/offer?ref=webside#top'

    const wrapper = await mountHero({ primaryButton: { label: 'Δες το κατάστημα', to: external }, image: imagePart({ link: external }) })

    expect(wrapper.get('a[href="/blog"]').text()).toBe('Διάβασε τα άρθρα')
    const outbound = wrapper.findAll(`a[href="${external}"]`)
    expect(outbound.map(link => link.text())).toEqual(['', 'Δες το κατάστημα'])
    expect(outbound.map(link => link.attributes('rel'))).toEqual(['noopener noreferrer', 'noopener noreferrer'])
  })

  it('leaves out a button that has text but no link', async () => {
    const wrapper = await mountHero({ primaryButton: { label: 'Δες το κατάστημα' } })

    expect(wrapper.text()).not.toContain('Δες το κατάστημα')
    expect(wrapper.find('a[href="/blog"]').exists()).toBe(true)
  })

  // The column classes are the contract here: a hero with nothing for its
  // right column must not hold one open.
  it('is a single column of copy with neither picture nor product', async () => {
    const wrapper = await mountHero({ image: undefined, product: undefined })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('h1').exists()).toBe(true)
    expect(wrapper.html()).not.toContain('lg:grid-cols-')
  })

  // The class is the contract: Nuxt UI's `.light` / `.dark` subtree switch,
  // which the stylesheets and the store's theme write each scheme for
  // (`test/unit/shared/theme/schemes.spec.ts`).
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    [undefined, undefined],
  ] as const)('draws the band in the %s colour scheme', async (colorScheme, scheme) => {
    const classes = (await mountHero({ colorScheme })).get('section').classes()

    expect(classes.includes('dark')).toBe(scheme === 'dark')
    expect(classes.includes('light')).toBe(scheme === 'light')
    // `body` paints its text in the page's scheme: a forced band sets its own.
    expect(classes.includes('text-default')).toBe(scheme !== undefined)
  })

  it('draws nothing when it has nothing to show', async () => {
    const wrapper = await mountHero({
      eyebrow: undefined, heading: undefined, headingAccent: undefined, subheading: undefined,
      image: undefined, search: undefined,
      primaryButton: undefined, secondaryButton: undefined, product: undefined,
    })

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('draws the elements of its open slot under the buttons, and is a band for them alone', async () => {
    const wrapper = await mountHero({ ...FULL, extras: EXTRAS })
    await vi.waitFor(() => expect(slotBadge(wrapper)).toBeDefined())
    // The desk layout is a grid whose rows order the copy: the row the slot sits
    // in is what puts it under the buttons, so the row class is the contract.
    expect(slotBadge(wrapper)!.element.parentElement!.classList).toContain('lg:row-start-4')

    const alone = await mountSuspended(HeroShowcase, { route: false, props: { extras: EXTRAS }, global: { stubs } })
    await vi.waitFor(() => expect(slotBadge(alone)).toBeDefined())
    expect(alone.find('section').exists()).toBe(true)

    const unfinished = await mountSuspended(HeroShowcase, { route: false, props: { extras: { nodeId: 'hero-extras', elements: [{ type: 'badge', part: { nodeId: 'e1' } }] } }, global: { stubs } })
    expect(unfinished.find('section').exists()).toBe(false)
  })
})

/**
 * The bold look (`look: 'bold'`, `PageSection/HeroShowcaseBold`, every design)
 * draws the board's hero: a heavier, tighter heading; a white search field with its own
 * question; 48px buttons, the main one in the accent's deep shade with an
 * arrow; the copy centred against the picture and the product on a desk.
 * The classes are the contract; the browser is the real check.
 */
describe('PageSection/HeroShowcase in its bold look', () => {
  beforeEach(() => {
    device.mobile.value = false
    setTenant()
    setTenantFeatures({ catalogue: true, cart: true })
  })

  it('sets the heading at 56px and 800 on a desk, 36px on a phone', async () => {
    const wrapper = await mountHero({ look: 'bold' })

    expect(wrapper.get('h1').classes()).toEqual(expect.arrayContaining(['font-extrabold', 'text-4xl/[1.08]', 'lg:text-[3.5rem]/[1.04]']))
  })

  it('draws the search white on the dark band, with the block\'s own question and the large field', async () => {
    const wrapper = await mountHero({ look: 'bold', search: { placeholder: 'Τι θες να μάθεις ή να βρεις;' }, colorScheme: 'dark' })

    const search = wrapper.get('[data-test="search"]')
    expect(search.element.parentElement!.classList).toContain('light')
    expect(search.attributes('placeholder')).toBe('Τι θες να μάθεις ή να βρεις;')
    expect(search.attributes('size')).toBe('lg')
  })

  it('marks its image and search parts on the canvas only', async () => {
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(HeroShowcase, { ...FULL, look: 'bold', image: { ...FULL.image, nodeId: 'hero-image' }, search: { ...FULL.search, nodeId: 'hero-search' } })
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false, global: { stubs } })
    const offCanvas = await mountHero({ look: 'bold' })

    expect(onCanvas.get('img').element.closest('a')?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-image')
    expect(onCanvas.get('[data-test="search"]').element.parentElement?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('hero-search')
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('draws two 48px buttons, the main one in the accent\'s deep shade with an arrow', async () => {
    const wrapper = await mountHero({ look: 'bold' })

    const [main, second] = wrapper.findAllComponents({ name: 'UButton' })
    expect(main!.props('trailingIcon')).toBe('i-lucide-arrow-right')
    // The deep fill and the text picked for IT, never the accent's own
    // (`--ui-on-secondary-deep`, `shared/theme/compile.ts`): a pair.
    expect(wrapper.get('a[href="/products"]').classes()).toEqual(expect.arrayContaining(['min-h-12', 'bg-(--ui-secondary-deep)', 'text-(--ui-on-secondary-deep)', 'font-bold']))
    expect(second!.props('trailingIcon')).toBeUndefined()
    expect(wrapper.get('a[href="/blog"]').classes()).toEqual(expect.arrayContaining(['min-h-12', 'text-accent']))
  })

  // A button is a `button` element: what the merchant set wins, and the look
  // dresses only a button left to it (its shade and arrow would fight the choice).
  it('draws a button as the merchant set it, without the look\'s own dress', async () => {
    const wrapper = await mountHero({
      look: 'bold',
      primaryButton: { label: 'Δες το κατάστημα', to: '/products', color: 'neutral', variant: 'soft', size: 'md', icon: 'i-lucide-zap' },
    })

    const [main] = wrapper.findAllComponents({ name: 'UButton' })
    expect(main!.props()).toMatchObject({ color: 'neutral', variant: 'soft', size: 'md', icon: 'i-lucide-zap' })
    expect(main!.props('trailingIcon')).toBeUndefined()
    expect(wrapper.get('a[href="/products"]').classes()).not.toContain('bg-(--ui-secondary-deep)')
    // A size the merchant chose is not overridden by the look's own type and padding.
    expect(wrapper.get('a[href="/products"]').classes()).not.toContain('text-[0.9375rem]')
    expect(wrapper.get('a[href="/blog"]').classes()).toContain('text-[0.9375rem]')
  })

  it('centres the copy against the picture and the product on a desk', async () => {
    const wrapper = await mountHero({ look: 'bold' })

    expect(wrapper.get('section > div').classes()).toEqual(expect.arrayContaining(['lg:grid-rows-[1fr_auto_auto_auto_1fr]', 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]']))
  })

  it('draws the elements of its open slot under the buttons', async () => {
    const wrapper = await mountHero({ look: 'bold', extras: EXTRAS })

    await vi.waitFor(() => expect(slotBadge(wrapper)).toBeDefined())
    // The bold look adds a row above the copy, so its slot's row moves down one:
    // the row class is what puts it under the buttons.
    expect(slotBadge(wrapper)!.element.parentElement!.classList).toContain('lg:row-start-5')
  })
})
