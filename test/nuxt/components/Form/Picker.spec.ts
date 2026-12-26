import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import FormPicker from '~/components/Form/Picker.vue'

const ITEMS = [{ label: 'Ισόγειο', value: 'GROUND_FLOOR' }, { label: '1ος', value: 'FIRST_FLOOR' }]

const mount = (props: { modelValue?: string, placeholder?: string, clear?: boolean } = {}) =>
  mountSuspended(FormPicker, { route: false, props: { label: 'Όροφος', items: ITEMS, ...props } })

const nameOf = (wrapper: Awaited<ReturnType<typeof mount>>) => wrapper.get('button[aria-haspopup="listbox"]').attributes('aria-label')

describe('Form/Picker', () => {
  it('is called by its field and by what it shows, before and after a pick', async () => {
    const wrapper = await mount({ placeholder: 'Επέλεξε' })
    expect(nameOf(wrapper)).toBe('Όροφος: Επέλεξε')

    await wrapper.setProps({ modelValue: 'FIRST_FLOOR' })
    expect(nameOf(wrapper)).toBe('Όροφος: 1ος')
  })

  it('is called by its field alone while it shows nothing', async () => {
    expect(nameOf(await mount())).toBe('Όροφος')
  })

  it('is emptied to undefined, which a form reads as nothing picked', async () => {
    const wrapper = await mount({ modelValue: 'FIRST_FLOOR', clear: true })

    await wrapper.get('[data-slot="trailingClear"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[undefined]])
  })
})
