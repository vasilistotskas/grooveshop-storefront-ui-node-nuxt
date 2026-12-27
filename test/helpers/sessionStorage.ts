import { vi } from 'vitest'

/** A browser that refuses `sessionStorage`, for the rest of the test. */
export function refuseSessionStorage(): void {
  vi.stubGlobal('sessionStorage', {
    getItem: () => null,
    setItem: () => {
      throw new DOMException('refused', 'SecurityError')
    },
  })
}
