/** The hand-written worker that shows a store's notices (`public/push-sw.js`). */
export const PUSH_WORKER_PATH = '/push-sw.js'

/** The whole store: a press brings any of its tabs to the notice's address. */
export const PUSH_WORKER_SCOPE = '/'

/** How long the end of a session waits for Django to be told to forget this device. */
export const PUSH_FORGET_TIMEOUT_MS = 2000
