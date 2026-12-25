import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
// Loaded before a test mounts a page (`BlogTemplates.spec.ts`).
import '~/components/Storefront/SavedPage.vue'
import '~/components/ErrorScreen.vue'
import '~/components/Storefront/GiftCards.vue'
import '~/components/Storefront/Info.vue'
import '~/components/Storefront/Legal.vue'
import '~/components/Storefront/LoyaltyProgram.vue'
import '~/components/Storefront/MessagePage.vue'
import '~/components/Storefront/Offers.vue'
import '~/components/variants/webside/ErrorScreen.vue'
import '~/components/variants/webside/Storefront/GiftCards.vue'
import '~/components/variants/webside/Storefront/Info.vue'
import '~/components/variants/webside/Storefront/Legal.vue'
import '~/components/variants/webside/Storefront/LoyaltyProgram.vue'
import '~/components/variants/webside/Storefront/Offers.vue'
import type { PageKey } from '~/utils/variantRegistry'
import { resolvePage } from '~/utils/variantRegistry'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makeLoyaltySettings, makeTier } from '~~/test/fixtures/loyalty'
import { makePayWay } from '~~/test/fixtures/payWay'
import { makePromotion } from '~~/test/fixtures/promotion'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { failWith } from '~~/test/helpers/api'
import { plainMarkup } from '~~/test/helpers/plainMarkup'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The offers, the gift cards, the loyalty programme, the texts of the store (its
 * legal ones too), the messages and the 404 as a store saved them: whatever that
 * is, the working part is there once, whole and in its place.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { route, surface } = vi.hoisted(() => ({
  route: { name: '', path: '/', params: {} as Record<string, string> },
  surface: vi.fn<() => BuilderSurface | null>(() => null),
}))
mockNuxtImport('useRoute', () => () => ({ ...route, query: {}, fullPath: route.path, hash: '', matched: [], meta: {} }))
mockNuxtImport('useBuilderSurface', () => surface)
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const TOKEN = 'a'.repeat(64)
const UPDATED = '2026-03-05T08:00:00Z'
const TERMS = makeContentPage({ slug: 'terms', translations: { el: { title: 'Όροι χρήσης', body: '<h2>Άρθρο 1</h2><p>Το κείμενο των όρων.</p>' } }, contentHashes: { el: 'a'.repeat(64) }, updatedAt: UPDATED })
const SHIPPING = makeContentPage({ slug: 'shipping', translations: { el: { title: 'Αποστολές', body: '<p>Το κείμενο των αποστολών.</p>' } } })

interface Case {
  /** The page type and its working part. */
  page: AnchoredPageType
  anchor: string
  body: PageKey
  props?: Record<string, unknown>
  /** Its route. */
  name?: string
  params?: Record<string, string>
  /** What its working part always holds, one of each, in this order. */
  holds: readonly string[]
  /** Its h1, or the h1 of each design. */
  h1: string | Record<string, string>
}

const CASES: Record<string, Case> = {
  'the offers': { page: 'offers', anchor: 'offers_listing', body: 'offers', holds: ['Δώρο με 80€'], h1: 'Προσφορές' },
  'the gift cards': { page: 'gift-cards', anchor: 'gift_card_purchase', body: 'gift-cards', holds: [], h1: 'Δωροκάρτες' },
  'the loyalty programme': { page: 'loyalty-program', anchor: 'loyalty_programme', body: 'loyalty-program', holds: [], h1: { default: 'Κάθε ευρώ σου κερδίζει πόντους.', webside: 'Πρόγραμμα Επιβράβευσης' } },
  'a legal text': { page: 'content-page', anchor: 'content_text', body: 'legal', props: { route: 'terms-of-use' }, holds: ['5 Μαρτίου 2026', 'Το κείμενο των όρων.'], h1: 'Όροι χρήσης' },
  'a text of the store': { page: 'content-page', anchor: 'content_text', body: 'info', props: { slug: 'shipping' }, name: 'info-slug___el', params: { slug: 'shipping' }, holds: ['Το κείμενο των αποστολών.'], h1: 'Αποστολές' },
  'the newsletter\'s message': { page: 'message', anchor: 'message_result', body: 'message-page', props: { message: 'newsletter-confirm' }, name: 'newsletter-confirm-token___el', params: { token: TOKEN }, holds: [], h1: '' },
  'the alert\'s message': { page: 'message', anchor: 'message_result', body: 'message-page', props: { message: 'product-alert-confirm' }, name: 'alerts-confirm-token___el', params: { token: TOKEN }, holds: [], h1: '' },
  'the message that stops the mail': { page: 'message', anchor: 'message_result', body: 'message-page', props: { message: 'email-unsubscribe' }, name: 'email-unsubscribe-token___el', params: { token: TOKEN }, holds: [], h1: '' },
  'the message of a paid gift card': { page: 'message', anchor: 'message_result', body: 'message-page', props: { message: 'gift-cards-success' }, name: 'gift-cards-success___el', holds: [], h1: '' },
  'the 404': { page: 'not-found', anchor: 'not_found', body: 'error', props: { error: { status: 404, message: '' }, bare: true }, holds: [], h1: { default: 'Δεν βρήκαμε αυτή τη σελίδα.', webside: '404' } },
}

