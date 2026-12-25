import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import FeaturesGrid from '~/components/PageSection/FeaturesGrid.vue'

const screen = vi.hoisted(() => ({ wide: false }))
mockNuxtImport('useMediaQuery', () => () => ref(screen.wide))

beforeEach(() => {
  screen.wide = false
})

const ITEMS = [
  { title: 'άρωμα βουνού', text: 'Σε μικρά μπουκάλια.', icon: 'i-lucide-truck' },
  { title: 'Λικέρ' },
]

const mountGrid = (props: Record<string, unknown> = {}) =>
  mountSuspended(FeaturesGrid, { route: false, props: { items: ITEMS, heading: 'Γεύσεις', ...props } })
type Grid = Awaited<ReturnType<typeof mountGrid>>

const seals = (wrapper: Grid) => wrapper.findAllComponents({ name: 'PageSectionSeal' }).map(seal => seal.text())
const row = (wrapper: Grid) => wrapper.find('[role="region"]')

/** The seal, the row to swipe and the magazine look are three choices, each on its own: every case runs in both looks. */
describe.each([['usual', undefined], ['magazine', 'magazine']] as const)('features_grid in its %s look', (_name, look) => {
  it('puts the first letter of each title in a seal, capitalised the Greek way, instead of the icon', async () => {
    const wrapper = await mountGrid({ look, marker: 'letter' })

    expect(seals(wrapper)).toEqual(['Α', 'Λ'])
    expect(wrapper.findAllComponents({ name: 'PageSectionSeal' }).map(seal => seal.attributes('aria-hidden'))).toEqual(['true', 'true'])
    expect(wrapper.findAllComponents({ name: 'UIcon' })).toEqual([])
  })

  it('numbers twelve cells with Greek numerals on a Greek page', async () => {
    const wrapper = await mountGrid({ look, marker: 'number', items: Array.from({ length: 12 }, (_, index) => ({ title: `Αξία ${index}` })) })

    expect(seals(wrapper)).toEqual(['α΄', 'β΄', 'γ΄', 'δ΄', 'ε΄', 'στ΄', 'ζ΄', 'η΄', 'θ΄', 'ι΄', 'ια΄', 'ιβ΄'])
  })

  it('draws the icon and no seal while none is chosen', async () => {
    const wrapper = await mountGrid({ look })

    expect(seals(wrapper)).toEqual([])
    expect(wrapper.findAllComponents({ name: 'UIcon' }).map(icon => icon.props('name'))).toEqual(['i-lucide-truck'])
  })

  it('runs the cells in a named row the keyboard can scroll only where the section asks for it', async () => {
    const swiped = await mountGrid({ look, phoneLayout: 'row' })
    const stacked = await mountGrid({ look })

    expect([row(swiped).attributes('aria-label'), row(swiped).attributes('tabindex')]).toEqual(['Γεύσεις', '0'])
    expect(row(swiped).classes()).toEqual(expect.arrayContaining(['max-sm:overflow-x-auto', 'max-sm:relative']))
    expect(row(stacked).exists()).toBe(false)
  })

  it('is no region and no tab stop on a screen where nothing scrolls', async () => {
    screen.wide = true
    const wrapper = await mountGrid({ look, phoneLayout: 'row' })

    expect(row(wrapper).exists()).toBe(false)
    expect(wrapper.find('[tabindex]').exists()).toBe(false)
  })

  it('sends the closing card where its button goes while that has no label', async () => {
    const wrapper = await mountGrid({ look, prompt: { title: 'Παραγγελίες' }, promptButton: { to: '/contact' } })

    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toEqual(['/contact'])
  })

  it('paints the band in the primary tint, where its lines take the strongest text', async () => {
    const wrapper = await mountGrid({ look, surface: 'primary', body: 'Στον πάγκο μας.' })

    expect(wrapper.get('section').classes()).toContain('bg-(--ds-band-tint,var(--ds-band-primary,var(--ui-color-primary-400)))')
    const line = wrapper.findAll('section p').find(p => p.text() === 'Στον πάγκο μας.')!
    expect(line.classes()).toContain('text-highlighted')
    expect(line.classes()).not.toContain('text-muted')
  })
})

describe('features_grid in its magazine look', () => {
  it('is an ordered list when the cells are numbered, else a plain one', async () => {
    expect((await mountGrid({ look: 'magazine', marker: 'number' })).findAll('ol > li')).toHaveLength(2)
    expect((await mountGrid({ look: 'magazine', marker: 'letter' })).findAll('ul > li')).toHaveLength(2)
  })

  it('ends the list with the closing card and its button', async () => {
    const wrapper = await mountGrid({ look: 'magazine', prompt: { title: 'Παραγγελίες', text: 'Καλέστε μας.' }, promptButton: { label: 'Καλέστε', to: '/contact' } })

    const last = wrapper.findAll('li').at(-1)!
    expect(last.get('h3').text()).toBe('Παραγγελίες')
    expect([last.get('a').text(), last.get('a').attributes('href')]).toEqual(['Καλέστε', '/contact'])
  })

  it('draws nothing without cells', async () => {
    expect((await mountGrid({ look: 'magazine', items: [] })).find('section').exists()).toBe(false)
  })
})
