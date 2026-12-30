import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import CtaBanner from '~/components/PageSection/CtaBanner.vue'
import MediaText from '~/components/PageSection/MediaText.vue'
import StoryTimeline from '~/components/PageSection/StoryTimeline.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

/** What the content sections draw their own way in the magazine look; what they share is `BandMagazine.spec.ts`. */
beforeEach(() => {
  setTenant()
})

describe('media_text in its magazine look', () => {
  const mountText = (props: Record<string, unknown>) =>
    mountSuspended(MediaText, { route: false, props: { look: 'magazine', heading: 'Η ιστορία μας', ...props } })
  const picture = (alt?: string) => ({ image: makeResolvedImage('media/demo/uploads/a.jpg', alt) })

  it('captions the picture with the note, read once where the note also describes it', async () => {
    const described = await mountText({ note: 'Στον πάγκο.', image: picture('Τέσσερα μέλη') })
    const captioned = await mountText({ note: 'Στον πάγκο.', image: picture() })

    expect([described.get('img').attributes('alt'), described.get('figcaption').text(), described.get('figcaption').attributes('aria-hidden')])
      .toEqual(['Τέσσερα μέλη', 'Στον πάγκο.', undefined])
    expect([captioned.get('img').attributes('alt'), captioned.get('figcaption').attributes('aria-hidden')]).toEqual(['Στον πάγκο.', 'true'])
  })

  it('reads the note itself on the editor\'s canvas, where it is typed over', async () => {
    const onCanvas = await mountSuspended(defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(MediaText, { look: 'magazine', heading: 'Η ιστορία μας', note: 'Στον πάγκο.', image: picture() })
      },
    }), { route: false })

    expect(onCanvas.get('figcaption').attributes('aria-hidden')).toBeUndefined()
    expect(onCanvas.get('figcaption').attributes(BUILDER_CANVAS_TEXT_ATTRIBUTE)).toBe('/note')
  })

  it('keeps the note without a picture', async () => {
    const wrapper = await mountText({ note: 'Στον πάγκο.' })

    expect(wrapper.find('figure').exists()).toBe(false)
    expect(wrapper.findAll('p').map(p => p.text())).toEqual(['Στον πάγκο.'])
  })

  it('sets the body as paragraphs, the phrase stressed once and as text', async () => {
    const wrapper = await mountText({ body: 'Τα Κέδαρα <b>εδώ</b>.\n\nΚαι πάλι τα Κέδαρα.', emphasis: 'Κέδαρα' })

    expect(wrapper.findAll('p').map(p => p.text().replace(/\s+/g, ' '))).toEqual(['Τα Κέδαρα <b>εδώ</b>.', 'Και πάλι τα Κέδαρα.'])
    expect(wrapper.findAll('strong').map(strong => strong.text())).toEqual(['Κέδαρα'])
  })

  it('splits a bullet at its first colon into a label and a value', async () => {
    const wrapper = await mountText({ bullets: [{ text: 'Διάρκεια: 2024: έως 2026' }, { text: 'Χωρίς ετικέτα' }] })

    expect(wrapper.findAll('li').map(li => li.findAll('strong, span').map(part => part.text())))
      .toEqual([['Διάρκεια', '2024: έως 2026'], ['Χωρίς ετικέτα']])
  })

  it('leaves no setting of the usual look on the band as an attribute', async () => {
    const wrapper = await mountText({ decor: 'orbs' })

    expect(Object.keys(wrapper.get('section').attributes()).sort()).toEqual(['class', 'data-band-ground'])
  })
})

describe('story_timeline in its magazine look', () => {
  it('lists the entries in order, each date with its title and text, on the ink ground', async () => {
    const wrapper = await mountSuspended(StoryTimeline, {
      route: false,
      props: { look: 'magazine', surface: 'ink', heading: 'Η χρονιά', items: [{ title: 'Ίδρυση', date: '2024', text: 'Έντεκα γυναίκες.' }, { title: 'Γιορτή' }] },
    })

    expect(wrapper.findAll('ol > li').map(li => li.text().replace(/\s+/g, ' '))).toEqual(['2024Ίδρυση Έντεκα γυναίκες.'.replace(' ', ''), 'Γιορτή'])
    expect(wrapper.get('section').classes()).toEqual(expect.arrayContaining(['dark', 'bg-(--ds-theme-ink,var(--ui-bg))']))
  })
})

describe('cta_banner in its magazine look', () => {
  const mountBanner = (props: Record<string, unknown>) => mountSuspended(CtaBanner, { route: false, props: { look: 'magazine', heading: 'Ελάτε', ...props } })

  it('asks in a dashed box, with its button', async () => {
    const wrapper = await mountBanner({ description: 'Σας περιμένουμε.', primaryButton: { label: 'Επικοινωνία', to: '/contact' } })

    const box = wrapper.get('.border-dashed')
    expect([box.get('h2').text(), box.get('p').text(), box.get('a').attributes('href')]).toEqual(['Ελάτε', 'Σας περιμένουμε.', '/contact'])
  })

  it('fills its own button with the accent of the bands, and leaves a chosen colour and one on a dark ground alone', async () => {
    const button = { label: 'Επικοινωνία', to: '/contact' }
    const fill = async (props: Record<string, unknown>) =>
      (await mountBanner(props)).get('a').classes().filter(name => /^(?:hover:|active:)?(?:text|bg)-(?:\(--ds|white$)/.test(name))

    expect(await fill({ primaryButton: button })).toEqual(['bg-(--ds-band-accent,var(--ui-secondary))', 'text-(--ds-on-band-accent,var(--ui-on-secondary))', 'hover:bg-(--ds-band-accent-hover,var(--ui-secondary-hover))', 'active:bg-(--ds-band-accent-hover,var(--ui-secondary-hover))'])
    expect(await fill({ primaryButton: { ...button, color: 'primary' } })).toEqual([])
    expect(await fill({ primaryButton: button, backgroundColor: '#1F2937' })).toEqual(['bg-white'])
  })

  it('paints the band in the store\'s own colour with readable copy, and closes up to no band then', async () => {
    const coloured = await mountBanner({ backgroundColor: '#1F2937' })
    const plain = await mountBanner({})

    expect(coloured.get('section').attributes('style')).toContain('background-color: #1F2937')
    expect(coloured.get('section').attributes('style')).toContain('color: #ffffff')
    expect(coloured.get('h2').classes()).not.toContain('text-highlighted')
    expect(coloured.get('section').classes()).not.toContain('[[data-band-ground=default]+&]:pt-0')
    expect(plain.get('section').classes()).toContain('[[data-band-ground=default]+&]:pt-0')
  })

  it('draws nothing with nothing to say', async () => {
    expect((await mountBanner({ heading: undefined })).find('section').exists()).toBe(false)
  })
})
