/**
 * Tests for Form/PhoneInput.vue — a country picker joined to the number
 * (Nuxt UI's phone-number pattern).
 *
 * The picker holds its own country: it FOLLOWS the delivery country until
 * the shopper picks one (or types / pastes / autofills a ``+code``), then
 * stays. The dial code is fixed text in the input's leading slot with the
 * start padding sized to it, so no code length can overlap the digits. The
 * model is E.164, built from the picked country + the national digits.
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { submitForm } from '~~/test/helpers/form'
import { flushPromises } from '@vue/test-utils'
import * as z from 'zod'
import { UForm } from '#components'
import PhoneInput from '~/components/Form/PhoneInput.vue'
import source from '~/components/Form/PhoneInput.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

function row(alpha2: string, phoneCode: number, el: string, exampleMobile: string) {
  return {
    alpha2,
    phoneCode,
    translations: { el: { name: el }, en: { name: el } },
    phoneMetadata: {
      nationalNumberPattern: '\\d+',
      possibleLengths: [8, 10],
      nationalPrefixForParsing: null,
      exampleMobile,
    },
  }
}

/** What the country list waits for before it answers. */
const held: { until: Promise<void> } = { until: Promise.resolve() }

// API order (sort_order), deliberately NOT alphabetical.
registerEndpoint('/api/countries', () => held.until.then(() => ({
  count: 6,
  results: [
    row('US', 1, 'ΗΠΑ', '2015550123'),
    row('GR', 30, 'Ελλάδα', '6912345678'),
    row('DE', 49, 'Γερμανία', '15123456789'),
    row('CY', 357, 'Κύπρος', '96123456'),
    row('CA', 1, 'Καναδάς', '5062345678'),
    row('AL', 355, 'Αλβανία', '672123456'),
    row('FM', 691, 'Μικρονησία', '3501234'),
  ],
})))

type Wrapper = Awaited<ReturnType<typeof mountField>>

/**
 * Wait for the picker to hold the `/api/countries` list. The fetch is
 * not awaited in setup, and a cold one outlasts a single
 * `flushPromises()` — the specs only ever passed that way because an
 * earlier test's instance, left mounted, kept the payload alive.
 */
async function countriesLoaded(wrapper: { findComponent: Wrapper['findComponent'] }) {
  await vi.waitFor(() => {
    expect(wrapper.findComponent({ name: 'USelectMenu' }).props('items')).not.toHaveLength(0)
  })
}

async function mountField(props: Record<string, unknown> = {}) {
  // Behave like `v-model` in the parent — including for writes made while
  // the component is still mounting (a saved number being parsed).
  const mounted: { wrapper?: { setProps: (props: Record<string, unknown>) => Promise<void> } } = {}
  const early: Record<string, unknown> = {}
  const write = (key: string) => (value: string | undefined) => {
    if (mounted.wrapper) void mounted.wrapper.setProps({ [key]: value })
    else early[key] = value
  }
  const wrapper = await mountSuspended(PhoneInput, {
    route: false,
    props: {
      'label': 'Τηλέφωνο',
      'name': 'phone',
      'followCountry': 'GR',
      'pinnedCountries': ['GR', 'CY'],
      'modelValue': '',
      'country': undefined,
      'onUpdate:modelValue': write('modelValue'),
      'onUpdate:country': write('country'),
      ...props,
    },
  })
  mounted.wrapper = wrapper
  await wrapper.setProps(early)
  await countriesLoaded(wrapper)
  await flushPromises()
  return wrapper
}

function picker(wrapper: Wrapper) {
  return wrapper.findComponent({ name: 'USelectMenu' })
}

function pick(wrapper: Wrapper, alpha2: string) {
  picker(wrapper).vm.$emit('update:modelValue', alpha2)
}

async function type(wrapper: Wrapper, value: string) {
  await wrapper.find('input').setValue(value)
  await flushPromises()
}

/** UInput's leading slot, where the dial code is fixed text. */
const leading = (wrapper: Wrapper) => wrapper.find('[data-slot="leading"]').element

