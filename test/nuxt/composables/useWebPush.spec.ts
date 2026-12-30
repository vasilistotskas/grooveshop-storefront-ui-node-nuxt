import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { OLD_PUSH_KEY, PUSH_KEY, SUBSCRIPTION_KEYS, fakePush, removeFakePush } from '~~/test/helpers/webPush'

/**
 * What this browser can do with the store's notices (`useWebPush`), and how
 * they are taken back when the shopper is gone (`app/utils/webPush.ts`).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { loggedIn, user, preview } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(true), user: ref<{ id: number } | null>({ id: 7 }), preview: { page: null as string | null } }
})
mockNuxtImport('$api', () => api)
mockNuxtImport('usePrivatePreview', () => () => preview.page)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user,
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: vi.fn(),
  clear: vi.fn(),
}))

const SUBSCRIBE = '/api/notification/push/subscribe'
const UNSUBSCRIBE = '/api/notification/push/unsubscribe'
const DEVICES = '/api/notification/push/devices'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

const device = (id: number, current: boolean): PushDevice => ({
  id,
  family: 'Chrome',
  language: 'el',
  created: '2026-01-02T10:00:00+02:00',
  lastDelivered: null,
  current,
})

function store({ webPush = true, vapidPublicKey = PUSH_KEY } = {}) {
  setTenant({ vapidPublicKey, features: { ...validTenantConfig('test.local').features, webPush } })
}

/** A browser that says it is `userAgent`, with `touches` fingers, installed or in a tab. */
function browser(userAgent: string, { touches = 0, standalone = false } = {}) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: touches })
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: standalone && query === '(display-mode: standalone)' }) as MediaQueryList)
}

beforeEach(() => {
  api.mockReset()
  api.routes({ [SUBSCRIBE]: {}, [UNSUBSCRIBE]: {}, [DEVICES]: [] })
  loggedIn.value = true
  user.value = { id: 7 }
  preview.page = null
  store()
  clearNuxtState(['web-push-status', 'web-push-busy', 'web-push-devices', 'web-push-devices-failed'])
})

afterEach(() => {
  removeFakePush()
  Reflect.deleteProperty(navigator, 'maxTouchPoints')
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useWebPush: what the browser can do', () => {
  it.each([
    ['the store has notices off', () => store({ webPush: false })],
    ['the store has no key', () => store({ vapidPublicKey: '' })],
    ['nobody is signed in', () => { loggedIn.value = false }],
  ])('offers nothing while %s', async (_case, arrange) => {
    fakePush().seed()
    arrange()
    const { state, refresh } = useWebPush()

    await refresh()

    expect(state.value).toBe('unavailable')
  })

  it.each([
    ['a browser without web push', 'unavailable', MAC, {}],
    ['an iPhone in a tab', 'homeScreen', IPHONE, {}],
    ['an iPad asking for the desktop site', 'homeScreen', MAC, { touches: 5 }],
    ['an iPhone too old for it, on the home screen', 'unavailable', IPHONE, { standalone: true }],
  ] as const)('for %s says %s', async (_case, expected, userAgent, options) => {
    browser(userAgent, options)
    const { state, refresh } = useWebPush()

    await refresh()

    expect(state.value).toBe(expected)
  })

  it.each([
    ['off without a subscription', 'off', () => fakePush()],
    ['on with a subscription made with the store\'s key', 'on', () => fakePush().seed()],
    ['off with a subscription made with another key', 'off', () => fakePush().seed(OLD_PUSH_KEY)],
    ['refused once the customer said no', 'refused', () => { fakePush().permission = 'denied' }],
  ] as const)('is %s', async (_case, expected, arrange) => {
    arrange()
    const { state, refresh } = useWebPush()

    await refresh()

    expect(state.value).toBe(expected)
    expect(api).not.toHaveBeenCalled()
  })

  it('reads without registering the worker or asking the question', async () => {
    const push = fakePush()

    await useWebPush().refresh()

    expect(push.register).not.toHaveBeenCalled()
    expect(push.requestPermission).not.toHaveBeenCalled()
  })

  it('shows the switch off in the private preview, and registers nothing', async () => {
    const push = fakePush()
    preview.page = 'account'
    const { state, sync, enable } = useWebPush()

    await sync()
    await enable()

    expect(state.value).toBe('off')
    expect(push.register).not.toHaveBeenCalled()
    expect(push.requestPermission).not.toHaveBeenCalled()
  })
})

