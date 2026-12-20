import { beforeEach, describe, expect, it, vi } from 'vitest'
import { afterLoadWhenIdle, afterNextPaint, LOAD_IDLE_TIMEOUT_MS } from '~/utils/scheduling'

/** The page the stubbed `window` and `document` describe. */
const page = {
  readyState: 'loading' as DocumentReadyState,
  loadListeners: [] as (() => void)[],
  idleCallbacks: [] as { callback: () => void, timeout?: number }[],
}

/**
 * `afterLoadWhenIdle` holds third-party work until the page has loaded and
 * the main thread is idle: never on the visitor's first tap, which is
 * where gtag's load used to land (webside's INP, 2026-10-19).
 */
describe('afterLoadWhenIdle', () => {
  function settled(promise: Promise<void>) {
    let done = false
    promise.then(() => {
      done = true
    })
    return () => done
  }

  beforeEach(() => {
    page.readyState = 'loading'
    page.loadListeners = []
    page.idleCallbacks = []
    vi.stubGlobal('document', {
      get readyState() {
        return page.readyState
      },
    })
    vi.stubGlobal('window', {
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'load') page.loadListeners.push(listener)
      },
      requestIdleCallback: (callback: () => void, options?: { timeout?: number }) => {
        page.idleCallbacks.push({ callback, timeout: options?.timeout })
        return page.idleCallbacks.length
      },
    })
  })

  it('waits for the load, then for an idle moment', async () => {
    const isDone = settled(afterLoadWhenIdle())

    await Promise.resolve()
    expect(isDone()).toBe(false)
    expect(page.idleCallbacks).toHaveLength(0)

    page.readyState = 'complete'
    page.loadListeners.forEach(listener => listener())
    await Promise.resolve()
    expect(isDone()).toBe(false)
    expect(page.idleCallbacks).toEqual([expect.objectContaining({ timeout: LOAD_IDLE_TIMEOUT_MS })])

    page.idleCallbacks[0]!.callback()
    await Promise.resolve()
    expect(isDone()).toBe(true)
  })

  it('goes straight to the idle wait on a page that has already loaded', async () => {
    page.readyState = 'complete'

    const isDone = settled(afterLoadWhenIdle())
    page.idleCallbacks[0]!.callback()
    await Promise.resolve()

    expect(page.loadListeners).toHaveLength(0)
    expect(isDone()).toBe(true)
  })
})

/**
 * `afterNextPaint` holds the part of a tap's work the visitor does not see
 * until the tap's frame is painted: gtag's consent update inside the cookie
 * banner's Accept was webside's commonest slow interaction (2026-11-01).
 */
describe('afterNextPaint', () => {
  const paint = {
    visibilityState: 'visible' as DocumentVisibilityState,
    visibilityListeners: new Set<() => void>(),
    frames: [] as (() => void)[],
    cancelledFrames: [] as number[],
    tasks: [] as (() => void)[],
  }

  beforeEach(() => {
    paint.visibilityState = 'visible'
    paint.visibilityListeners = new Set()
    paint.frames = []
    paint.cancelledFrames = []
    paint.tasks = []
    vi.stubGlobal('document', {
      get visibilityState() {
        return paint.visibilityState
      },
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'visibilitychange') paint.visibilityListeners.add(listener)
      },
      removeEventListener: (type: string, listener: () => void) => {
        if (type === 'visibilitychange') paint.visibilityListeners.delete(listener)
      },
    })
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => paint.frames.push(callback))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      paint.cancelledFrames.push(id)
    })
    vi.stubGlobal('setTimeout', (callback: () => void) => paint.tasks.push(callback))
  })

  it('resolves in a task queued after the next animation frame and removes its visibility listener', async () => {
    let resolved = 0
    afterNextPaint().then(() => {
      resolved += 1
    })

    await Promise.resolve()
    expect(paint.frames).toHaveLength(1)
    expect(paint.visibilityListeners.size).toBe(1)
    expect(paint.tasks).toHaveLength(0)

    paint.frames[0]!()
    await Promise.resolve()
    expect(paint.visibilityListeners.size).toBe(0)
    expect(paint.tasks).toHaveLength(1)
    expect(resolved).toBe(0)

    paint.tasks[0]!()
    await Promise.resolve()
    expect(resolved).toBe(1)

    // A later visibilitychange changes nothing.
    paint.visibilityState = 'hidden'
    paint.visibilityListeners.forEach(listener => listener())
    await Promise.resolve()
    expect(paint.tasks).toHaveLength(1)
    expect(paint.cancelledFrames).toEqual([])
    expect(resolved).toBe(1)
  })

  // A background tab gets no animation frames (MDN, `Window.requestAnimationFrame`): a consent
  // withdrawn in another tab must not wait there until the visitor shows the tab again.
  it('resolves in the next task without waiting for a frame when the page is hidden', async () => {
    paint.visibilityState = 'hidden'
    let done = false
    afterNextPaint().then(() => {
      done = true
    })

    await Promise.resolve()
    expect(paint.frames).toHaveLength(0)
    expect(paint.visibilityListeners.size).toBe(0)
    expect(paint.tasks).toHaveLength(1)
    expect(done).toBe(false)

    paint.tasks[0]!()
    await Promise.resolve()
    expect(done).toBe(true)
  })

  it('resolves and cancels the frame when the page hides before the frame paints', async () => {
    let done = false
    afterNextPaint().then(() => {
      done = true
    })

    await Promise.resolve()
    expect(paint.frames).toHaveLength(1)
    expect(paint.visibilityListeners.size).toBe(1)
    expect(paint.tasks).toHaveLength(0)

    paint.visibilityState = 'hidden'
    ;[...paint.visibilityListeners].forEach(listener => listener())
    await Promise.resolve()
    expect(paint.cancelledFrames).toEqual([1])
    expect(paint.visibilityListeners.size).toBe(0)
    expect(paint.tasks).toHaveLength(1)
    expect(done).toBe(false)

    paint.tasks[0]!()
    await Promise.resolve()
    expect(done).toBe(true)
  })
})
