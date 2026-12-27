import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import FreeSection from '~/components/PageSection/FreeSection.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import { setTenant } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** What opens at a press: on the store's page, and on the editor's preview, where it is open while something in it is picked. */
const badge = (nodeId: string, label: string): ElementItem => ({ type: 'badge', part: { nodeId, label } })
const opening = (type: string, nodeId: string, settings: Partial<UiPart> = {}, label: string | undefined = 'Άνοιγμα'): ElementItem => ({ type, part: { nodeId, ...(label && { trigger: { nodeId: `${nodeId}-trigger`, label } }), ...settings } })
const modal = (settings: Partial<UiPart> = {}, label?: string) => opening('modal', 'w', { title: 'Μεγέθη', elements: [badge('b', 'Μικρό')], ...settings }, label)
const opener = (window: string | undefined, label = 'Από αλλού'): ElementItem => ({ type: 'button', part: { nodeId: 'go', label, action: { kind: 'openWindow', window } } })

async function mountPage(elements: ElementItem[], canvas = false) {
  surface.current = canvas ? 'canvas' : null
  if (canvas) useBuilderCanvasSelection().value = null
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      providePageSections(() => [{ id: 's', componentType: 'free_section', props: { elements }, embeddedVideos: [] }])
      provideClosedElements()
      if (canvas) provideBuilderMark()
      return () => h(FreeSection, { elements })
    },
  }), { route: false, attachTo: document.body })
  await flushPromises()
  return wrapper
}
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')
const until = (check: () => void) => vi.waitFor(check)
const pick = async (node: string) => {
  useBuilderCanvasSelection().value = { node }
  await nextTick()
  await flushPromises()
}
const buttons = () => [...document.querySelectorAll('section button')].map(button => button.textContent!.trim())
const mark = (element: Element | null | undefined) => element?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)

beforeEach(() => {
  setTenant({ schemaName: 'test', assetsDomain: '' })
})

describe('a window on the page of a store', () => {
  it('is called by its title where its button has no words of its own', async () => {
    await mountPage([{ type: 'modal', part: { nodeId: 'w', title: 'Μεγέθη', description: 'Σε εκατοστά', trigger: { nodeId: 'w-trigger' } } }])
    await until(() => expect(buttons()).toEqual(['Μεγέθη']))
  })

  it.each([
    ['with no title', modal({ title: undefined })],
    ['with nothing in it', modal({ elements: [] })],
    ['with only a picture that is not there', modal({ elements: [{ type: 'image', part: { nodeId: 'i' } }] })],
  ])('has no button %s, its own or another\'s, and no band when that is all there is', async (_, window) => {
    const wrapper = await mountPage([opener('w'), window])
    await until(() => expect(buttons()).toEqual([]))
    await wrapper.unmount()
    expect((await mountPage([window])).find('section').exists()).toBe(false)
  })

  it.each([
    ['empty', []],
    ['pointing back', [opener('w')]],
  ] as const)('leaves out a window whose only button leads to a panel that is %s', async (_, elements) => {
    const panel = opening('slideover', 'v', { title: 'Υλικά', elements: [...elements] })
    await mountPage([modal({ elements: [opener('v')] }), panel, modal({ nodeId: 'live' }, 'Ενεργό')])
    await until(() => expect(buttons()).toEqual(['Ενεργό']))
  })

  it('decides the windows of a long chain in one pass, though each has two buttons to the next and only the page knows that the last is empty', async () => {
    let reads = 0
    /** The title is what every look at a window reads: `ENOUGH` ends a run that would not end. */
    const ENOUGH = 5000
    const windows = (length: number) => Array.from({ length }, (_, at) => {
      const part = { nodeId: `w${at}`, trigger: { nodeId: `w${at}-trigger`, label: `Άνοιγμα ${at}` }, elements: at === length - 1 ? [{ type: 'language_select', part: { nodeId: 'l' } }] : [opener(`w${at + 1}`), opener(`w${at + 1}`)] }
      return { type: 'modal', part: Object.defineProperty(part, 'title', { enumerable: true, get: () => {
        if (++reads > ENOUGH) throw new Error('The windows are looked at over and over')
        return 'Μεγέθη'
      } }) }
    })
    const readsOf = async (length: number) => {
      reads = 0
      await mountPage([...windows(length), modal({ nodeId: 'live' }, 'Ενεργό')])
      await until(() => expect(buttons()).toEqual(['Ενεργό']))
      return reads
    }

    setTenant({ schemaName: 'test', assetsDomain: '', availableLocales: ['el'] })
    const short = await readsOf(12)
    document.body.replaceChildren()
    expect(await readsOf(24)).toBe(2 * short)
  })

  it('removes the foot with its last notice and keeps the window open', async () => {
    const footer = { elements: [{ type: 'alert', part: { nodeId: 'n', title: 'Κλειστά', close: true } }] }
    const wrapper = await mountPage([modal({ footer })])
    await until(() => expect(buttons()).toEqual(['Άνοιγμα']))
    await wrapper.get('section button').trigger('click')
    const foot = () => dialog()?.querySelector('[data-slot="footer"]')
    await until(() => expect(foot()?.textContent?.trim()).toBe('Κλειστά'))
    foot()!.querySelector('button')!.click()
    await nextTick()
    expect(foot()).toBeNull()
  })

  it('stays open when the visitor closes the only notice in it, and closes when the page goes elsewhere', async () => {
    const wrapper = await mountPage([modal({ elements: [{ type: 'alert', part: { nodeId: 'n', title: 'Κλειστά', close: true } }] })])
    await until(() => expect(buttons()).toEqual(['Άνοιγμα']))
    await wrapper.get('section button').trigger('click')
    await until(() => expect(dialog()?.textContent).toContain('Κλειστά'))
    document.querySelector<HTMLElement>('[role="dialog"] [data-slot="body"] button')!.click()
    await until(() => expect(dialog()?.textContent).not.toContain('Κλειστά'))
    expect(dialog()?.textContent).toContain('Μεγέθη')

    await useRouter().push('/?page=2')
    await until(() => expect(dialog()).toBeNull())
  })
})

