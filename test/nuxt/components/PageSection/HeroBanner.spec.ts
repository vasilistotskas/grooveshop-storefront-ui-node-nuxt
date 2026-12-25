import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'
import HeroBanner from '~/components/PageSection/HeroBanner.vue'

const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const mountBanner = (props: Record<string, unknown>) => mountSuspended(HeroBanner, { route: false, props })
const ART = 'media/demo/uploads/hero.jpg'
const PHONE = 'media/demo/uploads/phone.jpg'

describe('PageSection/HeroBanner image', () => {
  beforeEach(() => {
    setTenant()
    device.mobile.value = false
  })

  it('draws the phone image on a phone and the desk one elsewhere', async () => {
    const props = { heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART, 'Desk'), mobileImage: makeResolvedImage(PHONE) } }

    const desk = await mountBanner(props)
    device.mobile.value = true
    const phone = await mountBanner(props)

    expect(desk.get('img').attributes('src')).toContain('hero.jpg')
    expect(phone.get('img').attributes('src')).toContain('phone.jpg')
    // The phone image has no description of its own here: the desk one's is used.
    expect(phone.get('img').attributes('alt')).toBe('Desk')
  })

  it('draws the phone image alone on a phone when the desk image is gone, and the typographic band on a desk', async () => {
    const props = { heading: 'Καλώς ήρθατε', image: { image: { status: 'missing' }, mobileImage: makeResolvedImage(PHONE, 'Στο κινητό') } }

    device.mobile.value = true
    const phone = await mountBanner(props)
    device.mobile.value = false
    const desk = await mountBanner(props)

    expect(phone.get('img').attributes('src')).toContain('phone.jpg')
    expect(phone.get('img').attributes('alt')).toBe('Στο κινητό')
    expect(desk.find('img').exists()).toBe(false)
  })

  it('draws the desk image on a phone when the phone image is gone', async () => {
    device.mobile.value = true
    const wrapper = await mountBanner({ heading: 'H', image: { image: makeResolvedImage(ART), mobileImage: { status: 'missing' } } })

    expect(wrapper.get('img').attributes('src')).toContain('hero.jpg')
  })

  it('draws the image with its own description', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART, 'Η βιτρίνα') } })

    expect(wrapper.get('img').attributes('alt')).toBe('Η βιτρίνα')
  })

  it('names the image by the heading when it has no description', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART) } })

    expect(wrapper.get('img').attributes('alt')).toBe('Καλώς ήρθατε')
  })

  it('gives a decorative image an empty description, whatever the asset says', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART, 'Η βιτρίνα'), decorative: true } })

    expect(wrapper.get('img').attributes('alt')).toBe('')
  })

  it.each([{ status: 'missing' }, { status: 'failed' }])('draws the typographic band when the image is $status', async (image) => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image } })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('h1').text()).toBe('Καλώς ήρθατε')
  })

  // The class is the contract: the decorative overlay covers the photograph,
  // so without `pointer-events-none` a click on the builder canvas lands on
  // the overlay and picks the section instead of the picture part.
  it('keeps the decorative overlay out of pointer events so a canvas click picks the picture part', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART) } })

    expect(wrapper.get('[aria-hidden="true"]').classes()).toContain('pointer-events-none')
  })

  // The classes are the contract: `<UContainer>` sits in normal flow over the
  // absolutely placed photograph, so without `pointer-events-none` a click on
  // the picture inside the container's width lands on the wrapper and picks
  // the section instead of the image part; `*:pointer-events-auto` keeps the
  // heading selectable and the buttons clickable.
  it('lets clicks outside the copy reach the picture part on the canvas while keeping copy and buttons interactive', async () => {
    const props = {
      heading: 'Καλώς ήρθατε',
      image: { nodeId: 'banner-image', image: makeResolvedImage(ART) },
      primaryButton: { nodeId: 'banner-primary', label: 'Αγορά', to: '/products' },
      secondaryButton: { nodeId: 'banner-secondary', label: 'Περισσότερα', to: '/about' },
    }
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(HeroBanner, props)
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountBanner(props)

    const copyWrapper = onCanvas.get('h1').element.parentElement!
    expect(copyWrapper.classList.contains('pointer-events-none')).toBe(true)
    expect(copyWrapper.classList.contains('*:pointer-events-auto')).toBe(true)
    expect(copyWrapper.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)).toBeNull()
    expect(onCanvas.get('img').element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('banner-image')
    expect(onCanvas.findAll('a').map(link => link.element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)))
      .toEqual(['banner-primary', 'banner-secondary'])
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })
})

describe('PageSection/HeroBanner buttons', () => {
  beforeEach(() => {
    setTenant()
    device.mobile.value = false
  })

  it('draws both buttons from their parts and skips one missing label or link', async () => {
    const both = await mountBanner({
      heading: 'Καλώς ήρθατε',
      primaryButton: { label: 'Αγορά', to: '/products' },
      secondaryButton: { label: 'Περισσότερα', to: '/about' },
    })
    const incomplete = await mountBanner({
      heading: 'Καλώς ήρθατε',
      primaryButton: { label: 'Χωρίς σύνδεσμο' },
      secondaryButton: { to: '/about' },
    })

    expect(both.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([
      ['Αγορά', '/products'],
      ['Περισσότερα', '/about'],
    ])
    expect(incomplete.findAll('a')).toEqual([])
  })

  it('keeps the inverted outline look on the secondary button over an image only when the merchant left its look alone', async () => {
    const defaultLook = await mountBanner({
      heading: 'Καλώς ήρθατε',
      image: { image: makeResolvedImage(ART) },
      secondaryButton: { label: 'Περισσότερα', to: '/about' },
    })
    const customLook = await mountBanner({
      heading: 'Καλώς ήρθατε',
      image: { image: makeResolvedImage(ART) },
      secondaryButton: { label: 'Περισσότερα', to: '/about', color: 'primary', variant: 'solid' },
    })

    expect(defaultLook.get('a').classes()).toContain('text-white')
    expect(customLook.get('a').classes()).not.toContain('text-white')
  })
})

describe('PageSection/HeroBanner text colours', () => {
  beforeEach(() => {
    setTenant()
    device.mobile.value = false
  })

  // The scheme class is the contract: `dark` switches every token inside the
  // band (`colorSchemeClass`), so its ground and its copy move together.
  it('draws a dark band with no image in the dark colour scheme, its copy on the scheme\'s tokens', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', subheading: 'Υπότιτλος', theme: 'dark' })

    expect(wrapper.get('section').classes()).toEqual(expect.arrayContaining(['dark', 'text-default', 'bg-(--ds-theme-ground,var(--ui-bg-muted))']))
    expect(wrapper.get('h1').classes()).toContain('text-highlighted')
    expect(wrapper.get('h1').classes()).not.toContain('text-white')
    expect(wrapper.get('h1 + p').classes()).toContain('text-muted')
  })

  it('draws white copy over a photograph set to dark, without forcing a scheme', async () => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', image: { image: makeResolvedImage(ART) }, theme: 'dark' })

    expect(wrapper.get('section').classes()).not.toContain('dark')
    expect(wrapper.get('h1').classes()).toContain('text-white')
  })

  it.each(['light', 'auto'] as const)('leaves a %s band with no image in the page\'s colours', async (theme) => {
    const wrapper = await mountBanner({ heading: 'Καλώς ήρθατε', theme })

    expect(wrapper.get('section').classes()).not.toContain('dark')
    expect(wrapper.get('h1').classes()).toContain('text-highlighted')
  })
})
