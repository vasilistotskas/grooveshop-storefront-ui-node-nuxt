import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import RegionPicker from '~/components/RegionPicker.vue'

const ITEMS = [{ label: 'Αττική', value: 'ATTIKI' }]
const FAILED = 'Η λίστα δεν φορτώθηκε.'

const mount = (props: { retry?: () => Promise<void> } = {}) =>
  mountSuspended(RegionPicker, { route: false, props: { label: 'Περιφέρεια', items: ITEMS, ...props } })

describe('RegionPicker when its regions could not be read (storefront #770)', () => {
  it('says so and asks again on request, holding the button until the answer', async () => {
    let answer = () => {}
    const retry = vi.fn(() => new Promise<void>((resolve) => {
      answer = resolve
    }))
    const wrapper = await mount({ retry })

    expect(wrapper.get('[role="alert"]').text()).toContain(FAILED)
    expect(wrapper.get('[aria-haspopup="listbox"]').attributes()).toHaveProperty('disabled')
    const button = wrapper.get('[role="alert"] button')
    expect(button.text()).toBe('Δοκίμασε ξανά')
    // Inside a form: never its submit button.
    expect(button.attributes('type')).toBe('button')

    await button.trigger('click')
    await button.trigger('click')
    expect(retry).toHaveBeenCalledTimes(1)
    expect(button.attributes()).toHaveProperty('disabled')

    answer()
    await flushPromises()
    expect(button.attributes()).not.toHaveProperty('disabled')
  })

  it('is a plain picker while they could', async () => {
    const wrapper = await mount()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[aria-haspopup="listbox"]').attributes('aria-label')).toBe('Περιφέρεια')
    expect(wrapper.get('[aria-haspopup="listbox"]').attributes()).not.toHaveProperty('disabled')
  })
})
