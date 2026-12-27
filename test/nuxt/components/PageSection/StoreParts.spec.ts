import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import Renderer from '~/components/PageSection/Renderer.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import type { NavigationItems } from '~~/shared/types/navigation'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

/** The elements that draw what the store has already: its posts, its menus, the sections of the page, its languages and its search. */
const MENUS = '/api/builder/navigation'
const NOTE = 'Κενό στοιχείο'
const free = (id: string, elements: ElementItem[], props: Record<string, unknown> = {}): BuilderSection =>
  ({ id, componentType: 'free_section', props: { ...props, elements }, embeddedVideos: [] })
const element = (type: string, part: Partial<UiPart> = {}): ElementItem => ({ type, part: { nodeId: type, ...part } })

/** A page of `sections`, as its shell draws one. */
async function mountPage(sections: BuilderSection[], canvas = false) {
  surface.current = canvas ? 'canvas' : null
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      provideHeadingSections(() => sections)
      providePageSections(() => sections)
      return () => h(UApp, null, { default: () => h('main', sections.map(section => h(Renderer, { key: section.id, section }))) })
    },
  }), { route: false })
  await flushPromises()
  return wrapper
}
const links = (wrapper: Awaited<ReturnType<typeof mountPage>>) => wrapper.findAll('main a').map(link => [link.text(), link.attributes('href')])

beforeEach(() => {
  clearNuxtData('builder-navigation-el')
  setTenant({ schemaName: 'test', assetsDomain: '', availableLocales: ['el', 'en'] })
  setTenantFeatures({ blog: true, catalogue: true })
  api.routes({ [MENUS]: {
    header: [{ label: 'Προϊόντα', to: '/products' }, { label: 'Συνεργάτης', href: 'https://example.com/' }],
    footer: [{ label: 'Βοήθεια', children: [{ label: 'Επικοινωνία', to: '/contact' }] }, { label: 'Άδεια', children: [] }],
  } satisfies NavigationItems })
})

