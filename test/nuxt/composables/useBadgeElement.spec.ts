import { describe, expect, it } from 'vitest'
import { elementReader } from '~~/test/helpers/elementReader'

const LOOK: BadgeElementLook = { color: 'neutral', variant: 'subtle', size: 'sm' }

describe('useBadgeElement', () => {
  it('draws nothing for a hidden part or one with neither a label nor an icon', async () => {
    const read = await elementReader(useBadgeElement)

    expect(read(undefined, LOOK)).toBeUndefined()
    expect(read({ color: 'error' }, LOOK)).toBeUndefined()
  })

  it('takes each setting the merchant set over the look, and the look for the rest', async () => {
    const read = await elementReader(useBadgeElement)

    expect(read({ label: 'New', icon: 'i-lucide-star', color: 'success', size: 'lg', trailing: true }, LOOK)).toMatchObject({
      label: 'New',
      icon: 'i-lucide-star',
      color: 'success',
      variant: 'subtle',
      size: 'lg',
      trailing: true,
    })
    expect(read({ icon: 'i-lucide-star' }, LOOK)).toMatchObject({ color: 'neutral', variant: 'subtle', size: 'sm', trailing: false })
  })

  it('leaves the look to dress a badge the merchant gave no colour, style or size', async () => {
    const read = await elementReader(useBadgeElement)

    expect(read({ label: 'New' }, LOOK)).toMatchObject({ ownLook: true, ownSize: true })
    expect(read({ label: 'New', color: 'info' }, LOOK)).toMatchObject({ ownLook: false, ownSize: true })
    expect(read({ label: 'New', variant: 'solid' }, LOOK)).toMatchObject({ ownLook: false })
    expect(read({ label: 'New', size: 'xl' }, LOOK)).toMatchObject({ ownLook: true, ownSize: false })
  })

  it('marks the part on the editor\'s preview only', async () => {
    const part: BadgeElementProps = { nodeId: 'sale-badge', label: 'Sale' }

    expect((await elementReader(useBadgeElement, true))(part, LOOK)?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'sale-badge' })
    expect((await elementReader(useBadgeElement, true))({ label: 'Sale' }, LOOK)?.mark).toStrictEqual({})
    expect((await elementReader(useBadgeElement))(part, LOOK)?.mark).toStrictEqual({})
  })
})
