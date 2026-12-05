import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { DOMWrapper } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import HeroCarousel from '~/components/PageSection/HeroCarousel.vue'
import { makeProductCard } from '~~/test/fixtures/product'
import { setTenant } from '~~/test/helpers/tenant'
import { makeResolvedImage } from '~~/test/fixtures/media'

/** The browser's media-query answers, per query; a missing one is `false`. */
const media = vi.hoisted(() => ({ matches: {} as Record<string, boolean> }))
const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))
mockNuxtImport('useMediaQuery', () => (query: string) => ref(media.matches[query] ?? false))

const HOVER = '(hover: hover) and (pointer: fine)'
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/**
 * A hero given `slides` must render them, and must render them as a
 * PANEL beside the artwork rather than copy over it.
 *
 * The first is the regression that put the demo store's homepage on
 * its SECOND band: the section schema accepted `slides`, Django
 * stored them and the server proxy passed them through, while the
 * component read only the flat `images` array — no error anywhere,
 * just a missing band.
 *
 * The second is what fixed the phone: with the copy inside the
 * photograph's 16/9 box, a 390px viewport clipped the eyebrow and both
 * CTAs (219px of box for more than 219px of copy, measured on the demo
 * store). The panel has no fixed height, so nothing can be cut off.
 */
const SLIDES = [
  {
    image: { nodeId: 'slide1-image', image: makeResolvedImage('media/demo/uploads/hero-charging.avif', 'A charger and a power bank on a desk') },
    eyebrow: 'Charging',
    heading: 'Charge fast, once a day',
    subheading: 'Power banks, GaN chargers and cables that last.',
    primaryButton: { nodeId: 'slide1-primaryButton', label: 'Shop charging', to: '/products' },
    secondaryButton: { nodeId: 'slide1-secondaryButton', label: 'Buying guides', to: '/blog' },
  },
  {
    image: { nodeId: 'slide2-image', image: makeResolvedImage('media/demo/uploads/hero-audio.avif') },
    heading: 'Earbuds that actually fit',
    primaryButton: { nodeId: 'slide2-primaryButton', label: 'Shop audio', to: '/products' },
  },
]

const mountHero = (props: Record<string, unknown>) => mountSuspended(HeroCarousel, { route: false, props })

/** The column of a slide's grid an element sits in. */
const column = (el: Pick<DOMWrapper<Element>, 'element'>) => el.element.closest('[data-slot="item"] > div > div')

/** The chips' group (each slide is a `role=group` of its own too). */
const CHIPS = '[role="group"][aria-label="Επιλογή διαφάνειας"]'

/** The carousel's Embla instance — `UCarousel`'s exposed contract. */
const emblaOf = (wrapper: Awaited<ReturnType<typeof mountHero>>) =>
  wrapper.findComponent({ name: 'UCarousel' }).vm.emblaApi

