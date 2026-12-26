import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import SectionGroup from '~/components/Chrome/SectionGroup.vue'
import { navigationItems } from '~~/shared/builder/navigation'
import { resolveLinks } from '~~/shared/builder/links'
import type { LinkTargets } from '~~/shared/types/builder'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The first save of a header, with a section added and nothing else: Django
 * then holds the standard links the editor opened it with
 * (`builderStandardGroup`), and in every design the header and the phone's menu
 * are drawn as they were before it.
 */
const state = vi.hoisted(() => ({ navigation: {} as unknown, phone: false }))
registerEndpoint('/api/builder/navigation', () => state.navigation)
registerEndpoint('/api/texts/overrides', () => ({}))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: state.phone, isMobile: state.phone, isDesktop: !state.phone }))
mockNuxtImport('onNuxtReady', () => (callback: () => void) => callback())

const TARGETS: LinkTargets = {
  slugs: { product: new Map(), category: new Map(), blogPost: new Map(), blogCategory: new Map() },
  published: { pages: new Set(), contentPages: new Set() },
  blocked: new Set(),
}
const DESIGNS = ['test', 'webside', 'ekfyseosfyteias'] as const
const stubs = { PageSectionRenderer: { template: '<div data-test="section" />' } }

/** What the pages read once the header is saved as the editor opened it, with a section over it. */
function saved(design: string, locale: string) {
  const words = standardGroupWords({}, text => text)[locale]!
  const { draft } = builderStandardGroup('header', builderEditorBlocks, design, { el: words, en: words })
  return { ...navigationItems(resolveLinks(draft, TARGETS, builderEditorBlocks), builderEditorBlocks), headerAbove: [makeBuilderSection({ id: 'words', componentType: 'free_section' })] }
}

/** Every link and button as a visitor has them: its words, its address, and whether it is the page they are on. */
const controls = (wrappers: Array<DOMWrapper<Element>>) => wrappers.map(control =>
  [control.attributes('aria-label') ?? control.text(), control.attributes('href'), control.attributes('aria-current')])

let unmount: (() => void) | undefined

/** What the header's bar and its phone menu, opened, hold on the page `route`. */
async function drawn(design: string, navigation: unknown, route: string) {
  unmount?.()
  document.body.innerHTML = ''
  state.navigation = navigation
  setTenant({ schemaName: design, availableLocales: ['el', 'en'], storeName: 'Κατάστημα' })
  setTenantFeatures({ blog: true, catalogue: true, giftCards: true, promotions: true, loyalty: true })
  clearNuxtData()
  const wrapper = await mountSuspended(SectionGroup, { props: { group: 'header' }, route, attachTo: document.body, global: { stubs } })
  unmount = () => wrapper.unmount()
  await vi.waitFor(() => expect(useNuxtData(`builder-navigation-${useNuxtApp().$i18n.locale.value}`).data.value).toEqual(navigation))
  await flushPromises()
  const bar = controls(wrapper.find('header').findAll('a, button'))
  const menu = wrapper.findAll('button').find(button => ['Μενού', 'Menu'].includes(button.attributes('aria-label') ?? ''))
  if (menu) {
    await menu.trigger('click')
    await flushPromises()
  }
  return { sections: wrapper.findAll('[data-test="section"]').length, bar, body: controls(new DOMWrapper(document.body).findAll('a, button')) }
}

beforeAll(async () => {
  await Promise.all([
    import('~/components/Chrome/GroupSections.vue'),
    import('~/components/Chrome/Navbar.vue'),
    import('~/components/Chrome/MobileMenu.vue'),
    import('~/components/Chrome/variants/ekfyseosfyteias/Navbar.vue'),
    import('~/components/variants/webside/Chrome/Navbar.vue'),
    import('~/components/variants/webside/Page/BurgerMenu.vue'),
  ])
}, 30_000)

beforeEach(() => {
  state.phone = false
})

afterEach(async () => {
  unmount?.()
  unmount = undefined
  await useNuxtApp().$i18n.setLocale('el')
})

describe.each(DESIGNS)('a header saved for the first time with a section added, in the design %s', (design) => {
  it.each([
    ['el', '/contact', false], ['el', '/contact', true], ['el', '/offers', false],
    ['en', '/en/offers', false], ['en', '/en/offers', true],
  ] as const)('changes no link of the header or of the phone\'s menu (%s, %s, phone %s)', async (locale, route, phone) => {
    state.phone = phone
    await useNuxtApp().$i18n.setLocale(locale)

    const before = await drawn(design, {}, route)
    const after = await drawn(design, saved(design, locale), route)

    expect(before.bar.length).toBeGreaterThan(1)
    expect([before.sections, after.sections]).toEqual([0, 1])
    expect(after.bar).toEqual(before.bar)
    expect(after.body).toEqual(before.body)
  })
})
