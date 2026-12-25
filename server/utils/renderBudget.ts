import { AsyncLocalStorage } from 'node:async_hooks'
import { createError } from 'nuxt/server'

/** The reason of a 504 that is the page's own time, not one read's. */
export const PAGE_OUT_OF_TIME = 'The page ran out of time'

interface RequestTime {
  arrivedAt: number
  /** Whether a page is being rendered for it: nothing else has a budget (a sitemap reads page after page). */
  renders: boolean
}

const requestTime = new AsyncLocalStorage<RequestTime>()

/** Run `handle` as one request of a visitor. What it calls in-process, a page's own `/api` reads included, shares its time. */
export function withRequestTime<T>(handle: () => T): T {
  return requestTime.run({ arrivedAt: Date.now(), renders: false }, handle)
}

/** The request in progress renders a page: `RENDER_BUDGET_MS` holds from here on, counted from its arrival. */
export function startRenderBudget(): void {
  const time = requestTime.getStore()
  if (time) time.renders = true
}

/** Run `handle` as no page's: what several visitors wait for must not stop because the first of them ran out of time. */
export function outsideRenderBudget<T>(handle: () => T): T {
  return requestTime.exit(handle)
}

const timeLeft = (time: RequestTime) => time.arrivedAt + RENDER_BUDGET_MS - Date.now()

/** Whether the page being rendered has used its time up: it asks Django nothing more. */
export function renderTimeIsUp(): boolean {
  const time = requestTime.getStore()
  return Boolean(time?.renders) && timeLeft(time!) <= 0
}

/** `answer`, or a 504 once the page being rendered has no time left to wait for it. Outside a page, `answer`. */
export async function withinRenderBudget<T>(answer: Promise<T>): Promise<T> {
  const time = requestTime.getStore()
  if (!time?.renders) return answer
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeUp = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(createError({ status: 504, statusText: PAGE_OUT_OF_TIME })),
      Math.max(timeLeft(time), CACHED_ANSWER_MS),
    )
  })
  return Promise.race([answer, timeUp]).finally(() => clearTimeout(timer))
}
