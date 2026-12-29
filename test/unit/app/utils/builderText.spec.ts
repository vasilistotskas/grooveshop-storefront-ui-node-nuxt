import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { BUILDER_TEXTAREA_MIN_LENGTH } from '~~/shared/constants/builderEditor'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderTextField, builderTextTaken, builderTextValue } from '~/utils/builderText'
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
    expect(builderTextField(page(), 'band', pointer, blocks)).toMatchObject(field)
  })

  it.each<[string, string, SettingsPointer]>([
    ['a setting that is the same in every language', 'band', '/code'],
    ['rich text', 'band', '/content'],
    ['a list', 'band', '/lines'],
    ['a setting the block does not have', 'band', '/constructor'],
    ['a node that is gone', 'nobody', '/title'],
    ['a block this build does not define', 'old', '/title'],
  ])('takes no %s', (_case, node, pointer) => {
    expect(builderTextField(page(), node, pointer, blocks)).toBeUndefined()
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
