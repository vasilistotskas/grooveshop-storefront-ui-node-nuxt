import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import { realBlocks } from '~~/test/helpers/realBlocks'
import { buildEditorBlocks, builderEditorBlocks } from '~/utils/builderEditorBlocks'

const part = defineBlock({
  type: 'picture',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    src: builderField.requiredText(200),
    caption: builderField.text(200).optional(),
    link: builderField.link().optional(),
  }),
})

const host = (partSettings: Record<string, readonly string[]>) => defineBlock({
  type: 'hero',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['section'],
  schema: z.object({}),
  static: { image: 'picture' },
  editor: { partSettings },
})

describe('buildEditorBlocks', () => {
  it('accepts partSettings that name settings of the slot\'s element and keep every required one', () => {
    const blocks = buildEditorBlocks([part, host({ image: ['src', 'caption'] })])

    expect(blocks.get('hero')?.editor.partSettings).toEqual({ image: ['src', 'caption'] })
  })

  it('refuses a setting the slot\'s element does not have', () => {
    expect(() => buildEditorBlocks([part, host({ image: ['src', 'missing'] })]))
      .toThrow(/hero: editor.partSettings.image names missing, which picture does not have/)
  })

  it('refuses a list that leaves out a required setting of the slot\'s element', () => {
    expect(() => buildEditorBlocks([part, host({ image: ['caption'] })]))
      .toThrow(/hero: editor.partSettings.image leaves out the required src of picture/)
  })

  it('refuses a slot whose element block is not in the registry', () => {
    expect(() => buildEditorBlocks([host({ image: ['src'] })]))
      .toThrow(/hero: editor.partSettings.image names "picture", which is not a defined block/)
  })

  it('refuses a slot whose element has static parts of its own: a part inside a part is not handled', () => {
    const inner = defineBlock({ type: 'inner', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({}) })
    const nested = defineBlock({ type: 'picture', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({}), static: { badge: 'inner' } })

    expect(() => buildEditorBlocks([inner, nested, host({})]))
      .toThrow(/hero: the static slot image holds picture, which has static parts of its own/)
  })

  it('accepts every real block of this build', () => {
    const built = buildEditorBlocks(realBlocks)

    expect(built.size).toBe(realBlocks.length)
    expect(builderEditorBlocks.size).toBe(realBlocks.length)
  })
})
