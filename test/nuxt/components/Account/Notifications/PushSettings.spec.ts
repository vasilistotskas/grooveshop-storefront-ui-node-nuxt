import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import PushSettings from '~/components/Account/Notifications/PushSettings.vue'
import { failWith } from '~~/test/helpers/api'
import { inlineCopy, inlineT } from '~~/test/helpers/inlineCopy'
import { setTenant } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { PUSH_KEY, SUBSCRIPTION_KEYS, fakePush, removeFakePush } from '~~/test/helpers/webPush'

/**
 * The store's notices on the account's Notifications page: the switch for
 * this browser, what to do where it cannot be offered, and the devices that
 * get them. Both designs' pages draw this one component
 * (`Storefront/Account/Notifications.spec.ts`); what the browser can do is
 * `useWebPush.spec.ts`.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useToast', () => () => ({ add: toastAdd, remove: vi.fn(), update: vi.fn() }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(true),
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const SUBSCRIBE = '/api/notification/push/subscribe'
const UNSUBSCRIBE = '/api/notification/push/unsubscribe'
const DEVICES = '/api/notification/push/devices'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

const FILE = 'app/components/Account/Notifications/PushSettings.vue'
const copy = inlineCopy(FILE)
const t = inlineT(FILE)

const device = (id: number, over: Partial<PushDevice> = {}): PushDevice => ({
  id,
  family: 'Chrome',
  language: 'el',
  created: '2026-01-02T10:00:00+02:00',
  lastDelivered: null,
  current: false,
  ...over,
})

const PHONE = device(2, { family: 'Safari', lastDelivered: '2026-03-04T09:30:00+02:00' })

beforeEach(() => {
  api.routes({ [SUBSCRIBE]: {}, [UNSUBSCRIBE]: {}, [DEVICES]: [] })
  setTenant({ vapidPublicKey: PUSH_KEY, features: { ...validTenantConfig('test.local').features, webPush: true } })
  clearNuxtState(['web-push-status', 'web-push-busy', 'web-push-devices', 'web-push-devices-failed'])
})

afterEach(() => {
  removeFakePush()
  useTextOverrides().value = undefined
})

async function mountSettings() {
  const wrapper = await mountSuspended(PushSettings, { route: false })
  await flushPromises()
  return wrapper
}

const theSwitch = (wrapper: VueWrapper) => wrapper.get('[role="switch"]')
const button = (wrapper: VueWrapper, name: string) =>
  wrapper.findAll('button').find(candidate => candidate.attributes('aria-label') === name || candidate.text() === name)!

async function press(wrapper: VueWrapper, target: { trigger: (event: string) => Promise<void> }) {
  await target.trigger('click')
  await flushPromises()
}

describe('Account/Notifications/PushSettings', () => {
  it('draws nothing while the store has notices off', async () => {
    fakePush()
    setTenant({ vapidPublicKey: '' })

    const wrapper = await mountSettings()

    expect(wrapper.text()).toBe('')
    expect(api).not.toHaveBeenCalled()
  })

  it('says what is sent, and offers a switch that is off', async () => {
    const push = fakePush()

    const wrapper = await mountSettings()

    expect(wrapper.get('h2').text()).toBe(copy.title)
    expect(wrapper.text()).toContain(copy.lead)
    expect(wrapper.text()).toContain(copy.switch)
    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('false')
    expect(push.requestPermission).not.toHaveBeenCalled()
    expect(push.register).not.toHaveBeenCalled()
  })

  it('takes a store\'s title, and never its words for what is sent or for the switch', async () => {
    fakePush()
    useTextOverrides().value = { el: { 'components/Account/Notifications/PushSettings': { title: 'Τίτλος του καταστήματος', lead: 'Και προσφορές.', switch: 'Προσφορές' } } }

    const wrapper = await mountSettings()

    expect(wrapper.get('h2').text()).toBe('Τίτλος του καταστήματος')
    expect(wrapper.text()).toContain(copy.lead)
    expect(wrapper.text()).toContain(copy.switch)
    expect(wrapper.text()).not.toContain('Και προσφορές.')
  })

  it('switches this browser on from a press, and lists it', async () => {
    const push = fakePush()
    const wrapper = await mountSettings()
    api.routes({ [SUBSCRIBE]: {}, [DEVICES]: [device(1, { current: true })] })

    await press(wrapper, theSwitch(wrapper))

    expect(api.callsTo(SUBSCRIBE).map(call => call.options.body)).toEqual([
      { endpoint: push.subscription!.endpoint, keys: SUBSCRIPTION_KEYS, language: 'el' },
    ])
    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('true')
    expect(wrapper.findAll('li')).toHaveLength(1)
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('stays off and says so when the store refuses', async () => {
    const push = fakePush()
    const wrapper = await mountSettings()
    api.routes({ [SUBSCRIBE]: failWith(400), [DEVICES]: [] })

    await press(wrapper, theSwitch(wrapper))

    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('false')
    expect(push.subscription).toBeNull()
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: copy.error.enable, color: 'error' }))
  })

  it('switches this browser off', async () => {
    const push = fakePush()
    const held = push.seed()
    api.routes({ [DEVICES]: [device(1, { current: true })] })
    const wrapper = await mountSettings()
    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('true')
    api.routes({ [UNSUBSCRIBE]: {}, [DEVICES]: [] })

    await press(wrapper, theSwitch(wrapper))

    expect(api.callsTo(UNSUBSCRIBE).map(call => call.options.body)).toEqual([{ endpoint: held.endpoint }])
    expect(push.subscription).toBeNull()
    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('false')
    expect(wrapper.findAll('li')).toHaveLength(0)
  })

  it('shows off a browser whose device was removed elsewhere, and registers nothing', async () => {
    const push = fakePush()
    push.seed()
    api.routes({ [DEVICES]: [PHONE] })

    const wrapper = await mountSettings()

    expect(theSwitch(wrapper).attributes('aria-checked')).toBe('false')
    expect(push.subscription).toBeNull()
    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(push.requestPermission).not.toHaveBeenCalled()
  })

  it('tells an iPhone in a tab how to add the store to the home screen, in words', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    vi.spyOn(window, 'matchMedia').mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList)

    const wrapper = await mountSettings()

    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.findAll('ol > li').map(step => step.text())).toEqual([
      copy.home_screen.share,
      copy.home_screen.add,
      copy.home_screen.open,
    ])
  })

  it('says where the browser\'s own setting is after a refusal, with no switch', async () => {
    fakePush().permission = 'denied'

    const wrapper = await mountSettings()

    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.text()).toContain(copy.refused)
  })

  describe('the devices', () => {
    it('names each, marks this one and says when it last got a notice', async () => {
      fakePush().seed()
      api.routes({ [DEVICES]: [device(1, { current: true }), PHONE, device(3, { family: '' })] })

      const wrapper = await mountSettings()

      const [here, phone, unknown] = wrapper.findAll('li').map(row => row.text())
      expect(here).toContain('Chrome')
      expect(here).toContain(copy.devices.current)
      expect(here).toContain(copy.devices.never)
      expect(phone).toContain('Safari')
      expect(phone).toContain(copy.devices.last)
      expect(phone).not.toContain(copy.devices.current)
      expect(wrapper.get('time').attributes('datetime')).toBe('2026-03-04T07:30:00.000Z')
      expect(unknown).toContain(copy.devices.unknown)
    })

    it('removes another device and keeps this browser on', async () => {
      const push = fakePush()
      push.seed()
      api.routes({ [DEVICES]: [device(1, { current: true }), PHONE] })
      const wrapper = await mountSettings()

      await press(wrapper, button(wrapper, t('devices.remove_named', { device: 'Safari' })))

      expect(api.callsTo(`${DEVICES}/2`).map(call => call.options.method)).toEqual(['DELETE'])
      expect(wrapper.findAll('li')).toHaveLength(1)
      expect(push.subscription).not.toBeNull()
      expect(theSwitch(wrapper).attributes('aria-checked')).toBe('true')
    })

    it('switches this browser off when its own row is removed', async () => {
      const push = fakePush()
      push.seed()
      api.routes({ [DEVICES]: [device(1, { current: true })] })
      const wrapper = await mountSettings()

      await press(wrapper, button(wrapper, t('devices.remove_current', { device: 'Chrome' })))

      expect(push.subscription).toBeNull()
      expect(theSwitch(wrapper).attributes('aria-checked')).toBe('false')
      expect(wrapper.findAll('li')).toHaveLength(0)
    })

    it('drops a device the store no longer has, without a complaint', async () => {
      fakePush().seed()
      api.routes({ [DEVICES]: [device(1, { current: true }), PHONE], [`${DEVICES}/2`]: failWith(404) })
      const wrapper = await mountSettings()

      await press(wrapper, button(wrapper, t('devices.remove_named', { device: 'Safari' })))

      expect(wrapper.findAll('li')).toHaveLength(1)
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('keeps a device the store could not remove, and says so', async () => {
      fakePush().seed()
      api.routes({ [DEVICES]: [device(1, { current: true }), PHONE], [`${DEVICES}/2`]: failWith(502) })
      const wrapper = await mountSettings()

      await press(wrapper, button(wrapper, t('devices.remove_named', { device: 'Safari' })))

      expect(wrapper.findAll('li')).toHaveLength(2)
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: copy.error.remove, color: 'error' }))
    })

    it('says a list could not be read, and reads it again from a press', async () => {
      fakePush()
      api.routes({ [DEVICES]: failWith(502) })
      const wrapper = await mountSettings()
      expect(wrapper.text()).toContain(copy.devices.failed)
      api.routes({ [DEVICES]: [PHONE] })

      await press(wrapper, button(wrapper, copy.devices.retry))

      expect(wrapper.text()).not.toContain(copy.devices.failed)
      expect(wrapper.findAll('li')).toHaveLength(1)
    })
  })
})
