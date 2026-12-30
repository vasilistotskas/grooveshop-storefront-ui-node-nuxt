/**
 * A browser with web push for a `test/nuxt` spec: the service worker
 * container, `PushManager` and `Notification`, holding one subscription at
 * most, as a real browser does for an origin. `removeFakePush` takes them
 * away again, so call it in `afterEach`.
 */
import { vi } from 'vitest'

/** The store's VAPID key and its bytes, chosen so the base64url form uses both of its own characters. */
export const PUSH_KEY = 'BAEC-_8'
/** Another key, for a subscription made before the store's changed. */
export const OLD_PUSH_KEY = 'BAkJ'

const KEY_BYTES: Record<string, number[]> = {
  [PUSH_KEY]: [4, 1, 2, 251, 255],
  [OLD_PUSH_KEY]: [4, 9, 9],
}

export const SUBSCRIPTION_KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }

export function fakePush({ answer = 'granted' }: { answer?: NotificationPermission } = {}) {
  let permission: NotificationPermission = 'default'
  let registered = false
  let held: ReturnType<typeof makeSubscription> | null = null
  let made = 0

  function makeSubscription(key: string) {
    const endpoint = `https://push.example/${++made}`
    const subscription = {
      endpoint,
      options: { userVisibleOnly: true, applicationServerKey: new Uint8Array(KEY_BYTES[key]!).buffer },
      toJSON: () => ({ endpoint, keys: SUBSCRIPTION_KEYS }),
      unsubscribe: vi.fn(async () => {
        if (held === subscription) held = null
        return true
      }),
    }
    return subscription
  }

  const subscribe = vi.fn(async ({ applicationServerKey }: PushSubscriptionOptionsInit) => {
    held = makeSubscription(applicationServerKey as string)
    return held
  })
  let onScreen: { close: ReturnType<typeof vi.fn> }[] = []
  const getSubscription = vi.fn(async () => held)
  const getNotifications = vi.fn(async () => [...onScreen])
  const registration = {
    pushManager: { getSubscription, subscribe },
    getNotifications,
  }
  const getRegistration = vi.fn(async () => registered ? registration : undefined)
  const register = vi.fn(async (_path: string, _options: RegistrationOptions) => {
    registered = true
    return registration
  })
  const requestPermission = vi.fn(async () => {
    permission = answer
    return answer
  })

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register,
      getRegistration,
      ready: Promise.resolve(registration),
    },
  })
  vi.stubGlobal('PushManager', {})
  const shown: string[] = []
  // A constructor, as the browser's is: what asks whether notices can be shown makes one.
  vi.stubGlobal('Notification', class {
    static get permission() {
      return permission
    }

    static requestPermission = requestPermission

    constructor(title: string) {
      shown.push(title)
    }

    close() {}
  })

  return {
    getNotifications,
    getSubscription,
    /** The titles of the notices a page made itself. */
    shown,
    register,
    getRegistration,
    requestPermission,
    subscribe,
    /** A notice the push worker has on screen. */
    showNotice() {
      const notice = { close: vi.fn(() => {
        onScreen = onScreen.filter(other => other !== notice)
      }) }
      onScreen.push(notice)
      return notice
    },
    /** The subscription the browser holds now, or `null`. */
    get subscription() {
      return held
    },
    get permission() {
      return permission
    },
    set permission(value: NotificationPermission) {
      permission = value
    },
    /** A browser that switched notices on earlier, with `key`. */
    seed(key = PUSH_KEY) {
      registered = true
      permission = 'granted'
      held = makeSubscription(key)
      return held
    },
  }
}

export function removeFakePush(): void {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.unstubAllGlobals()
}
