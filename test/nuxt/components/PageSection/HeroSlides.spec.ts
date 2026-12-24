import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import HeroSlides from '~/components/PageSection/HeroSlides.vue'
import HeroCarousel from '~/components/PageSection/HeroCarousel.vue'
import PictureCarousel from '~/components/variants/webside/PictureCarousel.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const PICTURE = { image: { image: makeResolvedImage('media/demo/uploads/a.jpg') }, primaryButton: { to: '/products' } }
const WORDS = { ...PICTURE, heading: 'Γρήγορη φόρτιση', primaryButton: { label: 'Αγορά', to: '/products' } }

const drawnBy = async (schemaName: string, slides: HeroSlide[]) => {
  setTenant({ schemaName })
  const wrapper = await mountSuspended(HeroSlides, { route: false, props: { slides } })
  await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true), { timeout: 4000 })
  return { card: wrapper.findComponent(HeroCarousel).exists(), pictures: wrapper.findComponent(PictureCarousel).exists() }
}

/** `hero_carousel`: the shared card for slides with words, the design's own carousel for pictures alone. */
describe('PageSection/HeroSlides', () => {
  beforeEach(() => {
    setTenant()
  })

  it.each([
    ['webside', 'pictures alone', [PICTURE, PICTURE], { card: false, pictures: true }],
    ['webside', 'a slide with words among them', [PICTURE, WORDS], { card: true, pictures: false }],
    ['webside', 'a slide with a product', [{ ...PICTURE, product: { status: 'missing' } }], { card: true, pictures: false }],
    ['default', 'pictures alone', [PICTURE], { card: true, pictures: false }],
  ] as [string, string, HeroSlide[], { card: boolean, pictures: boolean }][])('in %s, draws %s', async (schemaName, _name, slides, drawn) => {
    expect(await drawnBy(schemaName, slides)).toEqual(drawn)
  })

  it.each([[undefined], [[]]])('draws nothing without a slide (%j)', async (slides) => {
    const wrapper = await mountSuspended(HeroSlides, { route: false, props: { slides } })

    expect(wrapper.element.nodeType).toBe(Node.COMMENT_NODE)
  })
})
