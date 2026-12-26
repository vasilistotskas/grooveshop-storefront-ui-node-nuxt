import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { ELEMENT_TYPES } from '~~/shared/builder/nuxt-ui/blocks'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { elementReader } from '~~/test/helpers/elementReader'

/**
 * Whether an element draws is decided once (`useElementDraws`): the open slot,
 * the free section and every section's content check read it there, so they
 * cannot disagree. Every type of element has a finished part that draws and an
 * unfinished one that does not.
 */
const PICTURE = makeResolvedImage('media/shop_a/uploads/shop.jpg', 'Η βιτρίνα')
const BADGE: ElementItem = { type: 'badge', part: { nodeId: 'in', label: 'Νέο' } }
const EMPTY_BADGE: ElementItem = { type: 'badge', part: { nodeId: 'in' } }
const TRIGGER = { trigger: { nodeId: 'e1-trigger', label: 'Περισσότερα' } }
const HOLDS = { finished: { elements: [BADGE] }, unfinished: { elements: [EMPTY_BADGE] } }
/** A separator is a plain line with no setting: it has no unfinished state. */
const PARTS: Record<string, { finished: UiPart, unfinished: UiPart }> = {
  // One title of a list is enough, and each needs its name and something to open to.
  accordion: { finished: { items: [{ nodeId: 'a' }, { nodeId: 'b', label: 'Πλύσιμο', content: 'Στους 30' }] }, unfinished: { items: [{ nodeId: 'a', label: 'Πλύσιμο', elements: [EMPTY_BADGE] }, { nodeId: 'b', content: 'Στους 30' }] } },
  alert: { finished: { title: 'Καθυστέρηση' }, unfinished: { icon: 'i-lucide-info' } },
  avatar: { finished: { text: 'ΑΠ' }, unfinished: { src: { status: 'missing' } } },
  avatar_group: HOLDS,
  badge: { finished: { label: 'Νέο' }, unfinished: { color: 'success' } },
  button: { finished: { label: 'Αγορές', to: '/products' }, unfinished: { label: 'Αγορές' } },
  // Its foot alone is enough.
  card: { finished: { footer: { nodeId: 'f', elements: [BADGE] } }, unfinished: { variant: 'soft', footer: { nodeId: 'f', elements: [EMPTY_BADGE] } } },
  // Its settings alone move nothing.
  carousel: { finished: { elements: [BADGE] }, unfinished: { label: 'Φωτογραφίες', autoplay: true, elements: [EMPTY_BADGE] } },
  // A name and a number for it, on both sides.
  blog_posts: { finished: { posts: { status: 'ok', items: [{ id: 1 }], total: 1, descriptor: {} } }, unfinished: { posts: { status: 'empty', items: [], total: 0, descriptor: {} } } },
  chart: { finished: { categories: [{ nodeId: 's', label: 'Πωλήσεις' }], data: [{ nodeId: 'p', label: 'Ιαν', values: { v1: 0 } }] }, unfinished: { categories: [{ nodeId: 's', label: 'Πωλήσεις' }], data: [{ nodeId: 'p', label: 'Ιαν' }] } },
  chat_message: { finished: { parts: 'Πότε έρχεται;' }, unfinished: { icon: 'i-lucide-info' } },
  chat_shimmer: { finished: { text: 'Τώρα' }, unfinished: { duration: 3 } },
  chip: { finished: { elements: [BADGE] }, unfinished: { text: '3' } },
  color_mode_avatar: { finished: { light: PICTURE }, unfinished: { alt: 'Λογότυπο' } },
  color_mode_image: { finished: { dark: PICTURE }, unfinished: { light: { status: 'missing' } } },
  // Something in it, and a button with words to open it.
  collapsible: { finished: { ...HOLDS.finished, ...TRIGGER }, unfinished: { ...HOLDS.finished, trigger: { nodeId: 'e1-trigger' } } },
  container: HOLDS,
  // A link needs somewhere to lead.
  dropdown_menu: { finished: { items: [{ nodeId: 'l', label: 'Οδηγός', to: '/products' }], ...TRIGGER }, unfinished: { items: [{ nodeId: 'l', label: 'Οδηγός' }], ...TRIGGER } },
  empty: { finished: { title: 'Σύντομα' }, unfinished: { size: 'lg' } },
  field_group: HOLDS,
  // One field with words is enough; a choice needs something to choose.
  form: { finished: { elements: [{ type: 'input', part: { nodeId: 'i', label: 'Όνομα' } }] }, unfinished: { purpose: 'Για να απαντήσουμε', elements: [{ type: 'input', part: { nodeId: 'i' } }, { type: 'select', part: { nodeId: 's', label: 'Τι ώρα;' } }] } },
  icon: { finished: { name: 'i-lucide-info' }, unfinished: { size: 32 } },
  image: { finished: { image: PICTURE }, unfinished: { image: { status: 'missing' } } },
  kbd: { finished: { value: 'Enter' }, unfinished: { value: ' ' } },
  link: { finished: { label: 'Περισσότερα', to: '/products' }, unfinished: { to: '/products' } },
  marquee: HOLDS,
  // Its button may do without words, which are then its title; without a title it has no name, whatever is in its foot.
  modal: { finished: { ...HOLDS.finished, title: 'Μεγέθη', trigger: { nodeId: 'e1-trigger' } }, unfinished: { ...TRIGGER, footer: { nodeId: 'f', elements: [BADGE] } } },
  page_columns: HOLDS,
  page_grid: HOLDS,
  page_list: HOLDS,
  page_feature: { finished: { title: 'Αποστολή' }, unfinished: { icon: 'i-lucide-truck', description: 'Από 40 €', to: '/products' } },
  page_logos: { finished: { items: [{ nodeId: 'l', src: PICTURE }] }, unfinished: { title: 'Μάρκες', items: [{ nodeId: 'l', alt: 'Acme' }, { nodeId: 'k', src: { status: 'missing' }, alt: 'Χαμένο' }] } },
  popover: { finished: { ...HOLDS.finished, ...TRIGGER }, unfinished: { ...HOLDS.unfinished, ...TRIGGER } },
  progress: { finished: { label: 'Πρόοδος', modelValue: 0 }, unfinished: { modelValue: 60 } },
  progress_group: { finished: { items: [{ nodeId: 'i', label: 'Βαμβάκι', value: 80 }] }, unfinished: { max: 100, items: [{ nodeId: 'i', label: 'Βαμβάκι' }] } },
  // One whose own button is hidden stands nowhere on the page.
  slideover: { finished: { title: 'Παράδοση', description: 'Σε δύο ημέρες', ...TRIGGER }, unfinished: { title: 'Παράδοση', description: 'Σε δύο ημέρες' } },
  stepper: { finished: { items: [{ nodeId: 's', title: 'Διαλέγετε' }] }, unfinished: { items: [{ nodeId: 's', description: 'Από όλα', content: 'Κείμενο' }] } },
  page_section: { finished: { description: 'Σε δύο μέρες.' }, unfinished: { icon: 'i-lucide-info', body: { nodeId: 'b' }, elements: [{ type: 'badge', part: { nodeId: 'x' } }] } },
  pricing_plans: { finished: { plans: [{ nodeId: 'p', title: 'Βασικό', price: '45 €' }] }, unfinished: { plans: [{ nodeId: 'p', title: 'Βασικό' }, { nodeId: 'q', price: '45 €' }] } },
  table: { finished: { columns: [{ nodeId: 'k', label: 'Μέγεθος' }], data: [{ nodeId: 'r', cells: { c1: 'S' } }] }, unfinished: { caption: 'Μετρήσεις', columns: [{ nodeId: 'k', label: 'Μέγεθος' }], data: [{ nodeId: 'r', cells: {} }] } },
  tabs: { finished: { items: [{ nodeId: 't', label: 'Υλικά', elements: [BADGE] }] }, unfinished: { items: [{ nodeId: 't', label: 'Υλικά', icon: 'i-lucide-info' }], color: 'success' } },
  text: { finished: { content: '<p>Λόγια</p>' }, unfinished: { content: '<p></p>' } },
  timeline: { finished: { items: [{ nodeId: 'm', date: '2019' }] }, unfinished: { items: [{ nodeId: 'm', icon: 'i-lucide-info' }] } },
  tree: { finished: { items: [{ nodeId: 't', label: 'Οδηγός' }] }, unfinished: { label: 'Περιεχόμενα', items: [{ nodeId: 't', to: '/products' }] } },
  user: { finished: { name: 'Άννα' }, unfinished: { avatar: { src: { status: 'missing' } } } },
}