describe('useWebPush: switching on', () => {
  it('asks, registers the worker, subscribes with the store\'s key and tells Django', async () => {
    const push = fakePush()
    const { state, enable } = useWebPush()

    await enable()

    expect(state.value).toBe('on')
    expect(push.register).toHaveBeenCalledExactlyOnceWith('/push-sw.js', { scope: '/', updateViaCache: 'none' })
    expect(push.subscribe).toHaveBeenCalledExactlyOnceWith({ userVisibleOnly: true, applicationServerKey: PUSH_KEY })
    expect(api.callsTo(SUBSCRIBE).map(call => call.options)).toEqual([expect.objectContaining({
      method: 'POST',
      body: { endpoint: push.subscription!.endpoint, keys: SUBSCRIPTION_KEYS, language: 'el' },
    })])
  })

  it.each([
    ['denied', 'refused'],
    ['default', 'off'],
  ] as const)('stays without a subscription when the question is answered %s', async (answer, expected) => {
    const push = fakePush({ answer })
    const { state, refresh, enable } = useWebPush()
    await refresh()

    await enable()

    expect(state.value).toBe(expected)
    expect(push.register).not.toHaveBeenCalled()
    expect(api).not.toHaveBeenCalled()
  })

  it('takes the subscription back when Django refuses, and says so to the caller', async () => {
    const push = fakePush()
    api.routes({ [SUBSCRIBE]: failWith(400) })
    const { state, enable } = useWebPush()

    await expect(enable()).rejects.toMatchObject({ status: 400 })

    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })

  it('drops a subscription made with another key and makes it again', async () => {
    const push = fakePush()
    const old = push.seed(OLD_PUSH_KEY)

    await useWebPush().enable()

    expect(old.unsubscribe).toHaveBeenCalledOnce()
    expect(push.subscribe).toHaveBeenCalledOnce()
    expect(push.subscription!.endpoint).not.toBe(old.endpoint)
  })

  it('keeps a subscription made with the store\'s key', async () => {
    const push = fakePush()
    const held = push.seed()

    await useWebPush().enable()

    expect(push.subscribe).not.toHaveBeenCalled()
    expect(push.subscription).toBe(held)
  })

  it('takes a second press as part of the first, busy meanwhile', async () => {
    const push = fakePush()
    const { state, enable } = useWebPush()

    const first = enable()
    const second = enable()
    expect(state.value).toBe('busy')
    await Promise.all([first, second])

    expect(push.requestPermission).toHaveBeenCalledOnce()
    expect(api.callsTo(SUBSCRIBE)).toHaveLength(1)
  })

  it('asks the browser\'s question within the press itself', async () => {
    const push = fakePush()
    const { enable } = useWebPush()

    const press = enable()

    expect(push.requestPermission).toHaveBeenCalledOnce()
    await press
  })

  it('registers nothing for whoever signed in while the question was open', async () => {
    const push = fakePush()
    const answer = Promise.withResolvers<NotificationPermission>()
    push.requestPermission.mockImplementation(async () => {
      push.permission = await answer.promise
      return push.permission
    })
    const { state, enable } = useWebPush()

    const press = enable()
    useState<number>(SHOPPER_TURN_STATE).value++
    answer.resolve('granted')
    await press

    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })

  it('keeps nothing for a shopper who signed out while it was on its way', async () => {
    const push = fakePush()
    api.routes({ [SUBSCRIBE]: () => {
      useState<number>(SHOPPER_TURN_STATE).value++
    } })
    const { state, enable } = useWebPush()

    await enable()

    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })
})

