/**
 * useNavigation hands the chrome the menus the route answers
 * (`/api/builder/navigation`), which has already hidden the links that lead
 * nowhere (`test/unit/server/api/builder/navigation.get.spec.ts`).
 *
 * Driven through a mounted component because useFetch needs a Nuxt
 * instance, and through registerEndpoint because the composable reads
 * two Nitro routes: the menus and the store settings.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { setTenant } from '~~/test/helpers/tenant'

/** Whether the store configured a Mobile menu; a store with none gets no `mobile` key. */
let withMobileSlot = true
/** Whether the menus cannot be read: the route fails, as when Django or the content pages are down. */
let failing = false
registerEndpoint('/api/builder/navigation', () => failing
  ? Promise.reject(Object.assign(new Error('Service Unavailable'), { status: 503 }))
  : ({
      header: [
        { label: 'Προϊόντα', to: '/products' },
        { label: 'Προσφορές', to: '/offers' },
        { label: 'Επικοινωνία', to: '/contact' },
      ],
      ...(withMobileSlot
        ? {
            mobile: [
              { label: 'Αρχική', to: '/' },
              { label: 'Loyalty', to: '/en/loyalty-program' },
              { label: 'Σύνδεση', to: '/account/login' },
            ],
          }
        : {}),
      footer: [
        {
          label: 'Κατάστημα',
          children: [
            { label: 'Προϊόντα', to: '/products' },
            { label: 'Δώρα', to: '/gift-cards' },
          ],
        },
        {
          label: 'Μόνο προσφορές',
          children: [{ label: 'Προσφορές', to: '/offers' }],
        },
        {
          label: 'Εξωτερικά',
          children: [{ label: 'Instagram', href: 'https://instagram.com/x' }],
        },
      ],
    }))

const Probe = defineComponent({
  setup() {
    const { headerItems, mobileLinks, footerColumns } = useNavigation()
    return () =>
      h('div', [
        h('ul', { 'id': 'header', 'data-configured': headerItems.value !== null }, (headerItems.value ?? []).map(i => h('li', i.to))),
        h('ul', { 'id': 'phone', 'data-configured': mobileLinks.value !== null }, (mobileLinks.value ?? []).map(i => h('li', i.to))),
        h(
          'ul',
          { 'id': 'footer', 'data-configured': footerColumns.value !== null },
          (footerColumns.value ?? []).map(col =>
            h('li', [
              col.label,
              h('ul', col.children.map(c => h('li', c.to ?? c.href))),
            ]),
          ),
        ),
      ])
  },
})

let mounted: Awaited<ReturnType<typeof mountSuspended>> | null = null

const NAVIGATION_KEY = 'builder-navigation-el'

async function render() {
  // The composable's useFetch calls are keyed and shared, so a second
  // render in the same test reads the FIRST render's asyncData — and a
  // component left mounted keeps that instance (and its watchers)
  // alive through clearNuxtData. Unmount first, clear, then wait for the
  // menus.
  //
  // The key is named, not left to a bare `clearNuxtData()`: that walks
  // only the keys already in the payload (nuxt asyncData.ts
  // `clearNuxtData`), so a request still in flight survives it. A named
  // key also drops its pending promise (`clearNuxtDataByKey`), so the
  // probe asks afresh.
  mounted?.unmount()
  clearNuxtData([NAVIGATION_KEY])
  const wrapper = await mountSuspended(Probe, { route: false })
  mounted = wrapper
  const texts = (selector: string) =>
    wrapper.findAll(`${selector} > li`).map(li => li.text())
  await vi.waitFor(() => {
    expect(useNuxtData(NAVIGATION_KEY).data.value).toBeTruthy()
  }, { interval: 1 })
  await wrapper.vm.$nextTick()
  return { wrapper, texts }
}

