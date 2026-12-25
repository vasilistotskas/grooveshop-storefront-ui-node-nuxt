import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import TemplatePage from '~/components/Storefront/TemplatePage.vue'
// The working parts of the pages, each design's: fetched while a test waits for
// them, they took longer than its five seconds on a busy machine.
import '~/components/Storefront/Contact.vue'
import '~/components/Storefront/Feedback.vue'
import '~/components/Storefront/Product/Main.vue'
import '~/components/Storefront/ProductListing.vue'
import '~/components/Storefront/Search.vue'
import '~/components/Storefront/Withdrawal.vue'
import '~/components/variants/webside/Storefront/Contact.vue'
import '~/components/variants/webside/Storefront/Feedback.vue'
import '~/components/variants/webside/Storefront/ProductDetail.vue'
import '~/components/variants/webside/Storefront/ProductListing.vue'
import '~/components/variants/webside/Storefront/Search.vue'
import '~/components/variants/webside/Storefront/Withdrawal.vue'
import { PAGE_ANCHORS } from '~~/shared/utils/staticLayoutRoutes'
import type { TemplatePageType } from '~~/shared/utils/staticLayoutRoutes'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A page whose working part is a section: whatever the store saved, and
 * whatever the read answered, the form is there once, in the design's frame.
 * The forms are stubbed (each anchor has its own spec); the registry, the
 * frame and the anchors are the real ones.
 */
const published = vi.hoisted(() => ({ sections: [] as BuilderSection[] }))
mockNuxtImport('useBuilderPage', () => async () => ({ sections: ref(published.sections) }))

const FORM = { template: '<form data-stub="form" />' }
const STUBS = {
  ContactForm: FORM,
  FeedbackForm: FORM,
  WithdrawalFlow: FORM,
  WebsideContactForm: FORM,
  WebsideFeedbackForm: FORM,
  PageBreadcrumb: { template: '<nav data-stub="breadcrumb" />' },
  WebsidePageBreadcrumb: { template: '<nav data-stub="breadcrumb" />' },
}

const text = (id: string) => makeBuilderSection({ id, componentType: 'rich_text', props: { content: `<p data-stub="${id}">${id}</p>` } })
/** The anchored pages this body draws: those of a route. The product's has its own (`ProductTemplate.spec.ts`). */
const PAGES = (Object.keys(PAGE_ANCHORS) as TemplatePageType[]).filter(page => builderShareBody(page).key === 'template-page')
const anchorOf = (pageType: TemplatePageType, id: string) => makeBuilderSection({ id, componentType: PAGE_ANCHORS[pageType] })

async function drawn(pageType: TemplatePageType, expected: number) {
  const wrapper = await mountSuspended(TemplatePage, { props: { pageType }, route: false, global: { stubs: STUBS } })
  const texts = () => wrapper.findAll('[data-stub], p').map(node => node.attributes('data-stub') ?? node.text()).filter(name => ['breadcrumb', 'form', 'above', 'below'].includes(name))
  await vi.waitFor(() => expect(new Set(texts()).size).toBe(expected))
  return { wrapper, texts: [...texts()] }
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('Storefront/TemplatePage in the design of %s', (schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
    published.sections = []
  })

  describe.each(PAGES)('%s', (pageType) => {
    it('is its working part alone for a store that built no such page', async () => {
      expect((await drawn(pageType, 2)).texts).toEqual(['breadcrumb', 'form'])
    })

    it('draws the working part after the sections of a page saved without it', async () => {
      published.sections = [text('above')]

      expect((await drawn(pageType, 3)).texts).toEqual(['breadcrumb', 'above', 'form'])
    })

    it('draws it where the store placed it, and once', async () => {
      published.sections = [text('above'), anchorOf(pageType, 'a'), text('below'), anchorOf(pageType, 'b')]

      expect((await drawn(pageType, 4)).texts).toEqual(['breadcrumb', 'above', 'form', 'below'])
    })

    it('leaves out the working parts of other pages, and keeps its own h1', async () => {
      const h1 = (await drawn(pageType, 2)).wrapper.get('h1').text()
      const strangers = [...new Set(Object.values(PAGE_ANCHORS))].filter(type => type !== PAGE_ANCHORS[pageType])
      published.sections = [text('above'), anchorOf(pageType, 'a'), ...strangers.map(type => makeBuilderSection({ id: type, componentType: type }))]

      const { wrapper, texts } = await drawn(pageType, 3)
      expect(texts).toEqual(['breadcrumb', 'above', 'form'])
      expect(wrapper.findAll('h1').map(node => node.text())).toEqual([h1])
    })

    it('has one h1, the hero\'s when a hero has one', async () => {
      const { wrapper } = await drawn(pageType, 2)
      expect(wrapper.findAll('h1')).toHaveLength(1)

      published.sections = [makeBuilderSection({ componentType: 'hero_banner', props: { heading: 'Μίλα μαζί μας' } })]
      const page = await mountSuspended(TemplatePage, { props: { pageType }, route: false, global: { stubs: STUBS } })
      await vi.waitFor(() => expect(page.findAll('h1').map(h1 => h1.text())).toEqual(['Μίλα μαζί μας']))
    })

    it('keeps the breadcrumb and the form\'s own title above a hero that stands under it', async () => {
      const alone = await drawn(pageType, 2)
      const title = alone.wrapper.get('h1').text()

      published.sections = [anchorOf(pageType, 'a'), makeBuilderSection({ componentType: 'hero_banner', props: { heading: 'Μίλα μαζί μας' } })]
      const { wrapper } = await drawn(pageType, 2)

      await vi.waitFor(() => expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Μίλα μαζί μας']))
      expect(wrapper.findAll('h2').filter(h2 => h2.text() === title)).toHaveLength(1)
      expect(wrapper.html().indexOf(title)).toBeLessThan(wrapper.html().indexOf('Μίλα μαζί μας'))
    })
  })
})

/** What the form's own element says about its place, by design and page: the classes it has first on its page, and under one section. */
const PLACE = [
  ['test', 'contact', 'section', 'bg-default', 'bg-(--ds-theme-ground,var(--ui-bg-muted))'],
  ['test', 'withdrawal', 'section', 'bg-default', 'bg-(--ds-theme-ground,var(--ui-bg-muted))'],
  // webside's form is dressed for the top of the page only, and plain under a section.
  ['webside', 'contact', '.max-w-2xl, .max-w-5xl', 'pt-4', 'mx-auto'],
  ['webside', 'feedback', '.max-w-4xl', '-mt-4', 'mx-auto'],
  ['webside', 'withdrawal', '.max-w-2xl', 'pt-4', 'mx-auto'],
] as const

describe.each(PLACE)('the place of the working part, in the design of %s, on %s', (schemaName, pageType, root, first, second) => {
  /** The classes of the outermost element of the form's own that tells its place. */
  async function placeClasses(sections: BuilderSection[], expected: number) {
    published.sections = sections
    const { wrapper } = await drawn(pageType, expected)
    return wrapper.get('[data-stub="form"]').element.closest(root)!.classList
  }

  it('is dressed for the top of the page, and otherwise under a section of the store', async () => {
    setTenant({ schemaName })

    expect([...await placeClasses([], 2)]).toContain(first)
    const under = [...await placeClasses([text('above')], 3)]
    expect(under).not.toContain(first)
    expect(under).toContain(second)
  })
})
