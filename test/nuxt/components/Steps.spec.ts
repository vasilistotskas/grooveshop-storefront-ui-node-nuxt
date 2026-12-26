import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import Steps from '~/components/Steps.vue'

/** The steps of a flow say which is open in the page's language, never in Reka UI's English. */
const ITEMS = [{ title: 'Στοιχεία', value: 'details' }, { title: 'Αποστολή', value: 'delivery' }, { title: 'Πληρωμή', value: 'payment' }]
const heard = (wrapper: VueWrapper) => wrapper.findAll<HTMLElement>('[role="status"]').filter(node => !node.element.parentElement!.className.includes('[&>[role=status]]:hidden')).map(node => node.text())

describe('Steps', () => {
  it.each([[1, 'Βήμα 2 από 3: Αποστολή'], ['payment', 'Βήμα 3 από 3: Πληρωμή'], [undefined, 'Βήμα 1 από 3: Στοιχεία'], ['gone', '']])('says the step it is at, given %s', async (modelValue, said) => {
    expect(heard(await mountSuspended(Steps, { props: { items: ITEMS, modelValue } }))).toEqual([said])
  })

  it('says the next one in the same place, and passes on what it is given', async () => {
    const at = ref(0)
    const wrapper = await mountSuspended(defineComponent({ setup: () => () =>
      h(Steps, { items: ITEMS, modelValue: at.value, ui: { root: 'mine' }, linear: false, class: 'mb-6' }, { title: ({ item }: { item: { title: string } }) => h('b', item.title) }) }))
    const status = wrapper.get('p[role="status"]').element
    at.value = 2
    await nextTick()
    expect([wrapper.get('p[role="status"]').element === status, status.textContent.trim()]).toEqual([true, 'Βήμα 3 από 3: Πληρωμή'])
    expect(wrapper.get('[data-slot="root"]').classes()).toEqual(expect.arrayContaining(['mine', 'mb-6']))
    expect(wrapper.findAll('b').map(node => node.text())).toEqual(['Στοιχεία', 'Αποστολή', 'Πληρωμή'])

    await wrapper.findAll('button')[1]!.trigger('mousedown', { button: 0 })
    expect(wrapper.findComponent({ name: 'UStepper' }).emitted('update:modelValue')).toEqual([['delivery']])
  })
})
