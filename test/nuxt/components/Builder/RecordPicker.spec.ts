import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderRecordPicker from '~/components/Builder/RecordPicker.vue'
import type { BuilderRecordRef } from '~~/shared/types/builder'

/**
 * The record picker of a link or a record setting: it names the record
 * chosen (Django's link labels) and finds others as the staff member types
 * (Django's link search), grouped by kind.
 */
const { api, failWith } = await vi.hoisted(async () => {
  const helpers = await import('~~/test/helpers/api')
  return { api: helpers.createApiMock(), failWith: helpers.failWith }
})
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const SEARCH = '/api/builder/link-search'
const LABELS = '/api/builder/link-labels'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  api.routes({
    [LABELS]: { product: { 42: { label: 'Φορτιστής 20W', active: true } }, category: { 7: { label: 'Καλώδια', active: false } } },
    [SEARCH]: {
      results: [
        { kind: 'product', id: 12, label: 'Καλώδιο USB-C', slug: 'kalodio-usb-c', active: true },
        { kind: 'category', id: 7, label: 'Καλώδια', slug: 'kalodia', active: true },
      ],
    },
  })
})

afterEach(() => {
  vi.useRealTimers()
})

async function mount(value: BuilderRecordRef | undefined, kinds: readonly PickerRefKind[] = ['product', 'category'], clearable = true) {
  const updates: Array<BuilderRecordRef | undefined> = []
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, {
      default: () => h(BuilderRecordPicker, {
        kinds,
        value,
        label: 'Προϊόν της διαφάνειας',
        clearable,
        disabled: false,
        onUpdate: (next: BuilderRecordRef | undefined) => updates.push(next),
      }),
    }),
  }), { attachTo: document.body })
  await flushPromises()
  return { wrapper, updates }
}

const trigger = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper']) => wrapper.get('[aria-label="Προϊόν της διαφάνειας"]')

/** Opens the menu and types into its search field, past the picker's delay. */
async function search(wrapper: Awaited<ReturnType<typeof mount>>['wrapper'], term: string) {
  await trigger(wrapper).trigger('click')
  await flushPromises()
  const input = document.querySelector<HTMLInputElement>('input[placeholder="Αναζήτηση με όνομα ή διεύθυνση"]')!
  input.value = term
  input.dispatchEvent(new Event('input'))
  await vi.advanceTimersByTimeAsync(BUILDER_LINK_SEARCH_DELAY_MS)
  await flushPromises()
}

