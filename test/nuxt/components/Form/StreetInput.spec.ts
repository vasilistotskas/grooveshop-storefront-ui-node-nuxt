import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { FormError } from '@nuxt/ui'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { UForm } from '#components'
import StreetInput from '~/components/Form/StreetInput.vue'
import source from '~/components/Form/StreetInput.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { submitForm } from '~~/test/helpers/form'
import { autofill, leave, replaceText, typeText } from '~~/test/helpers/textEntry'

/**
 * The one field a street and its number are typed in: what it shows is what
 * was typed, what the form holds is the two the API keeps, and a line whose
 * number cannot be told apart is asked about, never guessed or blocked.
 */

const REQUIRED = 'Required'
const NO_NAME = 'Write the name of the street'
const POSTCODE = 'Looks like a postcode'
const texts = componentTexts(source, 'StreetInput.vue')

async function mountForm(initial: { street?: string, houseNumber?: string } = {}) {
  const state = reactive({ street: '', houseNumber: '', ...initial })
  const validated: string[] = []
  // The rules the forms have: both are required, a street has a name, a
  // number is no postcode.
  const validate = (value: typeof state): FormError[] => {
    validated.push(`${value.street}|${value.houseNumber}`)
    return [
      ...(value.street ? [] : [{ name: 'street', message: REQUIRED }]),
      ...(value.houseNumber ? [] : [{ name: 'houseNumber', message: REQUIRED }]),
      ...(!value.street || /\p{L}/u.test(value.street) ? [] : [{ name: 'street', message: NO_NAME }]),
      ...(/^\d{5}$/.test(value.houseNumber) ? [{ name: 'houseNumber', message: POSTCODE }] : []),
    ]
  }
  const form = ref<{ setErrors: (errors: FormError[]) => void, getErrors: () => FormError[] } | null>(null)
  const submitted = vi.fn()
  const Host = defineComponent(() => () => h(UForm, { ref: form, state, validate, onSubmit: submitted }, () => h(StreetInput, {
    'label': 'Street and number',
    'name': 'street',
    'numberName': 'houseNumber',
    'required': true,
    'modelValue': state.street,
    'onUpdate:modelValue': (value?: string) => { state.street = value ?? '' },
    'streetNumber': state.houseNumber,
    'onUpdate:streetNumber': (value?: string) => { state.houseNumber = value ?? '' },
  })))
  const wrapper = await mountSuspended(Host, { route: false, attachTo: document.body })
  const field = wrapper.get<HTMLInputElement>('input[name="street"]')
  const error = () => wrapper.find('[data-slot="error"]')
  return {
    wrapper,
    state,
    field,
    form,
    submitted,
    validated,
    shown: () => field.element.value,
    error: () => error().exists() ? error().text() : undefined,
    noNumber: () => wrapper.find('[role="checkbox"]'),
  }
}