describe('useWebPush: switching off and removing', () => {
  it('tells Django and drops the subscription', async () => {
    const push = fakePush()
    const { endpoint } = push.seed()
    const { state, disable } = useWebPush()

    await disable()

    expect(api.callsTo(UNSUBSCRIBE).map(call => call.options.body)).toEqual([{ endpoint }])
    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })

  it('drops the subscription even when Django fails, and says so to the caller', async () => {
    const push = fakePush()
    push.seed()
    api.routes({ [UNSUBSCRIBE]: failWith(502) })

    await expect(useWebPush().disable()).rejects.toMatchObject({ status: 502 })

    expect(push.subscription).toBeNull()
  })

  it('removes another device, keeping this browser\'s', async () => {
    const push = fakePush()
    push.seed()
    api.routes({ [DEVICES]: [device(1, true), device(2, false)], [`${DEVICES}/2`]: {} })
    const { devices, loadDevices, remove } = useWebPush()
    await loadDevices()

    await remove(device(2, false))

    expect(api.callsTo(`${DEVICES}/2`).map(call => call.options.method)).toEqual(['DELETE'])
    expect(devices.value).toEqual([device(1, true)])
    expect(push.subscription).not.toBeNull()
  })

  it('takes this browser\'s subscription with its own device', async () => {
    const push = fakePush()
    push.seed()
    api.routes({ [`${DEVICES}/1`]: {} })
    const { state, remove } = useWebPush()

    await remove(device(1, true))

    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })
})

describe('useWebPush: the settings page opening', () => {
  it.each([
    ['the store\'s key', PUSH_KEY],
    ['a key the store has replaced', OLD_PUSH_KEY],
  ])('drops a subscription with %s that Django no longer lists, and registers nothing', async (_case, key) => {
    const push = fakePush()
    push.seed(key)
    // Removed from another device: the list holds the others alone.
    api.routes({ [DEVICES]: [device(2, false)] })
    const { state, sync } = useWebPush()

    await sync()

    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })

  it('registers nobody who did not press after an unsubscribe that failed', async () => {
    const push = fakePush()
    push.seed().unsubscribe.mockRejectedValue(new Error('the push service is down'))
    await forgetPushDevice()
    // The next shopper of this browser, whose devices do not hold it.
    user.value = { id: 8 }
    useState<number>(SHOPPER_TURN_STATE).value++
    const { state, sync } = useWebPush()

    await sync()

    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(state.value).toBe('off')
  })

  it('leaves a device Django lists with the store\'s key as it is', async () => {
    const push = fakePush()
    const held = push.seed()
    api.routes({ [DEVICES]: [device(1, true)] })
    const { state, sync } = useWebPush()

    await sync()

    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(push.subscription).toBe(held)
    expect(state.value).toBe('on')
  })

  it('replaces the subscription of a listed device whose key the store has replaced', async () => {
    const push = fakePush()
    const old = push.seed(OLD_PUSH_KEY)
    api.routes({ [DEVICES]: [device(1, true)] })
    const { state, sync } = useWebPush()

    await sync()

    expect(old.unsubscribe).toHaveBeenCalledOnce()
    expect(api.callsTo(SUBSCRIBE).map(call => call.options.body.endpoint)).toEqual([push.subscription!.endpoint])
    expect(push.requestPermission).not.toHaveBeenCalled()
    expect(state.value).toBe('on')
  })

  it('takes the new subscription back when Django fails it, without rejecting', async () => {
    const push = fakePush()
    push.seed(OLD_PUSH_KEY)
    api.routes({ [DEVICES]: [device(1, true)], [SUBSCRIBE]: failWith(502) })
    const { state, sync } = useWebPush()

    await sync()

    expect(push.subscription).toBeNull()
    expect(state.value).toBe('off')
  })

  it('keeps the subscription a press made while the list was out', async () => {
    const push = fakePush()
    push.seed(OLD_PUSH_KEY)
    const list = Promise.withResolvers<PushDevice[]>()
    api.routes({ [SUBSCRIBE]: {}, [DEVICES]: () => list.promise })
    const { state, sync, enable } = useWebPush()
    const opening = sync()
    await vi.waitFor(() => expect(api.callsTo(DEVICES)).toHaveLength(1))

    await enable()
    const made = push.subscription
    list.resolve([])
    await opening

    expect(push.subscription).toBe(made)
    expect(state.value).toBe('on')
  })

  it('leaves a press still under way alone', async () => {
    const push = fakePush()
    const held = push.seed(OLD_PUSH_KEY)
    const list = Promise.withResolvers<PushDevice[]>()
    api.routes({ [SUBSCRIBE]: {}, [DEVICES]: () => list.promise })
    const answer = Promise.withResolvers<NotificationPermission>()
    push.requestPermission.mockImplementation(() => answer.promise)
    const { state, sync, enable } = useWebPush()
    const opening = sync()
    await vi.waitFor(() => expect(api.callsTo(DEVICES)).toHaveLength(1))

    const press = enable()
    list.resolve([])
    await opening

    expect(held.unsubscribe).not.toHaveBeenCalled()
    expect(state.value).toBe('busy')
    answer.resolve('default')
    await press
  })

  it('leaves the browser alone in the private preview, whose list is a sample', async () => {
    const push = fakePush()
    const held = push.seed()
    preview.page = 'account'

    await useWebPush().sync()

    expect(push.subscription).toBe(held)
  })

  it('does not guess when the devices could not be read', async () => {
    const push = fakePush()
    const held = push.seed()
    api.routes({ [DEVICES]: failWith(502) })
    const { devicesFailed, sync } = useWebPush()

    await sync()

    expect(devicesFailed.value).toBe(true)
    expect(api.callsTo(SUBSCRIBE)).toEqual([])
    expect(push.subscription).toBe(held)
  })
})

