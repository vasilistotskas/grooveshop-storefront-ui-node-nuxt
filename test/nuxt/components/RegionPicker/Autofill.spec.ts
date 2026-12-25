import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { UForm, UFormField } from '#components'
import RegionPicker from '~/components/RegionPicker.vue'

const REQUIRED = 'Required'
const ITEMS = [{ label: 'Attica', value: 'GR-I' }, { label: 'Crete', value: 'GR-M' }]

/** A form whose region is required, as the address forms have it. */
const Host = defineComponent(() => {
  const state = reactive({ region: '' })
  const validate = (value: typeof state) => value.region ? [] : [{ name: 'region', message: REQUIRED }]
  return () => h(UForm, { state, validate }, () => h(UFormField, { name: 'region', label: 'Region' }, () =>
    h(RegionPicker, { 'modelValue': state.region, 'onUpdate:modelValue': (value?: string) => { state.region = value ?? '' }, 'label': 'Region', 'items': ITEMS })))
})

describe('RegionPicker autofill', () => {
  it('checks the field again when the browser fills the region', async () => {
    const wrapper = await mountSuspended(Host, { route: false })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain(REQUIRED)

    await wrapper.get('select[name="region"]').setValue('GR-M')
    await flushPromises()
    expect(wrapper.text()).not.toContain(REQUIRED)
  })
})
