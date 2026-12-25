import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Band from '~/components/PageSection/Band.vue'
import BandMagazine from '~/components/PageSection/BandMagazine.vue'

const seeAll = (chosen: Partial<ButtonElement> = {}): ButtonElement => ({
  label: 'Όλα', to: '/products', ...bandButtonLook(undefined, 'magazine'), ownLook: true, arrow: chosen.ownLook ?? true, ownSize: true, mark: {}, ...chosen,
})
const mountBand = (props: Record<string, unknown> = {}) =>
  mountSuspended(BandMagazine, { route: false, props: { heading: 'Τίτλος', ...props }, slots: { default: () => 'body' } })

/** The band of the magazine look: its heading, its "see all" and the ground it stands on. */
describe('PageSection/BandMagazine', () => {
  it('is what the shared band hands the look to, the ink ground for its inverted one', async () => {
    const wrapper = await mountSuspended(Band, { route: false, props: { look: 'magazine', surface: 'inverted', heading: 'Τίτλος' }, slots: { default: () => 'body' } })

    expect(wrapper.getComponent(BandMagazine).props('surface')).toBe('ink')
    expect(wrapper.get('h2').text()).toBe('Τίτλος')
    expect(wrapper.text()).toContain('body')
  })

  it('draws "see all" as a text link until the merchant chooses a look for it', async () => {
    const own = await mountBand({ button: seeAll() })
    const chosen = await mountBand({ button: seeAll({ color: 'secondary', variant: 'solid', ownLook: false }) })

    expect(own.findComponent({ name: 'UButton' }).exists()).toBe(false)
    expect([own.get('a').text(), own.get('a').attributes('href')]).toEqual(['Όλα', '/products'])
    expect(chosen.getComponent({ name: 'UButton' }).props()).toMatchObject({ color: 'secondary', variant: 'solid', label: 'Όλα', to: '/products' })
  })

  it.each([
    ['muted', '[[data-band-ground=muted]+&]:pt-0'],
    [undefined, '[[data-band-ground=default]+&]:pt-0'],
  ])('closes up to a band of its own ground (%s) only when asked', async (surface, closed) => {
    const asked = await mountBand({ surface, closeUp: true })
    const left = await mountBand({ surface })

    expect(asked.get('section').attributes('data-band-ground')).toBe(surface ?? 'default')
    expect(asked.get('section').classes()).toContain(closed)
    expect(left.get('section').classes()).not.toContain(closed)
  })

  // Both only share the ground's name: a band closing up to one would touch its edge.
  it.each([{ colorScheme: 'dark' }, { ownColour: true }])('names no ground for the next band when it has colours of its own (%j)', async (props) => {
    const wrapper = await mountBand({ surface: 'muted', closeUp: true, ...props })

    expect(wrapper.get('section').attributes('data-band-ground')).toBeUndefined()
    expect(wrapper.get('section').classes()).not.toContain('[[data-band-ground=muted]+&]:pt-0')
  })

  it('sets a heading past sixty characters smaller', async () => {
    const large = 'text-[clamp(38px,4.2vw,62px)]'

    expect((await mountBand({ heading: 'Α'.repeat(60) })).get('h2').classes()).toContain(large)
    expect((await mountBand({ heading: 'Α'.repeat(61) })).get('h2').classes()).not.toContain(large)
  })
})
