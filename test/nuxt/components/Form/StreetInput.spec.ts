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
import { STREET_LINES, UNCLEAR_STREET_LINES } from '~~/test/fixtures/streetLines'

/**
 * The one field a street and its number are typed in: what it shows is what
 * was typed, what the form holds is the two the API keeps, and a line whose
 * number cannot be told apart is asked about, never guessed or blocked.
 */

const REQUIRED = 'Required'
const NO_NAME = 'Write the name of the street'
const POSTCODE = 'Looks like a postcode'
const texts = componentTexts(source, 'StreetInput.vue')

/** `floor` is the form's second address line; a form that has none leaves it out. */
async function mountForm(initial: { street?: string, houseNumber?: string, floor?: string } = {}) {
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
      ...(value.houseNumber.length > 50 ? [{ name: 'houseNumber', message: 'Too big' }] : []),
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
    ...(initial.floor === undefined
      ? {}
      : {
          'addressLine2Name': 'floor',
          'addressLine2': state.floor,
          'onUpdate:addressLine2': (value?: string | null) => { state.floor = value ?? '' },
        }),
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
    /** The input that asks for the number alone. */
    ownNumber: () => wrapper.find<HTMLInputElement>('input:not([name="street"], [type="hidden"], [type="checkbox"])'),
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
      const { wrapper, field, validated } = await mountForm()
      // From the first press on, the form checks what is typed.
      await submitForm(wrapper)
      validated.length = 0

      field.element.value = 'Ερμού 12'
      field.element.dispatchEvent(new Event('input', { bubbles: true }))
      field.element.dispatchEvent(new Event('change', { bubbles: true }))
      await flushPromises()

      expect(new Set(validated)).toEqual(new Set(['Ερμού|12']))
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

  // Leaving the line shows the question, by which time Tab (or a phone's
  // "next") has taken the focus past the place it appears in.
  describe('the focus, when the line is left and the question appears', () => {
    async function mountBetween() {
      const form = await mountForm()
      const before = document.createElement('input')
      const after = document.createElement('input')
      form.wrapper.element.before(before)
      form.wrapper.element.after(after)
      const line = form.field.element
      line.focus()
      await typeText(form.field, 'Πλατεία 1821')
      /**
       * As a browser leaves an edited field: `change`, then the focus moves.
       * The page's microtasks run in between, so the question can be drawn
       * before `blur` says where the focus is going. No timer may run between
       * the two (a press is told apart by one), which `flushPromises` would.
       */
      const leaveFor = async (target: HTMLElement) => {
        line.dispatchEvent(new Event('change', { bubbles: true }))
        for (let i = 0; i < 20; i++) await Promise.resolve()
        line.dispatchEvent(new FocusEvent('blur', { relatedTarget: target }))
        target.focus()
      }
      return { ...form, line, before, after, leaveFor }
    }

    it('goes to the number\'s input when it went on to the next control', async () => {
      const { after, leaveFor, ownNumber } = await mountBetween()

      await leaveFor(after)
      // The question may be drawn first, and the focus moved by a timer after it, which `flushPromises` does not wait for.
      await vi.waitFor(() => {
        expect(ownNumber().exists()).toBe(true)
        expect(document.activeElement).toBe(ownNumber().element)
      })
    })

    // A busy page handles the input waiting for it before any timer: the press
    // that focused the line, the typing and Tab can all come first.
    it('goes to the number\'s input when no timer has run since the press that focused the line', async () => {
      const { after, line, leaveFor, ownNumber } = await mountBetween()

      line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      line.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      line.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      await leaveFor(after)
      // The question may be drawn first, and the focus moved by a timer after it, which `flushPromises` does not wait for.
      await vi.waitFor(() => {
        expect(ownNumber().exists()).toBe(true)
        expect(document.activeElement).toBe(ownNumber().element)
      })
    })

    it('stays where it is when it went back to the control before', async () => {
      const { before, leaveFor, ownNumber } = await mountBetween()

      await leaveFor(before)
      await vi.waitFor(() => expect(ownNumber().exists()).toBe(true))
      await flushPromises()

      expect(document.activeElement).toBe(before)
    })

    // What appears during a press moves what is pressed away from under it, and the browser then sends no click.
    it('stays where it is when it was moved by a press, whose question waits until it is let go of', async () => {
      const { after, leaveFor, ownNumber } = await mountBetween()

      after.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      await leaveFor(after)
      await flushPromises()
      expect(ownNumber().exists()).toBe(false)

      after.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      await vi.waitFor(() => expect(ownNumber().exists()).toBe(true))
      expect(document.activeElement).toBe(after)
    })

    it('has the number it finds in the line in the form by the click of the press that left it', async () => {
      const { wrapper, state, field, submitted } = await mountForm({ floor: '' })
      await typeText(field, 'Ερμού 12, 2ος όροφος')

      field.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      await leave(field)
      field.element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      await nextTick()
      await submitForm(wrapper)

      expect(submitted).toHaveBeenCalledTimes(1)
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: '2ος όροφος' })
    })

    it('keeps the number\'s own input until the press that left it is let go of, and has the number in the form by its click', async () => {
      const { wrapper, state, field, ownNumber, submitted } = await mountForm({ floor: '' })
      await typeText(field, 'Ερμού 12 14')
      await leave(field)
      await flushPromises()
      await typeText(ownNumber(), '12')

      field.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      await leave(ownNumber())
      await flushPromises()
      expect(ownNumber().exists()).toBe(true)

      field.element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      await submitForm(wrapper)
      expect(ownNumber().exists()).toBe(false)
      expect(submitted).toHaveBeenCalledTimes(1)
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: '14' })
    })

    it('stays where it is when a key was pressed there before the question appeared', async () => {
      const { after, leaveFor, ownNumber } = await mountBetween()

      await leaveFor(after)
      after.dispatchEvent(new KeyboardEvent('keydown', { key: 'α', bubbles: true }))
      await vi.waitFor(() => expect(ownNumber().exists()).toBe(true))
      await flushPromises()

      expect(ownNumber().exists()).toBe(true)
      expect(document.activeElement).toBe(after)
    })

    it('stays where it is when the line is filled while the focus is elsewhere', async () => {
      const { after, field, line, ownNumber } = await mountBetween()
      line.dispatchEvent(new FocusEvent('blur', { relatedTarget: after }))
      after.focus()

      await autofill(field, 'Πλατεία 1453')
      await flushPromises()

      expect(ownNumber().exists()).toBe(true)
      expect(document.activeElement).toBe(after)
    })
  })

  describe('a line whose number cannot be told', () => {
    it.each([
      ['in the line, where it holds no digit', 'Πλατεία Χωριού', 'number_missing', false],
      ['in an input of its own, where it holds one', 'Πλατεία 1821', 'number_unclear', true],
    ])('is asked for %s, once it is left and not before: %j', async (_where, line, text, ownInput) => {
      const { field, error, noNumber, ownNumber } = await mountForm()

      await typeText(field, line)
      expect(noNumber().exists()).toBe(false)
      expect(ownNumber().exists()).toBe(false)
      await leave(field)
      await flushPromises()

      expect(error()).toBe(texts.t(text))
      expect(noNumber().attributes('aria-checked')).toBe('false')
      expect(ownNumber().exists()).toBe(ownInput)
    })

    // Only "it has no number" was on offer, which the voucher and the receipt
    // then said of an address that has one.
    it.each([
      ['Οδός 25 7', 'Οδός 25', '7'],
      ['Ερμού 12ΑΒ', 'Ερμού', '12ΑΒ'],
      ['Ερμού 1234', 'Ερμού', '1234'],
      ['Ερμού 12-14-16', 'Ερμού', '12-14-16'],
    ])('shows the one number %j can mean, to be corrected', async (line, street, houseNumber) => {
      const { wrapper, state, field, shown, error, noNumber, ownNumber, submitted } = await mountForm()

      await typeText(field, line)
      expect(state).toEqual({ street: line, houseNumber: '' })
      await leave(field)
      await flushPromises()

      expect(ownNumber().element.value).toBe(houseNumber)
      expect(state).toEqual({ street, houseNumber })
      expect(shown()).toBe(line)
      expect(error()).toBeUndefined()
      expect(noNumber().attributes('aria-checked')).toBe('false')
      await submitForm(wrapper)
      expect(submitted).toHaveBeenCalledTimes(1)
    })

    it('takes the number the shopper writes, and stays while it is corrected', async () => {
      const { state, field, error, ownNumber } = await mountForm()
      await typeText(field, 'Ερμού 12ΑΒ')
      await leave(field)
      await flushPromises()
      const input = ownNumber().element

      await replaceText(ownNumber(), '', 'deleteContentBackward')
      await flushPromises()
      expect(state).toEqual({ street: 'Ερμού 12ΑΒ', houseNumber: '' })
      expect(error()).toBe(texts.t('number_unclear'))
      expect(ownNumber().element).toBe(input)

      // A correction of the number: the street never holds the old one.
      await typeText(ownNumber(), '12 Α')
      await flushPromises()
      expect(ownNumber().element.value).toBe('12 Α')
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12 Α' })
      expect(error()).toBeUndefined()
      expect(ownNumber().element).toBe(input)
    })

    it('forgets the number it was given once the line holds it no more', async () => {
      const { state, field, ownNumber } = await mountForm()
      await typeText(field, 'Οδός 25 7')
      await leave(field)
      await flushPromises()

      await replaceText(field, 'Οδός 25 ', 'deleteContentBackward')
      expect(state).toEqual({ street: 'Οδός 25', houseNumber: '' })

      await typeText(field, '8')
      await leave(field)
      await flushPromises()
      expect(state).toEqual({ street: 'Οδός 25', houseNumber: '8' })
      expect(ownNumber().element.value).toBe('8')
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

    it('is never both a number and none', async () => {
      const { state, field, noNumber } = await mountForm({ street: 'Πλατεία Χωριού', houseNumber: NO_STREET_NUMBER })

      await typeText(field, ' 12')
      expect(state).toEqual({ street: 'Πλατεία Χωριού', houseNumber: '12' })
      expect(noNumber().exists()).toBe(false)

      // Left like this, the answer is gone: without its number the line is asked about again.
      await leave(field)
      await replaceText(field, 'Πλατεία Χωριού', 'deleteContentBackward')
      expect(state).toEqual({ street: 'Πλατεία Χωριού', houseNumber: '' })
    })

    it.each([
      ['autofilled', 'Σταδίου 1234', '1234', (field: Parameters<typeof autofill>[0], line: string) => autofill(field, line)],
      ['pasted', 'Ερμού 12, 2ος όροφος', '12, 2ος όροφος', async (field: Parameters<typeof autofill>[0], line: string) => {
        await replaceText(field, line, 'insertFromPaste')
        await leave(field)
      }],
      ['typed over it', 'Μεγάλη Πλατεία', '', async (field: Parameters<typeof autofill>[0], line: string) => {
        await replaceText(field, line.charAt(0), 'insertText')
        await typeText(field, line.slice(1))
        await leave(field)
      }],
    ])('is asked about anew when another line is %s', async (_how, line, houseNumber, put) => {
      const { state, field, noNumber } = await mountForm({ street: 'Πλατεία Χωριού', houseNumber: NO_STREET_NUMBER })

      await put(field, line)
      await flushPromises()

      expect(state.houseNumber).toBe(houseNumber)
      expect(noNumber().attributes('aria-checked')).toBe('false')
    })
  })

  describe('what follows the number', () => {
    it('moves to the second address line once the line is left, and not while it is typed', async () => {
      const { wrapper, state, field, shown, error, ownNumber, submitted } = await mountForm({ floor: '' })

      await typeText(field, 'Ερμού 12, ορ. 3')
      expect(state).toEqual({ street: 'Ερμού 12, ορ. 3', houseNumber: '', floor: '' })
      await leave(field)
      await flushPromises()

      // The number and the floor are each in a field of their own to be read.
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: 'ορ. 3' })
      expect(shown()).toBe('Ερμού 12')
      expect(error()).toBeUndefined()
      expect(ownNumber().exists()).toBe(false)
      await submitForm(wrapper)
      expect(submitted).toHaveBeenCalledTimes(1)
    })

    // The error of the line before is still there while the next one is typed.
    it('waits for a corrected line to be left, too', async () => {
      const { state, field, shown } = await mountForm({ floor: '' })
      await typeText(field, '28 Οκτωμβρίου')
      await leave(field)
      await flushPromises()

      await replaceText(field, '', 'deleteContentBackward')
      for (const key of 'Ερμού 12 ορ. 3') {
        await typeText(field, key)
        await flushPromises()
      }
      expect(shown()).toBe('Ερμού 12 ορ. 3')
      expect(state).toEqual({ street: 'Ερμού 12 ορ. 3', houseNumber: '', floor: '' })

      await leave(field)
      await flushPromises()
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: 'ορ. 3' })
    })

    it.each([
      ['goes before what is there', 'κουδούνι Παπαδόπουλος', 'ορ. 3, κουδούνι Παπαδόπουλος'],
      ['is not written twice', 'ΟΡ 3, κουδούνι Παπαδόπουλος', 'ΟΡ 3, κουδούνι Παπαδόπουλος'],
    ])('%s', async (_what, floor, held) => {
      const { state, field } = await mountForm({ floor })

      await autofill(field, 'Ερμού 12 ορ. 3')
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: held })
    })

    it('moves too when it is written after the number was answered', async () => {
      const { state, field, ownNumber } = await mountForm({ floor: '' })
      await autofill(field, 'Ερμού 12ΑΒ')
      await flushPromises()
      expect(ownNumber().element.value).toBe('12ΑΒ')

      await typeText(field, ' ορ. 3')
      await leave(field)
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12ΑΒ', floor: 'ορ. 3' })
      expect(ownNumber().element.value).toBe('12ΑΒ')
    })

    // A value the field filled in goes when its line no longer says it (storefront #666):
    // the courier would read two floors, or the last address's.
    describe.each([
      ['the shopper left empty', ''],
      ['the shopper wrote on', 'κουδούνι Παπαδόπουλος'],
    ])('on a second line %s', (_line, own) => {
      const held = (rest: string) => [rest, own].filter(Boolean).join(', ')

      it('follows the line: another floor, another address, none', async () => {
        const { state, field } = await mountForm({ floor: own })
        await typeText(field, 'Ερμού 12 ορ. 3')
        await leave(field)
        await flushPromises()
        expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: held('ορ. 3') })

        await typeText(field, ' ορ. 4')
        await leave(field)
        await flushPromises()
        expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: held('ορ. 4') })

        await autofill(field, 'Σταδίου 5')
        await flushPromises()
        expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: own })

        await autofill(field, 'Σταδίου 5, 2ος όροφος')
        await flushPromises()
        expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: held('2ος όροφος') })

        await replaceText(field, '', 'deleteContentBackward')
        expect(state).toEqual({ street: '', houseNumber: '', floor: own })
      })

      it('stays while the street or the number is corrected', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ερμου 12 ορ. 3')
        await flushPromises()

        await replaceText(field, 'Ερμού 14', 'insertText')
        await leave(field)
        await flushPromises()

        expect(state).toEqual({ street: 'Ερμού', houseNumber: '14', floor: held('ορ. 3') })
      })

      it.each([
        ['its lost first letter is put back', 'ρμού 12', 'Ερμού 12', 'insertText'],
        ['its first letter is made a capital', 'ερμού 12', 'Ερμού 12', 'insertText'],
        ['the keyboard corrects its spelling', 'Ερμου 12', 'Ερμού 12', 'insertReplacementText'],
        ['a first name is pasted before it', 'Παπανδρέου 12', 'Ανδρέα Παπανδρέου 12', 'insertFromPaste'],
        ['another number is pasted over it', 'Ερμού 12', 'Ερμού 14', 'insertFromPaste'],
      ])('stays when %s', async (_what, before, after, inputType) => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, `${before} ορ. 3`)
        await flushPromises()

        await replaceText(field, after, inputType)
        expect(state.floor).toBe(held('ορ. 3'))
        await leave(field)
        await flushPromises()

        const [, street, houseNumber] = /^(.+) (\d+)$/.exec(after)!
        expect(state).toEqual({ street, houseNumber, floor: held('ορ. 3') })
      })

      it('stays while one thing after another is corrected, and goes with a line that shares nothing with the last', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ερμο 12 ορ. 3')
        await flushPromises()

        // Deleted back into the street, and written on.
        await replaceText(field, 'Ερμ', 'deleteContentBackward')
        await typeText(field, 'ο 14')
        await leave(field)
        await flushPromises()
        expect(state).toEqual({ street: 'Ερμο', houseNumber: '14', floor: held('ορ. 3') })
        await replaceText(field, 'Ερμού 14', 'insertText')
        await leave(field)
        await flushPromises()
        expect(state).toEqual({ street: 'Ερμού', houseNumber: '14', floor: held('ορ. 3') })

        await replaceText(field, 'Σταδίου 5', 'insertFromPaste')
        await leave(field)
        await flushPromises()
        expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: own })
      })

      it('is filled in again when the same line is put in again', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ερμού 12 ορ. 3')
        await flushPromises()
        await autofill(field, 'Σταδίου 5')
        await flushPromises()

        await autofill(field, 'Ερμού 12 ορ. 3')
        await flushPromises()

        expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: held('ορ. 3') })
      })

      // The courier's suggestion writes the same address in capitals.
      it('stays with an address spelt anew from outside, and while that one is corrected', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ermou 12 ορ. 3')
        await flushPromises()

        Object.assign(state, { street: 'ΕΡΜΟΥ', houseNumber: '12' })
        await nextTick()
        await replaceText(field, 'ΕΡΜΟΥ 14', 'insertText')
        await leave(field)
        await flushPromises()

        expect(state).toEqual({ street: 'ΕΡΜΟΥ', houseNumber: '14', floor: held('ορ. 3') })
      })

      it('goes when another line is typed over it', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ερμού 12 ορ. 3')
        await flushPromises()

        await replaceText(field, 'Σ', 'insertText')
        await typeText(field, 'ταδίου 5')
        await leave(field)
        await flushPromises()

        expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: own })
      })

      it('is replaced for a script that clears the line and fills another in one task', async () => {
        const { state, field } = await mountForm({ floor: own })
        await autofill(field, 'Ερμού 12 ορ. 3')
        await flushPromises()

        for (const value of ['', 'Σταδίου 5 ορ. 4']) {
          field.element.value = value
          field.element.dispatchEvent(new Event('input', { bubbles: true }))
        }
        field.element.dispatchEvent(new Event('change', { bubbles: true }))
        await flushPromises()

        expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: held('ορ. 4') })
      })
    })

    it('is the shopper\'s own once they have changed it', async () => {
      const { state, field } = await mountForm({ floor: '' })
      await autofill(field, 'Ερμού 12 ορ. 3')
      await flushPromises()
      state.floor = 'ορ. 33, κουδούνι 2'
      await nextTick()

      await autofill(field, 'Σταδίου 5')
      await flushPromises()

      expect(state).toEqual({ street: 'Σταδίου', houseNumber: '5', floor: 'ορ. 33, κουδούνι 2' })
    })

    it('says in words when it is too long to stay with the number', async () => {
      const { wrapper, state, field, error } = await mountForm()

      await autofill(field, 'Τσιμισκή 43, 8ος όροφος, γραφείο 12, κτίριο Αλκαζάρ, είσοδος από την πίσω πλευρά')
      await submitForm(wrapper)
      expect(state.houseNumber.length).toBeGreaterThan(50)
      expect(error()).toBe(useNuxtApp().$i18n.t('validation.street_number.too_long_with_rest', { max: 50 }))

      await replaceText(field, 'Τσιμισκή 43, 8ος όροφος', 'insertText')
      await leave(field)
      await flushPromises()
      expect(state).toEqual({ street: 'Τσιμισκή', houseNumber: '43, 8ος όροφος' })
      expect(error()).toBeUndefined()
    })

    it('stays with the number in a form without a second line, printed as it was typed', async () => {
      const { state, field, shown } = await mountForm()

      await autofill(field, 'Ερμού 12, ορ. 3')
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12, ορ. 3' })
      expect(joinStreetNumber(state.street, state.houseNumber)).toBe('Ερμού 12, ορ. 3')
      expect(shown()).toBe('Ερμού 12, ορ. 3')
    })

    // Without a second line the number is sent with what follows it, so its
    // input holds both, and a correction keeps what follows.
    it.each([
      ['its number alone', '9'],
      ['all of it', '9 όροφος 2'],
    ])('corrects a number in a form without a second line by typing %s', async (_how, typed) => {
      const { state, field, shown, ownNumber, submitted, wrapper } = await mountForm()
      await typeText(field, 'Ακαδημίας 7 όροφος 2')
      await leave(field)
      await flushPromises()
      expect(ownNumber().element.value).toBe('7 όροφος 2')
      expect(state).toEqual({ street: 'Ακαδημίας', houseNumber: '7 όροφος 2' })

      await replaceText(ownNumber(), '', 'deleteContentBackward')
      await typeText(ownNumber(), typed)
      await leave(ownNumber())
      await flushPromises()

      expect(state).toEqual({ street: 'Ακαδημίας', houseNumber: '9 όροφος 2' })
      expect(ownNumber().element.value).toBe('9 όροφος 2')
      expect(shown()).toBe('Ακαδημίας 9 όροφος 2')
      await submitForm(wrapper)
      expect(submitted).toHaveBeenCalledTimes(1)

      // The line typed anew is read anew.
      await replaceText(field, 'Ακαδημίας 7 όροφος 2', 'insertText')
      await leave(field)
      await flushPromises()
      expect(state).toEqual({ street: 'Ακαδημίας', houseNumber: '7 όροφος 2' })
    })

    it.each([
      ['with a second line', { floor: '' }],
      ['without one', {}],
    ])('replaces a corrected number in the line, never adding to it, %s', async (_form, second) => {
      const { state, field, shown, ownNumber } = await mountForm(second)
      await typeText(field, 'Οδός 25 7')
      await leave(field)
      await flushPromises()

      await replaceText(ownNumber(), '9', 'insertReplacementText')
      expect(state).toMatchObject({ street: 'Οδός 25', houseNumber: '9' })
      await leave(ownNumber())
      await flushPromises()

      expect(state).toEqual({ street: 'Οδός 25', houseNumber: '9', ...second })
      expect(shown()).toBe('Οδός 25 9')
      expect(ownNumber().element.value).toBe('9')
    })

    /** The number's input emptied and left, or filled and left. */
    async function retypeNumber(input: ReturnType<Awaited<ReturnType<typeof mountForm>>['ownNumber']>, number: string) {
      await replaceText(input, '', 'deleteContentBackward')
      if (number) await typeText(input, number)
      await leave(input)
      await flushPromises()
    }

    it.each([
      ['with a second line', { floor: '' }, '9'],
      ['without one', {}, '9 όροφος 2'],
    ])('replaces the number once it was emptied and left, %s', async (_form, second, sent) => {
      const { state, field, ownNumber } = await mountForm(second)
      await typeText(field, 'Ερμού 12ΑΒ 2ος')
      await leave(field)
      await flushPromises()

      await retypeNumber(ownNumber(), '')
      expect(state).toMatchObject({ houseNumber: '' })
      await retypeNumber(ownNumber(), '9')

      expect(state).toMatchObject({ street: 'Ερμού', houseNumber: sent.replace('όροφος 2', '2ος') })
    })

    it.each([
      ['Ακαδημίας 7 όροφος 2', 'Ακαδημίας', '9 όροφος 2', '11 όροφος 2'],
      // A correction can leave a line the rules split: it is still asked here.
      ['Ερμού 12ΑΒ', 'Ερμού', '9', '11'],
    ])('corrects a second time, through an empty input, the number of %j', async (line, street, first, second) => {
      const { state, field, ownNumber, noNumber } = await mountForm()
      await typeText(field, line)
      await leave(field)
      await flushPromises()

      await retypeNumber(ownNumber(), '9')
      expect(state).toEqual({ street, houseNumber: first })
      await retypeNumber(ownNumber(), '')

      expect(noNumber().exists()).toBe(true)
      expect(state.houseNumber).toBe('')
      await retypeNumber(ownNumber(), '11')
      expect(state).toEqual({ street, houseNumber: second })
    })

    it.each(['Ακαδημίας 7 όροφος 2', 'Ερμού 12ΑΒ'])('takes "it has no number" after a correction of %j, and a number again after that', async (line) => {
      const { state, field, ownNumber, noNumber } = await mountForm()
      await typeText(field, line)
      await leave(field)
      await flushPromises()
      await retypeNumber(ownNumber(), '9')

      await noNumber().trigger('click')
      await flushPromises()
      expect(state.houseNumber).toBe(NO_STREET_NUMBER)

      await noNumber().trigger('click')
      await flushPromises()
      expect(state.houseNumber).toBe('')
      await retypeNumber(ownNumber(), '11')
      expect(state.street).toBe(line.split(' ')[0])
      expect(state.houseNumber.startsWith('11')).toBe(true)
    })

    it('takes the tick after the number, and a new number after that, with a second line', async () => {
      const { state, field, ownNumber, noNumber } = await mountForm({ floor: '' })
      await typeText(field, 'Οδός 25 7')
      await leave(field)
      await flushPromises()

      await noNumber().trigger('click')
      await flushPromises()
      expect(state.houseNumber).toBe(NO_STREET_NUMBER)
      await noNumber().trigger('click')
      await flushPromises()
      await retypeNumber(ownNumber(), '9')

      expect(state).toEqual({ street: 'Οδός 25', houseNumber: '9', floor: '' })
    })

    it.each([
      // The old number is one the rules cannot read, then the new one.
      ['Ερμού 1234 όροφος 3', '9', '9 όροφος 3'],
      ['Ακαδημίας 7 όροφος 2', '12ΑΒ', '12ΑΒ όροφος 2'],
    ])('keeps what follows the number of %j corrected to %j', async (line, typed, sent) => {
      const { state, field, ownNumber } = await mountForm()
      await typeText(field, line)
      await leave(field)
      await flushPromises()

      await retypeNumber(ownNumber(), typed)

      expect(state).toEqual({ street: line.split(' ')[0], houseNumber: sent })
    })

    it('keeps the second line when the street is corrected after the number was', async () => {
      const { state, field, shown, ownNumber } = await mountForm({ floor: '' })
      await typeText(field, 'Ερμο 1234 όροφος 3')
      await leave(field)
      await flushPromises()
      await retypeNumber(ownNumber(), '14')

      await replaceText(field, shown().replace('Ερμο', 'Ερμού'), 'insertText')
      await leave(field)
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '14', floor: 'όροφος 3' })
    })

    it('moves the floor out of a corrected number in a form with a second line', async () => {
      const { state, field, shown, ownNumber } = await mountForm({ floor: '' })
      await typeText(field, 'Οδός 25 7')
      await leave(field)
      await flushPromises()

      await replaceText(ownNumber(), '9 όροφος 2', 'insertReplacementText')
      await leave(ownNumber())
      await flushPromises()

      expect(state).toEqual({ street: 'Οδός 25', houseNumber: '9', floor: 'όροφος 2' })
      expect(shown()).toBe('Οδός 25 9')
    })

    it('waits for the number the shopper is writing', async () => {
      const { state, field, shown, ownNumber } = await mountForm({ floor: '' })
      await autofill(field, 'Ερμού 12 σκάλα Β 3')
      await flushPromises()
      const input = ownNumber().element
      expect(input.value).toBe('')

      await typeText(ownNumber(), '12')
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12 σκάλα Β 3', floor: '' })
      expect(shown()).toBe('Ερμού 12 σκάλα Β 3')
      expect(ownNumber().element).toBe(input)

      await leave(ownNumber())
      await flushPromises()
      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: 'σκάλα Β 3' })
      expect(shown()).toBe('Ερμού 12')
    })

    // It grew: the number was read back into the street at every edit.
    it.each([
      ['with a second line', { floor: '' }],
      ['without one', {}],
    ])('is the same after two rounds of opening, correcting and saving, %s', async (_form, second) => {
      let saved: { street: string, houseNumber: string, floor?: string } = { street: '', houseNumber: '', ...second }
      const first = await mountForm(saved)
      await autofill(first.field, 'Ερμο 12 ορ. 3')
      await flushPromises()
      saved = { ...first.state }

      for (const [from, to] of [['Ερμο', 'Ερμοu'], ['Ερμοu', 'Ερμού']] as const) {
        const { state, field, shown } = await mountForm(saved)
        await replaceText(field, shown().replace(from, to), 'insertText')
        await leave(field)
        await flushPromises()
        saved = { ...state }
      }

      expect(saved).toEqual({ street: 'Ερμού', ...('floor' in second ? { houseNumber: '12', floor: 'ορ. 3' } : { houseNumber: '12 ορ. 3' }) })
    })

    // Two fields let a shopper write the number in both.
    it('is taken out of a street saved with its number in it, once it is edited', async () => {
      const { state, field, shown } = await mountForm({ street: 'Ερμο 12 ορ. 3', houseNumber: '12', floor: '' })
      expect(shown()).toBe('Ερμο 12 ορ. 3')
      expect(state).toEqual({ street: 'Ερμο 12 ορ. 3', houseNumber: '12', floor: '' })

      await replaceText(field, 'Ερμού 12 ορ. 3', 'insertText')
      await leave(field)
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12', floor: 'ορ. 3' })
    })
  })

  // What shoppers write, each line typed and left, then sent.
  // The longest street and the longest number the API takes, on one line: a browser
  // that cut a paste at the street's limit alone would cut the number.
  it('has room for a street and a number of their longest', async () => {
    const { state, field } = await mountForm()
    const line = `${'Α'.repeat(255)} 12`

    expect(Number(field.attributes('maxlength'))).toBe(255 + 1 + 50)
    await replaceText(field, line, 'insertFromPaste')

    expect(state).toEqual({ street: 'Α'.repeat(255), houseNumber: '12' })
  })

  describe('the lines of the table', () => {
    it.each(STREET_LINES)('%j is street %j, number %j, and %j on the second line', async (line, street, houseNumber, floor) => {
      const { wrapper, state, field, submitted } = await mountForm({ floor: '' })

      await typeText(field, line)
      await leave(field)
      await flushPromises()
      await submitForm(wrapper)

      expect(state).toEqual({ street, houseNumber, floor })
      expect(submitted).toHaveBeenCalledTimes(1)
    })

    // A form without a second line sends what follows the number with it.
    it.each(STREET_LINES)('%j in a form without a second line is street %j and number %j, with what follows', async (line, street, houseNumber, floor) => {
      const { wrapper, state, field, submitted, ownNumber } = await mountForm()

      await typeText(field, line)
      await leave(field)
      await flushPromises()
      await submitForm(wrapper)

      expect(state.street).toBe(street)
      expect(state.houseNumber.startsWith(houseNumber)).toBe(true)
      expect(state.houseNumber.endsWith(floor.replace(/\s+/g, ' '))).toBe(true)
      expect(ownNumber().exists() ? ownNumber().element.value : state.houseNumber).toBe(state.houseNumber)
      expect(submitted).toHaveBeenCalledTimes(1)
    })

    it.each(UNCLEAR_STREET_LINES)('%j is asked about, with nothing filled in', async (line) => {
      const { wrapper, state, field, noNumber, ownNumber, submitted } = await mountForm({ floor: '' })

      await typeText(field, line)
      await leave(field)
      await flushPromises()
      await submitForm(wrapper)

      expect(state).toEqual({ street: line, houseNumber: '', floor: '' })
      expect(submitted).not.toHaveBeenCalled()
      expect(noNumber().attributes('aria-checked')).toBe('false')
      expect(ownNumber().exists() ? ownNumber().element.value : '').toBe('')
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
      const { wrapper, field, error, noNumber } = await mountForm()

      await autofill(field, '12')
      await submitForm(wrapper)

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

    it('keeps a number that says more than the line alone, while the street is corrected', async () => {
      const { state, field } = await mountForm({ street: 'Ερμο', houseNumber: '12 κτ. 3' })

      await replaceText(field, 'Ερμού 12 κτ. 3', 'insertText')

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12 κτ. 3' })
    })

    it('takes no floor for the number it came with', async () => {
      const { state, field, ownNumber } = await mountForm({ street: 'Ερμού', houseNumber: '3' })

      await replaceText(field, 'Ερμού 12, όροφος 3', 'insertText')
      expect(state.houseNumber).toBe('')
      await leave(field)
      await flushPromises()

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12, όροφος 3' })
      // Without a second line the number's input holds all that is sent.
      expect(ownNumber().element.value).toBe('12, όροφος 3')
    })

    it('takes the number out of a street stored whole', async () => {
      const { state, shown } = await mountForm({ street: 'Ερμού 12' })

      expect(state).toEqual({ street: 'Ερμού', houseNumber: '12' })
      expect(shown()).toBe('Ερμού 12')
    })

    it('asks about a street stored with no number, once the form is checked', async () => {
      const { wrapper, state, shown, error, noNumber } = await mountForm({ street: 'Πλατεία Χωριού' })
      expect(shown()).toBe('Πλατεία Χωριού')
      expect(noNumber().exists()).toBe(false)

      await submitForm(wrapper)

      expect(state).toEqual({ street: 'Πλατεία Χωριού', houseNumber: '' })
      expect(error()).toBe(texts.t('number_missing'))
      expect(noNumber().exists()).toBe(true)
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
