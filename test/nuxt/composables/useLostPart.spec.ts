import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'

const { add, remove, reload } = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn(), reload: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add, remove }))
mockNuxtImport('reloadNuxtApp', () => reload)

const App = defineComponent({
  setup() {
    useLostPartNotice()
    return () => h('div')
  },
})

describe('useLostPartNotice', () => {
  beforeEach(() => {
    useLostPart().value = false
  })

  it('tells of a lost part until it is closed, with a button that loads the page again, and of the next one after that, and no more once nothing is missing', async () => {
    const wrapper = await mountSuspended(App)
    await vi.waitFor(async () => {
      useLostPart().value = true
      await nextTick()
      expect(add).toHaveBeenCalledOnce()
    })
    const toast = add.mock.calls[0]![0]
    expect(toast).toMatchObject({ title: 'Ένα μέρος της σελίδας δεν φορτώθηκε', duration: 0, actions: [{ label: 'Νέα φόρτωση' }] })
    toast.actions[0].onClick()
    expect(reload).toHaveBeenCalledExactlyOnceWith({ force: true })

    toast['onUpdate:open'](false)
    await nextTick()
    useLostPart().value = true
    await nextTick()
    expect(add).toHaveBeenCalledTimes(2)

    remove.mockClear()
    useLostPart().value = false
    await nextTick()
    expect(remove).toHaveBeenCalledExactlyOnceWith(toast.id)
    wrapper.unmount()
  })
})
