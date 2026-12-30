import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import type { Component } from 'vue'
import { UAlert, UButton, UChip, UInput, UInputDate, UInputMenu, UInputNumber, UModal, UPinInput, URadioGroup, USelect, USelectMenu, UTextarea } from '#components'
import designPlugin from '~/plugins/design'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

/**
 * Every store is drawn in Groove Volt except webside, whose webside tree
 * must keep rendering with the app config and stylesheet it was
 * captured against.
 */
const run = () => (designPlugin as unknown as () => void)()

const theme = () => useAppConfig().ui as unknown as Record<string, unknown>

const { requestUrl } = vi.hoisted(() => ({ requestUrl: { href: 'https://demo.example/' } }))
mockNuxtImport('useRequestURL', () => () => new URL(requestUrl.href))

describe('design plugin', () => {
  let snapshot: Record<string, unknown>

  beforeEach(() => {
    // A JSON round-trip, not structuredClone: on the client the app
    // config is a reactive proxy, which structuredClone refuses.
    snapshot = JSON.parse(JSON.stringify(toRaw(theme())))
  })

  afterEach(() => {
    // The overlay only writes keys the base config has or adds new
    // component entries, so restoring is assigning the snapshot back and
    // dropping what it added.
    const ui = theme()
    const added = Object.keys(ui).filter(key => !(key in snapshot))
    for (const key of added) Reflect.deleteProperty(ui, key)
    Object.assign(ui, snapshot)
    useState('tenant').value = null
    requestUrl.href = 'https://demo.example/'
  })

  it('lays the Volt component theme over the app config for a store', () => {
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })

    run()

    const button = theme().button as { slots: { base: string } }
    expect(button.slots.base).toContain(VOLT_UI.button.slots.base)
    // The base config's own classes survive underneath the overlay.
    expect(button.slots.base).toContain('tap-press')
  })

  it.each(['/_builder', '/en/_builder'])('leaves the page editor (%s) in the platform\'s look', (path) => {
    requestUrl.href = `https://demo.example${path}`
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })

    run()

    expect(theme()).toEqual(snapshot)
  })

  // The base config writes them in a neutral tone, for webside's lighter blue (`app.config.ts`).
  it('keeps the blue words of an info alert', async () => {
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    const wrapper = await mountSuspended(UAlert, { props: { color: 'info', variant: 'subtle', title: 'Τίτλος', description: 'Κείμενο' } })

    for (const slot of ['title', 'description']) {
      const classes = wrapper.get(`[data-slot=${slot}]`).classes()
      expect([classes.includes('text-info'), classes.includes('text-toned')]).toEqual([true, false])
    }
  })

  // The base config writes them in a shade of their colour, for webside's lighter ones (`app.config.ts`).
  it('keeps a tinted button\'s words in its colour, and no colour of their own on its icons', async () => {
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    // Colours alone: the sizes (`text-sm`, Volt's `text-[0.9375rem]`) are not the point.
    const colourOf = (classes: string[]) => classes.filter(name => /^text-(?!(?:xs|sm|base|lg|xl)$|\[[\d.]+rem\]$)/.test(name))
    const drawn: Record<string, string[][]> = {}
    const expected: Record<string, string[][]> = {}
    for (const color of ['primary', 'success', 'info', 'warning', 'error'] as const) {
      for (const variant of ['soft', 'subtle'] as const) {
        const wrapper = await mountSuspended(UButton, { props: { color, variant, label: 'Κουμπί', leadingIcon: 'i-lucide-star', trailingIcon: 'i-lucide-x' } })
        drawn[`${color} ${variant}`] = ['base', 'leadingIcon', 'trailingIcon'].map(slot => colourOf(wrapper.get(`[data-slot=${slot}]`).classes()))
        expected[`${color} ${variant}`] = [[`text-${color}`], [], []]
      }
    }

    expect(drawn).toEqual(expected)
  })

  it('reaches a rendered component through a variant both configs size', async () => {
    // `app.config.ts` and Volt both write the chip's `3xl` size. Merged
    // into an array, tailwind-variants read it as a per-slot map and the
    // chip rendered with no size at all.
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    const wrapper = await mountSuspended(UChip, { props: { size: '3xl', text: 1 } })

    const classes = wrapper.find('[data-slot="base"]').attributes('class')?.split(' ') ?? []
    expect(classes).toEqual(expect.arrayContaining(['h-4.5', 'min-w-4.5']))
    expect(classes).not.toContain('h-[16px]')
  })

  it('sizes a button by a minimum height, so content it wraps is never cropped', async () => {
    // The product gallery's image buttons wrap a square picture. A fixed
    // `h-11` cropped every one of them to 44px; the board's label buttons
    // are 44px either way. jsdom has no layout, so the class is the
    // contract.
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    const wrapper = await mountSuspended(UButton, { props: { size: 'md' }, slots: { default: () => 'Image' } })

    const classes = wrapper.find('[data-slot="base"]').attributes('class')?.split(' ') ?? []
    expect(classes).toContain('min-h-11')
    expect(classes.filter(name => /^h-/.test(name))).toEqual([])
  })

  it('dims the page behind a modal with the scrim, through the overlay variant', async () => {
    // The base theme sets a modal's overlay colour in a VARIANT
    // (`overlay: true`), which lands after the slot classes: an overlay
    // written as a slot class would lose to the light wash.
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    await mountSuspended(UModal, { props: { open: true, title: 'Prefs' } })

    const overlay = document.body.querySelector('[data-slot="overlay"]')?.getAttribute('class')?.split(' ') ?? []
    expect(overlay).toContain('bg-(--ui-scrim)')
    expect(overlay).not.toContain('bg-elevated/75')
  })

  it('marks a chosen card with the accent tint and edge, as the boards draw a choice', async () => {
    // The base theme tints a chosen card at 10% behind an edge at half
    // strength, which read as hovered. The class is the contract: happy-dom
    // computes no colours.
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    const wrapper = await mountSuspended(URadioGroup, {
      props: { items: [{ value: 'a', label: 'A' }], defaultValue: 'a', variant: 'card' },
    })

    const item = wrapper.find('[data-slot="item"]').attributes('class')?.split(' ') ?? []
    expect(item).toEqual(expect.arrayContaining([
      'has-data-[state=checked]:border-secondary',
      'has-data-[state=checked]:bg-(--ui-secondary-soft)',
    ]))
    expect(item).not.toContain('has-data-[state=checked]:bg-secondary/10')
  })

  it('draws a one-time code as the boards do: tall mono boxes on the plain edge', async () => {
    // The base `xl` box is `size-10`; tailwind-merge keeps it beside
    // `h-14 w-12`, and Tailwind emits the two-property `size-*` rule
    // first, so the box renders 48 x 56. happy-dom computes no layout, so
    // the classes are the contract.
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    const wrapper = await mountSuspended(UPinInput, { props: { length: 6, size: 'xl' } })

    const box = wrapper.find('[data-slot="base"]').attributes('class')?.split(' ') ?? []
    expect(box).toEqual(expect.arrayContaining(['h-14', 'w-12', 'font-mono', 'ring-default']))
    expect(box).not.toContain('text-base')
  })

  // happy-dom computes no layout or colours, so the resolved classes are the contract.
  const FOCUSED = ['focus-visible:outline-0', 'focus-visible:ring-2', 'focus-visible:ring-secondary']
  const FOCUSED_WITHIN = FOCUSED.map(name => `has-${name}`)
  /** A field's parts at each size: as tall as a button of the size, a long text's room over and under its rows, and what an icon and a number's button leave. */
  const SIZES = {
    sm: { line: 'h-9', least: 'min-h-9', rows: 'py-2.5', inset: 'px-3', icon: '8.5', button: '9', text: 'md:text-sm/4' },
    md: { line: 'h-11', least: 'min-h-11', rows: 'py-3', inset: 'px-3.5', icon: '10', button: '11', text: 'md:text-[0.9375rem]' },
    lg: { line: 'h-13', least: 'min-h-13', rows: 'py-4', inset: 'px-4', icon: '11', button: '13', text: 'md:text-base/5' },
    xl: { line: 'h-14', least: 'min-h-14', rows: 'py-4', inset: 'px-4', icon: '12', button: '14', text: 'md:text-base' },
  }
  const FIELDS: [string, Component, Record<string, unknown>, (parts: typeof SIZES['md']) => string[]][] = [
    ['a line of text', UInput, {}, ({ line, inset }) => [line, inset, ...FOCUSED]],
    ['a line of text after an icon', UInput, { icon: 'i-lucide-search' }, ({ line, icon }) => [line, `ps-${icon}`, ...FOCUSED]],
    ['a list', USelect, { items: ['A', 'B'] }, ({ line, inset, icon }) => [line, inset, `pe-${icon}`, ...FOCUSED]],
    ['a list with a search', USelectMenu, { items: ['A', 'B'] }, ({ line, inset, icon }) => [line, inset, `pe-${icon}`, ...FOCUSED]],
    ['a date after an icon', UInputDate, { icon: 'i-lucide-calendar' }, ({ line, icon }) => [line, `ps-${icon}`, ...FOCUSED_WITHIN]],
    ['a text of many lines', UTextarea, { rows: 4 }, ({ rows, inset }) => [rows, inset, ...FOCUSED]],
    ['a number between its buttons', UInputNumber, { modelValue: 2 }, ({ line, button }) => [line, `ps-${button}`, `pe-${button}`, ...FOCUSED]],
    ['a number alone', UInputNumber, { modelValue: 2, increment: false, decrement: false }, ({ line, inset }) => [line, inset, ...FOCUSED]],
    ['a line with choices', UInputMenu, { items: ['A', 'B'] }, ({ least, inset, icon }) => [least, inset, `pe-${icon}`, ...FOCUSED]],
    ['a line with many choices', UInputMenu, { items: ['A', 'B'], multiple: true }, ({ least, inset, icon }) => [least, inset, `pe-${icon}`, ...FOCUSED_WITHIN]],
  ]
  it.each(FIELDS)('gives %s the height, the corners, the line, the text and the focus of every field, at each size', async (_name, component, props, own) => {
    useState('tenant').value = validTenantConfig('demo.example', { schemaName: 'demo' })
    run()

    for (const [size, parts] of Object.entries(SIZES)) {
      const wrapper = await mountSuspended(component, { props: { ...props, size } })
      const classes = wrapper.find('[data-slot="base"]').attributes('class')!.split(' ')
      const wanted = ['rounded-sm', 'ring-default', parts.text, ...own(parts)]
      expect(wanted.filter(name => !classes.includes(name)), size).toEqual([])
      // One of each: what Nuxt UI gives the size is gone, not beside it.
      for (const kind of [/^(?:min-)?h-/, /^ps-/, /^pe-/, /^px-/, /^md:text-/, /^rounded-/, /^ring-(?!2$|inset$)/]) {
        expect(classes.filter(name => kind.test(name)).filter(name => ![...wanted, parts.inset].includes(name)), `${size} ${kind}`).toEqual([])
      }
    }
  })

  it('leaves webside on the base app config', () => {
    useState('tenant').value = validTenantConfig('webside.gr', { schemaName: 'webside' })

    run()

    expect(theme()).toEqual(snapshot)
  })

  it('applies nothing without a tenant', () => {
    useState('tenant').value = null

    run()

    expect(theme()).toEqual(snapshot)
  })
})
