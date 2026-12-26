import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { injectHead } from '#imports'
import { setTenant, setTenantPreferences } from '~~/test/helpers/tenant'
import ErrorScreen from '~/components/ErrorScreen.vue'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'

/**
 * The error page body: the store's own chrome around the status code,
 * what happened, a search and the two ways out. `error.vue` is a shell
 * that renders outside every layout, so this body draws the header,
 * footer and tab bar itself — here as stand-ins that name their slot.
 */
const { clearError, around } = vi.hoisted(() => ({
  clearError: vi.fn(() => Promise.resolve()),
  around: { above: [] as unknown[] },
}))

mockNuxtImport('clearError', () => clearError)
mockNuxtImport('useNavigation', () => () => ({
  // The same sections around the header and the footer.
  regions: Object.fromEntries(['header', 'footer'].map(group => [group, { settings: computed(() => ({})), above: computed(() => around.above), below: computed(() => []) }])),
}))
mockNuxtImport('resolveChrome', () => (key: string) => defineComponent({
  name: `Chrome-${key}`,
  setup: () => () => h('div', { 'data-chrome': key }),
}))
mockNuxtImport('resolveOptionalChrome', () => (key: string, schema?: string | null) =>
  schema === 'ekfyseosfyteias'
    ? defineComponent({
        name: `OptionalChrome-${key}`,
        setup: () => () => h('div', { 'data-chrome': key }),
      })
    : null,
)

const error = (status: number) => createError({ status, statusText: 'x' })