describe('forgetPushDevice', () => {
  it('tells Django while the session counts, then drops the subscription', async () => {
    const push = fakePush()
    const held = push.seed()
    api.routes({ [UNSUBSCRIBE]: () => {
      expect(held.unsubscribe).not.toHaveBeenCalled()
    } })

    await forgetPushDevice()

    expect(api.callsTo(UNSUBSCRIBE).map(call => call.options.body)).toEqual([{ endpoint: held.endpoint }])
    await vi.waitFor(() => expect(push.subscription).toBeNull())
  })

  it('drops the subscription when Django fails, without rejecting', async () => {
    const push = fakePush()
    push.seed()
    api.routes({ [UNSUBSCRIBE]: failWith(502) })

    await expect(forgetPushDevice()).resolves.toBeUndefined()

    expect(push.subscription).toBeNull()
  })

  it('waits two seconds for a Django that does not answer, and no longer', async () => {
    vi.useFakeTimers()
    const push = fakePush()
    push.seed()
    api.routes({ [UNSUBSCRIBE]: () => new Promise(() => {}) })
    let done = false

    void forgetPushDevice().then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(1999)
    expect(done).toBe(false)
    expect(push.subscription).not.toBeNull()
    await vi.advanceTimersByTimeAsync(1)

    expect(done).toBe(true)
    expect(push.subscription).toBeNull()
  })

  it('asks nothing for a browser that holds nothing', async () => {
    fakePush()

    await forgetPushDevice()

    expect(api).not.toHaveBeenCalled()
  })

  it('does not wait for a push service that does not answer', async () => {
    const push = fakePush()
    const held = push.seed()
    held.unsubscribe.mockImplementation(() => new Promise(() => {}))
    vi.useFakeTimers()

    await forgetPushDevice()

    expect(api.callsTo(UNSUBSCRIBE)).toHaveLength(1)
  })
})

