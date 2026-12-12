import { describe, expect, it } from 'vitest'
import { elementReader } from '~~/test/helpers/elementReader'

const LOOK: AlertElementLook = { color: 'info', variant: 'soft' }

describe('useAlertElement', () => {
  it('draws nothing for a hidden part or one with neither a title nor a description', async () => {
    const read = await elementReader(useAlertElement)

    expect(read(undefined, LOOK)).toBeUndefined()
    expect(read({ icon: 'i-lucide-info', color: 'error' }, LOOK)).toBeUndefined()
  })

  it('takes each setting the merchant set over the look, and the look for the rest', async () => {
    const read = await elementReader(useAlertElement)

    expect(read({ title: 'Delay', description: 'Orders ship in 5 days.', icon: 'i-lucide-info', color: 'warning' }, LOOK)).toMatchObject({
      title: 'Delay',
      description: 'Orders ship in 5 days.',
      icon: 'i-lucide-info',
      color: 'warning',
      variant: 'soft',
    })
    expect(read({ description: 'Closed on Sunday.' }, LOOK)).toStrictEqual({
      description: 'Closed on Sunday.',
      ...LOOK,
      ownLook: true,
      mark: {},
    })
  })

  it('leaves the look to dress an alert the merchant gave no colour or style', async () => {
    const read = await elementReader(useAlertElement)

    expect(read({ title: 'Delay', color: 'error' }, LOOK)).toMatchObject({ ownLook: false })
    expect(read({ title: 'Delay', variant: 'outline' }, LOOK)).toMatchObject({ ownLook: false })
  })

  it('marks the part on the editor\'s preview only', async () => {
    const part: AlertElementProps = { nodeId: 'notice', title: 'Delay' }

    expect((await elementReader(useAlertElement, true))(part, LOOK)?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'notice' })
    expect((await elementReader(useAlertElement))(part, LOOK)?.mark).toStrictEqual({})
  })
})
