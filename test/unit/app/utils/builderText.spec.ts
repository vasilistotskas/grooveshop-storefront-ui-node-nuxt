import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { BUILDER_TEXTAREA_MIN_LENGTH } from '~~/shared/constants/builderEditor'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderTextField, builderTextTaken, builderTextValue } from '~/utils/builderText'
import { builderTranslatedSettings } from '~/utils/builderTranslation'
import { realBlocks } from '~~/test/helpers/realBlocks'
import type { BlockDefinition, SettingsPointer } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'

const band = defineBlock({
  type: 'band',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['section'],
  schema: z.object({
    title: z.string().max(20).optional(),
    body: z.string().max(BUILDER_TEXTAREA_MIN_LENGTH).optional(),
    prompt: z.object({ text: z.string().optional() }).optional(),
    code: z.string().optional(),
    content: z.string().meta({ contentMediaType: 'text/html' }).optional(),
    lines: z.array(z.string()).optional(),
  }),
  translatable: ['/title', '/body', '/prompt/text', '/content', '/lines'],
})
const blocks = new Map<string, BlockDefinition>([[band.type, band]])

const page = (): BuilderWorkingCopy => ({
  draft: { sections: { band: { type: 'band@1', settings: { title: 'Προσφορές', prompt: { text: 'Δείτε τες' }, code: 'X' } }, old: { type: 'gone@1', settings: { title: 'Παλιό' } } }, order: ['band', 'old'] },
  i18n: { en: { band: { '/title': 'Offers' } } },
})

describe('which setting of a node may be typed over', () => {
  it.each([
    ['/title', { kind: 'text', path: 'title', maxLength: 20 }],
    ['/body', { kind: 'textarea', path: 'body', maxLength: BUILDER_TEXTAREA_MIN_LENGTH }],
    ['/prompt/text', { kind: 'text', path: 'prompt.text' }],
  ] as const)('takes the text %s, as the settings form has it', (pointer, field) => {
    expect(builderTextField(page(), 'band', pointer, 'el', blocks)).toMatchObject(field)
  })

  it.each<[string, string, SettingsPointer]>([
    ['a setting that is the same in every language', 'band', '/code'],
    ['rich text', 'band', '/content'],
    ['a list', 'band', '/lines'],
    ['a setting the block does not have', 'band', '/constructor'],
    ['a node that is gone', 'nobody', '/title'],
    ['a block this build does not define', 'old', '/title'],
  ])('takes no %s', (_case, node, pointer) => {
    expect(builderTextField(page(), node, pointer, 'el', blocks)).toBeUndefined()
  })
})

describe('how long it may be', () => {
  const real = new Map(realBlocks.map(block => [block.type, block]))
  const most = (type: string, settings: Record<string, unknown>, pointer: SettingsPointer, locale = 'el', i18n = {}) => {
    const copy: BuilderWorkingCopy = { draft: { sections: { node: { type: `${type}@${real.get(type)!.version}`, settings } }, order: ['node'] }, i18n }
    return builderTextField(copy, 'node', pointer, locale, real)?.maxLength
  }

  it.each([
    ['by itself', {}, 500],
    ['in a layout that takes less', { layout: 'ring' }, 500],
    ['in the one that takes more', { layout: 'split' }, 1500],
    ['whatever is stored', { layout: 'split', subheading: 'x'.repeat(900) }, 1500],
    // The rule is not read while another setting is wrong, and the text is no longer for it.
    ['beside a setting that is wrong', { layout: 'ring', align: 'up' }, 500],
  ])('follows the other settings of the node: a hero\'s subheading %s', (_case, settings, max) => {
    expect(most('hero_banner', settings, '/subheading')).toBe(max)
    expect(most('hero_banner', settings, '/subheading', 'en', { en: { node: { '/heading': 'Hello' } } })).toBe(max)
    expect(most('hero_banner', settings, '/heading')).toBe(200)
  })

  it('is what the schema takes, for every text of every block: that long passes, and one more does not', () => {
    const wrong = realBlocks.flatMap(block => block.translatable.flatMap((pointer) => {
      const max = most(block.type, {}, pointer)
      if (max === undefined) return []
      const refuses = (length: number) => block.schema.safeParse(builderTranslatedSettings({}, { [pointer]: 'x'.repeat(length) })).error?.issues
        .some(issue => issue.code === 'too_big' && `/${issue.path.join('/')}` === pointer) ?? false
      return !refuses(max) && refuses(max + 1) ? [] : [`${block.type} ${pointer}`]
    }))

    expect(wrong).toEqual([])
  })
})

describe('what is stored for it', () => {
  it('is the draft\'s text in the draft\'s language, and the translation alone in another', () => {
    expect(builderTextValue(page(), 'band', '/title', 'el')).toBe('Προσφορές')
    expect(builderTextValue(page(), 'band', '/title', 'en')).toBe('Offers')
    expect(builderTextValue(page(), 'band', '/prompt/text', 'el')).toBe('Δείτε τες')
  })

  it('is empty where nothing is, whatever the page draws in its place', () => {
    expect(builderTextValue(page(), 'band', '/prompt/text', 'en')).toBe('')
    expect(builderTextValue(page(), 'band', '/body', 'el')).toBe('')
  })
})

describe('what is taken back', () => {
  const line = { kind: 'text', path: 'title', pointer: '/title', required: false, maxLength: 5 } as const

  it.each([
    [line, '12345', true],
    [line, '123456', false],
    [line, '', true],
    [line, '1\n2', false],
    [{ ...line, kind: 'textarea' as const }, '1\n2', true],
    [{ ...line, maxLength: undefined }, 'x'.repeat(5000), true],
  ])('of %j, %j: %s', (field, value, taken) => {
    expect(builderTextTaken(field, value)).toBe(taken)
  })
})
