/**
 * What this browser holds of web push, and taking it back. Nothing here
 * registers the worker or asks the browser's question (`useWebPush` does,
 * on a press), so every function is safe to call on any page.
 */

export function pushSupported(): boolean {
  return import.meta.client
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
}

/**
 * The push worker's registration, without making one. Looked up only where it
 * can hold anything: a subscription and a shown notice both need the
 * permission, and a browser ends the subscription when it is taken back. So a
 * browser that has not given it costs no more than reading that it has not.
 */
async function pushRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!pushSupported() || Notification.permission !== 'granted') return undefined
  return await navigator.serviceWorker.getRegistration(PUSH_WORKER_SCOPE)
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  try {
    const registration = await pushRegistration()
    return await registration?.pushManager.getSubscription() ?? null
  }
  catch (error) {
    log.warn({ tag: 'web-push', message: 'Could not read the subscription', error })
    return null
  }
}

/** `work`'s answer, or `undefined` once it has had `limit` ms or has failed. It goes on either way. */
async function inTime<T>(work: Promise<T>, limit: number, failure: string): Promise<T | undefined> {
  const failed = work.catch((error: unknown) => {
    log.warn({ tag: 'web-push', message: failure, error })
    return undefined
  })
  return Promise.race([
    failed,
    new Promise<undefined>(resolve => setTimeout(resolve, limit)),
  ])
}

async function takeBack(keeps: (endpoint: string) => Promise<boolean>): Promise<void> {
  const registration = await pushRegistration()
  if (!registration) return
  for (const notice of await registration.getNotifications()) notice.close()
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription || await keeps(subscription.endpoint)) return
  await subscription.unsubscribe()
}

/**
 * Closes the notices on screen, then takes the subscription back unless `keeps`
 * says it stays. Never rejects, and answers within `PUSH_DROP_TIMEOUT_MS`
 * whatever the browser or its push service does: a sign-in's navigation and an
 * account swap's reload wait for it. Past that it is left to finish by itself.
 */
async function emptyBrowser(keeps: (endpoint: string) => Promise<boolean>): Promise<void> {
  await inTime(takeBack(keeps), PUSH_DROP_TIMEOUT_MS, 'Could not drop the subscription')
}

const keepNone = async () => false

/** Whether Django holds `endpoint` for this session: the shopper signed in switched it on. */
async function heldForSession(endpoint: string): Promise<boolean> {
  const devices = await inTime($api<PushDevice[]>('/api/notification/push/devices', {
    method: 'POST',
    body: { endpoint },
  }), PUSH_ASK_TIMEOUT_MS, 'Django was not asked about this device')
  return devices?.some(device => device.current) ?? false
}

/** Takes the browser's subscription and its notices back (`emptyBrowser`). */
export async function dropPushSubscription(): Promise<void> {
  await emptyBrowser(keepNone)
}

/**
 * Drops what this browser holds for a former customer: what the page read of
 * web push for them, the notices still on screen and the subscription. Called
 * wherever it is learnt that nobody, or somebody else, is signed in. Somebody
 * signed in keeps a subscription Django holds for their session (another tab
 * of the same sign-in switched it on). Never rejects.
 */
export async function dropFormerShopperPush({ signedIn }: { signedIn: boolean }): Promise<void> {
  clearNuxtState(Object.values(PUSH_STATE))
  await emptyBrowser(signedIn ? heldForSession : keepNone)
}

async function forgetAtDjango(): Promise<void> {
  const subscription = await currentPushSubscription()
  if (!subscription) return
  await $api('/api/notification/push/unsubscribe', {
    method: 'POST',
    body: { endpoint: subscription.endpoint },
  })
}

/**
 * For a sign-out, called while the session still counts: Django forgets this
 * device, and the browser's subscription is dropped whatever it answers.
 * Never rejects, waits `PUSH_FORGET_TIMEOUT_MS` for Django at most and not at
 * all for the browser's push service.
 */
export async function forgetPushDevice(): Promise<void> {
  await inTime(forgetAtDjango(), PUSH_FORGET_TIMEOUT_MS, 'Django was not told')
  void dropPushSubscription()
}
