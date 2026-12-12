import { describe, expect, it } from 'vitest'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { elementReader } from '~~/test/helpers/elementReader'

const LOOK: AvatarElementLook = { color: 'neutral', size: 'md' }

const picture = () => makeResolvedImage('media/webside/uploads/team/anna.jpg', 'Anna')

describe('useAvatarElement', () => {
  it('draws nothing for a hidden part or one with no picture, icon, text or description', async () => {
    const read = await elementReader(useAvatarElement)

    expect(read(undefined, LOOK)).toBeUndefined()
    expect(read({ color: 'error' }, LOOK)).toBeUndefined()
    expect(read({ src: { status: 'missing' } }, LOOK)).toBeUndefined()
  })

  it('draws the picture when its asset is ready, with its description unless the merchant wrote one', async () => {
    const read = await elementReader(useAvatarElement)

    expect(read({ src: picture() }, LOOK)).toMatchObject({ src: 'media/webside/uploads/team/anna.jpg', alt: 'Anna' })
    expect(read({ src: picture(), alt: 'Anna, founder' }, LOOK)).toMatchObject({ alt: 'Anna, founder' })
  })

  it('falls back to the icon, the text or the description when the picture is gone', async () => {
    const read = await elementReader(useAvatarElement)
    const gone: ResolvedImage = { status: 'missing' }

    expect(read({ src: gone, icon: 'i-lucide-user' }, LOOK)).toStrictEqual({ icon: 'i-lucide-user', ...LOOK, ownLook: true, ownSize: true, mark: {} })
    expect(read({ src: gone, text: 'AP' }, LOOK)).toMatchObject({ text: 'AP' })
    expect(read({ src: gone, alt: 'Anna Papadopoulou' }, LOOK)).not.toHaveProperty('src')
  })

  it('takes each setting the merchant set over the look, and leaves the look to dress the rest', async () => {
    const read = await elementReader(useAvatarElement)

    expect(read({ text: 'AP', color: 'primary', size: 'xl' }, LOOK)).toMatchObject({ color: 'primary', size: 'xl', ownLook: false, ownSize: false })
    expect(read({ text: 'AP' }, LOOK)).toMatchObject({ ...LOOK, ownLook: true, ownSize: true })
  })

  it('marks the part on the editor\'s preview only', async () => {
    const part: AvatarElementProps = { nodeId: 'author', text: 'AP' }

    expect((await elementReader(useAvatarElement, true))(part, LOOK)?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'author' })
    expect((await elementReader(useAvatarElement))(part, LOOK)?.mark).toStrictEqual({})
  })
})