describe('Form/PhoneInput', () => {
  it('is a country picker plus a tel input that autofill can fill with the full number', async () => {
    const wrapper = await mountField()

    expect(picker(wrapper).find('button').exists()).toBe(true)
    const inputs = wrapper.findAll('input[type="tel"]')
    expect(inputs).toHaveLength(1)
    expect(inputs[0]!.attributes('inputmode')).toBe('tel')
    expect(inputs[0]!.attributes('autocomplete')).toBe('tel')
  })

  describe('picker trigger', () => {
    it('shows only the flag, named for assistive tech with the country and code', async () => {
      const wrapper = await mountField({ followCountry: 'CY' })

      const trigger = picker(wrapper).find('button')
      expect(trigger.attributes('aria-label')).toBe('Κωδικός χώρας τηλεφώνου: Κύπρος (+357)')
      expect(trigger.get('[data-code]').attributes('data-code')).toBe('CY')
      // The code under the flag is no text: it would be shown and not in the name (WCAG 2.5.3).
      expect(trigger.text()).toBe('')
    })

    it('shows no dial code or country when neither a followed nor a pinned country exists', async () => {
      const wrapper = await mountField({ followCountry: '', pinnedCountries: [] })

      expect(picker(wrapper).props('modelValue')).toBeUndefined()
      expect(wrapper.find('[data-slot="leading"]').exists()).toBe(false)
      expect(wrapper.html()).not.toContain('--dial-code-length')
      expect(picker(wrapper).find('button').attributes('aria-label')).toBe(componentTexts(source, 'PhoneInput.vue').t('country_label_unset'))

      // Typing a +code or picking a country still sets it afterwards.
      await type(wrapper, '+30 6912345678')
      expect(picker(wrapper).props('modelValue')).toBe('GR')
      expect(leading(wrapper).textContent).toContain('+30')
    })
  })

  describe('dropdown', () => {
    it('lists the shippable countries first, then the rest A–Z', async () => {
      const wrapper = await mountField()

      const items = picker(wrapper).props('items') as Array<Record<string, string>>
      // Rest by localized name: Αλβανία, Γερμανία, ΗΠΑ, Καναδάς, Μικρονησία.
      expect(items.map(item => item.value)).toEqual(
        ['GR', 'CY', 'AL', 'DE', 'US', 'CA', 'FM'],
      )
    })

    it('divides the pinned group with the last pinned row, not a separator item', async () => {
      // A separator ITEM gets a full row's slot in the virtualized list and
      // left a row-sized gap under the pinned countries.
      const wrapper = await mountField()

      const items = picker(wrapper).props('items') as Array<Record<string, string>>
      expect(items.some(item => item.type === 'separator')).toBe(false)
      // The rule drawn under that row IS the divider, so its class is the contract.
      expect(items.filter(item => item.class).map(item => item.value)).toEqual(['CY'])
      expect(items.find(item => item.value === 'CY')!.class).toContain('after:h-px')
    })

    it('drops the divider while searching', async () => {
      const wrapper = await mountField()

      picker(wrapper).vm.$emit('update:searchTerm', 'Αλ')
      await flushPromises()

      const items = picker(wrapper).props('items') as Array<Record<string, string>>
      expect(items.some(item => item.class)).toBe(false)
    })

    it('labels each row with the localized name and the dial code, and searches by name, alpha-2 and code', async () => {
      const wrapper = await mountField()

      const menu = picker(wrapper)
      const cy = (menu.props('items') as Array<Record<string, string>>).find(item => item.value === 'CY')!
      expect(cy.label).toBe('Κύπρος')
      expect(cy.dialCode).toBe('+357')
      // `searchTerms` is what the menu searches besides the name.
      expect(cy.searchTerms).toContain('+357')
      expect(cy.searchTerms).toContain('CY')
    })
  })

  describe('the number', () => {
    it('shows the picked country\'s dial code as fixed leading text, with padding sized to it', async () => {
      const wrapper = await mountField({ followCountry: 'CY' })

      // "+357" is 4 characters, plus 2.5ch (1.5ch start inset + a 1ch gap).
      expect(wrapper.html()).toContain('--dial-code-length: 6.5ch')
      expect(leading(wrapper).textContent).toContain('+357')
    })

    it('sizes the padding to a longer code too (+1 vs +357)', async () => {
      const wrapper = await mountField({ followCountry: 'US' })

      expect(leading(wrapper).textContent).toContain('+1')
      expect(wrapper.html()).toContain('--dial-code-length: 4.5ch')
    })

    it('uses the picked country\'s example as the placeholder', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })
      expect(wrapper.find('input').attributes('placeholder')).toBe('6912345678')

      pick(wrapper, 'CY')
      await flushPromises()
      expect(wrapper.find('input').attributes('placeholder')).toBe('96123456')
    })
  })

  describe('E.164 model', () => {
    it('is the picked country\'s dial code + the national digits', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '6912345678')

      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+306912345678'])
    })

    it('is empty while nothing is typed', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      await type(wrapper, '69')
      await type(wrapper, '')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([''])
    })

    it('parses a saved E.164 back into picker country + national digits', async () => {
      const wrapper = await mountField({ followCountry: 'GR', modelValue: '+35796123456' })

      expect(wrapper.find('input').element.value).toBe('96123456')
      expect(picker(wrapper).props('modelValue')).toBe('CY')
      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['CY'])
      expect(leading(wrapper).textContent).toContain('+357')
    })

    it('keeps the country code of a number written from outside, for a parent that renders late', async () => {
      const wrapper = await mountSuspended(PhoneInput, { route: false, props: {
        'label': 'Τηλέφωνο',
        'name': 'phone',
        'followCountry': 'GR',
        'modelValue': '+306912345678',
        'country': '',
        'onUpdate:modelValue': () => {},
        'onUpdate:country': () => {},
      } })
      await countriesLoaded(wrapper)

      // The parent has not handed the new country back yet.
      await wrapper.setProps({ modelValue: '+35796123456' })
      await flushPromises()

      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['CY'])
      expect((wrapper.emitted('update:modelValue') ?? []).filter(([number]) => number !== '+35796123456')).toEqual([])
    })

    it('leaves the picker following when a saved number is the delivery country\'s', async () => {
      const wrapper = await mountField({ followCountry: 'GR', modelValue: '+306912345678' })

      expect(wrapper.find('input').element.value).toBe('6912345678')
      expect(wrapper.emitted('update:country')).toBeUndefined()
    })
  })

  describe('typing, pasting and autofill of +code / 00code', () => {
    it('+357 96123456 switches the picker to Cyprus and strips the code', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '+357 96123456')

      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['CY'])
      expect(wrapper.find('input').element.value).toBe('96123456')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+35796123456'])
      expect(picker(wrapper).props('modelValue')).toBe('CY')
    })

    it('0030 691 2345678 switches the picker to Greece and strips the code', async () => {
      const wrapper = await mountField({ followCountry: 'CY' })

      await type(wrapper, '0030 691 2345678')

      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['GR'])
      expect(wrapper.find('input').element.value).toBe('6912345678')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+306912345678'])
    })

    it('drops the space typed after the code: the number never starts with one', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      // The code is stripped the moment it is complete, then the shopper keeps typing.
      await type(wrapper, '+357')
      await type(wrapper, ' 96123456')

      expect(wrapper.find('input').element.value).toBe('96123456')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+35796123456'])
    })

    it('drops it after 00<code> too, keeping the spaces inside the number', async () => {
      const wrapper = await mountField({ followCountry: 'CY' })

      await type(wrapper, '0030')
      await type(wrapper, ' 691 234 5678')

      expect(wrapper.find('input').element.value).toBe('691 234 5678')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+306912345678'])
    })

    it('drops leading whitespace of a plain number as well', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '  6912345678')

      expect(wrapper.find('input').element.value).toBe('6912345678')
    })

    it('strips a code that names the country already picked (the input never keeps it)', async () => {
      const wrapper = await mountField({ followCountry: 'CY' })

      await type(wrapper, '+357')

      expect(wrapper.find('input').element.value).toBe('')
      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['CY'])
    })

    it('keeps the picked country for a shared code (+1)', async () => {
      const wrapper = await mountField({ followCountry: 'CA' })

      await type(wrapper, '+15062345678')

      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['CA'])
    })

    it('takes the first listed country for a shared code it was not following', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '+15062345678')

      // Rest is A–Z: ΗΠΑ (US) comes before Καναδάς (CA).
      expect(wrapper.emitted('update:country')?.at(-1)).toEqual(['US'])
    })

    it('waits for a code that names no country yet', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '+3')

      expect(wrapper.find('input').element.value).toBe('+3')
      expect(wrapper.emitted('update:country')).toBeUndefined()
    })
  })

  /** The field inside a `UForm` that validates it, wired as the forms wire it. */
  async function mountForm(overrides: Partial<{ phone: string, phoneCountry: string, country: string }> = {}) {
    const state = reactive({ phone: '', phoneCountry: '', country: 'GR', ...overrides })
    const validated: string[] = []
    const schema = z.object({
      phone: z.string().min(1, { error: 'Required' }).refine((value) => {
        validated.push(value)
        return /^\+(30\d{10}|357\d{8})$/.test(value)
      }, { error: 'Not a number of that country' }),
    })
    const Host = defineComponent({
      setup: () => () => h(UForm, { state, schema }, () => h(PhoneInput, {
        'label': 'Τηλέφωνο',
        'name': 'phone',
        'modelValue': state.phone,
        'onUpdate:modelValue': (value: string | undefined) => { state.phone = value ?? '' },
        'country': state.phoneCountry,
        'onUpdate:country': (value: string | undefined) => { state.phoneCountry = value ?? '' },
        'followCountry': state.country,
        'pinnedCountries': ['GR', 'CY'],
      })),
    })
    const wrapper = await mountSuspended(Host, { route: false })
    await countriesLoaded(wrapper)
    await flushPromises()
    return { wrapper, state, validated }
  }

  // The label's control is the number: a tap on it, a screen reader and a
  // form filler that reads labels all land where the shopper types.
  it('labels the number, not the country picker, and no two elements share an id or a name', async () => {
    // In a form, where the picker also draws the hidden input that carries it.
    const { wrapper } = await mountForm()

    const ids = wrapper.findAll('[id]').map(element => element.attributes('id'))
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
    expect(wrapper.get('label').attributes('for')).toBe(wrapper.get('input[type="tel"]').attributes('id'))
    expect(wrapper.findAll('[name="phone"]').map(element => element.attributes('type'))).toEqual(['tel'])
  })

  /**
   * A form filler (Meta's in-app browser) writes the value and dispatches
   * `input` and `change` in one task. UForm validates on `change`, so the
   * form must hold the number by then, not on the next tick.
   */
  describe('inside a form that validates it', () => {
    /** What the filler does: the value, then both events, with nothing awaited between. */
    function fill(wrapper: { find: Wrapper['find'] }, value: string) {
      const input = wrapper.find('input[type="tel"]').element as HTMLInputElement
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }

    it.each([
      ['6912345678', '+306912345678', '', '6912345678'],
      ['+306912345678', '+306912345678', 'GR', '6912345678'],
      ['+35796123456', '+35796123456', 'CY', '96123456'],
    ])('holds %s as %s before the change event is judged, with no error', async (filled, phone, phoneCountry, shown) => {
      const { wrapper, state, validated } = await mountForm()
      // From the first press on, the form checks what is typed.
      await submitForm(wrapper)
      validated.length = 0

      fill(wrapper, filled)
      expect(state).toMatchObject({ phone, phoneCountry })
      await flushPromises()

      expect(new Set(validated)).toEqual(new Set([phone]))
      expect(wrapper.find('[data-slot="error"]').exists()).toBe(false)
      expect((wrapper.find('input[type="tel"]').element as HTMLInputElement).value).toBe(shown)
      expect(state).toMatchObject({ phone, phoneCountry })
    })

    // The model's local value moves only once the parent has rendered, so a
    // comparison with it misses the way back to where the field started.
    it.each([
      ['clears a number and fills it again', '6912345678', ['', '6912345678'], '+306912345678'],
      ['types into an empty field and clears it', '', ['69', ''], ''],
    ])('holds what a script left that %s in one task', async (_what, before, values, phone) => {
      const { wrapper, state } = await mountForm()
      if (before) fill(wrapper, before)
      await flushPromises()

      for (const value of values) fill(wrapper, value)
      expect(state.phone).toBe(phone)
      await flushPromises()

      expect(state.phone).toBe(phone)
      expect((wrapper.find('input[type="tel"]').element as HTMLInputElement).value).toBe(values.at(-1))
    })

    // What was typed before hydration is written from outside, as it was typed.
    it('holds a number written from outside as E.164, though it is the number it already had', async () => {
      const { wrapper, state } = await mountForm({ phone: '+306912345678', country: 'CY' })
      expect(state).toMatchObject({ phone: '+306912345678', phoneCountry: 'GR' })

      state.phone = '691 2345678'
      await flushPromises()

      expect(state.phone).toBe('+306912345678')
      expect((wrapper.find('input[type="tel"]').element as HTMLInputElement).value).toBe('691 2345678')
    })

    it('judges a picked country with its own dial code', async () => {
      const { wrapper, state, validated } = await mountForm()
      fill(wrapper, '96123456')
      await submitForm(wrapper)
      expect(wrapper.get('[data-slot="error"]').text()).toBe('Not a number of that country')

      // The list is virtualized: it draws the rows that fit, and nothing fits in
      // an environment without layout.
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
      const trigger = wrapper.findComponent({ name: 'USelectMenu' }).get('button')
      await trigger.trigger('click')
      const cyprus = await vi.waitFor(() => {
        const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(row => row.textContent?.includes('Κύπρος'))
        if (!option) throw new Error('the list shows no Cyprus')
        return option
      })
      validated.length = 0
      cyprus.click()
      await flushPromises()

      expect(state).toMatchObject({ phone: '+35796123456', phoneCountry: 'CY' })
      // The choice is judged with the new code, and the list closing before it judges nothing.
      expect(new Set(validated)).toEqual(new Set(['+35796123456']))
      expect(wrapper.find('[data-slot="error"]').exists()).toBe(false)
    })
  })

  // On a client navigation the ~250 countries can arrive after the shopper has
  // started typing: "+69…" without a list would read as Micronesia's +691.
  it('keeps a national number typed before the country list arrived', async () => {
    clearNuxtData('countries-phone')
    let send: () => void = () => {}
    held.until = new Promise((resolve) => {
      send = resolve
    })
    const state = reactive({ phone: '', phoneCountry: '' })
    const Host = defineComponent({
      setup: () => () => h(PhoneInput, {
        'label': 'Τηλέφωνο',
        'name': 'phone',
        'modelValue': state.phone,
        'onUpdate:modelValue': (value: string | undefined) => { state.phone = value ?? '' },
        'country': state.phoneCountry,
        'onUpdate:country': (value: string | undefined) => { state.phoneCountry = value ?? '' },
        'followCountry': 'GR',
      }),
    })
    const wrapper = await mountSuspended(Host, { route: false })
    expect(wrapper.findComponent({ name: 'USelectMenu' }).props('items')).toHaveLength(0)
    await wrapper.find('input').setValue('6912345678')

    send()
    await countriesLoaded(wrapper)
    await flushPromises()

    expect(state).toEqual({ phone: '+306912345678', phoneCountry: '' })
    expect(wrapper.find('input').element.value).toBe('6912345678')
  })

  describe('changing the picker', () => {
    it('keeps the typed digits and only swaps the dial code', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })
      await type(wrapper, '96123456')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+3096123456'])

      pick(wrapper, 'CY')
      await flushPromises()

      expect(wrapper.find('input').element.value).toBe('96123456')
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['+35796123456'])
      expect(leading(wrapper).textContent).toContain('+357')
    })
  })

  describe('follow, then sticky', () => {
    it('follows the delivery country until the shopper picks', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })
      expect(leading(wrapper).textContent).toContain('+30')

      await wrapper.setProps({ followCountry: 'CY' })
      await flushPromises()

      expect(leading(wrapper).textContent).toContain('+357')
      expect(picker(wrapper).props('modelValue')).toBe('CY')
      // Following is not a choice: nothing is claimed as picked.
      expect(wrapper.emitted('update:country')).toBeUndefined()
    })

    it('stays on the shopper\'s pick when the delivery country changes later', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      pick(wrapper, 'DE')
      await flushPromises()
      await wrapper.setProps({ followCountry: 'CY' })
      await flushPromises()

      expect(picker(wrapper).props('modelValue')).toBe('DE')
      expect(leading(wrapper).textContent).toContain('+49')
    })

    it('also stays after a typed +code', async () => {
      const wrapper = await mountField({ followCountry: 'GR' })

      await type(wrapper, '+357 96123456')
      await wrapper.setProps({ followCountry: 'DE' })
      await flushPromises()

      expect(picker(wrapper).props('modelValue')).toBe('CY')
    })

    it('resumes following when the parent clears the pick (a new address)', async () => {
      const wrapper = await mountField({ followCountry: 'GR', country: 'DE' })
      expect(picker(wrapper).props('modelValue')).toBe('DE')

      await wrapper.setProps({ country: '' })
      await flushPromises()

      expect(picker(wrapper).props('modelValue')).toBe('GR')
    })
  })

  /**
   * The exact wiring of both StepPersonalInfo copies: `v-model` and
   * `v-model:country` on reactive form state, a reactive `followCountry`, and
   * a pinned array that is NEW on every parent render (an inline `.map()`).
   * That combination once looped forever when the delivery country changed
   * (prod builds have no recursive-update guard, so the page froze).
   */
  describe('inside a parent that re-renders (StepPersonalInfo wiring)', () => {
    const options = [{ value: 'GR' }, { value: 'CY' }]

    function mountHost() {
      const state = reactive({ phone: '', phoneCountry: '', country: 'GR' })
      let renders = 0
      const Host = defineComponent({
        setup() {
          return () => {
            renders++
            return h(PhoneInput, {
              'label': 'Τηλέφωνο',
              'name': 'phone',
              'modelValue': state.phone,
              'onUpdate:modelValue': (value: string | undefined) => { state.phone = value ?? '' },
              'country': state.phoneCountry,
              'onUpdate:country': (value: string | undefined) => { state.phoneCountry = value ?? '' },
              'followCountry': state.country,
              'pinnedCountries': options.map(option => option.value),
            })
          }
        },
      })
      return mountSuspended(Host, { route: false }).then(async (wrapper) => {
        await countriesLoaded(wrapper)
        await flushPromises()
        return { wrapper, state, renders: () => renders }
      })
    }

    it('re-bases the same digits on the new delivery country without looping', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { wrapper, state, renders } = await mountHost()

      await wrapper.find('input').setValue('6912345678')
      await flushPromises()
      expect(state.phone).toBe('+306912345678')

      const before = renders()
      state.country = 'CY'
      await flushPromises()

      // A loop trips Vue's guard in dev; in prod it never returns. The
      // render budget is a loop detector, not a spec: a Nuxt UI / Reka
      // bump can move it, which is a reason to re-measure, not to loop.
      expect(warn.mock.calls.some(call => String(call[0]).includes('Maximum recursive updates'))).toBe(false)
      expect(renders() - before).toBeLessThan(6)
      // No pick was made, so the picker follows to CY and keeps the digits...
      expect(state.phoneCountry).toBe('')
      expect(wrapper.findComponent({ name: 'USelectMenu' }).props('modelValue')).toBe('CY')
      expect(wrapper.find('input').element.value).toBe('6912345678')
      // ...which makes the number invalid for CY; validation reports it.
      expect(state.phone).toBe('+3576912345678')
      warn.mockRestore()
    })

    it('keeps a pick when the delivery country changes', async () => {
      const { wrapper, state } = await mountHost()

      await wrapper.find('input').setValue('+306912345678')
      await flushPromises()
      expect(state.phoneCountry).toBe('GR')

      state.country = 'CY'
      await flushPromises()

      expect(state.phoneCountry).toBe('GR')
      expect(wrapper.findComponent({ name: 'USelectMenu' }).props('modelValue')).toBe('GR')
      expect(state.phone).toBe('+306912345678')
    })

    it('a parent re-render with a new pinned array does not hydrate or pick', async () => {
      const { wrapper, state, renders } = await mountHost()
      await wrapper.find('input').setValue('6912345678')
      await flushPromises()

      const before = renders()
      for (let i = 0; i < 5; i++) {
        // An unrelated form field changing re-renders the parent.
        state.phoneCountry = ''
        state.phone = '+306912345678'
        await flushPromises()
      }

      expect(state.phoneCountry).toBe('')
      expect(wrapper.findComponent({ name: 'USelectMenu' }).props('modelValue')).toBe('GR')
      expect(renders() - before).toBeLessThan(3)
    })
  })
})
