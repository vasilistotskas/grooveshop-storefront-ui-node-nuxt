import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { useCartStore } from '~/stores/cart'

/**
 * When a cart on screen is read again: as it comes on screen and as the tab is
 * shown again, once for all the places that show it, and never when the store
 * has its newest answer already.
 */
const preview = vi.hoisted(() => ({ page: undefined as string | undefined }))
mockNuxtImport('usePrivatePreview', () => () => preview.page)

const shown = ref(true)
const reads = () => vi.mocked(useCartStore().refreshCart).mock.calls.length

const opened: VueWrapper[] = []
async function open(options?: Parameters<typeof useFreshCart>[0]) {
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      useFreshCart(options)
      return () => h('div')
    },
  }), { route: false })
  opened.push(wrapper)
  return wrapper
}

async function showTab(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
}
async function leaveAndReturn() {
  await showTab('hidden')
  await showTab('visible')
}

beforeEach(() => {
  preview.page = undefined
  shown.value = true
  vi.spyOn(useCartStore(), 'refreshCart').mockResolvedValue('cart')
})

afterEach(async () => {
  for (const wrapper of opened.splice(0)) wrapper.unmount()
  await showTab('visible')
})

describe('useFreshCart', () => {
  it('reads the cart as its page opens, and each time the tab is shown again', async () => {
    await open()
    expect(reads()).toBe(1)

    await showTab('hidden')
    expect(reads()).toBe(1)

    await showTab('visible')
    expect(reads()).toBe(2)
  })

  it('reads it no more once its page is left', async () => {
    const page = await open()
    page.unmount()

    await leaveAndReturn()

    expect(reads()).toBe(1)
  })

  it('reads the cart of a drawer each time it opens, and not while it is closed', async () => {
    shown.value = false
    await open({ shown })
    await leaveAndReturn()
    expect(reads()).toBe(0)

    for (const times of [1, 2]) {
      shown.value = true
      await nextTick()
      expect(reads()).toBe(times)
      shown.value = false
      await nextTick()
    }
  })

  it('reads it once when the tab is shown again with the drawer open over the cart page, and after the drawer closed', async () => {
    await open()
    await open({ shown })
    expect(reads()).toBe(2)

    await leaveAndReturn()
    expect(reads()).toBe(3)

    shown.value = false
    await nextTick()
    await leaveAndReturn()
    expect(reads()).toBe(4)
  })

  it('reads a cart that opened in a hidden tab as the tab is shown', async () => {
    await showTab('hidden')
    await open()
    expect(reads()).toBe(0)

    await showTab('visible')
    expect(reads()).toBe(1)
  })

  it('leaves a cart that was read just now, until the tab is shown again', async () => {
    await open({ shown, justRead: () => true })
    expect(reads()).toBe(0)

    await leaveAndReturn()
    expect(reads()).toBe(1)
  })

  it('leaves the first page of a visit to the setup plugin, and reads it from then on', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    try {
      await open()
      expect(reads()).toBe(0)
    }
    finally {
      nuxtApp.isHydrating = false
    }
    await leaveAndReturn()
    expect(reads()).toBe(1)
  })

  it('never reads over the sample cart of the editor\'s preview', async () => {
    preview.page = 'cart'
    await open()
    await leaveAndReturn()

    expect(reads()).toBe(0)
  })
})
