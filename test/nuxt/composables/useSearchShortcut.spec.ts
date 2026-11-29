import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { useSearchShortcut } from '~/composables/useSearchShortcut'

/**
 * Ctrl+K / Cmd+K and "/" open the store's search from the header's field. On
 * the editor's canvas they open nothing and advertise nothing: the preview is
 * a picture of the store, and Ctrl+K / Cmd+K there is the editor's assistant
 * (the canvas bridge forwards it).
 */
const surface = vi.hoisted(() => ({ current: null as string | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

const open = vi.fn<() => void>()

const Field = defineComponent({
  setup() {
    const { owner } = useSearchShortcut(true, open)
    return () => h('p', owner.value ? 'owner' : 'not owner')
  },
})

const press = (init: KeyboardEventInit) => {
  document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
}

beforeEach(() => {
  clearNuxtState('search-shortcut-fields')
  surface.current = null
})

describe('the search shortcut', () => {
  it('opens the search of a page of the store, and the field advertises it', async () => {
    const wrapper = await mountSuspended(Field, { route: false })

    press({ key: '/' })

    expect(wrapper.text()).toBe('owner')
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('answers nothing on the canvas of the page editor, and does not advertise itself', async () => {
    surface.current = 'canvas'
    const wrapper = await mountSuspended(Field, { route: false })

    press({ key: '/' })
    press({ key: 'k', metaKey: true })
    press({ key: 'k', ctrlKey: true })

    expect(wrapper.text()).toBe('not owner')
    expect(open).not.toHaveBeenCalled()
  })
})
