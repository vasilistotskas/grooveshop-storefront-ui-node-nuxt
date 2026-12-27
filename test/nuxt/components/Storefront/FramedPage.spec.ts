import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, reactive } from 'vue'
import AccountPage from '~/components/Storefront/AccountPage.vue'
import AuthPage from '~/components/Storefront/AuthPage.vue'
import ConfirmationPage from '~/components/Storefront/ConfirmationPage.vue'
import confirmationSource from '~/components/Storefront/ConfirmationPage.vue?raw'
import '~/components/PageSection/RichText.vue'
import '~/components/PageSection/HeroBanner.vue'
import '~/components/PageSection/MediaText.vue'
import '~/components/PageSection/CtaBanner.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The store's sections below the pages of a frame (`Storefront/FramedPage`), on the account's and the sign-in's: the page is there whatever
 * they do, the overview has a document of its own and every other page the one
 * they share, and only what may stand on a page that is somebody's own is drawn.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$fetch', () => api)
const { surface, seen } = vi.hoisted(() => ({ surface: { value: 'store' }, seen: { mounts: 0 } }))
mockNuxtImport<typeof useBuilderSurface>('useBuilderSurface', () => () => surface.value as ReturnType<typeof useBuilderSurface>)

const route = reactive({ name: 'account___el', params: {}, query: {}, path: '/account', fullPath: '/account', hash: '', meta: {}, matched: [] })
mockNuxtImport('useRoute', () => () => route)

// Two ways a section goes wrong: it never finishes, and it throws.
vi.mock('~/components/PageSection/MediaText.vue', async () => {
  const { defineComponent } = await import('vue')
  return { __esModule: true, default: defineComponent({ setup: () => new Promise<never>(() => {}) }) }
})
vi.mock('~/components/PageSection/CtaBanner.vue', async () => {
  const { defineComponent } = await import('vue')
  return { __esModule: true, default: defineComponent({ setup: () => {
    throw new Error('a fault in a section')
  } }) }
})

// Each design's confirmation, once its order has come.
const confirmation = vi.hoisted(() => ({ draw: Promise.withResolvers<undefined>() }))
const orderBody = vi.hoisted(() => async () => {
  const { defineComponent, h } = await import('vue')
  return { __esModule: true, default: defineComponent({ setup: async () => {
    await confirmation.draw.promise
    return () => h('p', 'the order')
  } }) }
})
vi.mock('~/components/Storefront/CheckoutSuccess.vue', orderBody)
vi.mock('~/components/variants/webside/Storefront/CheckoutSuccess.vue', orderBody)

const OVERVIEW = '/api/builder/pages/account'
const OTHERS = '/api/builder/pages/account-page'
const NOT_SAVED = { page: null }
const text = (id: string) => makeBuilderSection({ id, componentType: 'rich_text', props: { content: `<p>${id}</p>` } })
const answer = (sections: BuilderSection[]) => ({ page: { sections } })
const Page = defineComponent({
  setup: () => {
    seen.mounts += 1
    return () => h('p', { id: 'page' }, 'the page')
  },
})
async function mount() {
  const wrapper = await mountSuspended(defineComponent({
    setup: () => () => h('main', [h(AccountPage, null, { default: () => h(Page) })]),
  }), { route: false })
  await flushPromises()
  return wrapper
}
const words = (wrapper: Awaited<ReturnType<typeof mount>>) => wrapper.findAll('p').map(node => node.text())
const goTo = (name: string) => {
  route.name = `${name}___el`
}

afterEach(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  clearNuxtData()
  goTo('account')
  surface.value = 'store'
  seen.mounts = 0
})

