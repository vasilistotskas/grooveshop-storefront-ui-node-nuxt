/**
 * The hand-written push worker (`public/push-sw.js`), run in a global of its
 * own: the notice it draws for what Django sends, and where a press goes.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const SOURCE = readFileSync(resolve(import.meta.dirname, '../../../public/push-sw.js'), 'utf8')
const ORIGIN = 'https://store.example'
const ORDER = `${ORIGIN}/en/account/orders/42`
const ICON = '/favicon/android-icon-192x192.png'

interface Tab {
  url: string
  frameType: 'top-level' | 'nested'
  focus: ReturnType<typeof vi.fn>
  navigate: ReturnType<typeof vi.fn>
}

const tab = (url: string, frameType: Tab['frameType'] = 'top-level'): Tab => {
  const self: Tab = { url, frameType, focus: vi.fn(async () => {}), navigate: vi.fn(async () => self) }
  return self
}

let listeners: Record<string, (event: object) => void>
let tabs: Tab[]
const showNotification = vi.fn(async () => {})
const openWindow = vi.fn(async () => {})
const close = vi.fn()
const skipWaiting = vi.fn(async () => {})

function load(language = 'el-GR') {
  listeners = {}
  runInNewContext(SOURCE, {
    URL,
    self: {
      location: { origin: ORIGIN },
      navigator: { language },
      registration: { showNotification },
      // As a browser does: a tab open since before the worker is listed only when asked for.
      clients: {
        openWindow,
        matchAll: async ({ includeUncontrolled }: { includeUncontrolled?: boolean }) => includeUncontrolled ? tabs : [],
      },
      skipWaiting,
      addEventListener: (name: string, listener: (event: object) => void) => {
        listeners[name] = listener
      },
    },
  })
}

/** Dispatches an event and waits for what the worker holds it open for. */
async function dispatch(name: string, event: object) {
  let held: Promise<unknown> | undefined
  listeners[name]!({ ...event, waitUntil: (promise: Promise<unknown>) => {
    held = promise
  } })
  await held
}

const push = (payload: string | null) => dispatch('push', {
  data: payload === null ? null : { json: () => JSON.parse(payload) },
})
const press = (navigate: unknown) => dispatch('notificationclick', { notification: { close, data: { navigate } } })

beforeEach(() => {
  tabs = []
  load()
})

describe('public/push-sw.js', () => {
  it('listens for its own install, a push and a press, and for no request of the page', () => {
    expect(Object.keys(listeners)).toEqual(['install', 'push', 'notificationclick'])
  })

  it('takes over from an earlier worker without waiting for the store\'s tabs to close', () => {
    listeners.install!({})

    expect(skipWaiting).toHaveBeenCalledOnce()
  })

  it('shows the notice as Django wrote it, with the store\'s icon', async () => {
    await push(JSON.stringify({
      web_push: 8030,
      notification: { title: 'Your order shipped', body: '', lang: 'en', tag: '31', navigate: ORDER },
    }))

    expect(showNotification).toHaveBeenCalledExactlyOnceWith('Your order shipped', {
      body: '', lang: 'en', tag: '31', icon: ICON, data: { navigate: ORDER },
    })
  })

  it.each([
    ['no payload', null],
    ['text that is not JSON', 'hello'],
    ['another shape', JSON.stringify({ title: 'x' })],
    ['a notice without a title', JSON.stringify({ web_push: 8030, notification: {} })],
    ['a message that is not a declarative push', JSON.stringify({ web_push: 1, notification: { title: 'x', navigate: ORDER } })],
    ['JSON that is no object', 'null'],
  ])('still shows a neutral line for %s', async (_case, payload) => {
    await push(payload)

    expect(showNotification).toHaveBeenCalledExactlyOnceWith('Νέα ειδοποίηση', {
      body: undefined, lang: 'el', tag: undefined, icon: ICON, data: { navigate: undefined },
    })
  })

  it('writes the neutral line in English for a browser that is not Greek', async () => {
    load('de-DE')

    await push(null)

    expect(showNotification).toHaveBeenCalledExactlyOnceWith('New notification', expect.objectContaining({ lang: 'en' }))
  })

  it('closes the notice and focuses the tab that is at its address', async () => {
    tabs = [tab(`${ORIGIN}/cart`), tab(ORDER)]

    await press(ORDER)

    expect(close).toHaveBeenCalledOnce()
    expect(tabs[1]!.focus).toHaveBeenCalledOnce()
    expect(tabs[0]!.navigate).not.toHaveBeenCalled()
    expect(openWindow).not.toHaveBeenCalled()
  })

  // A tab may be sending an order, taking a payment or holding the page editor's work.
  it('opens a tab rather than send an open one elsewhere', async () => {
    tabs = [tab(`${ORIGIN}/checkout`), tab(`${ORIGIN}/`)]

    await press(ORDER)

    expect(openWindow).toHaveBeenCalledExactlyOnceWith(ORDER)
    expect(tabs.map(open => [open.navigate.mock.calls.length, open.focus.mock.calls.length])).toEqual([[0, 0], [0, 0]])
  })

  it('opens a tab when the store has none, a frame inside another page not counting', async () => {
    tabs = [tab(ORDER, 'nested')]

    await press(ORDER)

    expect(openWindow).toHaveBeenCalledExactlyOnceWith(ORDER)
    expect(tabs[0]!.focus).not.toHaveBeenCalled()
  })

  it.each([
    ['another origin', 'https://elsewhere.example/account'],
    ['another origin named without a scheme', '//elsewhere.example/account'],
    ['a script', 'javascript:alert(1)'],
    ['no address', undefined],
  ])('only closes the notice for %s', async (_case, navigate) => {
    tabs = [tab(`${ORIGIN}/`)]

    await press(navigate)

    expect(close).toHaveBeenCalledOnce()
    expect(openWindow).not.toHaveBeenCalled()
    expect(tabs[0]!.navigate).not.toHaveBeenCalled()
    expect(tabs[0]!.focus).not.toHaveBeenCalled()
  })
})
