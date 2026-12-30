import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import SuccessPushOffer from '~/components/Checkout/SuccessPushOffer.vue'
import { failWith } from '~~/test/helpers/api'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { setTenant } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { PUSH_KEY, fakePush, removeFakePush } from '~~/test/helpers/webPush'

/**
 * The thank-you page's one offer of notices, to a signed-in buyer whose
 * browser has them off. Both designs' pages draw this one component
 * (`Storefront/CheckoutSuccess.spec.ts`).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { toastAdd, loggedIn } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { toastAdd: vi.fn(), loggedIn: ref(true) }
})
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useToast', () => () => ({ add: toastAdd, remove: vi.fn(), update: vi.fn() }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const SUBSCRIBE = '/api/notification/push/subscribe'
const copy = inlineCopy('app/components/Checkout/SuccessPushOffer.vue')

beforeEach(() => {
  loggedIn.value = true
  api.routes({ [SUBSCRIBE]: {} })
  setTenant({ vapidPublicKey: PUSH_KEY, features: { ...validTenantConfig('test.local').features, webPush: true } })
  clearNuxtState(['web-push-status', 'web-push-busy', 'web-push-devices', 'web-push-devices-failed'])
})

afterEach(() => {
  removeFakePush()
  useTextOverrides().value = undefined
})

async function mountOffer() {
  const wrapper = await mountSuspended(SuccessPushOffer, { route: false })
  await flushPromises()
  return wrapper
}

const switchOn = (wrapper: VueWrapper) => wrapper.findAll('button').find(button => button.text() === copy.switch_on)!

async function press(target: { trigger: (event: string) => Promise<void> }) {
  await target.trigger('click')
  await flushPromises()
}

describe('Checkout/SuccessPushOffer', () => {
  it('offers notices to a signed-in buyer whose browser has them off, asking nothing by itself', async () => {
    const push = fakePush()

    const wrapper = await mountOffer()

    expect(wrapper.text()).toContain(copy.title)
    expect(wrapper.text()).toContain(copy.lead)
    expect(push.requestPermission).not.toHaveBeenCalled()
    expect(push.register).not.toHaveBeenCalled()
    expect(api).not.toHaveBeenCalled()
  })

  it('takes a store\'s title, and never its words for what is sent', async () => {
    fakePush()
    useTextOverrides().value = { el: { 'components/Checkout/SuccessPushOffer': { title: 'Τίτλος του καταστήματος', lead: 'Και προσφορές.' } } }

    const wrapper = await mountOffer()

    expect(wrapper.text()).toContain('Τίτλος του καταστήματος')
    expect(wrapper.text()).toContain(copy.lead)
    expect(wrapper.text()).not.toContain('Και προσφορές.')
  })

  it.each([
    ['this browser has them on', () => fakePush().seed()],
    ['the browser refused', () => { fakePush().permission = 'denied' }],
    ['the store has them off', () => {
      fakePush()
      setTenant({ vapidPublicKey: '' })
    }],
    ['the buyer is a guest', () => {
      fakePush()
      loggedIn.value = false
    }],
  ])('draws nothing while %s', async (_case, arrange) => {
    arrange()

    const wrapper = await mountOffer()

    expect(wrapper.text()).toBe('')
  })

  it('switches them on from the press, says so and leaves', async () => {
    const push = fakePush()
    const wrapper = await mountOffer()

    await press(switchOn(wrapper))

    expect(push.requestPermission).toHaveBeenCalledOnce()
    expect(api.callsTo(SUBSCRIBE).map(call => call.options.body.endpoint)).toEqual([push.subscription!.endpoint])
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: copy.done, color: 'success' })
    expect(wrapper.text()).toBe('')
  })

  it('leaves when the buyer refuses the browser\'s question, and sends nothing', async () => {
    fakePush({ answer: 'denied' })
    const wrapper = await mountOffer()

    await press(switchOn(wrapper))

    expect(wrapper.text()).toBe('')
    expect(api).not.toHaveBeenCalled()
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('stays, and says so, when the store refuses', async () => {
    const push = fakePush()
    api.routes({ [SUBSCRIBE]: failWith(502) })
    const wrapper = await mountOffer()

    await press(switchOn(wrapper))

    expect(push.subscription).toBeNull()
    expect(wrapper.text()).toContain(copy.title)
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: copy.failed, color: 'error' }))
  })

  it('closes for this page alone: nothing is stored', async () => {
    fakePush()
    const wrapper = await mountOffer()
    const [close] = wrapper.findAll('button').filter(button => button.text() === '')

    await press(close!)

    expect(wrapper.text()).toBe('')
    expect(api).not.toHaveBeenCalled()
    expect((await mountOffer()).text()).toContain(copy.title)
  })
})