describe('dropPushSubscription', () => {
  it('closes the notices still on screen', async () => {
    const push = fakePush()
    push.seed()
    const notices = [push.showNotice(), push.showNotice()]

    await dropPushSubscription()

    expect(notices.map(notice => notice.close.mock.calls.length)).toEqual([1, 1])
    expect(push.subscription).toBeNull()
  })

  it('answers after two seconds when the push service does not', async () => {
    vi.useFakeTimers()
    const push = fakePush()
    push.seed().unsubscribe.mockImplementation(() => new Promise(() => {}))
    let done = false

    void dropPushSubscription().then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(PUSH_DROP_TIMEOUT_MS - 1)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)

    expect(done).toBe(true)
  })
})

describe('dropFormerShopperPush', () => {
  it('forgets what the page read for them, their notices and their subscription', async () => {
    const push = fakePush()
    push.seed()
    const notice = push.showNotice()
    api.routes({ [DEVICES]: [device(1, true)] })
    const { state, devices, loadDevices, refresh } = useWebPush()
    await refresh()
    await loadDevices()

    await dropFormerShopperPush({ signedIn: false })

    expect([devices.value, state.value]).toEqual([null, 'unavailable'])
    expect(notice.close).toHaveBeenCalledOnce()
    expect(push.subscription).toBeNull()
  })

  it('leaves a signed-in shopper the subscription Django holds for their session, not the notices', async () => {
    const push = fakePush()
    const held = push.seed()
    const notice = push.showNotice()
    api.routes({ [DEVICES]: [device(1, true)] })

    await dropFormerShopperPush({ signedIn: true })

    expect(push.subscription).toBe(held)
    expect(notice.close).toHaveBeenCalledOnce()
  })

  it.each([
    ['holds it for nobody signed in here', [device(2, false)]],
    ['cannot be asked', failWith(502)],
  ])('drops one that Django %s', async (_case, answer) => {
    const push = fakePush()
    push.seed()
    api.routes({ [DEVICES]: answer })

    await dropFormerShopperPush({ signedIn: true })

    expect(push.subscription).toBeNull()
  })

  it('has unsubscribed by the time it answers when Django does not', async () => {
    vi.useFakeTimers()
    const push = fakePush()
    push.seed()
    api.routes({ [DEVICES]: () => new Promise(() => {}) })
    let heldWhenDone: unknown = 'not done'

    void dropFormerShopperPush({ signedIn: true }).then(() => {
      heldWhenDone = push.subscription
    })
    await vi.advanceTimersByTimeAsync(PUSH_DROP_TIMEOUT_MS)

    expect(heldWhenDone).toBeNull()
  })

  // A sign-in's navigation and an account swap's reload wait for this.
  it.each(['getRegistration', 'getNotifications', 'getSubscription'] as const)('answers within its limit when the browser never answers %s', async (call) => {
    vi.useFakeTimers()
    const push = fakePush()
    push.seed()
    push[call].mockImplementation(() => new Promise<never>(() => {}))
    let done = false

    void dropFormerShopperPush({ signedIn: true }).then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(PUSH_DROP_TIMEOUT_MS)

    expect(done).toBe(true)
  })

  it('holds its caller for one limit at most, Django and the push service both silent', async () => {
    vi.useFakeTimers()
    const push = fakePush()
    push.seed().unsubscribe.mockImplementation(() => new Promise(() => {}))
    api.routes({ [DEVICES]: () => new Promise(() => {}) })
    let done = false

    void dropFormerShopperPush({ signedIn: true }).then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(PUSH_DROP_TIMEOUT_MS)

    expect(done).toBe(true)
  })

  it.each(['default', 'denied'] as const)('looks no worker up in a browser whose permission is %s', async (permission) => {
    const push = fakePush()
    push.permission = permission

    await dropFormerShopperPush({ signedIn: false })

    expect(push.getRegistration).not.toHaveBeenCalled()
  })
})
