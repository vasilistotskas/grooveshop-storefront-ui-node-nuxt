import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick, ref } from 'vue'
import { UApp } from '#components'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The phone menu on the editor's preview (`usePhoneMenuOpen`): it is open while
 * it, or an entry it lists, is picked, where its button shows, in every design.
 */
const { surface, button } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(), button: { width: 44 } }))
mockNuxtImport('useBuilderSurface', () => surface)
// happy-dom lays nothing out: how wide the menu's button is drawn, which is nothing on a desk.
mockNuxtImport('useElementSize', () => () => ({ width: ref(button.width), height: ref(button.width), stop: () => {} }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: ref(true), isMobile: ref(true), isDesktop: ref(false) }))
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const DESIGNS = { default: 'test', webside: 'webside', ekfyseosfyteias: 'ekfyseosfyteias' } as const
const NAVIGATION: NavigationItems = {
  header: [{ nodeId: 'header-link', label: 'Κεφαλίδα', to: '/contact' }],
  mobile: [{ nodeId: 'phone-link', label: 'Κινητό', to: '/contact' }],
  nodes: { header: 'menu-header', mobile: 'menu-phone' },
}

beforeEach(() => {
  surface.mockReturnValue('canvas')
  button.width = 44
  api.routes({ '/api/*': { count: 0, results: [] } })
})

afterEach(() => {
  useBuilderCanvasSelection().value = null
  useBuilderCanvasPreview().value = null
})

async function drawHeader(design: keyof typeof DESIGNS, navigation: NavigationItems = NAVIGATION) {
  setTenant({ schemaName: DESIGNS[design] })
  useBuilderCanvasPreview().value = { pages: {}, navigation }
  const navbar = resolveChrome('navbar', DESIGNS[design])
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      if (surface()) provideBuilderMark()
      return () => h(UApp, null, { default: () => h(navbar) })
    },
  }), { route: false, attachTo: document.body })
  await vi.dynamicImportSettled()
  await flushPromises()
  return wrapper
}
async function pick(node: string | null) {
  useBuilderCanvasSelection().value = node === null ? null : { node }
  await nextTick()
  await flushPromises()
}
/** Whether the menu's panel is in sight: a panel over the page, or a part of the header. */
const isOpen = () => {
  const panel = document.querySelector('[role="dialog"]') ?? document.querySelector('#fy-mobile-menu')
  return panel !== null && !panel.closest('[data-state="closed"], [hidden], [style*="display: none"]')
}

describe.each(Object.keys(DESIGNS) as (keyof typeof DESIGNS)[])('the phone menu on the canvas, %s', (design) => {
  it('is open while it or an entry of it is picked, and closes with another pick', async () => {
    await drawHeader(design)
    const seen: Record<string, boolean> = {}
    // Shut, it is no part of what the canvas marks.
    expect(document.querySelectorAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="menu-phone"], [${BUILDER_CANVAS_CLOSE_ATTRIBUTE}]`)).toHaveLength(0)
    for (const node of ['menu-header', 'phone-link', 'header-link', 'menu-phone', 'section']) {
      await pick(node)
      seen[node] = isOpen()
    }
    expect(seen).toEqual({ 'menu-header': false, 'phone-link': true, 'header-link': false, 'menu-phone': true, 'section': false })
  })

  it('stays shut where its button does not show', async () => {
    button.width = 0
    await drawHeader(design)
    await pick('phone-link')

    expect(isOpen()).toBe(false)
  })

  it('is marked as the store\'s phone menu, and leaves the page to be pressed and the focus where it was', async () => {
    await drawHeader(design)
    await pick('phone-link')

    const panel = document.querySelector('[role="dialog"]') ?? document.querySelector('#fy-mobile-menu')
    expect(panel!.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('menu-phone')
    expect(document.activeElement).toBe(document.body)
    expect(document.querySelector('[data-slot="overlay"]')).toBeNull()
    // The visitor's own ways to close it do nothing here: its closing button picks the header.
    const close = document.querySelector(`[${BUILDER_CANVAS_CLOSE_ATTRIBUTE}]`)
    expect(close?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe(design === 'ekfyseosfyteias' ? undefined : 'menu-header')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(isOpen()).toBe(true)
  })

  it('opens on a store\'s page with its button, and carries no mark there', async () => {
    surface.mockReturnValue(null)
    const wrapper = await drawHeader(design)
    await pick('phone-link')
    expect(isOpen()).toBe(false)

    await wrapper.find(`button[aria-label="Μενού"]`).trigger('click')
    await vi.waitFor(() => expect(isOpen()).toBe(true))
    expect(document.querySelector(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}], [${BUILDER_CANVAS_CLOSE_ATTRIBUTE}], [${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)).toBeNull()
  })
})

it('opens for the header\'s own links in a design whose phone menu follows it, for a store that made none', async () => {
  const followed = { header: NAVIGATION.header, nodes: { header: 'menu-header' } }
  await drawHeader('default', followed)
  await pick('header-link')
  expect(isOpen()).toBe(true)
  expect(document.querySelector('[role="dialog"]')!.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('menu-header')
})
