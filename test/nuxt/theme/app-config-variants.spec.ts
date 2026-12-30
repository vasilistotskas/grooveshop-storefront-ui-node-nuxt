import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { UAlert, UBadge, UBanner, UButton, UCalendar, UCheckbox, UChip, URadioGroup, UStepper, USwitch, UTable, UTabs, UTimeline } from '#components'

/**
 * The Nuxt UI theme overrides in `app/app.config.ts`, as rendered —
 * every colour/variant pairing the app corrects, asserted once.
 *
 * Nuxt UI pairs a solid colour with `text-inverted`: white in light
 * mode, near-BLACK in dark. That is right for its own palette, whose
 * tokens flip between modes, and wrong for four of ours:
 *
 * - `primary` is the store's action colour, which may be light or dark in
 *   either mode: white on a yellow one measured 1.53:1;
 * - `secondary` is a tenant's brand colour and stays a mid blue in both
 *   modes, so dark mode came out dark-on-blue (3.72:1 on the "New"
 *   badge, 4.18:1 on the offers page's "Gift" one);
 * - `warning` is amber in both modes, so light mode's white measured
 *   2.94:1 on the "Only N left" badge;
 * - `success` is light enough that white measured 3.22:1 on webside's
 *   solid-success loyalty CTA.
 *
 * Each needs its own compound variant on EACH component — there is no
 * inheritance between them, which is exactly why the badge kept the
 * broken default for months after the button was fixed. Rendered rather
 * than read off the config: a variant under the wrong component, or a
 * class tailwind-merge does not treat as a text colour, both leave the
 * source looking right and change nothing. The class IS the contract
 * here; `test/unit/source-rules/theme-stylesheet.spec.ts` checks each
 * token is defined for both schemes.
 */
const rootClasses = (wrapper: { element: Element }) => wrapper.element.getAttribute('class') ?? ''

describe('a solid button', () => {
  it.each([
    ['primary', 'text-(--ui-on-primary)'],
    ['secondary', 'text-(--ui-on-secondary)'],
    ['success', 'text-(--ui-on-success)'],
  ] as const)('puts the %s foreground token on the fill', async (color, token) => {
    const wrapper = await mountSuspended(UButton, { props: { color, variant: 'solid', label: 'Αγορά' } })

    const classes = wrapper.find('button').attributes('class') ?? ''
    expect(classes).toContain(token)
    expect(classes, 'tailwind-merge kept Nuxt UI\'s mode-flipping default').not.toMatch(/\btext-inverted\b/)
  })
})

describe.each(['primary', 'secondary'] as const)('a solid %s button', (color) => {
  it('is hovered and pressed in its own token, not Nuxt UI\'s fade', async () => {
    const wrapper = await mountSuspended(UButton, { props: { label: 'Συνέχεια', color } })

    expect(wrapper.get('button').classes().filter(name => /^(?:hover|active):bg-/.test(name)))
      .toEqual([`hover:bg-(--ui-${color}-hover)`, `active:bg-(--ui-${color}-hover)`])
  })

  it('gives a linked banner the same hover', async () => {
    const wrapper = await mountSuspended(UBanner, { props: { title: 'Δωρεάν αποστολή', to: '/offers', color } })

    expect(wrapper.get('[data-slot=root]').classes().filter(name => name.startsWith('hover:bg-'))).toEqual([`hover:bg-(--ui-${color}-hover)`])
  })
})

describe('a solid badge', () => {
  it.each([
    ['primary', 'text-(--ui-on-primary)'],
    ['secondary', 'text-(--ui-on-secondary)'],
    ['success', 'text-(--ui-on-success)'],
    ['warning', 'text-(--ui-on-warning)'],
  ] as const)('puts the %s foreground token on the fill', async (color, token) => {
    const wrapper = await mountSuspended(UBadge, { props: { color, variant: 'solid', label: 'Νέο' } })

    const classes = rootClasses(wrapper)
    expect(classes).toContain(token)
    expect(classes, 'tailwind-merge kept Nuxt UI\'s mode-flipping default').not.toMatch(/\btext-inverted\b/)
  })
})

/**
 * Every other component that puts text or an icon on a solid colour of the
 * store: `--ui-on-primary` on its action colour, `--ui-on-secondary` on its
 * accent. With `text-inverted` a yellow one had white on it at 1.53:1.
 */