describe.each(['test', 'webside', 'ekfyseosfyteias'])('a page of the account in the design of %s', (schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
  })

  it.each([
    ['nobody saved the page', () => NOT_SAVED],
    ['its document cannot be read', () => Promise.reject(new Error('no answer'))],
    ['its document holds nothing but the page', () => answer([makeBuilderSection({ componentType: 'account_overview' })])],
  ])('is itself alone, with no place kept, when %s', async (_, saved) => {
    api.routes({ [OVERVIEW]: saved })
    const wrapper = await mount()
    expect(wrapper.get('main').element.children).toHaveLength(1)
    expect(words(wrapper)).toEqual(['the page'])
  })

  it('stands first, once, whatever the document says, above those of the short list alone', async () => {
    const overview = makeBuilderSection({ id: 'overview', componentType: 'account_overview' })
    api.routes({ [OVERVIEW]: answer([text('first'), makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'no hero here' } }), overview, makeBuilderSection({ id: 'mine', componentType: 'product_suggestions' }), overview, text('last')]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the page', 'first', 'last']))
    expect(wrapper.text()).toBe('the pagefirstlast')
    expect(seen.mounts).toBe(1)
  })

  it('reads the overview\'s document there and the shared one on every other page, once, and draws no page anew', async () => {
    api.routes({ [OVERVIEW]: answer([text('of the overview')]), [OTHERS]: answer([text('of the others')]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the page', 'of the overview']))
    expect(api.callsTo(OTHERS)).toHaveLength(0)

    goTo('account-orders')
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the page', 'of the others']))
    const drawn = wrapper.findAll('p')[1]!.element
    goTo('account-orders-id')
    await flushPromises()
    expect(wrapper.findAll('p')[1]!.element).toBe(drawn)
    expect([api.callsTo(OVERVIEW).length, api.callsTo(OTHERS).length, seen.mounts]).toEqual([1, 1, 1])
  })

  it('leaves a video in a text a link, so no other site is on the page', async () => {
    api.routes({ [OVERVIEW]: answer([makeBuilderSection({ id: 'video', componentType: 'rich_text', props: { content: '<p>Δείτε το</p><p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>' }, embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }] })]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Δείτε το'))
    expect(wrapper.find('iframe, button.embed-facade').exists()).toBe(false)
    expect(wrapper.find('a[href*="AAAAAAAAAAA"]').exists()).toBe(true)
  })

  it('stays, with the sections around it, when one of them throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.routes({ [OVERVIEW]: answer([text('first'), makeBuilderSection({ id: 'throws', componentType: 'cta_banner' }), text('last')]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the page', 'first', 'last']))
  })
})

it('is there while its sections wait for one that never finishes, which they do no longer than they are given', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  api.routes({ [OVERVIEW]: answer([text('first'), makeBuilderSection({ id: 'waits', componentType: 'media_text' }), text('last')]) })
  const wrapper = await mount()
  await vi.advanceTimersByTimeAsync(PRIVATE_SECTIONS_TOGETHER_MS - 100)
  expect(words(wrapper)).toEqual(['the page'])
  await vi.advanceTimersByTimeAsync(200)
  expect(words(wrapper)).toEqual(['the page', 'first', 'last'])
})

it('waits for no document: the page is there while it is read', async () => {
  let answerNow = (_: unknown) => {}
  api.routes({ [OVERVIEW]: () => new Promise((resolve) => {
    answerNow = resolve
  }) })
  const wrapper = await mount()
  expect(words(wrapper)).toEqual(['the page'])
  answerNow(answer([text('late')]))
  await vi.waitFor(() => expect(words(wrapper)).toEqual(['the page', 'late']))
})

it.each([
  ['under an address that holds a key', '/account/password/reset/key/9-a-key', []],
  ['when the page to go on to holds one', '/account/login?next=/cart/recover/9-a-key', []],
  ['but on any other', '/account/login?next=/cart', ['/api/pay-way']],
])('asks the store for nothing on a section\'s behalf %s', async (_, address, asked) => {
  api.routes({ '/api/builder/pages/sign-in': answer([text('first'), makeBuilderSection({ id: 'promises', componentType: 'store_assurances' }), text('last')]), '/api/pay-way': [], '/api/shipping/*': [], '/api/settings/*': {} })
  goTo('account-login')
  route.fullPath = address
  const wrapper = await mountSuspended(defineComponent({ setup: () => () => h('main', [h(AuthPage, null, { default: () => h(Page) })]) }), { route: false })
  await vi.waitFor(() => expect(wrapper.findAll('p').map(node => node.text())).toEqual(['the page', 'first', 'last']))
  expect(api.callsTo('/api/pay-way').map(({ url }) => url)).toEqual(asked)
  route.fullPath = '/account'
})

