import { nextTick } from 'vue'
import { describe, it, expect, vi, beforeEach, onTestFinished } from 'vitest'
import { el as uiLocale } from '@nuxt/ui/locale'
import type { Window as HappyDOMWindow } from 'happy-dom'
import { mountSuspended, mockComponent, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ProductImages from '~/components/Product/Images.vue'
import WebsideProductImages from '~/components/variants/webside/Product/Images.vue'
import { makeProduct } from '~~/test/fixtures/product'
import { trees } from '~~/test/helpers/trees'
import { inlineT } from '~~/test/helpers/inlineCopy'
import { wholesalePricing } from '~~/test/helpers/wholesale'

/**
 * The gallery's corner badge: sold out, else the percentage of an
 * announced reduction. A markdown or a promotion with no prior price
 * announces nothing.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice))
mockComponent('UTooltip', { template: '<div><slot /></div>' })

// happy-dom cannot measure slides, so Embla finds no snap points and Nuxt
// UI's carousel draws no dots. A case that reads them sets `engine.create`,
// which then stands in for Embla under every real `UCarousel`, one each.
const { engine } = vi.hoisted(() => ({ engine: { create: undefined as (() => object) | undefined } }))
vi.mock('embla-carousel-vue', async (importOriginal) => {
  const { shallowRef } = await import('vue')
  // Nuxt UI's dependency, not ours: its types do not resolve from here.
  const { default: useEmblaCarousel } = await importOriginal<{ default: (...args: unknown[]) => unknown }>()
  return {
    default: (...args: unknown[]) =>
      engine.create ? [shallowRef(), shallowRef(engine.create())] : useEmblaCarousel(...args),
  }
})

/** What `UCarousel` calls on Embla, over `count` slides one snap each. */
function fakeEmbla(count: number) {
  let current = 0
  const listeners = new Map<string, Array<(api: unknown) => void>>()
  const api = {
    emit: (event: string) => listeners.get(event)?.forEach(listener => listener(api)),
    on: (event: string, listener: (api: unknown) => void) => listeners.set(event, [...listeners.get(event) ?? [], listener]),
    off: () => {},
    reInit: () => {},
    plugins: () => ({}),
    scrollSnapList: () => Array.from({ length: count }, (_, index) => index / count),
    selectedScrollSnap: () => current,
    canScrollPrev: () => current > 0,
    canScrollNext: () => current < count - 1,
    scrollTo: vi.fn((index: number, _jump?: boolean) => {
      current = index
      api.emit('select')
    }),
  }
  return api
}

const badgeOf = async (overrides: Parameters<typeof makeProduct>[0]) => {
  const wrapper = await mountSuspended(ProductImages, {
    props: { product: { ...makeProduct({ id: 5, ...overrides }), priceDropAlertsEnabled: false }, productName: 'Προϊόν 5' },
    global: { stubs: { ImgWithFallback: true } },
    route: false,
  })
  await flushPromises()
  const badge = wrapper.findComponent({ name: 'UBadge' })
  return badge.exists() ? badge.text() : undefined
}

describe('Product/Images', () => {
  beforeEach(() => {
    clearNuxtData()
    api.routes({ '/api/products/5/images': [] })
  })

  it('badges the percentage Django computed from the prior price', async () => {
    expect(await badgeOf({ priorPrice: 80, announcedDiscountPercent: 22 })).toBe('−22%')
  })

  it('badges no reduction beside a wholesale price', async () => {
    b2bPrice.mockImplementation(id => (id === 5 ? { finalPrice: '58' } : undefined))

    const badge = await badgeOf({ priorPrice: 80, announcedDiscountPercent: 22 })
    b2bPrice.mockReset()

    expect(badge).toBeUndefined()
  })

  it('badges sold out ahead of an announced reduction', async () => {
    expect(await badgeOf({ stock: 0, priorPrice: 80, announcedDiscountPercent: 22 })).toBe('Εξαντλήθηκε')
  })

  it('badges nothing for a markdown or a promotion that has no prior price', async () => {
    expect(await badgeOf({ offerKind: 'MARKDOWN' })).toBeUndefined()
    expect(await badgeOf({ offerKind: 'PROMOTION' })).toBeUndefined()
  })
})

/**
 * The gallery asks for the product's images the way the product page does
 * (`useProductImages`: one key, so it joins the page's request), in the
 * page's language, and draws what comes back.
 */
describe.each(trees(ProductImages, WebsideProductImages))('$tree Product/Images request', ({ C }) => {
  beforeEach(() => {
    clearNuxtData()
  })

  it('asks for the product\'s images once, in the page language, and draws them', async () => {
    api.routes({
      '/api/products/5/images': [{ id: 1, isMain: true, mainImagePath: 'media/uploads/products/a.png' }, { id: 2, isMain: false, mainImagePath: 'media/uploads/products/b.png' }],
    })

    const wrapper = await mountSuspended(C, {
      props: { product: { ...makeProduct({ id: 5 }), priceDropAlertsEnabled: false }, productName: 'Προϊόν 5' },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })
    await flushPromises()

    expect(api.callsTo('/api/products/5/images').map(call => call.options.query)).toEqual([{ languageCode: 'el' }])
    expect(wrapper.findAllComponents({ name: 'ImgWithFallback' }).length).toBeGreaterThanOrEqual(2)
  })
})

/**
 * Each photograph's alt text: the store's own where it wrote one (Django's
 * `altText`: the alt text, else the title), else the product's name and
 * the photograph's place in the gallery, never a generic "Product image"
 * (the store's request, 2026-11-03).
 */
describe.each(trees(ProductImages, WebsideProductImages))('$tree Product/Images alt text', ({ C }) => {
  beforeEach(() => {
    clearNuxtData()
    api.routes({
      '/api/products/5/images': [
        { id: 1, isMain: true, altText: 'Μαύρο power bank κουμπωμένο σε κινητό', mainImagePath: 'media/uploads/products/a.png' },
        { id: 2, isMain: false, altText: '', mainImagePath: 'media/uploads/products/b.png' },
      ],
    })
  })

  it('uses the store\'s alt text, else names the product and the photograph\'s number', async () => {
    const wrapper = await mountSuspended(C, {
      props: { product: { ...makeProduct({ id: 5 }), priceDropAlertsEnabled: false }, productName: 'Mini Power Bank' },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })
    await flushPromises()

    const alts = new Set(wrapper.findAllComponents({ name: 'ImgWithFallback' }).map(img => img.attributes('alt')))
    expect(alts).toEqual(new Set([
      'Μαύρο power bank κουμπωμένο σε κινητό',
      useNuxtApp().$i18n.t('product_image.alt', { name: 'Mini Power Bank', number: 2 }),
    ]))
  })
})

/**
 * The default gallery's position on a phone: plain marks, not buttons. Nuxt
 * UI's carousel dots are 12px buttons, which no finger can hit
 * (`product-page-targets.spec.ts` allows them only sized up). The marks are hidden from
 * assistive technology, which reads the position as words in each
 * photograph; swiping, the thumbnails and the zoom viewer move between them.
 */
describe('Product/Images position', () => {
  beforeEach(() => {
    clearNuxtData()
    api.routes({
      '/api/products/5/images': [1, 2, 3].map(id => ({ id, isMain: id === 1, mainImagePath: `media/uploads/products/${id}.png` })),
    })
  })

  it('marks the photograph shown without buttons, and says it as words', async () => {
    const wrapper = await mountSuspended(ProductImages, {
      props: { product: { ...makeProduct({ id: 5 }), priceDropAlertsEnabled: false }, productName: 'Προϊόν 5' },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })
    await flushPromises()

    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    const marks = wrapper.get('[data-slot="position"]')
    expect(marks.attributes('aria-hidden')).toBe('true')
    expect(marks.findAll('button, [tabindex]')).toHaveLength(0)
    expect(marks.findAll('span').map(mark => mark.attributes('data-current'))).toEqual(['true', undefined, undefined])
    const t = inlineT('app/components/Product/Images.vue')
    expect(wrapper.findAll('.sr-only').map(words => words.text())).toEqual(
      [1, 2, 3].map(current => t('position', { current, total: 3 })),
    )
  })
})

/**
 * The zoom viewer shows the gallery's own photograph (`v-model:index`): it
 * opens on the one the gallery shows, and a shopper who moves to another
 * in it and closes it finds the gallery on that one, not the earlier.
 * Embla cannot measure slides in happy-dom, so the carousels are plain
 * lists here: what is held is the index the two share, which the carousels
 * follow in a browser.
 */
const PLAIN_CAROUSEL = { props: ['items'], template: '<div><template v-for="(item, index) in items" :key="index"><slot :item="item" :index="index" /></template></div>' }

describe.each(trees(ProductImages, WebsideProductImages))('$tree Product/Images zoom viewer', ({ tree, C }) => {
  const VIEWER = {
    default: { path: 'app/components/Product/ImageModal.vue', open: 'zoom', show: 'show_image', close: 'close' },
    webside: { path: 'app/components/variants/webside/Product/ImageModal.vue', open: 'viewFullscreen', show: 'viewImage', close: 'close' },
  }[tree]
  const GALLERY = { default: 'app/components/Product/Images.vue', webside: 'app/components/variants/webside/Product/Images.vue' }[tree]

  beforeEach(() => {
    clearNuxtData()
    api.routes({
      '/api/products/5/images': [1, 2, 3].map(id => ({ id, isMain: id === 1, mainImagePath: `media/uploads/products/${id}.png` })),
    })
  })

  it('leaves the gallery on the photograph the viewer was closed on', async () => {
    const wrapper = await mountSuspended(C, {
      props: { product: { ...makeProduct({ id: 5 }), priceDropAlertsEnabled: false }, productName: 'Προϊόν 5' },
      global: { stubs: { ImgWithFallback: true, UCarousel: PLAIN_CAROUSEL } },
      route: false,
      attachTo: document.body,
    })
    await flushPromises()
    const galleryT = inlineT(GALLERY)
    const viewerT = inlineT(VIEWER.path)
    const shown = () => wrapper.findAll('button')
      .filter(button => /\d/.test(button.attributes('aria-label') ?? ''))
      .map(button => (button.attributes('aria-current') ?? button.attributes('aria-pressed')) === 'true')

    const opener = wrapper.findAll('button').find(button => button.attributes('aria-label') === galleryT(VIEWER.open) || button.text().includes(galleryT(VIEWER.open)))
    await opener!.trigger('click')
    const thumb = await vi.waitFor(() => {
      const found = document.body.querySelector<HTMLButtonElement>(`[role="dialog"] [aria-label="${viewerT(VIEWER.show, { number: 3 })}"]`)
      if (!found) throw new Error('the viewer has not opened')
      return found
    })
    thumb.click()
    await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')!.textContent).toMatch(/3 ?\/ ?3/))
    document.body.querySelector<HTMLButtonElement>(`[role="dialog"] [aria-label="${viewerT(VIEWER.close)}"]`)!.click()
    await flushPromises()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(shown()).toEqual([false, false, true])
  })
})

/**
 * Below `sm`, webside's product gallery drops the separate thumbnail strip
 * and turns the main image into a swipeable carousel with accessible
 * position dots so the title and price move up on a phone. From `sm` up,
 * the thumbnail strip stays and no dots are rendered.
 */
describe('webside Product/Images phone gallery', () => {
  const galleryT = inlineT('app/components/variants/webside/Product/Images.vue')

  async function atViewportWidth(width: number, run: () => Promise<void>) {
    const { happyDOM } = window as unknown as HappyDOMWindow
    const before = window.innerWidth
    const height = window.innerHeight
    happyDOM.setViewport({ width, height })
    try {
      await run()
    }
    finally {
      happyDOM.setViewport({ width: before, height })
    }
  }

  /** A long gallery: more dots than one row of a 393px screen holds. */
  const COUNT = 15

  beforeEach(() => {
    clearNuxtData()
    api.routes({
      '/api/products/5/images': Array.from({ length: COUNT }, (_, i) => ({ id: i + 1, isMain: i === 0, mainImagePath: `media/uploads/products/${i + 1}.png` })),
    })
  })

  async function mountPhoneGallery() {
    engine.create = () => fakeEmbla(COUNT)
    onTestFinished(() => {
      engine.create = undefined
    })
    const wrapper = await mountSuspended(WebsideProductImages, {
      props: { product: makeProduct({ id: 5 }), productName: 'Προϊόν 5' },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
      attachTo: document.body,
    })
    await flushPromises()
    const gallery = wrapper.findComponent({ name: 'UCarousel' })
    const embla = (gallery.vm as unknown as { emblaApi: ReturnType<typeof fakeEmbla> }).emblaApi
    // Embla announces itself after mounting; the carousel reads its snaps then.
    embla.emit('init')
    await nextTick()
    const tabs = () => wrapper.get('[role="tablist"]').findAll('[role="tab"]')
    const selected = () => tabs().flatMap((tab, i) => tab.attributes('aria-selected') === 'true' ? [i + 1] : [])
    return { wrapper, embla, tabs, selected }
  }

  it('draws no thumbnail strip, and a labelled tab per photograph that moves to it', async () => {
    await atViewportWidth(393, async () => {
      const { wrapper, embla, tabs, selected } = await mountPhoneGallery()

      expect(wrapper.findAll('button[aria-pressed]')).toHaveLength(0)
      expect(wrapper.get('[role="tablist"]').attributes('aria-label')).toBe(uiLocale.messages.carousel.dots)
      expect(tabs().map(tab => tab.attributes('aria-label'))).toEqual(
        Array.from({ length: COUNT }, (_, i) => uiLocale.messages.carousel.goto.replace('{slide}', String(i + 1))),
      )
      expect(selected()).toEqual([1])

      await tabs()[11]!.trigger('click')
      expect(embla.scrollTo.mock.calls).toEqual([[11]])
      expect(selected()).toEqual([12])
      wrapper.unmount()
    })
  })

  it('jumps to the photograph the zoom viewer was left on', async () => {
    const viewerT = inlineT('app/components/variants/webside/Product/ImageModal.vue')
    await atViewportWidth(393, async () => {
      const { wrapper, embla, selected } = await mountPhoneGallery()

      const slide = wrapper.findAll('button').find(button => button.text().includes(galleryT('viewFullscreen')))!
      await slide.trigger('click')
      const thumb = await vi.waitFor(() => {
        const found = document.body.querySelector<HTMLButtonElement>(`[role="dialog"] [aria-label="${viewerT('viewImage', { number: 3 })}"]`)
        if (!found) throw new Error('the viewer has not opened')
        return found
      })
      thumb.click()
      await flushPromises()

      expect(embla.scrollTo).toHaveBeenLastCalledWith(2, true)
      expect(selected()).toEqual([3])
      wrapper.unmount()
    })
  })

  it('keeps the thumbnail strip and renders no dots from sm up', async () => {
    await atViewportWidth(640, async () => {
      const wrapper = await mountSuspended(WebsideProductImages, {
        props: { product: makeProduct({ id: 5 }), productName: 'Προϊόν 5' },
        global: { stubs: { ImgWithFallback: true, UCarousel: PLAIN_CAROUSEL } },
        route: false,
      })
      await flushPromises()

      expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
      expect(wrapper.findAll('button[aria-pressed]')).toHaveLength(COUNT)
      wrapper.unmount()
    })
  })
})
