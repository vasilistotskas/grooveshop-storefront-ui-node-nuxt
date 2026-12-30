/** The hand-written worker that shows a store's notices (`public/push-sw.js`). */
export const PUSH_WORKER_PATH = '/push-sw.js'

/** The whole store: a press brings any of its tabs to the notice's address. */
export const PUSH_WORKER_SCOPE = '/'

/** How long the end of a session waits for Django to be told to forget this device. */
export const PUSH_FORGET_TIMEOUT_MS = 2000

/** How long anyone waits for a browser to be cleared of web push: its worker and its push service answer in their own time. */
export const PUSH_DROP_TIMEOUT_MS = 2000

/**
 * How long that clearing waits for Django to say whether a signed-in shopper's
 * session holds the subscription. Within `PUSH_DROP_TIMEOUT_MS`, which still
 * has to cover the unsubscribe after it.
 */
export const PUSH_ASK_TIMEOUT_MS = 1000

/** The `useState` keys of what a page has read of web push for the signed-in shopper (`useWebPush`). */
export const PUSH_STATE = {
  status: 'web-push-status',
  busy: 'web-push-busy',
  devices: 'web-push-devices',
  devicesFailed: 'web-push-devices-failed',
} as const
