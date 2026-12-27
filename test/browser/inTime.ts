import type { Page } from 'playwright-core'

/** Longer than any page takes, 10 seconds on a crowded machine, and shorter than Playwright's own limit, which names no page. */
export const PAGE_LIMIT_MS = 25_000

export interface Progress {
  /** Says what is being done with the page now. */
  at: (step: string) => void
  /** The requests of the page that have not ended (`followRequests`). */
  open: Set<string>
}

/** Keeps in `open` what `page` still waits for. */
export function followRequests(page: Page, open: Progress['open']): void {
  page.on('request', request => open.add(request.url()))
  page.on('requestfinished', request => open.delete(request.url()))
  page.on('requestfailed', request => open.delete(request.url()))
}

/** `draw` of the page `name`, or an error that says which page did not end, what it was at and what it still waited for. */
export async function inTime<T>(name: string, limitMs: number, draw: (progress: Progress) => Promise<T>): Promise<T> {
  let step = 'opening a tab'
  const open = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`not done after ${limitMs / 1000} seconds`)), limitMs)
  })
  try {
    return await Promise.race([draw({ at: next => step = next, open }), tooLong])
  }
  catch (error) {
    throw new Error(`${name}, ${step}: ${(error as Error).message} (open requests: ${[...open].join(', ') || 'none'})`, { cause: error })
  }
  finally {
    clearTimeout(timer)
  }
}