describe('PageSectionHeroCarousel', () => {
  beforeEach(() => {
    setTenant()
    media.matches = {}
    device.mobile.value = false
  })

  describe('a slide that names a product', () => {
    const powerBank = makeProductCard({ id: 7, discountPercent: 10, slug: 'power-bank' })

    /** The slide's `product` data setting as the page route hands it over. */
    const read = (product: ProductCard): ResolvedRef<ProductCard> => ({ status: 'ok', value: product })
    const withChip = (product: ProductCard) => [{ ...SLIDES[0]!, product: read(product) }, SLIDES[1]!]

    it('draws a chip with its name and price, linking to the product', async () => {
      const wrapper = await mountHero({ slides: withChip(powerBank) })

      const chip = wrapper.get('a[href="/products/7/power-bank"]')
      expect(chip.text()).toContain('Προϊόν 7')
      expect(chip.text()).toContain(useNuxtApp().$i18n.n(powerBank.finalPrice, 'currency'))
    })

    it('prices the chip at the effective price and strikes the prior price of an announced reduction', async () => {
      const announced = makeProductCard({ id: 7, slug: 'power-bank', effectivePrice: 44, priorPrice: 60, announcedDiscountPercent: 26 })

      const wrapper = await mountHero({ slides: withChip(announced) })

      const { n } = useNuxtApp().$i18n
      const chip = wrapper.get('a[href="/products/7/power-bank"]')
      expect(chip.text()).toContain(n(44, 'currency'))
      expect(chip.get('s').text()).toBe(n(60, 'currency'))
      expect(chip.text()).toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
    })

    it('strikes nothing on a markdown that has no prior price', async () => {
      const wrapper = await mountHero({ slides: withChip(powerBank) })

      expect(wrapper.get('a[href="/products/7/power-bank"]').find('s').exists()).toBe(false)
    })

    it('keeps the chips in slide order, and the slide whose product is gone without one', async () => {
      const wrapper = await mountHero({
        slides: [
          { ...SLIDES[0]!, product: read(makeProductCard({ id: 7, slug: 'seven' })) },
          { ...SLIDES[1]!, product: { status: 'missing' } },
          { ...SLIDES[1]!, product: read(makeProductCard({ id: 3, slug: 'three' })) },
        ],
      })

      expect(wrapper.findAll('a[href^="/products/"]').map(chip => chip.attributes('href')))
        .toEqual(['/products/7/seven', '/products/3/three'])
    })

    it.each(['missing', 'failed'] as const)('renders the slide without a chip when its product is %s', async (status) => {
      const wrapper = await mountHero({ slides: [{ ...SLIDES[0]!, product: { status } }, SLIDES[1]!] })

      expect(wrapper.find('a[href^="/products/"]').exists()).toBe(false)
      expect(wrapper.find('h1').text()).toBe('Charge fast, once a day')
    })
  })

  it('renders the copy a slide carries', async () => {
    const wrapper = await mountHero({ slides: SLIDES })

    const text = wrapper.text()
    expect(text).toContain('Charge fast, once a day')
    expect(text).toContain('Power banks, GaN chargers and cables that last.')
    expect(text).toContain('Charging')
    expect(text).toContain('Shop charging')
    expect(text).toContain('Buying guides')
  })

  // The server picks its device class from the user agent, the browser then
  // measures the viewport: a desktop agent in a phone-wide window (an iPad's
  // Safari asks as a Mac) drew the desk's buttons first, and the swap to the
  // phone's shortened the copy panel by 70px after load, moving everything
  // under the hero up (storefront #467). The buttons are one markup, sized
  // by the viewport in CSS: a size down and no arrow below `lg`.
  it('draws the same buttons whatever the device class, sized by the viewport', async () => {
    const buttons = async (mobile: boolean) => {
      device.mobile.value = mobile
      const wrapper = await mountHero({ slides: SLIDES })
      return wrapper.findAll('a').filter(link => ['Shop charging', 'Buying guides'].includes(link.text())).map(link => link.html())
    }

    const desk = await buttons(false)
    const phone = await buttons(true)

    expect(phone).toEqual(desk)
    expect(desk[0]).toContain('i-heroicons:arrow-right')
    expect(desk[0]).toMatch(/max-lg:hidden/)
    expect(desk[0]).toMatch(/lg:px-3/)
  })

  it('makes the first slide\'s heading the page\'s h1 and the later ones h2s', async () => {
    // `heroCarouselHeading` (shared/pageSections.ts) tells the page the
    // same thing, so it stands its own h1 down.
    const wrapper = await mountHero({ slides: SLIDES })

    expect(wrapper.findAll('h1').map(h => h.text())).toEqual(['Charge fast, once a day'])
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(['Earbuds that actually fit'])
  })

  it('sets the copy in its own panel, not over the photograph', async () => {
    const wrapper = await mountHero({ slides: SLIDES })

    const heading = wrapper.find('h1')
    const slide = heading.element.closest('[data-slot="item"]')!
    const headingColumn = column(heading)
    const imageColumn = column(wrapper.find('img'))
    // Two columns of the same slide: the photograph's box holds the
    // image and nothing else, and the panel holds the copy.
    expect(headingColumn).not.toBeNull()
    expect(imageColumn).not.toBeNull()
    expect(headingColumn).not.toBe(imageColumn)
    expect(slide.contains(imageColumn)).toBe(true)
    expect(imageColumn!.querySelector('h1')).toBeNull()
    expect(headingColumn!.querySelector('img')).toBeNull()
  })

  it('tells the visitor where they are when there is more than one slide', async () => {
    const wrapper = await mountHero({ slides: SLIDES })

    // Each slide's badge: its eyebrow, then its place in the run.
    const badges = wrapper.findAllComponents({ name: 'UBadge' })
      .map(badge => badge.findAll('span').filter(part => !part.element.children.length).map(part => part.text()))
    expect(badges).toEqual([['Charging', '·', '1 / 2'], ['2 / 2']])
    // Read aloud as words, not as a fraction: the visible counter is
    // hidden from assistive technology and this line says it instead.
    expect(wrapper.findAll('.sr-only').map(el => el.text())).toEqual([
      'Διαφάνεια 1 από 2',
      'Διαφάνεια 2 από 2',
    ])
  })

  it('offers a chip per slide, named after it, and a previous/next pair', async () => {
    const wrapper = await mountHero({ slides: SLIDES })

    const chips = wrapper.get(CHIPS).findAll('button')
    // The second slide has no eyebrow, so its chip says its place.
    expect(chips.map(chip => chip.text())).toEqual(['Charging', '2'])
    expect(chips.map(chip => chip.attributes('aria-current'))).toEqual(['true', undefined])
    expect(wrapper.find('button[aria-label="Προηγούμενη διαφάνεια"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Επόμενη διαφάνεια"]').exists()).toBe(true)
  })

  it('moves where the visitor points, and stops autorotating for good', async () => {
    media.matches = { [HOVER]: true }
    const wrapper = await mountHero({ slides: SLIDES, autoplayMs: 6000 })
    // The autoplay plugin loads after the carousel mounts.
    await vi.waitFor(() => expect(emblaOf(wrapper)?.plugins().autoplay).toBeTruthy())
    const embla = emblaOf(wrapper)!
    const scrollTo = vi.spyOn(embla, 'scrollTo')
    const scrollNext = vi.spyOn(embla, 'scrollNext')
    const stop = vi.spyOn(embla.plugins().autoplay!, 'stop')

    await wrapper.get(CHIPS).findAll('button')[1]!.trigger('click')
    await wrapper.get('button[aria-label="Επόμενη διαφάνεια"]').trigger('click')

    expect(scrollTo).toHaveBeenCalledWith(1)
    expect(scrollNext).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledTimes(2)
  })

  it('draws no controls or counter for a single slide', async () => {
    const wrapper = await mountHero({ slides: SLIDES.slice(0, 1) })

    expect(wrapper.text()).not.toContain('1 / 1')
    expect(wrapper.find(CHIPS).exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Επόμενη διαφάνεια"]').exists()).toBe(false)
  })

  it('renders an image per slide, the first one eagerly', async () => {
    const wrapper = await mountHero({ slides: SLIDES })

    const images = wrapper.findAll('img')
    expect(images.length).toBe(SLIDES.length)
    expect(images[0]!.attributes('loading')).toBe('eager')
    expect(images[0]!.attributes('fetchpriority')).toBe('high')
    expect(images[1]!.attributes('loading')).toBe('lazy')
  })

  it('still renders the flat artworks form, as the photograph alone', async () => {
    // Layouts written before `slides` existed pass bare URLs and bake
    // their wording into the artwork: no panel, one link over the
    // picture.
    const wrapper = await mountHero({
      artworks: [makeResolvedImage('media/demo/uploads/hero-charging.avif')],
      link: '/products',
    })

    expect(wrapper.findAll('img').length).toBe(1)
    expect(wrapper.find('h1, h2').exists()).toBe(false)
    expect(wrapper.find('a[href="/products"]').exists()).toBe(true)
  })

  it('renders nothing without artwork', async () => {
    // A prop-less `hero_carousel` is what the default home seed holds
    // for a brand-new store. It must be absent, not an empty band.
    const wrapper = await mountHero({})

    expect(wrapper.text().trim()).toBe('')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  /**
   * Autoplay runs only where a pointer can pause it (`hover: hover`), and
   * never under reduced motion: a hero that moves under a thumb is the
   * band most likely to make someone tap the wrong page. The embla
   * plugin leaves no mark in the DOM, so the carousel's `autoplay` prop
   * is what is asserted.
   */
  it.each<{ name: string, matches: Record<string, boolean>, autoplayMs: number, autoplay: object | false }>([
    { name: 'a pointer that can hover', matches: { [HOVER]: true }, autoplayMs: 6000, autoplay: { delay: 6000, stopOnMouseEnter: true, stopOnInteraction: true } },
    { name: 'a touch screen', matches: {}, autoplayMs: 6000, autoplay: false },
    { name: 'reduced motion', matches: { [HOVER]: true, [REDUCED_MOTION]: true }, autoplayMs: 6000, autoplay: false },
    { name: 'autoplay off', matches: { [HOVER]: true }, autoplayMs: 0, autoplay: false },
  ])('autorotates only where it can be paused: $name', async ({ matches, autoplayMs, autoplay }) => {
    media.matches = matches

    const wrapper = await mountHero({ slides: SLIDES, autoplayMs })

    expect(wrapper.findComponent({ name: 'UCarousel' }).props('autoplay')).toEqual(autoplay)
  })

  it('marks each slide\'s picture and buttons with their part nodeIds on the canvas only', async () => {
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(HeroCarousel, { slides: SLIDES })
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountHero({ slides: SLIDES })

    expect(onCanvas.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(el => el.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)))
      .toEqual(['slide1-image', 'slide1-primaryButton', 'slide1-secondaryButton', 'slide2-image', 'slide2-primaryButton'])
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('carries no part marks on the canvas for the flat artworks form', async () => {
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(HeroCarousel, { artworks: [makeResolvedImage('media/demo/uploads/hero-charging.avif')], link: '/products' })
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })

    expect(onCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('counts a primary button with a label as copy even without a link, and respects button overrides', async () => {
    const wrapper = await mountHero({
      slides: [{
        image: { image: makeResolvedImage('media/demo/uploads/hero-charging.avif') },
        primaryButton: { label: 'Shop now', to: '/products', color: 'primary', variant: 'outline', size: 'xl', icon: 'i-lucide-tag' },
      }],
    })

    const button = wrapper.findAllComponents({ name: 'UButton' }).find(btn => btn.props('label') === 'Shop now')!
    expect([button.props('color'), button.props('variant'), button.props('size'), button.props('icon'), button.props('trailingIcon')])
      .toEqual(['primary', 'outline', 'xl', 'i-lucide-tag', undefined])
  })

  it('draws an image-only editorial slide\'s picture as a link when its primary button holds only to', async () => {
    const wrapper = await mountHero({
      slides: [{
        image: { nodeId: 'slide1-image', image: makeResolvedImage('media/demo/uploads/hero-charging.avif') },
        primaryButton: { nodeId: 'slide1-primaryButton', to: '/products' },
      }],
    })

    expect(wrapper.findAll('img')).toHaveLength(1)
    expect(wrapper.find('h1, h2').exists()).toBe(false)
    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toEqual(['/products'])
  })

  it('marks a picture-only slide\'s overlay link with its image part nodeId on the canvas only', async () => {
    const slides = [{
      image: { nodeId: 'slide1-image', image: makeResolvedImage('media/demo/uploads/hero-charging.avif') },
      primaryButton: { nodeId: 'slide1-primaryButton', to: '/products' },
    }]
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(HeroCarousel, { slides })
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountHero({ slides })

    expect(onCanvas.get('a[href="/products"]').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('slide1-image')
    expect(offCanvas.get('a[href="/products"]').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBeUndefined()
  })

  it('draws the copy column and button for a slide with only a secondary button', async () => {
    const wrapper = await mountHero({
      slides: [{
        image: { nodeId: 'slide1-image', image: makeResolvedImage('media/demo/uploads/hero-charging.avif') },
        secondaryButton: { nodeId: 'slide1-secondaryButton', label: 'Buying guides', to: '/blog' },
      }],
    })

    const link = wrapper.get('a[href="/blog"]')
    expect(link.text()).toBe('Buying guides')
    expect(column(link)).not.toBeNull()
    expect(column(link)).not.toBe(column(wrapper.get('img')))
  })
})

describe('PageSectionHeroCarousel images', () => {
  const DESK = 'media/demo/uploads/desk.avif'
  const PHONE = 'media/demo/uploads/phone.avif'

  beforeEach(() => {
    setTenant()
    device.mobile.value = false
  })

  it('describes a slide by its image, else its heading, and a decorative one by nothing', async () => {
    const wrapper = await mountHero({
      slides: [
        { image: { image: makeResolvedImage(DESK, 'Ένας φορτιστής') }, heading: 'Γρήγορη φόρτιση' },
        { image: { image: makeResolvedImage(DESK) }, heading: 'Ακουστικά' },
        { image: { image: makeResolvedImage(DESK, 'Ένας φορτιστής'), decorative: true }, heading: 'Διακοσμητικό' },
      ],
    })

    expect(wrapper.findAll('img').map(img => img.attributes('alt'))).toEqual(['Ένας φορτιστής', 'Ακουστικά', ''])
  })

  it('keeps the copy of a slide whose image is gone, with no picture and no placeholder', async () => {
    const wrapper = await mountHero({ slides: [{ image: { image: { status: 'missing' } }, heading: 'Γρήγορη φόρτιση', primaryButton: { label: 'Αγορά', to: '/products' } }] })

    expect(wrapper.get('h1').text()).toBe('Γρήγορη φόρτιση')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('a[href="/products"]').text()).toContain('Αγορά')
    // The copy has the whole card: the two-column grid is for copy beside a photograph.
    expect(wrapper.get('[data-slot="item"] > div').classes()).not.toContain('lg:grid-cols-[5fr_7fr]')
  })

  it('leaves out a slide with neither an image nor copy, and the band with it when none is left', async () => {
    const mixed = await mountHero({ slides: [{ image: { image: { status: 'failed' } } }, { image: { image: makeResolvedImage(DESK) }, heading: 'Ακουστικά' }] })
    const none = await mountHero({ slides: [{ image: { image: { status: 'missing' } } }] })

    expect(mixed.findAll('[data-slot="item"]')).toHaveLength(1)
    expect(mixed.findAll('img')).toHaveLength(1)
    expect(mixed.findAll('h1, h2').map(heading => heading.text())).toEqual(['Ακουστικά'])
    expect(none.text().trim()).toBe('')
    expect(none.find('img').exists()).toBe(false)
  })

  it('describes a slide by the image drawn on a phone, not the desk one', async () => {
    device.mobile.value = true
    const wrapper = await mountHero({ slides: [{ image: { image: makeResolvedImage(DESK, 'Στο γραφείο'), mobileImage: makeResolvedImage(PHONE, 'Στο κινητό') }, heading: 'Φόρτιση' }] })

    expect(wrapper.get('img').attributes('alt')).toBe('Στο κινητό')
  })

  it('draws the phone image of a slide on a phone, else the desk one', async () => {
    const slides = [{ image: { image: makeResolvedImage(DESK), mobileImage: makeResolvedImage(PHONE) } }]

    const desk = await mountHero({ slides })
    device.mobile.value = true
    const phone = await mountHero({ slides })

    expect(desk.get('img').attributes('src')).toContain('desk.avif')
    expect(phone.get('img').attributes('src')).toContain('phone.avif')
  })

  it('carries the description of a flat artwork, and names one without by the store', async () => {
    const wrapper = await mountHero({ artworks: [makeResolvedImage(DESK, 'Ένας φορτιστής'), makeResolvedImage(DESK)] })

    expect(wrapper.findAll('img')[0]!.attributes('alt')).toBe('Ένας φορτιστής')
    expect(wrapper.findAll('img')[1]!.attributes('alt')).not.toBe('')
    expect(wrapper.findAll('img')[1]!.attributes('alt')).not.toBe('Ένας φορτιστής')
  })

  it('draws the phone image of a flat artwork at the same position on a phone', async () => {
    device.mobile.value = true
    const wrapper = await mountHero({ artworks: [makeResolvedImage(DESK), makeResolvedImage(DESK)], mobileArtworks: [makeResolvedImage(PHONE)] })

    expect(wrapper.findAll('img').map(img => img.attributes('src')?.includes('phone.avif'))).toEqual([true, false])
  })

  it('leaves a gone artwork out of the flat list and links only those it draws', async () => {
    const wrapper = await mountHero({ artworks: [makeResolvedImage(DESK), { status: 'missing' }], link: '/products' })

    expect(wrapper.findAll('[data-slot="item"]')).toHaveLength(1)
    expect(wrapper.findAll('img')).toHaveLength(1)
    expect(wrapper.findAll('a[href="/products"]')).toHaveLength(1)
  })

  it('pairs the flat lists by position before leaving any out, so a phone keeps its own image of a gone desk one', async () => {
    device.mobile.value = true
    const wrapper = await mountHero({ artworks: [{ status: 'missing' }, makeResolvedImage(DESK)], mobileArtworks: [makeResolvedImage(PHONE), makeResolvedImage(PHONE)] })

    expect(wrapper.findAll('img').map(img => img.attributes('src')?.includes('phone.avif'))).toEqual([true, true])
  })

  it('draws nothing when every flat artwork is gone', async () => {
    const wrapper = await mountHero({ artworks: [{ status: 'missing' }, { status: 'failed' }], link: '/products' })

    expect(wrapper.text().trim()).toBe('')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