describe('useNavigation — the published menus', () => {
  beforeEach(() => {
    setTenant()
    withMobileSlot = true
    failing = false
  })

  afterEach(() => {
    mounted?.unmount()
    mounted = null
  })

  it('draws the links the route answers, as they come: the route has already hidden what leads nowhere', async () => {
    const { texts } = await render()

    expect(texts('#header')).toEqual(['/products', '/offers', '/contact'])
  })

  it('lists the Mobile menu on a phone, and the Header menu when the store set none', async () => {
    const withSlot = await render()
    expect(withSlot.texts('#phone')).toEqual(['/', '/en/loyalty-program', '/account/login'])

    withMobileSlot = false
    const without = await render()
    expect(without.texts('#phone')).toEqual(['/products', '/offers', '/contact'])
  })

  it('leaves the phone menu of a design that has its own to that design, whatever the header holds', async () => {
    withMobileSlot = false
    setTenant({ schemaName: 'webside' })
    const { wrapper, texts } = await render()
    expect(texts('#header')).toEqual(['/products', '/offers', '/contact'])
    expect(wrapper.find('#phone').attributes('data-configured')).toBe('false')

    withMobileSlot = true
    expect((await render()).texts('#phone')).toEqual(['/', '/en/loyalty-program', '/account/login'])
  })

  it('draws every column with its links, an external one by its address', async () => {
    const { wrapper } = await render()

    expect(wrapper.text()).toContain('Μόνο προσφορές')
    expect(wrapper.text()).toContain('https://instagram.com/x')
  })
})

describe('useNavigation — a menu read that fails', () => {
  beforeEach(() => {
    setTenant()
    withMobileSlot = true
    failing = false
  })

  afterEach(() => {
    mounted?.unmount()
    mounted = null
    failing = false
  })

  it('leaves the header and the footer to the standard ones, whose links lead only where every store has a page', async () => {
    failing = true
    mounted?.unmount()
    clearNuxtData([NAVIGATION_KEY])
    const wrapper = await mountSuspended(Probe, { route: false })
    mounted = wrapper
    await vi.waitFor(() => expect(useNuxtData(NAVIGATION_KEY).data.value).toBeFalsy(), { interval: 1 })
    await vi.waitFor(() => expect(wrapper.find('#header').attributes('data-configured')).toBe('false'), { interval: 1 })

    for (const slot of ['#header', '#phone', '#footer']) expect(wrapper.find(slot).attributes('data-configured'), slot).toBe('false')
  })

  it('leaves a slot the store never configured to the built-in menu', async () => {
    withMobileSlot = false

    const { wrapper } = await render()

    // No mobile key and the header is the phone's menu; nothing is "not configured" here.
    expect(wrapper.find('#header').attributes('data-configured')).toBe('true')
  })
})

describe('useNavigation — on the editor\'s preview', () => {
  beforeEach(() => {
    setTenant()
    withMobileSlot = true
    failing = false
  })

  afterEach(() => {
    mounted?.unmount()
    mounted = null
    failing = false
    useBuilderCanvasPreview().value = null
  })

  it('draws the menus being edited in place of the published ones', async () => {
    const { wrapper, texts } = await render()

    useBuilderCanvasPreview().value = {
      pages: {},
      navigation: {
        header: [{ label: 'Πρόχειρο', to: '/contact' }],
        footer: [{ label: 'Νέα στήλη', children: [{ label: 'Προϊόντα', to: '/products' }] }],
      },
    }
    await wrapper.vm.$nextTick()

    expect(texts('#header')).toEqual(['/contact'])
    // The preview has no Mobile menu: the phone follows its Header menu.
    expect(texts('#phone')).toEqual(['/contact'])
    expect(wrapper.find('#footer').text()).toContain('Νέα στήλη')
  })

  it('draws the preview\'s menus even when the published ones could not be read', async () => {
    failing = true
    mounted?.unmount()
    clearNuxtData([NAVIGATION_KEY])
    useBuilderCanvasPreview().value = { pages: {}, navigation: { header: [{ label: 'Πρόχειρο', to: '/contact' }] } }
    const wrapper = await mountSuspended(Probe, { route: false })
    mounted = wrapper
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('#header > li').map(li => li.text())).toEqual(['/contact'])
  })
})
