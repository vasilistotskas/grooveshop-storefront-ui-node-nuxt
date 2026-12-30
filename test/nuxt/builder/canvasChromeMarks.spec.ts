import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { h, ref } from 'vue'
import DefaultLayout from '~/layouts/default.vue'
import { setTenant } from '~~/test/helpers/tenant'

// The shared setup stubs the default layout; the chrome is what is under test here.
vi.unmock('~/layouts/default.vue')

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => 'canvas') }))
mockNuxtImport('useBuilderSurface', () => surface)

mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(false),
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))
vi.mock('~/components/Chat/Widget.vue', () => ({ __esModule: true, default: { render: () => null } }))
mockComponent('UTooltip', { props: { text: { type: String, default: '' } }, template: '<div :title="text"><slot /></div>' })

/**
 * The chrome's nodes are picked on the editor's preview as a page's are: the
 * layout draws the store's menus (as `POST /api/builder/preview` answers them)
 * in each design, and every node of them it draws has a mark. A design that
 * draws a link without marking it fails here.
 */
const DESIGNS = ['default', 'webside', 'ekfyseosfyteias'] as const
const schemaOf = (design: string) => design === 'default' ? 'test' : design

const NAVIGATION: NavigationItems = {
  header: [
    { nodeId: 'h1', label: 'Αρχική', to: '/' },
    { nodeId: 'h2', label: 'Επικοινωνία', to: '/contact' },
  ],
  mobile: [
    { nodeId: 'm1', label: 'Αρχική', to: '/' },
    { nodeId: 'm2', label: 'Επικοινωνία', to: '/contact' },
  ],
  footer: [
    { nodeId: 'c1', label: 'Εταιρεία', children: [{ nodeId: 'f1', label: 'Σχετικά', to: '/about' }, { nodeId: 'f2', label: 'Όροι', to: '/terms-of-use' }] },
    { nodeId: 'c2', label: 'Βοήθεια', children: [{ nodeId: 'f3', label: 'Επικοινωνία', to: '/contact' }] },
    { nodeId: 'c3', label: 'Νομικά', children: [{ nodeId: 'f4', label: 'Απόρρητο', to: '/privacy-policy' }] },
  ],
  nodes: { header: 'menu-header', mobile: 'menu-mobile', footer: 'menu-footer' },
}

/**
 * The nodes a design does not draw, each a decision of the design
 * (`<design>`), not a gap to leave. The phone menu is shut while nothing of it is
 * picked (`usePhoneMenuOpen`), so a design that keeps it in a panel over the
 * page (default, webside) draws no links of it:
 * `canvasPhoneMenu.spec.ts` opens it.
 */
const NOT_DRAWN: Record<(typeof DESIGNS)[number], readonly string[]> = {
  // The footer lists the first two columns, and every later column's links in one row.
  default: ['menu-mobile', 'm1', 'm2', 'c3'],
  webside: ['menu-mobile', 'm1', 'm2'],
  // The footer has no column headings: the first two columns' links under one, the rest in a row.
  ekfyseosfyteias: ['menu-mobile', 'c1', 'c2', 'c3'],
}

const EVERY_NODE = [
  ...Object.values(NAVIGATION.nodes!),
  ...NAVIGATION.header!.map(({ nodeId }) => nodeId!),
  ...NAVIGATION.mobile!.map(({ nodeId }) => nodeId!),
  ...NAVIGATION.footer!.flatMap(column => [column.nodeId!, ...column.children.map(({ nodeId }) => nodeId!)]),
]

describe('the canvas marks every node of the store\'s menus the chrome draws', () => {
  beforeEach(() => {
    clearNuxtData()
    api.routes({ '/api/shipping/policy': [] })
    useBuilderCanvasPreview().value = { pages: {}, navigation: NAVIGATION }
  })

  it.each(DESIGNS)('%s', async (design) => {
    setTenant({ schemaName: schemaOf(design), name: 'Local', storeName: 'Local' })
    const RouterLink = useNuxtApp().vueApp.component('RouterLink')!

    const wrapper = await mountSuspended(DefaultLayout, {
      route: '/',
      slots: { default: () => h('p', 'page') },
      global: { components: { RouterLink } },
    })
    // The menus are lazy components: they draw once their chunks land.
    const marked = () => [
      ...wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(element => element.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)!),
      ...wrapper.findAll(`[${BUILDER_CANVAS_ITEMS_ATTRIBUTE}]`).flatMap(list => list.attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)!.split(' ')),
    ]
    const expected = EVERY_NODE.filter(id => !NOT_DRAWN[design].includes(id))
    await vi.waitFor(() => expect(expected.filter(id => !marked().includes(id))).toEqual([]), { timeout: 4000 })
  })
})
