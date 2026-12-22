import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { UForm, UFormField } from '#components'
import StreetInput from '~/components/Form/StreetInput.vue'
import { autofill, leave, replaceText, typeText } from '~~/test/helpers/textEntry'

/**
 * The street input that moves a house number to its own field: on a value
 * that arrives whole and on leaving the field, never on a keystroke, and
 * never over a number the shopper typed.
 */

const REQUIRED = 'Required'

async function mountForm(initial: { street?: string, houseNumber?: string } = {}) {
  const state = reactive({ street: '', houseNumber: '', ...initial })
  const validate = (value: typeof state) => value.houseNumber ? [] : [{ name: 'houseNumber', message: REQUIRED }]
  const Host = defineComponent(() => () => h(UForm, { state, validate }, () => [
    h(UFormField, { name: 'street' }, () => h(StreetInput, {
      'modelValue': state.street,
      'onUpdate:modelValue': (value?: string) => { state.street = value ?? '' },
      'streetNumber': state.houseNumber,
      'onUpdate:streetNumber': (value?: string) => { state.houseNumber = value ?? '' },
      'streetNumberName': 'houseNumber',
      'autocomplete': 'address-line1',
    })),
    h(UFormField, { name: 'houseNumber' }, () => h('input', {
      name: 'houseNumber',
      value: state.houseNumber,
      onInput: (event: Event) => { state.houseNumber = (event.target as HTMLInputElement).value },
    })),
  ]))
  const wrapper = await mountSuspended(Host, { route: false, attachTo: document.body })
  const street = wrapper.get<HTMLInputElement>('input[name="street"]')
  const number = wrapper.get<HTMLInputElement>('input[name="houseNumber"]')
  return { wrapper, state, street, number, shown: () => [street.element.value, number.element.value] }
}

describe('Form/StreetInput', () => {
  it('passes its attributes to the input', async () => {
    const { street } = await mountForm()

    expect(street.attributes('autocomplete')).toBe('address-line1')
  })

  it('moves the number of an autofilled line, in the state and on screen, and keeps the focus', async () => {
    const { state, street, shown } = await mountForm()
    street.element.focus()

    await autofill(street, 'Ερμού 12Α')

    expect(state).toEqual({ street: 'Ερμού', houseNumber: '12Α' })
    expect(shown()).toEqual(['Ερμού', '12Α'])
    expect(document.activeElement).toBe(street.element)
  })

  it.each(['insertFromPaste', 'insertFromDrop', 'insertReplacementText'])('moves the number of a line put in by %s, before the field is left', async (inputType) => {
    const { state, street } = await mountForm()

    await replaceText(street, 'Ερμού 12', inputType)

    expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
  })

  it('shows the street without the number when it already held that street', async () => {
    const { street, shown } = await mountForm({ street: 'Ερμού' })

    await replaceText(street, 'Ερμού 12', 'insertFromPaste')

    expect(shown()).toEqual(['Ερμού', '12'])
  })

  it('leaves typed text whole until the shopper leaves the field', async () => {
    const { state, street, shown } = await mountForm()

    await typeText(street, 'Ερμού 1')
    expect(state).toEqual({ street: 'Ερμού 1', houseNumber: '' })
    await typeText(street, '2')
    expect(state).toEqual({ street: 'Ερμού 12', houseNumber: '' })

    await leave(street)
    expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
    expect(shown()).toEqual(['Ερμού', '12'])
  })

  it('never replaces a number the shopper typed', async () => {
    const { state, street, number } = await mountForm()
    await typeText(number, '7')

    await autofill(street, 'Ερμού 12')

    expect(state).toEqual({ street: 'Ερμού 12', houseNumber: '7' })
  })

  it('never replaces a moved number the shopper then changed', async () => {
    const { state, street, number } = await mountForm()
    await autofill(street, 'Ερμού 12')
    await typeText(number, 'Α')

    await autofill(street, 'Σταδίου 5')

    expect(state).toEqual({ street: 'Σταδίου 5', houseNumber: '12Α' })
  })

  it('never replaces a moved number the shopper typed again', async () => {
    const { state, street, number } = await mountForm()
    await autofill(street, 'Ερμού 12')
    await replaceText(number, '', 'deleteContentBackward')
    await typeText(number, '12')

    await autofill(street, 'Σταδίου 5')

    expect(state).toEqual({ street: 'Σταδίου 5', houseNumber: '12' })
  })

  it('follows the next address the browser fills in, with a number and without one', async () => {
    const { state, street } = await mountForm()
    await autofill(street, 'Ερμού 12')

    await autofill(street, 'Σταδίου 5')
    expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5' })

    await autofill(street, 'Πλατεία 1821')
    expect(state).toEqual({ street: 'Πλατεία 1821', houseNumber: '' })
  })

  it('keeps the moved number when the shopper corrects the street', async () => {
    const { state, street } = await mountForm()
    await autofill(street, 'Ερμο 12')

    await typeText(street, 'ύ')
    await leave(street)
    await replaceText(street, 'Ερμού', 'insertReplacementText')

    expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
  })

  it('checks the number field again once it is filled', async () => {
    const { wrapper, street } = await mountForm()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain(REQUIRED)

    await autofill(street, 'Ερμού 12')
    await flushPromises()

    expect(wrapper.text()).not.toContain(REQUIRED)
  })
})