describe('what opens at a press, on the editor\'s preview', () => {
  it('is a window that is open while it or what it holds is picked, not while its button is, and takes no focus', async () => {
    const field = document.body.appendChild(document.createElement('input'))
    await mountPage([modal()], true)
    await until(() => expect(buttons()).toEqual(['Άνοιγμα']))
    // A press on its button picks the window.
    expect(mark(document.querySelector('section button'))).toBe('w')
    field.focus()

    await pick('b')
    await until(() => expect(dialog()?.textContent).toContain('Μικρό'))
    expect([mark(dialog()), document.activeElement]).toEqual(['w', field])
    // Its closing button picks the button that opens it.
    expect(mark(dialog()!.querySelector('[data-slot="close"]'))).toBe('w-trigger')

    await pick('w-trigger')
    await until(() => expect(dialog()).toBeNull())
    expect(document.activeElement).toBe(field)
    expect(mark(document.querySelector('section button')!.parentElement)).toBe('w-trigger')
    field.remove()
  })

  it.each([
    ['popover', { elements: [badge('b', 'Μικρό')] }, 'b'],
    ['dropdown_menu', { items: [{ nodeId: 'b', label: 'Μικρό', to: '/products' }] }, 'b'],
    ['collapsible', { elements: [badge('b', 'Μικρό')] }, 'b'],
  ])('is a %s that is open while what it holds is picked', async (type, settings, inside) => {
    await mountPage([opening(type, 'o', settings)], true)
    const expanded = () => document.querySelector('section [aria-expanded]')?.getAttribute('aria-expanded')
    await until(() => expect(expanded()).toBe('false'))
    await pick(inside)
    await until(() => expect(expanded()).toBe('true'))
    await until(() => expect([...document.querySelectorAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="b"]`)].map(node => node.textContent!.trim())).toEqual(['Μικρό']))
    await pick('elsewhere')
    await until(() => expect(expanded()).toBe('false'))
  })

  it.each([
    ['a window', { type: 'modal', part: { nodeId: 'w', trigger: { nodeId: 'w-trigger' }, elements: [{ type: 'text', part: { nodeId: 't' } }] } }],
    ['a box', { type: 'popover', part: { nodeId: 'w', trigger: { nodeId: 'w-trigger' }, elements: [{ type: 'text', part: { nodeId: 't' } }] } }],
  ])('is %s nobody has filled in, which says so and opens to be filled', async (_, element) => {
    await mountPage([element], true)
    await until(() => expect(buttons()).toEqual(['Χωρίς όνομα: δεν φαίνεται ακόμη στη σελίδα, συμπληρώστε το']))
    await pick('w')
    await until(() => expect(dialog()?.textContent).toContain('Κενό στοιχείο'))
  })

  it.each([
    ['no button opens', [modal({}, '')], 'Παράθυρο «Μεγέθη»: κανένα κουμπί δεν το ανοίγει'],
    ['another button opens', [modal({}, ''), opener('w')], 'Παράθυρο «Μεγέθη»: το ανοίγει άλλο κουμπί της σελίδας'],
  ])('is a note in the place of a window that %s, to be picked', async (_, elements, words) => {
    await mountPage(elements, true)
    await until(() => expect(document.querySelector(`section [${BUILDER_CANVAS_NODE_ATTRIBUTE}="w"]`)?.textContent?.trim()).toBe(words))
  })

  it('says of a button that its window is gone, where a visitor sees no button', async () => {
    const wrapper = await mountPage([opener(undefined), badge('b', 'Μικρό')], true)
    await until(() => expect(buttons()).toEqual(['Από αλλού: δεν ανοίγει τίποτα, το παράθυρο λείπει, είναι κρυφό ή κενό']))
    expect(mark(document.querySelector('section button'))).toBe('go')
    await wrapper.unmount()

    await mountPage([opener(undefined), badge('b', 'Μικρό')])
    await until(() => expect(document.querySelector('section')?.textContent?.trim()).toBe('Μικρό'))
    expect(buttons()).toEqual([])
  })
})