describe('BuilderRecordPicker', () => {
  it('names the record chosen by its name, asked of the store', async () => {
    const { wrapper } = await mount({ kind: 'product', id: 42 })

    expect(trigger(wrapper).text()).toContain('Φορτιστής 20W')
    expect(api.callsTo(LABELS)[0]!.options.query).toEqual({ product: '42' })
    expect(wrapper.text()).not.toContain('Δεν είναι πια διαθέσιμο')
  })

  it('says when the record chosen can no longer be linked', async () => {
    const { wrapper } = await mount({ kind: 'category', id: 7 })

    expect(wrapper.text()).toContain('Δεν είναι πια διαθέσιμο· η δημοσίευση δεν γίνεται μέχρι να το αλλάξετε ή να το αφαιρέσετε.')
  })

  // A search the store did not answer found out nothing about what exists.
  it('says the search is not available when it did not answer, and asks again on request', async () => {
    api.routes({ [SEARCH]: failWith(503, { code: 'storefront_unavailable' }) })
    const { wrapper } = await mount(undefined)

    await search(wrapper, 'καλ')

    const menu = () => document.querySelector('[data-slot="empty"]')!
    expect(menu().querySelector('[role="alert"]')!.textContent).toBe('Η αναζήτηση δεν είναι διαθέσιμη τώρα.')
    expect(menu().textContent).not.toContain('Δεν βρέθηκε τίποτα.')

    api.routes({ [SEARCH]: { results: [{ kind: 'product', id: 12, label: 'Καλώδιο USB-C', slug: 'kalodio-usb-c', active: true }] } })
    const retry = [...menu().querySelectorAll('button')].find(button => button.textContent?.trim() === 'Δοκιμάστε ξανά')!
    retry.click()
    await flushPromises()

    expect(api.callsTo(SEARCH)).toHaveLength(2)
    expect(document.querySelector('[role="option"]')!.textContent).toContain('Καλώδιο USB-C')
  })

  it('drops a failed search as soon as the term is another', async () => {
    api.routes({ [SEARCH]: failWith(503, { code: 'storefront_unavailable' }) })
    const { wrapper } = await mount(undefined)
    await search(wrapper, 'καλ')
    const menu = () => document.querySelector('[data-slot="empty"]')!
    expect(menu().querySelector('[role="alert"]')!.textContent).toBe('Η αναζήτηση δεν είναι διαθέσιμη τώρα.')

    // Typed, and the delay before it is asked about not over.
    const input = document.querySelector<HTMLInputElement>('input[placeholder="Αναζήτηση με όνομα ή διεύθυνση"]')!
    input.value = 'καλώ'
    input.dispatchEvent(new Event('input'))
    await flushPromises()

    expect(menu().textContent?.trim()).toBe('Αναζήτηση…')
    expect(menu().querySelectorAll('button')).toHaveLength(0)
    expect(api.callsTo(SEARCH)).toHaveLength(1)
  })

  it('says it is searching until the store answers, and that nothing was found only then', async () => {
    let answer!: (value: unknown) => void
    api.routes({ [SEARCH]: () => new Promise((resolve) => {
      answer = resolve
    }) })
    const { wrapper } = await mount(undefined)

    await search(wrapper, 'καλ')
    expect(document.querySelector('[data-slot="empty"]')!.textContent?.trim()).toBe('Αναζήτηση…')

    answer({ results: [] })
    await flushPromises()
    expect(document.querySelector('[data-slot="empty"]')!.textContent?.trim()).toBe('Δεν βρέθηκε τίποτα.')
  })

  it('asks nothing until something is typed, then searches its kinds once the typing stops', async () => {
    const { wrapper } = await mount(undefined)

    expect(api.callsTo(LABELS)).toHaveLength(0)
    await search(wrapper, 'καλ')

    const calls = api.callsTo(SEARCH)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.options.query).toEqual({ q: 'καλ', kinds: 'product,category' })
  })

  it('lists what it found under each kind, and picks one as a link stores it', async () => {
    const { wrapper, updates } = await mount(undefined)
    await search(wrapper, 'καλ')

    const listed = [...document.querySelectorAll('[role="listbox"] [role="option"], [role="listbox"] [role="group"] > :first-child')]
      .map(node => node.textContent?.trim())
    expect(listed).toEqual(expect.arrayContaining(['Προϊόντα', 'Κατηγορίες']))
    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Καλώδιο USB-C'))!
    option.click()
    await flushPromises()

    expect(updates).toEqual([{ kind: 'product', id: 12 }])
  })

  it('clears the record chosen from a button of its own, which a keyboard reaches and which says what it clears', async () => {
    const { wrapper, updates } = await mount({ kind: 'product', id: 42 })

    const clear = wrapper.get('button[aria-label="Καθαρισμός: Προϊόν της διαφάνειας"]')
    expect(clear.attributes('tabindex')).not.toBe('-1')
    expect(trigger(wrapper).element.contains(clear.element)).toBe(false)
    await clear.trigger('click')

    expect(updates).toEqual([undefined])
  })

  it('offers no clearing with nothing chosen, or for a setting that may not be left empty', async () => {
    const empty = await mount(undefined)
    const required = await mount({ kind: 'product', id: 42 }, ['product', 'category'], false)

    expect(empty.wrapper.find('button[aria-label^="Καθαρισμός"]').exists()).toBe(false)
    expect(required.wrapper.find('button[aria-label^="Καθαρισμός"]').exists()).toBe(false)
    expect(required.wrapper.find('[data-slot="trailingClear"]').exists()).toBe(false)
  })

  describe('for a newsletter band\'s topic', () => {
    beforeEach(() => {
      api.routes({
        [LABELS]: { topic: { 7: { label: 'Εβδομαδιαίο', active: true } } },
        [SEARCH]: { results: [{ kind: 'topic', id: 9, label: 'Συνταγές', slug: 'syntages', active: true }] },
      })
    })

    it('names the newsletter chosen, asked of the store by its own kind', async () => {
      const { wrapper } = await mount({ kind: 'topic', id: 7 }, ['topic'])

      expect(trigger(wrapper).text()).toContain('Εβδομαδιαίο')
      expect(api.callsTo(LABELS)[0]!.options.query).toEqual({ topic: '7' })
    })

    it('asks Django for newsletters by name and picks one as the setting stores it', async () => {
      const { wrapper, updates } = await mount(undefined, ['topic'])
      await search(wrapper, 'συν')

      expect(api.callsTo(SEARCH)[0]!.options.query).toEqual({ q: 'συν', kinds: 'topic' })
      const listed = [...document.querySelectorAll('[role="listbox"] [role="group"] > :first-child')].map(node => node.textContent?.trim())
      expect(listed).toContain('Newsletter')
      const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Συνταγές'))!
      option.click()
      await flushPromises()

      expect(updates).toEqual([{ kind: 'topic', id: 9 }])
    })
  })
})