const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const types = Object.keys(PARTS)
const group = (type: string, part: UiPart): ElementGroupProps =>
  ({ nodeId: 'slot', elements: [{ type, part: { nodeId: 'e1', ...part } }] })

describe('useElementGroup', () => {
  it('has a case for every type of element', () => {
    // What the store has decides of these, no setting: `StoreParts.spec.ts`, and `Page/Trail.spec.ts` for the trail.
    const byStore = ['language_select', 'page_contents', 'page_trail', 'search', 'store_menu']
    expect([...types, 'separator', ...byStore].sort()).toEqual(ELEMENT_TYPES)
  })

  it.each(types)('keeps a finished %s and leaves out an unfinished one', async (type) => {
    const read = await elementReader(useElementGroup)

    expect(read(group(type, PARTS[type]!.finished)).map(item => item.type)).toEqual([type])
    expect(read(group(type, PARTS[type]!.unfinished))).toEqual([])
  })

  it('keeps a separator with no setting: it is a plain line', async () => {
    const read = await elementReader(useElementGroup)

    expect(read(group('separator', {})).map(item => item.type)).toEqual(['separator'])
  })

  it('keeps the order of what it keeps, and has nothing for a slot with no elements', async () => {
    const read = await elementReader(useElementGroup)
    const mixed: ElementGroupProps = { nodeId: 'slot', elements: [
      { type: 'badge', part: { nodeId: 'a' } },
      { type: 'button', part: { nodeId: 'b', label: 'Αγορές', to: '/products' } },
      { type: 'alert', part: { nodeId: 'c', description: 'Αποστολή σε 5 ημέρες.' } },
    ] }

    expect(read(mixed).map(item => item.part.nodeId)).toEqual(['b', 'c'])
    expect(read(undefined)).toEqual([])
    expect(read({ nodeId: 'slot' })).toEqual([])
  })

  it('keeps a phone-only image on a phone or tablet and leaves it out on a desk, where it shows nothing', async () => {
    const phoneOnly = group('image', { mobileImage: makeResolvedImage('media/shop_a/uploads/shop-phone.jpg', 'Η βιτρίνα') })

    device.mobile.value = true
    expect((await elementReader(useElementGroup))(phoneOnly).map(item => item.type)).toEqual(['image'])
    device.mobile.value = false
    expect((await elementReader(useElementGroup))(phoneOnly)).toEqual([])
  })
})
