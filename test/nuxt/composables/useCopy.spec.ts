import type { MockInstance } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'

/**
 * The one way a button copies: it answers whether the browser did it, and
 * tells the shopper when it did not. VueUse's `useClipboard`, which it
 * replaces, says "copied" either way.
 */
const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

let writeText: MockInstance<Clipboard['writeText']>

async function mounted() {
  let result!: ReturnType<typeof useCopy>
  await mountSuspended(defineComponent({
    setup() {
      result = useCopy()
      return () => h('i')
    },
  }), { route: false })
  return result
}

beforeEach(() => {
  toastAdd.mockClear()
  writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
})

describe('useCopy', () => {
  it('knows whether the browser can copy only once mounted, as the server draws it', async () => {
    const drawn: boolean[] = []
    await mountSuspended(defineComponent({
      setup() {
        const { isSupported } = useCopy()
        return () => {
          drawn.push(isSupported.value)
          return h('i')
        }
      },
    }), { route: false })

    expect(drawn).toEqual([false, true])
  })

  it('copies, answers true and is `copied` for a moment, with no toast of its own', async () => {
    const { copy, copied } = await mounted()

    expect(await copy('SUMMER10')).toBe(true)

    expect([writeText.mock.calls, copied.value, toastAdd.mock.calls]).toEqual([[['SUMMER10']], true, []])
    await vi.waitFor(() => expect(copied.value).toBe(false), { timeout: 3000 })
  })

  it.each([
    ['gives the text to copy by hand where the page does not show it', { reveal: true }, 'SUMMER10'],
    ['points at the page where it does', {}, 'Ο browser δεν το επέτρεψε. Αντίγραψέ το από τη σελίδα.'],
  ])('answers false when the browser refuses, and %s', async (_, how, description) => {
    const { copy, copied } = await mounted()
    await copy('an earlier one')
    writeText.mockRejectedValue(new DOMException('Write permission denied.', 'NotAllowedError'))

    expect(await copy('SUMMER10', how)).toBe(false)

    expect(copied.value).toBe(false)
    expect(toastAdd.mock.calls).toEqual([[{ title: 'Δεν έγινε αντιγραφή', description, color: 'warning', icon: 'i-lucide-circle-alert' }]])
  })
})