const mountScreen = async (status = 404) => {
  const wrapper = await mountSuspended(ErrorScreen, {
    route: false,
    props: { error: error(status) },
    global: { stubs: { PageSectionRenderer: { template: '<div data-test="section" />' } } },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setTenant()
  around.above = []
})

describe('ErrorScreen', () => {
  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { term: 'typed early' }

    expect(await fillBeforeHydration(ErrorScreen, values, { error: error(404) })).toEqual(values)
  })

  it('draws the store\'s header, then the page, then the footer and the tab bar', async () => {
    const wrapper = await mountScreen()

    const order = wrapper.findAll('[data-chrome], main').map(el => el.attributes('data-chrome') ?? 'main')
    expect(order).toEqual(['navbar', 'main', 'footer', 'mobile_nav'])
  })

  it('draws the store\'s sections around the header and the footer of a page that is not there', async () => {
    around.above = [makeBuilderSection({ componentType: 'free_section' })]

    const wrapper = await mountScreen(404)

    await vi.waitFor(() => expect(wrapper.findAll('[data-test="section"]')).toHaveLength(2))
  })

  it.each([500, 403])('draws the header and the footer alone on a %i, whatever the store put around them', async (status) => {
    around.above = [makeBuilderSection({ componentType: 'free_section' })]
    // The chunk that draws them, loaded, so that "none" is not merely "not yet".
    await import('~/components/Chrome/GroupSections.vue')

    const wrapper = await mountScreen(status)

    expect(wrapper.find('[data-test="section"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-chrome="navbar"], [data-chrome="footer"]')).toHaveLength(2)
  })

  // Its header's and footer's sections have buttons (add to cart) whose refusal is a toast.
  it('shows what the page says on a 404 the store never built a page for', async () => {
    const toast = useToast()
    await mountScreen(404)

    toast.add({ id: 'said', title: 'Δεν προστέθηκε στο καλάθι' })
    try {
      await vi.waitFor(() => expect(document.body.textContent).toContain('Δεν προστέθηκε στο καλάθι'))
    }
    finally {
      toast.remove('said')
    }
  })

  it('leaves the tab bar out when the store switched it off', async () => {
    setTenantPreferences({ mobileBottomNav: false })

    const wrapper = await mountScreen()

    expect(wrapper.find('[data-chrome="mobile_nav"]').exists()).toBe(false)
  })

  it('mounts optional chrome for a design that offers it, and omits it when bare', async () => {
    setTenant({ schemaName: 'ekfyseosfyteias' })

    const full = await mountScreen()
    expect(full.find('[data-chrome="accessibility_toolbar"]').exists()).toBe(true)

    const bare = await mountSuspended(ErrorScreen, { route: false, props: { error: error(404), bare: true } })
    await flushPromises()
    expect(bare.find('[data-chrome="accessibility_toolbar"]').exists()).toBe(false)
  })

  it('names a 404 as such: the code, what happened, and a search', async () => {
    const wrapper = await mountScreen(404)

    expect(wrapper.get('p[aria-label="404"]').text()).toBe('404')
    expect(wrapper.get('h1').text()).toBe('Δεν βρήκαμε αυτή τη σελίδα.')
    expect(wrapper.get('form[role="search"] input').attributes('aria-label')).toBe('Αναζήτηση στο κατάστημα')
  })

  it('gives the middle digit of a three-digit code the accent, and no other', async () => {
    const wrapper = await mountScreen(404)

    // The class is the contract here: the accent on the zero is the board's mark.
    expect(wrapper.findAll('p[aria-label="404"] span').map(glyph => glyph.classes('text-accent'))).toEqual([false, true, false])
  })

  it('says a server error is ours, and offers no search', async () => {
    const wrapper = await mountScreen(503)

    expect(wrapper.get('p[aria-label="503"]').text()).toBe('503')
    expect(wrapper.get('h1').text()).toBe('Κάτι πήγε στραβά από τη δική μας πλευρά.')
    expect(wrapper.find('form[role="search"]').exists()).toBe(false)
  })

  it.each([500, 599])('treats %i as a server error, and 499 as neither', async (code) => {
    const server = await mountScreen(code)
    expect(server.get('h1').text()).toBe('Κάτι πήγε στραβά από τη δική μας πλευρά.')

    const other = await mountScreen(499)
    expect(other.get('h1').text()).toBe('Παρουσιάστηκε σφάλμα.')
  })

  it('says only that an error occurred for any other status', async () => {
    const wrapper = await mountScreen(403)

    expect(wrapper.get('h1').text()).toBe('Παρουσιάστηκε σφάλμα.')
  })

  it('takes a search to the search page, clearing the error, with the term trimmed', async () => {
    const wrapper = await mountScreen()

    await wrapper.get('form[role="search"] input').setValue('  φορτιστής  ')
    await wrapper.get('form[role="search"]').trigger('submit')

    expect(clearError).toHaveBeenCalledWith({ redirect: '/search?query=%CF%86%CE%BF%CF%81%CF%84%CE%B9%CF%83%CF%84%CE%AE%CF%82' })
  })

  it('ignores an empty search', async () => {
    const wrapper = await mountScreen()

    await wrapper.get('form[role="search"] input').setValue('   ')
    await wrapper.get('form[role="search"]').trigger('submit')

    expect(clearError).not.toHaveBeenCalled()
  })

  it('leads to the shop and to the contact page, each clearing the error', async () => {
    const wrapper = await mountScreen()
    const button = (label: string) => wrapper.findAll('button').find(candidate => candidate.text() === label)!

    await button('Πήγαινε στο κατάστημα').trigger('click')
    await button('Επικοινωνία').trigger('click')

    expect(clearError.mock.calls).toEqual([[{ redirect: '/products' }], [{ redirect: '/contact' }]])
  })

  it('names the tenant logo as its og:image without a size, which the logo upload does not state', async () => {
    setTenant({ logoLightUrl: 'https://shop.test/logo.png', isPlatformStorefront: false })
    const head = injectHead()
    const before = new Set(head.entries.keys())

    const wrapper = await mountScreen()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      head.render()
      vi.runOnlyPendingTimers()
    }
    finally {
      vi.useRealTimers()
    }
    const read = (property: string) => document.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? null
    const painted = { image: read('og:image'), width: read('og:image:width'), height: read('og:image:height') }
    wrapper.unmount()
    for (const key of head.entries.keys()) {
      if (!before.has(key)) head.entries.delete(key)
    }

    expect(painted.image).toBe('https://shop.test/logo.png')
    expect(painted.width).toBeNull()
    expect(painted.height).toBeNull()
  })
})
