import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import newsletterSignup from '~/blocks/newsletter_signup.block'
import { builderSettingsFields } from '~/utils/builderSettingsFields'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import type { BlockRefKind } from '~~/shared/types/builder'

/**
 * The newsletter band's `topic`: the newsletter it signs visitors up to, a
 * record reference of the kind `topic` that Django checks at publish (gone,
 * inactive or no newsletter is refused). Optional, so a stored band without
 * it is the band it always was, the store's default newsletter, and the
 * block keeps its version.
 */
const settings = (topic: unknown) => ({ heading: 'Μείνε ενημερωμένος', topic })

describe('newsletter_signup, its newsletter', () => {
  it('names a newsletter by its numeric id', () => {
    expect(newsletterSignup.schema.safeParse(settings(7)).success).toBe(true)
  })

  it('is optional, so a band stored before it is valid as it is, at the same version', () => {
    expect(newsletterSignup.schema.safeParse({ heading: 'Μείνε ενημερωμένος' }).success).toBe(true)
    expect(newsletterSignup.version).toBe(3)
  })

  it.each([['a slug', 'weekly'], ['a number in a string', '7'], ['zero', 0], ['a fraction', 1.5], ['a link to it', { ref: { kind: 'topic', id: 7 } }]])('refuses %s', (_name, topic) => {
    expect(newsletterSignup.schema.safeParse(settings(topic)).success).toBe(false)
  })

  it('is a reference of the kind topic, which Django checks, and no data the page reads', () => {
    expect(newsletterSignup.refs).toEqual({ '/topic': 'topic' })
    expect(newsletterSignup.data).not.toHaveProperty('/topic')
  })

  it('is offered in the editor as a record of the kind topic', () => {
    expect(builderSettingsFields(newsletterSignup).find(field => field.path === 'topic')).toEqual({
      kind: 'record',
      path: 'topic',
      pointer: '/topic',
      required: false,
      refKind: 'topic',
    })
  })
})

describe('a topic reference', () => {
  const declare = (kind: string) => defineBlock({
    type: 'signup_test',
    purpose: 'A block for a test.',
    version: 1,
    kinds: ['section'],
    schema: z.object({ topic: builderField.id().optional() }),
    refs: { '/topic': kind as BlockRefKind },
  })

  it('is a kind a block may declare', () => {
    expect(declare('topic').refs).toEqual({ '/topic': 'topic' })
  })

  it('stands beside kinds no block may declare', () => {
    expect(() => declare('newsletter')).toThrow(/a ref must be one of .*topic/)
  })

  it('is never a link target', () => {
    expect(builderField.link().safeParse({ ref: { kind: 'topic', id: 7 } }).success).toBe(false)
    expect(builderField.link().safeParse({ ref: { kind: 'product', id: 7 } }).success).toBe(true)
  })
})
