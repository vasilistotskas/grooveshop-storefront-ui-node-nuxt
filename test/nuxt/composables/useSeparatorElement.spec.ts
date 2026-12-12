import { describe, expect, it } from 'vitest'
import { elementReader } from '~~/test/helpers/elementReader'

const LOOK: SeparatorElementLook = { color: 'neutral', size: 'xs', type: 'solid', orientation: 'horizontal', position: 'center' }

describe('useSeparatorElement', () => {
  it('draws nothing for a hidden part, and a plain line for one that sets nothing', async () => {
    const read = await elementReader(useSeparatorElement)

    expect(read(undefined, LOOK)).toBeUndefined()
    expect(read({}, LOOK)).toEqual({ ...LOOK, ownLook: true, ownSize: true, mark: {} })
  })

  it('takes each setting the merchant set over the look, and the look for the rest', async () => {
    const read = await elementReader(useSeparatorElement)

    expect(read({ label: 'Or', color: 'primary', type: 'dashed', orientation: 'vertical', position: 'start' }, LOOK)).toMatchObject({
      label: 'Or',
      color: 'primary',
      size: 'xs',
      type: 'dashed',
      orientation: 'vertical',
      position: 'start',
    })
    expect(read({ icon: 'i-lucide-star' }, LOOK)).toMatchObject({ icon: 'i-lucide-star', ...LOOK })
  })

  it('leaves the look to dress a line the merchant gave no colour or style, and no thickness', async () => {
    const read = await elementReader(useSeparatorElement)

    expect(read({ color: 'error' }, LOOK)).toMatchObject({ ownLook: false, ownSize: true })
    expect(read({ type: 'dotted' }, LOOK)).toMatchObject({ ownLook: false, ownSize: true })
    expect(read({ size: 'lg' }, LOOK)).toMatchObject({ ownLook: true, ownSize: false })
  })

  it('marks the part on the editor\'s preview only', async () => {
    const part: SeparatorElementProps = { nodeId: 'rule' }

    expect((await elementReader(useSeparatorElement, true))(part, LOOK)?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'rule' })
    expect((await elementReader(useSeparatorElement))(part, LOOK)?.mark).toStrictEqual({})
  })
})
