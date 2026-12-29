import { describe, expect, it } from 'vitest'
import { BUILDER_CANVAS_CHANNEL } from '~~/shared/constants/builderEditor'
import { ZodBuilderCanvasCommand, ZodBuilderCanvasEvent } from '~~/shared/schemas/builderCanvas'

/**
 * Typing over a text on the canvas, as the two windows say it: a message that
 * does not name one text of one node, whole, is no message.
 */
const channel = BUILDER_CANVAS_CHANNEL
const text = { node: 'hero', pointer: '/heading' }

describe('what the canvas tells the editor of a text typed over', () => {
  it.each([
    ...(['begin', 'full', 'room', 'end', 'cancel', 'panel'] as const).map(state => ({ channel, type: 'editing', ...text, state })),
    { channel, type: 'edit', ...text, value: 'Γεια' },
    { channel, type: 'edit', node: 'hero', pointer: '/prompt/title', value: '' },
    { channel, type: 'history', step: 'undo' },
    { channel, type: 'history', step: 'redo' },
  ])('takes %j', (event) => {
    expect(ZodBuilderCanvasEvent.parse(event)).toEqual(event)
  })

  it.each([
    ['of another channel', { channel: 'other', type: 'edit', ...text, value: 'x' }],
    ['of no node', { channel, type: 'edit', pointer: '/heading', value: 'x' }],
    ['of a node with no node\'s id', { channel, type: 'edit', node: '../x', pointer: '/heading', value: 'x' }],
    ['of no pointer', { channel, type: 'edit', node: 'hero', value: 'x' }],
    ['of a path that is no pointer', { channel, type: 'edit', node: 'hero', pointer: 'heading', value: 'x' }],
    ['whose value is no text', { channel, type: 'edit', ...text, value: { html: '<b>x</b>' } }],
    ['in a state nobody knows', { channel, type: 'editing', ...text, state: 'began' }],
    ['of a step nobody knows', { channel, type: 'history', step: 'reset' }],
  ])('refuses one %s', (_case, event) => {
    expect(ZodBuilderCanvasEvent.safeParse(event).success).toBe(false)
  })
})

describe('the text the editor gives to be typed over', () => {
  const given = { ...text, value: 'Γεια', maxLength: 200, multiline: false, name: 'Επικεφαλίδα' }

  it.each([given, { ...given, value: '', maxLength: null, multiline: true }, null])('takes %j', (text) => {
    expect(ZodBuilderCanvasCommand.parse({ channel, type: 'text', text })).toEqual({ channel, type: 'text', text })
  })

  it.each([
    ['without its limit', { ...given, maxLength: undefined }],
    ['with a limit of nothing', { ...given, maxLength: 0 }],
    ['without its name', { ...given, name: undefined }],
  ])('refuses one %s', (_case, text) => {
    expect(ZodBuilderCanvasCommand.safeParse({ channel, type: 'text', text }).success).toBe(false)
  })
})