it.each([
  ['account-login', 'sign-in'],
  ['account-provider-callback', 'sign-in'],
  ['account-2fa-reauthenticate-totp', 'sign-in'],
  ['account-signup', 'sign-up'],
  ['account-signup-passkey-create', 'sign-up'],
  ['account-provider-signup', 'sign-up'],
])('has the sections of its template on %s: %s', async (name, template) => {
  api.routes({ '/api/builder/pages/sign-in': answer([text('sign-in')]), '/api/builder/pages/sign-up': answer([text('sign-up')]) })
  goTo(name)
  const wrapper = await mountSuspended(defineComponent({ setup: () => () => h('main', [h(AuthPage, null, { default: () => h(Page) })]) }), { route: false })
  await vi.waitFor(() => expect(wrapper.findAll('p').map(node => node.text())).toEqual(['the page', template]))
})

it('is marked on the editor\'s canvas as the section that stands for it, and nowhere else', async () => {
  api.routes({ [OVERVIEW]: answer([makeBuilderSection({ id: 'the-anchor', componentType: 'account_overview' }), text('below')]), [OTHERS]: answer([makeBuilderSection({ id: 'the-page', componentType: 'account_page' })]) })
  const live = await mount()
  await vi.waitFor(() => expect(words(live)).toEqual(['the page', 'below']))
  expect(live.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)

  clearNuxtData()
  surface.value = 'canvas'
  const canvas = await mount()
  const marked = () => canvas.get('#page').element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
  await vi.waitFor(() => expect(marked()).toBe('the-anchor'))
  goTo('account-orders')
  await vi.waitFor(() => expect(marked()).toBe('the-page'))
})

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the order confirmation in the design of %s', (schemaName) => {
  const CONFIRMATION = '/api/builder/pages/checkout-success'
  beforeEach(() => {
    setTenant({ schemaName })
    confirmation.draw = Promise.withResolvers<undefined>()
  })
  const mountConfirmation = async () => {
    const wrapper = await mountSuspended(defineComponent({ setup: () => () => h('main', [h(ConfirmationPage)]) }), { route: false })
    await flushPromises()
    return wrapper
  }

  it('comes before the store\'s sections, which wait for it in their place', async () => {
    api.routes({ [CONFIRMATION]: answer([text('first'), makeBuilderSection({ id: 'order', componentType: 'order_confirmation' }), text('last')]) })
    const wrapper = await mountConfirmation()
    await vi.waitFor(() => expect(wrapper.find('.h-lvh').exists()).toBe(true))
    expect(words(wrapper)).toEqual([])

    confirmation.draw.resolve(undefined)
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the order', 'first', 'last']))
    // As on the cart, bands of the page's own width, without a second breadcrumb.
    expect(wrapper.find('nav').exists()).toBe(false)
  })

  it('keeps no place on a store that saved no such page', async () => {
    api.routes({ [CONFIRMATION]: NOT_SAVED })
    const wrapper = await mountConfirmation()
    confirmation.draw.resolve(undefined)
    await vi.waitFor(() => expect(words(wrapper)).toEqual(['the order']))
    expect(wrapper.get('main').element.children).toHaveLength(1)
  })

  it('sets the document title for the page regardless of the design body', async () => {
    document.title = ''
    api.routes({ [CONFIRMATION]: NOT_SAVED })
    await mountConfirmation()
    await vi.waitFor(() => expect(document.title).toContain(componentTexts(confirmationSource, 'ConfirmationPage.vue').t('title')))
  })
})
