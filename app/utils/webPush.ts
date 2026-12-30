/**
 * What this browser holds of web push, and taking it back. Nothing here
 * registers the worker or asks the browser's question (`useWebPush` does,
 * on a press), so every function is safe to call on any page: a browser
 * that never switched notices on answers that it holds nothing.
 */

export function pushSupported(): boolean {
  return import.meta.client
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration(PUSH_WORKER_SCOPE)
    return await registration?.pushManager.getSubscription() ?? null
  }
  catch (error) {
    log.warn({ tag: 'web-push', message: 'Could not read the subscription', error })
    return null
  }
}

/** Takes the browser's subscription back. Never rejects. */
export async function dropPushSubscription(): Promise<void> {
  const subscription = await currentPushSubscription()
  try {
    await subscription?.unsubscribe()
  }
  catch (error) {
    log.warn({ tag: 'web-push', message: 'Could not unsubscribe', error })
  }
}

/** Django's answer, or `undefined` once it has had `PUSH_FORGET_TIMEOUT_MS` or has failed. */
async function inTime<T>(request: Promise<T>): Promise<T | undefined> {
  const failed = request.catch((error: unknown) => {
    log.warn({ tag: 'web-push', message: 'Django was not told', error })
    return undefined
  })
  return Promise.race([
    failed,
    new Promise<undefined>(resolve => setTimeout(resolve, PUSH_FORGET_TIMEOUT_MS)),
  ])
}

/**
 * For a sign-out, called while the session still counts: Django forgets this
 * device, and the browser's subscription is dropped whatever it answers.
 * Never rejects, and waits `PUSH_FORGET_TIMEOUT_MS` for Django at most.
 */
export async function forgetPushDevice(): Promise<void> {
  const subscription = await currentPushSubscription()
  if (!subscription) return
  await inTime($api('/api/notification/push/unsubscribe', {
    method: 'POST',
    body: { endpoint: subscription.endpoint },
  }))
  await dropPushSubscription()
}

/**
 * For a sign-in: a subscription left by a session that ended without this tab
 * hearing of it would otherwise be registered for whoever signs in next. It
 * stays only when Django says it is this session's device (another tab of the
 * same sign-in switched it on). Never rejects.
 */
export async function dropPushSubscriptionUnlessOwn(): Promise<void> {
  const subscription = await currentPushSubscription()
  if (!subscription) return
  const devices = await inTime($api<PushDevice[]>('/api/notification/push/devices', {
    method: 'POST',
    body: { endpoint: subscription.endpoint },
  }))
  if (!devices?.some(device => device.current)) await dropPushSubscription()
}
