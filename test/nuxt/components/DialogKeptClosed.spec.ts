import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { UModal, USlideover } from '#components'

/**
 * A dialog kept in the page while closed (a phone's menu, so that it opens at
 * once) gives the focus back when it closes, and never again when it is taken
 * away closed: the project's reka-ui patch (`patches/reka-ui@2.11.0.patch`, 5).
 */
describe.each(Object.entries({ UModal, USlideover }))('a %s kept in the page while closed', (_, dialog) => {
  const mount = async () => {
    const there = ref(true)
    const open = ref(false)
    const wrapper = await mountSuspended(defineComponent(() => () => h('div', [
      h('input', { id: 'typed-in' }),
      there.value && h(dialog, { 'open': open.value, 'onUpdate:open': (next: boolean) => { open.value = next }, 'unmountOnHide': false, 'title': 'Menu', 'description': 'Menu' }, {
        default: () => h('button', { id: 'trigger' }, 'Menu'),
        body: () => h('p', 'Links'),
      }),
    ])), { route: false, attachTo: document.body })
    const focused = () => document.activeElement?.id
    return { wrapper, there, open, focused }
  }

  it('leaves the focus where it is when it is taken away', async () => {
    const { wrapper, there, focused } = await mount()
    const taken = vi.spyOn(wrapper.get<HTMLElement>('#trigger').element, 'focus')
    wrapper.get<HTMLInputElement>('#typed-in').element.focus()

    there.value = false
    await flushPromises()

    expect(wrapper.find('#trigger').exists()).toBe(false)
    expect(taken).not.toHaveBeenCalled()
    expect(focused()).toBe('typed-in')
  })

  it('still gives the focus back to its button as it closes', async () => {
    const { open, focused } = await mount()
    open.value = true
    await flushPromises()
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')?.contains(document.activeElement)).toBe(true))

    open.value = false
    await vi.waitFor(() => expect(focused()).toBe('trigger'))
  })
})