const STORE_TEXT = 'Ενότητα του καταστήματος'
const text = makeBuilderSection({ id: 'text', componentType: 'rich_text', props: { content: `<p>${STORE_TEXT}</p>` } })
const hero = makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'Τίτλος του καταστήματος' } })
const FOREIGN = ['product_main', 'content_text', 'gift_card_purchase', 'contact_form', 'not_found'].map(type => makeBuilderSection({ id: type, componentType: type }))

type Saved = BuilderSection[] | null | 'failed'

describe.each(['test', 'webside', 'ekfyseosfyteias'])('in the design of %s', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    setTenant({ schemaName })
    setTenantFeatures({})
    surface.mockReturnValue(null)
  })

  async function draw({ page, body, props = {}, name = `${page}___el`, params = {} }: Case, sections: Saved) {
    Object.assign(route, { name, path: '/', params })
    api.routes({
      [`/api/builder/pages/${page}`]: sections === 'failed' ? failWith(503) : { page: sections && { sections } },
      '/api/promotions': [makePromotion({ id: 1, name: 'Δώρο με 80€', trigger: 'AUTOMATIC', code: null })],
      '/api/content-pages/terms': { page: TERMS },
      '/api/content-pages/privacy': { page: makeContentPage({ slug: 'privacy', contentHashes: { el: 'b'.repeat(64) } }) },
      '/api/content-pages/shipping': { page: SHIPPING },
      '/api/settings/public': { settings: {}, values: makePublicValues() },
      '/api/pay-way': { count: 1, results: [makePayWay({ id: 1, providerCode: 'viva_wallet', settlement: 'online' })] },
      '/api/loyalty/settings': makeLoyaltySettings(),
      '/api/loyalty/tiers': [makeTier()],
      '/api/*': { count: 0, results: [] },
    })
    const Page = defineComponent({ setup: () => () => h(resolvePage(body, schemaName), props) })
    const wrapper = await mountSuspended(Page, { route: false })
    await flushPromises()
    return wrapper
  }
  type Drawn = Awaited<ReturnType<typeof draw>>
  const h1s = (wrapper: Drawn) => wrapper.findAll('h1').map(h1 => h1.text())
  /** How many times the page says `words`. */
  const said = (wrapper: Drawn, words: string) => wrapper.text().split(words).length - 1
  /** The working part's own h1 and the store's text, from top to bottom. */
  const order = (wrapper: Drawn) => wrapper.findAll('h1, p').flatMap(node => node.element.tagName === 'H1' ? ['main'] : node.text() === STORE_TEXT ? ['text'] : [])

  describe.each(Object.keys(CASES))('%s', (what) => {
    const spec = CASES[what]!
    const anchor = (id = 'anchor') => makeBuilderSection({ id, componentType: spec.anchor })
    const own = (wrapper: Drawn) => {
      const wanted = typeof spec.h1 === 'string' ? spec.h1 : spec.h1[schemaName === 'webside' ? 'webside' : 'default']!
      expect(h1s(wrapper)).toEqual([wanted === '' ? expect.stringMatching(/\S/) : wanted])
    }
    const missing = ['content-page', 'message', 'not-found'].includes(spec.page) ? ['main', 'text'] : ['text', 'main']

    it.each([
      ['never saved', null, ['main']],
      ['that cannot be read', 'failed', ['main']],
      ['saved with no section', [], ['main']],
      ['saved without its working part', [text], missing],
      ['with a section above its working part', [text, anchor()], spec.page === 'message' ? ['main', 'text'] : ['text', 'main']],
      ['with a section below its working part', [anchor(), text], ['main', 'text']],
      ['with its working part twice', [anchor(), text, anchor('again')], ['main', 'text']],
      ['with the working parts of other pages', [...FOREIGN.filter(({ componentType }) => componentType !== spec.anchor), anchor(), text], ['main', 'text']],
    ] as const)('draws a page %s', async (_state, saved, expected) => {
      const wrapper = await draw(spec, saved as Saved)

      await vi.waitFor(() => expect(order(wrapper)).toEqual(expected))
      own(wrapper)
      expect(spec.holds.map(words => said(wrapper, words))).toEqual(spec.holds.map(() => 1))
    })

    it('draws a page saved as it was the same as one never saved', async () => {
      const markup = async (sections: Saved) => {
        const wrapper = await draw(spec, sections)
        await vi.waitFor(() => expect(order(wrapper)).toEqual(['main']))
        const html = plainMarkup(wrapper.html())
        wrapper.unmount()
        return html
      }

      const saved = await markup([anchor()])
      clearNuxtData()
      expect(await markup(null)).toBe(saved)
    })

    it('is marked on the editor\'s canvas, where a page nobody saved is one too', async () => {
      surface.mockReturnValue('canvas')
      const wrapper = await draw(spec, null)

      await vi.waitFor(() => expect(order(wrapper)).toEqual(['main']))
      expect(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual([spec.anchor])
    })
  })

  it.each(['the offers', 'the gift cards', 'the loyalty programme'])('gives the h1 of %s to a hero above it', async (what) => {
    const wrapper = await draw(CASES[what]!, [hero, makeBuilderSection({ id: 'anchor', componentType: CASES[what]!.anchor })])

    await vi.waitFor(() => expect(h1s(wrapper)).toEqual(['Τίτλος του καταστήματος']))
  })

  it.each(['a legal text', 'a text of the store', 'the 404'])('keeps the h1 of %s under a hero: the page is its text\'s', async (what) => {
    const spec = CASES[what]!
    const wrapper = await draw(spec, [hero, makeBuilderSection({ id: 'anchor', componentType: spec.anchor })])

    await vi.waitFor(() => expect(wrapper.text()).toContain('Τίτλος του καταστήματος'))
    expect(h1s(wrapper)).toEqual([typeof spec.h1 === 'string' ? spec.h1 : spec.h1[schemaName === 'webside' ? 'webside' : 'default']])
  })

  it('puts nothing on a message that it does not take: no hero, no products, no other site\'s video', async () => {
    const video = makeBuilderSection({ id: 'video', componentType: 'rich_text', props: { content: '<p>Δείτε το</p><p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>' }, embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }] })
    const wrapper = await draw(CASES['the message that stops the mail']!, [hero, makeBuilderSection({ id: 'signup', componentType: 'newsletter_signup' }), video])

    await vi.waitFor(() => expect(wrapper.text()).toContain('Δείτε το'))
    expect(wrapper.text()).not.toContain('Τίτλος του καταστήματος')
    expect(wrapper.findAllComponents({ name: 'PageSectionRenderer' }).map(section => section.props('section').id)).toEqual(['message_result', 'video'])
    // The video is a link to its own site: no player, and no button that starts one here.
    expect([wrapper.findAll('iframe').length, wrapper.findAll('button.embed-facade').length, wrapper.findAll('a.embed-facade').length]).toEqual([0, 0, 1])
  })

  it.each([403, 410, 500, 503])('reads nothing of the store for the error %i, which is not a 404', async (status) => {
    const wrapper = await draw({ ...CASES['the 404']!, props: { error: { status, message: '' }, bare: true } }, [text])

    expect(h1s(wrapper)).toHaveLength(1)
    expect(wrapper.text()).not.toContain(STORE_TEXT)
    expect(api.callsTo('/api/builder/pages/not-found')).toEqual([])
  })
})

describe('the 404 reached inside the store', () => {
  it('is there before its sections are read, and takes them when they come', async () => {
    let answer!: (page: unknown) => void
    clearNuxtData()
    setTenant({ schemaName: 'test' })
    Object.assign(route, { name: undefined, path: '/nothing-here', params: {} })
    api.routes({ '/api/builder/pages/not-found': () => new Promise((resolve) => {
      answer = resolve
    }), '/api/*': { count: 0, results: [] } })

    const wrapper = await mountSuspended(resolvePage('error', 'test'), { route: false, props: { error: { status: 404, message: '' }, bare: true } })
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.text()).not.toContain(STORE_TEXT)

    answer({ page: { sections: [text] } })
    await vi.waitFor(() => expect(wrapper.text()).toContain(STORE_TEXT))
    expect(wrapper.findAll('h1')).toHaveLength(1)
  })
})
