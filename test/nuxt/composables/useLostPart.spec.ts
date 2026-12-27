import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'

interface Notice { 'title': string, 'duration': number, 'actions': { label: string, onClick: () => void }[], 'onUpdate:open': (open: boolean) => void }
const { add, update, remove, reload } = vi.hoisted(() => {
  let notices = 0
  return { add: vi.fn((_notice: Notice) => ({ id: `notice ${++notices}` })), update: vi.fn(), remove: vi.fn(), reload: vi.fn() }
})
mockNuxtImport('useToast', () => () => ({ add, update, remove }))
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
    // Ready with nothing lost: the watcher has had its first look.
    await new Promise<void>(resolve => onNuxtReady(() => resolve()))
    useLostPart().value = true
    await nextTick()
    expect(add).toHaveBeenCalledOnce()
    // Taking away what is not there would take away the first notice of the next 200 ms.
    expect(remove).not.toHaveBeenCalled()
    const toast = add.mock.calls[0]![0]
    expect(toast).toMatchObject({ title: 'Ένα μέρος της σελίδας δεν φορτώθηκε', duration: 0, actions: [{ label: 'Νέα φόρτωση' }] })
    toast.actions[0]!.onClick()
    expect(reload).toHaveBeenCalledExactlyOnceWith({ force: true })

    toast['onUpdate:open'](false)
    await nextTick()
    useLostPart().value = true
    await nextTick()
    expect(add).toHaveBeenCalledTimes(2)

    useLostPart().value = false
    await nextTick()
    expect(remove.mock.calls).toEqual([['notice 1'], ['notice 2']])
    wrapper.unmount()
  })

  it('has no button while something is under way on the page, and gets it when that ends', async () => {
    const wrapper = await mountSuspended(App)
    await new Promise<void>(resolve => onNuxtReady(() => resolve()))
    const underWay = ref(true)
    const scope = effectScope()
    scope.run(() => usePageHold().holdWhile(() => underWay.value))
    await nextTick()
    useLostPart().value = true
    await nextTick()
    expect(add.mock.calls[0]![0]).toMatchObject({ description: expect.stringContaining('σε εξέλιξη'), actions: [] })

    underWay.value = false
    await nextTick()
    expect(update).toHaveBeenCalledExactlyOnceWith(add.mock.results.at(-1)!.value.id, { description: expect.stringContaining('χρειάζεται νέα φόρτωση'), actions: [expect.objectContaining({ label: 'Νέα φόρτωση' })], duration: 0 })
    scope.stop()
    wrapper.unmount()
  })
})
