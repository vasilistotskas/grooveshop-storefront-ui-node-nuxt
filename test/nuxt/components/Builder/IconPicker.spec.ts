import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { UApp } from '#components'
import BuilderIconPicker from '~/components/Builder/IconPicker.vue'
import labels from '~~/app/builder/labels/el.json'

/**
 * The editor's one icon picker: a button that says which icon the setting
 * holds, and a dialog with the whole set, searched in Greek and English and
 * moved through with the keyboard. The set is loaded when the dialog opens.
 */
const { load } = vi.hoisted(() => ({ load: vi.fn<typeof loadBuilderIcons>() }))
mockNuxtImport<typeof loadBuilderIcons>('loadBuilderIcons', original => (...args) => load.getMockImplementation() ? load(...args) : original(...args))

async function mount({ value, clearable = true }: { value?: string, clearable?: boolean } = {}) {
  const updates: (string | undefined)[] = []
  const icon = ref(value)
  const wrapper = await mountSuspended(defineComponent({
    setup: () => () => h(UApp, null, {
      default: () => h(BuilderIconPicker, {
        value: icon.value,
        label: 'Εικονίδιο',
        clearable,
        disabled: false,
        onUpdate: (next: string | undefined) => {
          updates.push(next)
          icon.value = next
        },
      }),
    }),
  }), { attachTo: document.body, route: false })
  return { wrapper, updates }
}

const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)]
const button = (name: string) => all<HTMLButtonElement>('button').find(node => node.getAttribute('aria-label') === name || node.textContent?.trim() === name)
const options = () => all<HTMLButtonElement>('[role="option"]')
const names = () => options().map(option => option.textContent!.trim())
const status = () => all('[role="dialog"] [role="status"]')[0]!.textContent!.trim()

async function open(name = 'Επιλογή εικονιδίου: Εικονίδιο') {
  button(name)!.click()
  await vi.waitFor(() => expect(options().length).toBeGreaterThan(0))
}

async function search(text: string) {
  const input = all<HTMLInputElement>('[role="dialog"] input')[0]!
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

describe('BuilderIconPicker', () => {
  it('offers the usual icons first and then the rest, drawn a part at a time and counted whole', async () => {
    await mount()
    await open()

    expect(all('[role="listbox"] [role="group"]').map(group => group.getAttribute('aria-label'))).toEqual(['Συνηθισμένα', 'Όλα τα άλλα'])
    expect(names().slice(0, 3)).toEqual(['Καλάθι αγορών', 'Σακούλα αγορών', 'Μαγαζί'])
    // One of the other sets, by the name the editor gives it.
    expect(names()).toContain(labels.options.icon['i-heroicons-truck'])
    const total = Number(status().replace('Εικονίδια: ', ''))
    expect(total).toBeGreaterThan(2000)
    expect(options()).toHaveLength(180)
    expect([options()[0]!.ariaSetSize ?? options()[0]!.getAttribute('aria-setsize'), options()[0]!.getAttribute('aria-posinset')]).toEqual([String(total), '1'])
    expect(options()[0]!.querySelector('svg path, svg circle')).not.toBeNull()
  })

  it('finds an icon in Greek and in English, says how many, and stores the one picked', async () => {
    const { updates } = await mount()
    await open()

    await search('καλαθι')
    expect(names()[0]).toBe('Καλάθι αγορών')
    expect(status()).toBe(`Εικονίδια: ${options().length}`)
    await search('cake')
    // An English name is read in English.
    expect(options()[0]!.querySelector('[lang="en"]')!.textContent).toBe('Cake')
    options()[0]!.click()
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    expect(updates).toEqual(['i-lucide-cake'])
    expect(button('Αλλαγή εικονιδίου: Εικονίδιο, Cake')!.textContent!.trim()).toBe('Cake')
  })

  it.each([
    ['', 'i-lucide-zoom-in', 'Zoom in', 'Zoom in'],
    [', stored under a name it had before', 'i-lucide-alarm-check', 'Alarm check', 'Alarm clock check'],
  ])('opens on the icon chosen%s, wherever in the set it is, and again when reopened', async (_, value, label, name) => {
    const into = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    const selected = () => options().filter(option => option.getAttribute('aria-selected') === 'true')
    await mount({ value })
    for (const _time of ['first', 'again']) {
      into.mockClear()
      await open(`Αλλαγή εικονιδίου: Εικονίδιο, ${label}`)
      await vi.waitFor(() => expect(into).toHaveBeenCalled())
      expect(into.mock.contexts).toEqual(selected())
      expect(selected().map(option => [option.textContent!.trim(), option.tabIndex])).toEqual([[name, 0]])
      document.querySelector<HTMLButtonElement>('[role="dialog"] [data-slot="close"]')!.click()
      await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    }
  })

  it('says so when no icon is found', async () => {
    await mount()
    await open()
    await search('ξψξψξψ')

    expect(options()).toEqual([])
    expect(status()).toBe('Εικονίδια: 0')
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain('Δεν βρέθηκε εικονίδιο')
  })

  it('is one stop of the Tab key, at the chosen icon, reached from the search with the down arrow and moved through with the arrows', async () => {
    await mount({ value: 'i-lucide-gift' })
    await open('Αλλαγή εικονιδίου: Εικονίδιο, Δώρο')
    const stops = () => options().filter(option => option.tabIndex === 0).map(option => option.textContent!.trim())
    const press = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await flushPromises()
    }

    expect(stops()).toEqual(['Δώρο'])
    expect(options().filter(option => option.getAttribute('aria-selected') === 'true').map(option => option.textContent!.trim())).toEqual(['Δώρο'])

    all<HTMLInputElement>('[role="dialog"] input')[0]!.focus()
    await press('ArrowDown')
    expect(document.activeElement!.textContent!.trim()).toBe('Δώρο')
    await press('ArrowRight')
    expect(document.activeElement!.textContent!.trim()).toBe('Ετικέτα τιμής')
    expect(stops()).toEqual(['Ετικέτα τιμής'])
  })

  it('takes the icon out', async () => {
    const { updates } = await mount({ value: 'i-lucide-gift' })
    button('Αφαίρεση εικονιδίου: Εικονίδιο')!.click()
    await flushPromises()
    expect(updates).toEqual([undefined])
  })

  it('offers no way to take out the icon of a setting that needs one', async () => {
    await mount({ value: 'i-lucide-gift', clearable: false })
    expect(button('Αφαίρεση εικονιδίου: Εικονίδιο')).toBeUndefined()
  })

  it('says the icons did not load, and loads them when asked again', async () => {
    load.mockRejectedValue(new TypeError('Failed to fetch dynamically imported module'))
    await mount()
    button('Επιλογή εικονιδίου: Εικονίδιο')!.click()
    await vi.waitFor(() => expect(status()).toBe('Τα εικονίδια δεν φορτώθηκαν.'))

    load.mockResolvedValue([{ icon: 'i-lucide-cake', body: '<path d="M0 0"/>', terms: ['cake'], usual: true, older: [] }])
    button('Δοκιμάστε ξανά')!.click()
    await vi.waitFor(() => expect(names()).toEqual(['Cake']))
    expect(status()).toBe('Εικονίδια: 1')
  })
})