describe.each(['primary', 'secondary'] as const)('what sits on a solid %s', (color) => {
  const items = [{ label: 'Πρώτο', value: 0, icon: 'i-lucide-check' }, { label: 'Δεύτερο', value: 1, icon: 'i-lucide-check' }]
  /** The text colours a class list sets, whatever state they wait for. */
  const textColours = (classes: string[]) => [...new Set(classes.map(name => name.split(':').at(-1)!).filter(name => /^text-(?:inverted|\(--ui-on-\w+\))$/.test(name)))]

  it.each([
    ['a tab', '[data-slot=trigger]', () => mountSuspended(UTabs, { props: { items, content: false, color } })],
    ['a step', '[data-slot=trigger]', () => mountSuspended(UStepper, { props: { items, color } })],
    ['a point of a timeline', '[data-slot=indicator]', () => mountSuspended(UTimeline, { props: { items, color } })],
    ['a tick', '[data-slot=indicator]', () => mountSuspended(UCheckbox, { props: { modelValue: true, color } })],
    ['a banner\'s title', '[data-slot=title]', () => mountSuspended(UBanner, { props: { title: 'Δωρεάν αποστολή', color } })],
    ['a banner\'s icon', '[data-slot=icon]', () => mountSuspended(UBanner, { props: { icon: 'i-lucide-truck', color } })],
    ['a chip\'s count', '[data-slot=base]', () => mountSuspended(UChip, { props: { text: '3', color } })],
  ] as const)('%s is in its own token', async (_name, slot, mount) => {
    const wrapper = await mount()

    expect(textColours(wrapper.get(slot).classes())).toEqual([`text-(--ui-on-${color})`])
  })
})

describe.each(['primary', 'secondary'] as const)('the dot of a radio and the thumb of a switch on %s', (color) => {
  it('are in their own token', async () => {
    const radio = await mountSuspended(URadioGroup, { props: { items: ['Ένα', 'Δύο'], modelValue: 'Ένα', color } })
    const toggle = await mountSuspended(USwitch, { props: { modelValue: true, color } })

    expect(radio.get('[data-slot=indicator]').classes().filter(name => name.startsWith('after:bg-'))).toEqual([`after:bg-(--ui-knob-on-${color})`])
    expect(toggle.get('[data-slot=thumb]').classes().filter(name => name.startsWith('data-[state=checked]:bg-'))).toEqual([`data-[state=checked]:bg-(--ui-knob-on-${color})`])
  })
})

