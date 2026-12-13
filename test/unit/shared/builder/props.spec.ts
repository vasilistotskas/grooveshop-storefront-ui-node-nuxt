import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { sectionProps } from '~~/shared/builder/props'
import type { BuilderNode } from '~~/shared/types/builder'
import { promoBanner, promoItem } from '~~/test/fixtures/builder/blocks'

const registry = new Map([promoBanner, promoItem].map(block => [block.type, block]))
const item = (label: string, extra: Partial<BuilderNode> = {}): BuilderNode => ({ type: 'promo_item@1', settings: { label }, ...extra })
const banner = (extra: Partial<BuilderNode> = {}): BuilderNode => ({ type: 'promo_banner@2', settings: { title: 'Sale' }, ...extra })

describe('sectionProps', () => {
  it('is the settings of a node with no children', () => {
    expect(sectionProps(banner(), 'node', registry)).toEqual({ title: 'Sale' })
  })

  it('puts the children under the list prop the block names, in order', () => {
    const node = banner({ blocks: { a: item('A'), b: item('B') }, blockOrder: ['b', 'a'] })

    expect(sectionProps(node, 'node', registry)).toEqual({ title: 'Sale', items: [{ label: 'B', nodeId: 'b' }, { label: 'A', nodeId: 'a' }] })
  })

  it('leaves out a disabled child, and a child whose type feeds no list', () => {
    const node = banner({
      blocks: { a: item('A', { disabled: true }), b: item('B'), c: { type: 'unlisted@1', settings: {} } },
      blockOrder: ['a', 'b', 'c'],
    })

    expect(sectionProps(node, 'node', registry)).toEqual({ title: 'Sale', items: [{ label: 'B', nodeId: 'b' }] })
  })

  it('has no list prop at all for a block with no children', () => {
    expect(sectionProps(banner({ blocks: {}, blockOrder: [] }), 'node', registry)).not.toHaveProperty('items')
  })

  it('reads the children of children, each by its own block\'s list', () => {
    const row = defineBlock({ type: 'row', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ text: z.string() }) })
    const card = defineBlock({ type: 'card', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({}), children: { allowed: ['row'] }, childList: { row: 'rows' } })
    const list = defineBlock({ type: 'list', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({}), children: { allowed: ['card'] }, childList: { card: 'cards' } })
    const node: BuilderNode = {
      type: 'list@1',
      settings: {},
      blocks: { c: { type: 'card@1', settings: {}, blocks: { r: { type: 'row@1', settings: { text: 'x' } } }, blockOrder: ['r'] } },
      blockOrder: ['c'],
    }

    expect(sectionProps(node, 'node', new Map([row, card, list].map(block => [block.type, block])))).toEqual({ cards: [{ rows: [{ text: 'x', nodeId: 'r' }], nodeId: 'c' }] })
  })

  it('gives every list child its own nodeId, at every depth, and the section none', () => {
    const node = banner({ blocks: { a: item('A') }, blockOrder: ['a'] })

    expect(sectionProps(node, 'node', registry)).not.toHaveProperty('nodeId')
    expect(sectionProps(node, 'node', registry).items).toEqual([{ label: 'A', nodeId: 'a' }])
  })

  it('gives every static part its own nodeId at both section and child depth, and leaves a hidden part out', () => {
    const button = defineBlock({ type: 'button', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ label: z.string().optional() }) })
    const slide = defineBlock({
      type: 'slide',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['block'],
      schema: z.object({ heading: z.string().optional() }),
      static: { primaryButton: 'button', secondaryButton: 'button' },
    })
    const carousel = defineBlock({
      type: 'carousel',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['section'],
      schema: z.object({}),
      children: { allowed: ['slide'] },
      childList: { slide: 'slides' },
      static: { seeAllButton: 'button' },
    })
    const node: BuilderNode = {
      type: 'carousel@1',
      settings: {},
      blocks: {
        'c-seeAllButton': { type: 'button@1', settings: { label: 'All' } },
        'sl1': {
          type: 'slide@1',
          settings: { heading: 'First' },
          blocks: {
            'sl1-primaryButton': { type: 'button@1', settings: { label: 'Shop' } },
            'sl1-secondaryButton': { type: 'button@1', settings: { label: 'Hidden' }, disabled: true },
          },
          blockOrder: ['sl1-primaryButton', 'sl1-secondaryButton'],
        },
      },
      blockOrder: ['c-seeAllButton', 'sl1'],
    }

    expect(sectionProps(node, 'c', new Map([button, slide, carousel].map(block => [block.type, block])))).toEqual({
      seeAllButton: { label: 'All', nodeId: 'c-seeAllButton' },
      slides: [{ heading: 'First', primaryButton: { label: 'Shop', nodeId: 'sl1-primaryButton' }, nodeId: 'sl1' }],
    })
  })

  describe('a block with an itemList', () => {
    const badge = defineBlock({ type: 'badge', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ label: z.string().optional(), type: z.string().optional() }) })
    const separator = defineBlock({ type: 'separator', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({ type: z.string().optional() }) })
    const group = defineBlock({ type: 'group', purpose: 'A block for a test.', version: 1, kinds: ['block'], schema: z.object({}), children: { allowed: ['badge', 'separator'] }, itemList: 'elements' })
    const hero = defineBlock({ type: 'hero', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({}), static: { extras: 'group' } })
    const registry = new Map([badge, separator, group, hero].map(block => [block.type, block]))
    const node = (extras: BuilderNode): BuilderNode => ({ type: 'hero@1', settings: {}, blocks: { 'h-extras': extras }, blockOrder: ['h-extras'] })

    it('hands every child as one ordered list of its type and its part, with its own nodeId, apart from the part\'s settings', () => {
      const extras: BuilderNode = {
        type: 'group@1',
        settings: {},
        blocks: { a: { type: 'badge@1', settings: { label: 'New', type: 'x' } }, b: { type: 'separator@1', settings: { type: 'dashed' } }, c: { type: 'badge@1', settings: { label: 'Sale' } } },
        blockOrder: ['c', 'a', 'b'],
      }

      expect(sectionProps(node(extras), 'h', registry)).toEqual({
        extras: {
          nodeId: 'h-extras',
          elements: [
            { type: 'badge', part: { label: 'Sale', nodeId: 'c' } },
            { type: 'badge', part: { label: 'New', type: 'x', nodeId: 'a' } },
            { type: 'separator', part: { type: 'dashed', nodeId: 'b' } },
          ],
        },
      })
    })

    it('leaves out a hidden child, has no list while it holds none, and no part while it is hidden', () => {
      const hidden: BuilderNode = { type: 'group@1', settings: {}, blocks: { a: { type: 'badge@1', settings: {}, disabled: true } }, blockOrder: ['a'] }

      expect(sectionProps(node(hidden), 'h', registry)).toEqual({ extras: { nodeId: 'h-extras' } })
      expect(sectionProps(node({ ...hidden, disabled: true }), 'h', registry)).toEqual({})
    })
  })
})
