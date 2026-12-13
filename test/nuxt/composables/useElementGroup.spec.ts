import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { elementReader } from '~~/test/helpers/elementReader'

/**
 * Whether an element draws is decided once, by its own `use<Type>Element`
 * reader: the element component and every section's band and content check
 * (`useElementGroup`) read it there, so they cannot disagree. Every type of
 * the registry has a finished part that draws and an unfinished one that does
 * not (the table fails to compile for a type left out).
 */
/** A separator is a plain line with no setting: it has no unfinished state. */
const PARTS: { [T in Exclude<ElementType, 'separator'>]: { finished: ElementParts[T], unfinished: ElementParts[T] } } = {
  badge: { finished: { label: 'Νέο' }, unfinished: { color: 'success' } },
  alert: { finished: { title: 'Καθυστέρηση' }, unfinished: { icon: 'i-lucide-info' } },
  avatar: { finished: { text: 'ΑΠ' }, unfinished: { src: { status: 'missing' } } },
  button: { finished: { label: 'Αγορές', to: '/products' }, unfinished: { label: 'Αγορές' } },
  image: { finished: { image: makeResolvedImage('media/shop_a/uploads/shop.jpg', 'Η βιτρίνα') }, unfinished: { image: { status: 'missing' } } },
}

const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const types = Object.keys(PARTS) as Array<keyof typeof PARTS>
const group = (type: ElementType, part: ElementParts[ElementType]): ElementGroupProps =>
  ({ nodeId: 'slot', elements: [{ type, part: { nodeId: 'e1', ...part } } as ElementItem] })

describe('useElementGroup', () => {
  it('has a case for every type of the element registry', () => {
    expect([...types, 'separator'].sort()).toEqual(Object.keys(elementRegistry).sort())
  })

  it.each(types)('keeps a finished %s and leaves out an unfinished one', async (type) => {
    const read = await elementReader(useElementGroup)

    expect(read(group(type, PARTS[type].finished)).map(item => item.type)).toEqual([type])
    expect(read(group(type, PARTS[type].unfinished))).toEqual([])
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