describe('the calendar and the count of a cart short of stock', () => {
  it('writes the chosen day in the accent\'s own text colour', async () => {
    const wrapper = await mountSuspended(UCalendar, { props: { color: 'secondary' } })

    expect(wrapper.get('[data-slot=cellTrigger]').classes().filter(name => name.startsWith('data-selected:text-'))).toEqual(['data-selected:text-(--ui-on-secondary)'])
  })

  it('writes the count in amber\'s own text colour', async () => {
    const wrapper = await mountSuspended(UChip, { props: { text: '3', color: 'warning' } })

    expect(wrapper.get('[data-slot=base]').classes().filter(name => /^text-(?:inverted|\()/.test(name))).toEqual(['text-(--ui-on-warning)'])
  })
})

/**
 * A non-solid accent button must not paint its label with the FILL
 * token — the opposite problem to the solid button's. `--ui-secondary`
 * is calibrated as a fill; as words on the dark page it measures
 * 4.18:1, under AA. Every `outline`/`ghost`/`link` accent button hit
 * that — the gift-card amount presets, the PDP's price-drop alert, the
 * blog's "sign in to reply", the sign-up links. (The rule once sat under
 * `badge` for a full deploy cycle and changed nothing.)
 */
describe('a non-solid accent button', () => {
  it.each(['outline', 'ghost', 'link', 'soft', 'subtle'] as const)('renders %s with the readable accent, not the fill', async (variant) => {
    const wrapper = await mountSuspended(UButton, { props: { color: 'secondary', variant, label: 'Buy' } })

    const classes = wrapper.find('button').attributes('class') ?? ''
    expect(classes).toContain('text-(--ui-secondary-text)')
    expect(classes, 'the fill token survived — tailwind-merge did not treat the override as a text colour')
      .not.toMatch(/\btext-secondary\b/)
  })
})

/**
 * A tinted alert must not paint its words in the status colour. `soft`
 * and `subtle` put the text in the same colour as the 10% tint behind
 * it. For every colour but neutral that lands under AA, and the one that
 * took longest to find was `error`: it passes in light mode, so the
 * first measurement pass recorded it as clean. In dark mode `--ui-error`
 * resolves to `error-400` and the account-deletion alert measured 2.78:1
 * on its title and on all four of its bullets.
 *
 * The icon is deliberately NOT asserted — it keeps the colour, so the
 * alert still reads as an error at a glance.
 */
describe('a tinted alert', () => {
  const TITLE = 'Δεν αναιρείται'
  const DESCRIPTION = 'Τα δεδομένα σου διαγράφονται οριστικά.'

  function classesOfTextNode(wrapper: { element: Element }, text: string): string {
    const match = [...wrapper.element.querySelectorAll('*')].find(node => node.textContent?.trim() === text)
    if (!match) throw new Error(`no element renders ${JSON.stringify(text)}`)
    return match.getAttribute('class') ?? ''
  }

  it.each(
    (['error', 'info', 'success', 'warning', 'secondary'] as const).flatMap(color =>
      (['soft', 'subtle'] as const).map(variant => [color, variant] as const)),
  )('writes %s/%s in a text colour, not the fill', async (color, variant) => {
    const wrapper = await mountSuspended(UAlert, { props: { color, variant, title: TITLE, description: DESCRIPTION } })

    for (const [slot, text] of [['title', TITLE], ['description', DESCRIPTION]] as const) {
      const classes = classesOfTextNode(wrapper, text)
      expect(classes, `${slot} is not toned`).toContain('text-toned')
      expect(classes, `${slot} kept the fill token — the compound variant did not apply`)
        .not.toMatch(new RegExp(`\\btext-${color}\\b`))
    }
  })

  it('leaves a neutral alert alone', async () => {
    // Neutral's fill IS a readable text colour, so there is nothing to
    // correct and no reason to touch a render that already passes.
    const wrapper = await mountSuspended(UAlert, { props: { color: 'neutral', variant: 'soft', title: TITLE } })

    expect(classesOfTextNode(wrapper, TITLE)).not.toContain('text-toned')
  })
})

/** A tinted badge neither: its icon and its tint carry the colour. */
describe('a tinted badge', () => {
  it.each(
    (['primary', 'secondary', 'success', 'info', 'warning', 'error'] as const).flatMap(color =>
      (['soft', 'subtle'] as const).map(variant => [color, variant] as const)),
  )('writes %s/%s in a text colour, not the fill', async (color, variant) => {
    const wrapper = await mountSuspended(UBadge, { props: { color, variant, icon: 'i-lucide-tag', label: 'Νέο' } })

    expect(wrapper.classes().filter(name => /^text-(?:toned|primary|secondary|success|info|warning|error)$/.test(name))).toEqual(['text-toned'])
    expect(wrapper.get('[data-slot=leadingIcon]').classes()).toContain(`text-${color}`)
  })
})

/**
 * Nor a tinted button: in the store's action colour it read 4.05:1, in info
 * 4.35:1 and in error 3.82:1. It writes in a shade of its colour that reads on
 * the tint, and its icon has no colour of its own, so a button that colours
 * itself keeps it. A tinted accent button has a text colour of its own, held
 * above.
 */
describe('a tinted button', () => {
  const pairs = (['primary', 'success', 'info', 'warning', 'error'] as const).flatMap(color =>
    (['soft', 'subtle'] as const).map(variant => [color, variant] as const))
  const colourOf = (classes: string[]) => classes.filter(name => /^(?:dark:)?!?text-(?!(?:xs|sm|base|lg|xl)$)/.test(name))

  it.each(pairs)('writes %s/%s in the colour\'s shade that reads, its icon with it', async (color, variant) => {
    const wrapper = await mountSuspended(UButton, { props: { color, variant, icon: 'i-lucide-house', label: 'Πίσω' } })

    expect(colourOf(wrapper.get('button').classes())).toEqual([`text-(--ui-${color}-on-tint)`])
    expect(colourOf(wrapper.get('[data-slot=leadingIcon]').classes())).toEqual([])
  })

  it.each(pairs)('leaves a %s/%s button that colours itself its own colour, icon and words', async (color, variant) => {
    const wrapper = await mountSuspended(UButton, { props: { color, variant, trailingIcon: 'i-lucide-x', label: 'Πίσω', class: 'text-error-700 dark:text-error-400' } })

    expect(colourOf(wrapper.get('button').classes())).toEqual(['text-error-700', 'dark:text-error-400'])
    expect(colourOf(wrapper.get('[data-slot=trailingIcon]').classes())).toEqual([])
  })
})

describe('the date of a timeline\'s point', () => {
  it('is in a text colour that reads, not the dimmed one', async () => {
    const wrapper = await mountSuspended(UTimeline, { props: { items: [{ date: '1 Ιαν', title: 'Παραλαβή' }] } })

    expect(wrapper.get('[data-slot=date]').classes().filter(name => /^text-(?:dimmed|toned|muted)$/.test(name))).toEqual(['text-toned'])
  })
})

describe('the focus ring of a table that scrolls', () => {
  it('is as strong as a Blog table\'s', async () => {
    const wrapper = await mountSuspended(UTable, { props: { data: [{ name: 'Προϊόν' }] } })
    expect(wrapper.get('[data-slot=root]').classes().filter(name => name.startsWith('outline-primary'))).toEqual(['outline-primary'])
  })
})

/**
 * A tap has to look like a tap. Phones have no hover and Tailwind's
 * preflight removes the tap highlight, so without a pressed state a tap
 * looked identical to no tap until the next paint — which the merchant
 * reported as the site not responding. The pressed state is the
 * `tap-press` class the button theme adds; it has to reach a button
 * Nuxt UI renders as a link too (the cart is one), which an element
 * selector in the stylesheet cannot.
 */
describe('the pressed state', () => {
  it('is on a button rendered as <button>', async () => {
    const wrapper = await mountSuspended(UButton, { props: { label: 'Αγορά' } })

    expect(wrapper.find('button').classes()).toContain('tap-press')
  })

  it('is on a button rendered as a link', async () => {
    const wrapper = await mountSuspended(UButton, { props: { label: 'Καλάθι', to: '/cart' } })

    const link = wrapper.find('a')
    expect(link.attributes('href')).toBe('/cart')
    expect(link.classes()).toContain('tap-press')
  })
})
