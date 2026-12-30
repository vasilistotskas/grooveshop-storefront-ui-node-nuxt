import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { useSearchShortcut } from '~/composables/useSearchShortcut'
import { drawnByTheServer } from '~~/test/helpers/hydration'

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
  props: { header: { type: Boolean, default: true } },
  setup({ header }) {
    const { owner } = useSearchShortcut(header, open)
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

  it.each([
    [{ key: 'k', ctrlKey: true }],
    // The same key of a Greek keyboard, small and with Caps Lock.
    [{ key: 'κ', code: 'KeyK', ctrlKey: true }],
    [{ key: 'Κ', code: 'KeyK', ctrlKey: true }],
  ])('opens the search on %j', async (keys) => {
    await mountSuspended(Field, { route: false })

    press({ ...keys, ctrlKey: false })
    expect(open).not.toHaveBeenCalled()
    press(keys)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('answers nothing on the canvas of the page editor, and does not advertise itself', async () => {
    surface.current = 'canvas'
    const wrapper = await mountSuspended(Field, { route: false })

    press({ key: '/' })
    press({ key: 'k', metaKey: true })
    press({ key: 'k', ctrlKey: true })
    press({ key: 'κ', ctrlKey: true })

    expect(wrapper.text()).toBe('not owner')
    expect(open).not.toHaveBeenCalled()
  })

  // The server draws the two at the same time, so either may come first.
  it('is the header’s in the server’s page too, when a section’s field is drawn before it', async () => {
    const page = await drawnByTheServer(() => [h(Field, { header: false }), h(Field)])
    const drawn = () => [...page.container.querySelectorAll('p')].map(field => field.textContent)

    expect(drawn()).toEqual(['not owner', 'owner'])
    await page.takeOver()
    expect(drawn()).toEqual(['not owner', 'owner'])
    page.remove()
  })

  it('goes to a section’s field once the page runs, when no header has one', async () => {
    const page = await drawnByTheServer(() => h(Field, { header: false }))

    expect(page.container.textContent).toBe('not owner')
    await page.takeOver()
    expect(page.container.textContent).toBe('owner')
    page.remove()
  })
})
