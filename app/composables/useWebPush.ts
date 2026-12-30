/**
 * What this browser can do with the store's notices, the same for every
 * design:
 *
 * - `unavailable`: not offered (the store has them off or no key, nobody is
 *   signed in, or the browser has no web push)
 * - `homeScreen`: an iPhone or iPad in a normal tab, where Safari offers web
 *   push only to a store added to the home screen
 * - `refused`: the customer answered no to the browser's question
 * - `off` / `on`: whether this browser holds a subscription with the store's key
 * - `busy`: a change is on its way
 *
 * The worker is registered, and the browser's question asked, only from
 * `enable` (a press), and again for a subscription the browser already holds
 * (`resend`). Signing out takes the subscription back (`app/utils/webPush.ts`).
 */
export type WebPushState = 'unavailable' | 'homeScreen' | 'refused' | 'off' | 'on' | 'busy'

/** `applicationServerKey` as Django writes the key: base64url without padding. */
function base64Url(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

function usesKey(subscription: PushSubscription, key: string): boolean {
  const used = subscription.options.applicationServerKey
  return used !== null && base64Url(used) === key
}

function needsHomeScreen(): boolean {
  const os = operatingSystemOf(navigator.userAgent)
  // iPadOS asks for the desktop site and then says it is a Mac.
  const handheld = os === 'iOS' || os === 'iPadOS' || (os === 'macOS' && navigator.maxTouchPoints > 1)
  return handheld && !window.matchMedia('(display-mode: standalone)').matches
}

export function useWebPush() {
  const { loggedIn } = useUserSession()
  const tenantStore = useTenantStore()
  const featureOn = useStoreFeature('webPush')
  const preview = usePrivatePreview()
  const askedByShopper = useSameShopper()
  const nuxtApp = useNuxtApp()

  const status = useState<Exclude<WebPushState, 'busy'>>(PUSH_STATE.status, () => 'unavailable')
  const busy = useState(PUSH_STATE.busy, () => false)
  const devices = useState<PushDevice[] | null>(PUSH_STATE.devices, () => null)
  const devicesFailed = useState(PUSH_STATE.devicesFailed, () => false)

  const vapidPublicKey = computed(() => tenantStore.config?.vapidPublicKey ?? '')
  const offered = computed(() => loggedIn.value && featureOn.value && vapidPublicKey.value !== '')

  const state = computed<WebPushState>(() => {
    if (!offered.value) return 'unavailable'
    return busy.value ? 'busy' : status.value
  })

  async function browserState(): Promise<Exclude<WebPushState, 'busy'>> {
    // The editor's preview of a private page shows the switch, and off.
    if (preview) return 'off'
    if (!pushSupported()) return needsHomeScreen() ? 'homeScreen' : 'unavailable'
    if (Notification.permission === 'denied') return 'refused'
    const subscription = Notification.permission === 'granted' ? await currentPushSubscription() : null
    return subscription && usesKey(subscription, vapidPublicKey.value) ? 'on' : 'off'
  }

  /** Reads what the browser holds. Asks nothing and registers nothing. */
  async function refresh(): Promise<void> {
    if (!import.meta.client || !offered.value) return
    status.value = await browserState()
  }

  /**
   * The browser's subscription with the store's key, registered at Django;
   * one made with another key is dropped and made again. When Django refuses
   * or fails, the browser's is taken back, so the two never disagree.
   * Resolves `false` for a shopper who has signed out since `sameShopper` was
   * taken, and tells Django of nothing for them.
   */
  async function register(sameShopper: () => boolean): Promise<boolean> {
    const key = vapidPublicKey.value
    await navigator.serviceWorker.register(PUSH_WORKER_PATH, { scope: PUSH_WORKER_SCOPE, updateViaCache: 'none' })
    const registration = await navigator.serviceWorker.ready
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && !usesKey(subscription, key)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    // Django registers whoever's session asks: the browser's question can stay
    // open past a sign-out and another's sign-in.
    if (sameShopper()) {
      try {
        await $api('/api/notification/push/subscribe', {
          method: 'POST',
          body: {
            endpoint: subscription.endpoint,
            keys: subscription.toJSON().keys,
            language: nuxtApp.$i18n.locale.value,
          },
        })
      }
      catch (error) {
        await subscription.unsubscribe()
        throw error
      }
    }
    if (sameShopper()) return true
    await subscription.unsubscribe()
    return false
  }

  /** Switches notices on, from a press. Rejects when the browser or Django does. */
  async function enable(): Promise<void> {
    if (busy.value || preview || !offered.value) return
    const sameShopper = askedByShopper()
    busy.value = true
    try {
      // Asked before anything else is awaited, while the press still counts:
      // Safari shows the question only then.
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        status.value = permission === 'denied' ? 'refused' : 'off'
        return
      }
      status.value = await register(sameShopper) ? 'on' : 'off'
    }
    catch (error) {
      status.value = 'off'
      throw error
    }
    finally {
      busy.value = false
    }
  }

  /** Switches this browser off. It is off even when Django fails, which rejects. */
  async function disable(): Promise<void> {
    if (busy.value || preview) return
    busy.value = true
    try {
      const subscription = await currentPushSubscription()
      if (!subscription) return
      await $api('/api/notification/push/unsubscribe', {
        method: 'POST',
        body: { endpoint: subscription.endpoint },
      })
    }
    finally {
      await dropPushSubscription()
      status.value = 'off'
      busy.value = false
    }
  }

  /**
   * Sends the subscription this browser already holds again, after a change
   * that made Django remove the account's devices. Asks nothing and never
   * rejects.
   */
  async function resend(): Promise<void> {
    if (!import.meta.client || preview || busy.value || !offered.value) return
    if (!pushSupported() || Notification.permission !== 'granted') return
    const sameShopper = askedByShopper()
    busy.value = true
    try {
      if (!await currentPushSubscription()) return
      status.value = await register(sameShopper) ? 'on' : 'off'
    }
    catch (error) {
      log.warn({ tag: 'web-push', message: 'Could not send the subscription again', error })
      await dropPushSubscription()
      status.value = 'off'
    }
    finally {
      busy.value = false
    }
  }

  /** The customer's devices, this browser's marked `current`. A failed read sets `devicesFailed`. */
  async function loadDevices(): Promise<void> {
    if (!import.meta.client || !offered.value) return
    const sameShopper = askedByShopper()
    devicesFailed.value = false
    try {
      const endpoint = (await currentPushSubscription())?.endpoint
      const list = await $api<PushDevice[]>('/api/notification/push/devices', {
        method: 'POST',
        body: { endpoint },
      })
      if (sameShopper()) devices.value = list
    }
    catch (error) {
      log.warn({ tag: 'web-push', message: 'Could not load the devices', error })
      if (!sameShopper()) return
      devices.value = null
      devicesFailed.value = true
    }
  }

  /**
   * The settings page opening. A subscription Django does not hold (a changed
   * email removes every device), or one made with a key the store no longer
   * uses, is sent again.
   */
  async function sync(): Promise<void> {
    await refresh()
    await loadDevices()
    // A list that could not be read says nothing about what Django holds.
    if (devices.value === null) return
    const subscription = await currentPushSubscription()
    if (!subscription) return
    if (usesKey(subscription, vapidPublicKey.value) && devices.value.some(device => device.current)) return
    await resend()
    await loadDevices()
  }

  /** Removes one device; this browser's subscription goes with it. Rejects when Django does. */
  async function remove(device: PushDevice): Promise<void> {
    try {
      await $api(`/api/notification/push/devices/${device.id}`, { method: 'DELETE' })
    }
    catch (error) {
      // Gone already: Django also ends a device on its own (a changed email, an expired subscription).
      if (statusOf(error) !== 404) throw error
    }
    if (device.current) {
      await dropPushSubscription()
      status.value = 'off'
    }
    devices.value = devices.value?.filter(({ id }) => id !== device.id) ?? null
  }

  return { state, devices, devicesFailed, refresh, enable, disable, resend, sync, loadDevices, remove }
}