describe('Form/StreetInput', () => {
  it('is one field, a street line to the browser', async () => {
    const { wrapper, field } = await mountForm()

    expect(wrapper.findAll('input').map(input => [input.attributes('name'), input.attributes('autocomplete')])).toEqual([['street', 'address-line1']])
    expect(wrapper.get('label').attributes('for')).toBe(field.attributes('id'))
  })

  describe('what the form holds', () => {
    // storefront #767's addresses.
    it.each([
      ['Ερμού 12', 'Ερμού', '12'],
      ['Ερμού 12Α', 'Ερμού', '12Α'],
      ['Ερμού 12-14', 'Ερμού', '12-14'],
      ['25ης Μαρτίου 5', '25ης Μαρτίου', '5'],
      ['Λεωφ. Κηφισίας 100-102', 'Λεωφ. Κηφισίας', '100-102'],
    ])('is the street and the number of an autofilled %j, which stays on screen', async (line, street, houseNumber) => {
      const { state, field, shown, error } = await mountForm()

      await autofill(field, line)
      await flushPromises()

      expect(state).toEqual({ street, houseNumber })
      expect(shown()).toBe(line)
      expect(error()).toBeUndefined()
    })

    it('is there before the change event is judged, for a filler that sends both events in one task', async () => {
      const { field, validated } = await mountForm()

      field.element.value = 'Ερμού 12'
      field.element.dispatchEvent(new Event('input', { bubbles: true }))
      field.element.dispatchEvent(new Event('change', { bubbles: true }))
      await flushPromises()

      expect(validated).toEqual(['Ερμού|12'])
    })

    // The models' local values move only once the parent has rendered.
    it.each([
      ['clears a line and fills it again', 'Ερμού 12', ['', 'Ερμού 12'], { street: 'Ερμού', houseNumber: '12' }],
      ['fills an empty field and clears it', '', ['Ερμού 12', ''], { street: '', houseNumber: '' }],
    ])('is what a script left that %s in one task', async (_what, before, values, held) => {
      const { state, field, shown } = await mountForm()
      if (before) await autofill(field, before)

      for (const value of values) {
        field.element.value = value
        field.element.dispatchEvent(new Event('input', { bubbles: true }))
      }
      await flushPromises()

      expect(state).toEqual(held)
      expect(shown()).toBe(values.at(-1))
    })

    it('follows the line as it is typed, and never rewrites it', async () => {
      const { state, field, shown } = await mountForm()

      await typeText(field, 'Ερμού αρ. 1')
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '1' })
      await typeText(field, '2')
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
      await leave(field)

      expect(shown()).toBe('Ερμού αρ. 12')
    })

    it('forgets the last number when the next line has none', async () => {
      const { state, field } = await mountForm()
      await autofill(field, 'Ερμού 12')

      await autofill(field, 'Πλατεία 1821')

      expect(state).toEqual({ street: 'Πλατεία 1821', houseNumber: '' })
    })
  })

  describe('a line whose number cannot be told', () => {
    it.each(['Ερμού 12, 2ος όροφος', 'Πλατεία Χωριού', 'Πλατεία 1821'])('is asked about in words once %j is left, and not before', async (line) => {
      const { field, error, noNumber } = await mountForm()

      await typeText(field, line)
      expect(noNumber().exists()).toBe(false)
      await leave(field)
      await flushPromises()

      expect(error()).toBe(texts.t('number_missing'))
      expect(noNumber().attributes('aria-checked')).toBe('false')
    })

    it('stops asking once the number is there', async () => {
      const { state, field, error, noNumber } = await mountForm()
      await autofill(field, 'Ερμού 12, 2ος όροφος')
      await flushPromises()

      await replaceText(field, 'Ερμού 12', 'insertText')
      await leave(field)
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
      expect(error()).toBeUndefined()
      expect(noNumber().exists()).toBe(false)
    })

    it('goes on as it was written once the shopper says it has none', async () => {
      const { wrapper, state, field, shown, error, noNumber, submitted } = await mountForm()
      await autofill(field, 'Πλατεία Χωριού')
      await flushPromises()

      await noNumber().trigger('click')
      await flushPromises()

      expect(state).toEqual({ street: 'Πλατεία Χωριού', houseNumber: NO_STREET_NUMBER })
      expect(shown()).toBe('Πλατεία Χωριού')
      expect(error()).toBeUndefined()
      await submitForm(wrapper)
      expect(submitted).toHaveBeenCalledTimes(1)
    })

    it('asks again when the shopper takes that back', async () => {
      const { state, field, error, noNumber } = await mountForm()
      await autofill(field, 'Πλατεία Χωριού')
      await flushPromises()
      await noNumber().trigger('click')
      await flushPromises()

      await noNumber().trigger('click')
      await flushPromises()

      expect(state.houseNumber).toBe('')
      expect(error()).toBe(texts.t('number_missing'))
    })

    it('keeps the answer while the shopper corrects the street, and drops it with the line', async () => {
      const { state, field, noNumber } = await mountForm({ street: 'Πλατεία Χωριού', houseNumber: NO_STREET_NUMBER })

      // On its way to "Πλατεία 1821" it reads as number 1, then 18, then 182.
      await replaceText(field, 'Πλατεία ', 'deleteContentBackward')
      await typeText(field, '1821')
      expect(state).toEqual({ street: 'Πλατεία 1821', houseNumber: NO_STREET_NUMBER })

      await replaceText(field, '', 'deleteContentBackward')
      expect(state).toEqual({ street: '', houseNumber: '' })
      expect(noNumber().exists()).toBe(false)
    })
  })

  describe('the errors it shows', () => {
    it('asks for a street before its number', async () => {
      const { wrapper, error, noNumber } = await mountForm()

      await submitForm(wrapper)

      expect(error()).toBe(REQUIRED)
      expect(noNumber().exists()).toBe(false)
    })

    it('asks for the name of a line that is only a number', async () => {
      const { field, error, noNumber } = await mountForm()

      await autofill(field, '12')
      await flushPromises()

      expect(error()).toBe(NO_NAME)
      expect(noNumber().exists()).toBe(false)
    })

    it('has a refusal of the number by the server, resolved to this input', async () => {
      const { form, field, error } = await mountForm({ street: 'Ερμού', houseNumber: '12' })

      form.value!.setErrors([{ name: 'houseNumber', message: 'Δεν γίνεται δεκτός' }])
      await nextTick()

      expect(error()).toBe('Δεν γίνεται δεκτός')
      expect(form.value!.getErrors()).toMatchObject([{ name: 'houseNumber', id: field.attributes('id') }])
    })

    it('has what is wrong with a number that is there', async () => {
      const { wrapper, error, noNumber } = await mountForm({ street: 'Ερμού', houseNumber: '70300' })

      await submitForm(wrapper)

      expect(error()).toBe(POSTCODE)
      expect(noNumber().exists()).toBe(false)
    })
  })

  describe('an address from outside', () => {
    it.each([
      ['Ερμού', '12', 'Ερμού 12'],
      ['Οδός 25', '7', 'Οδός 25 7'],
      ['Πλατεία Χωριού', NO_STREET_NUMBER, 'Πλατεία Χωριού'],
    ])('shows %j and %j as one line and changes neither', async (street, houseNumber, line) => {
      const { state, shown } = await mountForm({ street, houseNumber })

      expect(shown()).toBe(line)
      expect(state).toEqual({ street, houseNumber })
    })

    it('shows that the street has no number, for an address saved so', async () => {
      const { noNumber, error } = await mountForm({ street: 'Πλατεία Χωριού', houseNumber: NO_STREET_NUMBER })

      expect(noNumber().attributes('aria-checked')).toBe('true')
      expect(error()).toBeUndefined()
    })

    it('keeps the number it came with while the street is edited', async () => {
      const { state, field } = await mountForm({ street: 'Οδός 25', houseNumber: '7' })

      await replaceText(field, 'Οδός 26 7', 'insertText')

      expect(state).toEqual({ street: 'Οδός 26', houseNumber: '7' })
    })

    it('takes the number out of a street stored whole', async () => {
      const { state, shown } = await mountForm({ street: 'Ερμού 12' })

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
      expect(shown()).toBe('Ερμού 12')
    })

    it('replaces the line when another address is picked, or none', async () => {
      const { state, field, shown } = await mountForm()
      await typeText(field, 'Ερμού 12')

      Object.assign(state, { street: 'Σταδίου', houseNumber: '5' })
      await nextTick()
      expect(shown()).toBe('Σταδίου 5')

      Object.assign(state, { street: '', houseNumber: '' })
      await nextTick()
      expect(shown()).toBe('')
    })
  })
})