describe('a menu of the store in a page', () => {
  it('draws the links the header has, in a landmark of its own name, from one request', async () => {
    const wrapper = await mountPage([free('s', [element('store_menu'), element('store_menu', { nodeId: 'second', menu: 'footer' })])])
    await vi.waitFor(() => expect(links(wrapper)).toEqual([['Προϊόντα', '/products'], ['Συνεργάτης', 'https://example.com/'], ['Επικοινωνία', '/contact']]))

    expect(wrapper.findAll('main nav').map(nav => nav.attributes('aria-label'))).toEqual(['Σύνδεσμοι του καταστήματος', 'Σύνδεσμοι του υποσέλιδου'])
    expect(wrapper.findAll('main nav ul').at(-1)!.attributes('aria-labelledby')).toBe(wrapper.get('main nav p').attributes('id'))
    expect(wrapper.text()).not.toContain('Άδεια')
    expect(api.callsTo(MENUS)).toHaveLength(1)
  })

  it('leaves no band for a store that keeps no such menu, and says why on the editor\'s preview', async () => {
    api.routes({ [MENUS]: {} })
    expect((await mountPage([free('s', [element('store_menu'), element('store_menu', { nodeId: 'second', menu: 'footer' })])])).find('main section').exists()).toBe(false)
    const canvas = await mountPage([free('s', [element('store_menu')])], true)
    await vi.waitFor(() => expect(canvas.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="store_menu"]`).text()).toBe('Το κατάστημα δεν έχει ακόμα δικό του μενού'))
  })

  it('is drawn in a window that the button of another section opens', async () => {
    const window: ElementItem = { type: 'modal', part: { nodeId: 'w', title: 'Μενού', elements: [element('store_menu')] } }
    const opener = element('button', { label: 'Άνοιγμα', action: { kind: 'openWindow', window: 'w' } })
    const wrapper = await mountPage([free('from', [opener]), free('holds', [window])])
    await vi.waitFor(() => expect(wrapper.findAll('main button').map(button => button.text())).toEqual(['Άνοιγμα']))

    await wrapper.get('main button').trigger('click')
    // The window, its dialog and the menu come one after the other: wait for them, not for a second.
    await vi.dynamicImportSettled()
    await vi.waitFor(() => expect([...document.querySelectorAll('[role="dialog"] nav a')].map(link => link.textContent!.trim())).toEqual(['Προϊόντα', 'Συνεργάτης']))
  })

  it('is not asked for by a page without one', async () => {
    await mountPage([free('s', [element('badge', { label: 'Νέο' })])])
    expect(api.callsTo(MENUS)).toEqual([])
  })
})

describe('the contents of a page', () => {
  const PAGE = () => [
    free('top', [element('page_contents')], { heading: 'Αρχή' }),
    free('sizes', [element('badge', { label: 'Α' })], { heading: 'Μεγέθη' }),
    free('plain', [element('badge', { label: 'Β' })]),
    free('returns', [element('badge', { label: 'Γ' })], { heading: 'Επιστροφές' }),
    { id: 'gone', componentType: 'no_such_section', props: { heading: 'Χαμένη' }, embeddedVideos: [] },
  ]

  it('lead to each section with a heading but their own, where it stands', async () => {
    const wrapper = await mountPage(PAGE())
    await vi.waitFor(() => expect(links(wrapper)).toEqual([['Μεγέθη', '#section-sizes'], ['Επιστροφές', '#section-returns']]))
    expect(wrapper.get('main nav').attributes('aria-label')).toBe('Σε αυτή τη σελίδα')
    for (const [name, href] of links(wrapper)) expect(wrapper.get(href!).get('h2').text()).toBe(name)
  })

  it('leave any other page as it was, and one with a single heading without links', async () => {
    const [, sizes, plain, returns] = PAGE()
    expect((await mountPage([sizes!, plain!, returns!])).find('[id^="section-"]').exists()).toBe(false)
    expect((await mountPage([PAGE()[0]!, sizes!])).find('main nav').exists()).toBe(false)
  })
})

describe('posts of the blog', () => {
  const post = (id: number, title: string) => ({ id, slug: `post-${id}`, translations: { el: { title } }, publishedAt: '2026-03-01T22:30:00Z', mainImagePath: 'media/a.jpg' })
  const posts = (items: unknown[]) => ({ status: items.length ? 'ok' : 'empty', items, total: items.length, descriptor: { mode: 'filter' } })

  it('are each a link by its title, a heading of its place, dated in the shop\'s time', async () => {
    const wrapper = await mountPage([free('s', [element('blog_posts', { posts: posts([post(1, 'Φροντίδα'), post(2, 'Μεγέθη')]) })], { heading: 'Νέα' })])
    await vi.waitFor(() => expect(wrapper.findAll('main article')).toHaveLength(2))
    expect(wrapper.findAll('main h2, main h3').map(({ element }) => `${element.tagName} ${element.textContent}`.trim().replace(/\s+/g, ' '))).toEqual(['H2 Νέα', 'H3 Φροντίδα', 'H3 Μεγέθη'])
    expect(wrapper.findAll('main article a').map(link => [link.attributes('aria-label'), link.attributes('href')])).toEqual([['Φροντίδα', '/blog/post/1/post-1'], ['Μεγέθη', '/blog/post/2/post-2']])
    // Half past midnight in Athens, still the day before in UTC.
    expect(wrapper.get('main time').text()).toContain('2 Μαρ')
  })

  it('that are none draw nothing, and are a note on the editor\'s preview', async () => {
    const page = () => [free('s', [element('blog_posts', { posts: posts([]) })])]
    expect((await mountPage(page())).find('main section').exists()).toBe(false)
    const canvas = await mountPage(page(), true)
    await vi.waitFor(() => expect(canvas.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="blog_posts"]`).text()).toContain(NOTE))
  })
})

describe('the language and the search', () => {
  it('follow the store: no choice of one language, no search without a catalogue', async () => {
    const page = () => [free('s', [element('language_select'), element('search', { placeholder: 'Τι ψάχνετε;' })])]
    const both = await mountPage(page())
    await vi.waitFor(() => expect(both.find('main [role="combobox"], main button').exists() && both.html().includes('Τι ψάχνετε;')).toBe(true))

    setTenant({ schemaName: 'test', assetsDomain: '', availableLocales: ['el'] })
    setTenantFeatures({ catalogue: false })
    expect((await mountPage(page())).find('main section').exists()).toBe(false)
  })
})
