import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { useCartStore } from '~/stores/cart'

/**
 * When a cart on screen is read again: as it comes on screen and as the tab is
 * shown again, and never when the store has its newest answer already.
 */
const preview = vi.hoisted(() => ({ page: undefined as string | undefined }))
mockNuxtImport('usePrivatePreview', () => () => preview.page)

const shown = ref(true)
let changed = false
let refreshCart: MockInstance<() => Promise<boolean>>

const open = (options?: Parameters<typeof useFreshCart>[0]) => mountSuspended(defineComponent({
  setup() {
    useFreshCart(options)
    return () => h('div')
  },
}), { route: false })

async function showTab(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
}

beforeEach(() => {
  preview.page = undefined
  shown.value = true
  changed = false
  refreshCart = vi.spyOn(useCartStore(), 'refreshCart').mockResolvedValue(true)
})

afterEach(() => showTab('visible'))

describe('useFreshCart', () => {
  it('reads the cart as its page opens, and each time the tab is shown again', async () => {
    await open()
    expect(refreshCart).toHaveBeenCalledTimes(1)

    await showTab('hidden')
    expect(refreshCart).toHaveBeenCalledTimes(1)

    await showTab('visible')
    expect(refreshCart).toHaveBeenCalledTimes(2)
  })

  it('reads it no more once its page is left', async () => {
    const wrapper = await open()
    wrapper.unmount()

    await showTab('hidden')
    await showTab('visible')

    expect(refreshCart).toHaveBeenCalledTimes(1)
  })

  it('reads the cart of a drawer each time it opens, and not while it is closed', async () => {
    shown.value = false
    await open({ shown })
    await showTab('hidden')
    await showTab('visible')
    expect(refreshCart).not.toHaveBeenCalled()

    for (const times of [1, 2]) {
      shown.value = true
      await nextTick()
      expect(refreshCart).toHaveBeenCalledTimes(times)
      shown.value = false
      await nextTick()
    }
  })

  it('leaves a cart that a change has just answered with, until the tab is shown again', async () => {
    changed = true
    await open({ shown, justChanged: () => changed })
    expect(refreshCart).not.toHaveBeenCalled()

    await showTab('hidden')
    await showTab('visible')
    expect(refreshCart).toHaveBeenCalledTimes(1)
  })

  it('leaves the first page of a visit to the setup plugin, which reads it once the page is live', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    try {
      await open()
      expect(refreshCart).not.toHaveBeenCalled()
    }
    finally {
      nuxtApp.isHydrating = false
    }
  })

  it('never reads over the sample cart of the editor\'s preview', async () => {
    preview.page = 'cart'
    await open()
    await showTab('hidden')
    await showTab('visible')

    expect(refreshCart).not.toHaveBeenCalled()
  })
})
