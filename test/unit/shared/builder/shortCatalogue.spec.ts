import { describe, expect, it } from 'vitest'
import { buildDesignCatalogue, servedCatalogue } from '~~/server/utils/builderCatalogue'
import { shortCatalogue } from '~~/shared/builder/shortCatalogue'
import type { BlockCatalogue } from '~~/shared/types/builder'
import { fullCatalogue } from '~~/test/helpers/fullCatalogue'
import { realBlocks } from '~~/test/helpers/realBlocks'

const COLOURS = { type: 'string', enum: ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral', 'the colour of the band', 'the colour of the page'] }
const PICTURE = { type: 'object', properties: { colour: COLOURS, alt: { type: 'string', maxLength: 200 } }, additionalProperties: false }

/** The catalogue of blocks that each have these settings and children. */
const catalogueOf = (blocks: Record<string, { properties?: Record<string, unknown>, allowed?: string[] }>) => ({
  hash: 'h',
  blocks: Object.entries(blocks).map(([type, { properties = {}, allowed = [] }]) => ({ type, schema: { type: 'object', properties, additionalProperties: false }, children: { allowed } })),
}) as unknown as BlockCatalogue

describe('the short form of the catalogue', () => {
  it.each(['default', 'webside', undefined])('says of every real block what the long one does (design %s)', (design) => {
    const long = buildDesignCatalogue(realBlocks, design)
    const served = JSON.parse(JSON.stringify(servedCatalogue(realBlocks, design)))

    expect(fullCatalogue(served)).toEqual(JSON.parse(JSON.stringify(long)))
    expect(served.hash).toBe(long.hash)
    expect(JSON.stringify(served).length).toBeLessThan(JSON.stringify(long).length * 0.85)
  })

  it('writes a shape three settings share once, wherever a schema stands', () => {
    const short = shortCatalogue(catalogueOf({
      a: { properties: { colour: COLOURS } },
      b: { properties: { colours: { type: 'array', items: COLOURS } } },
      c: { properties: { either: { anyOf: [COLOURS, { type: 'null' }] }, parts: { type: 'object', additionalProperties: COLOURS } } },
    }), {})
    const [name] = Object.keys(short.$defs)
    const ref = { $ref: `#/$defs/${name}` }

    expect(short.$defs).toEqual({ [name!]: COLOURS })
    expect(name).toMatch(/^s[0-9a-f]{8}$/)
    expect(short.blocks.map(({ schema }) => schema.properties)).toEqual([
      { colour: ref },
      { colours: { type: 'array', items: ref } },
      { either: { anyOf: [ref, { type: 'null' }] }, parts: { type: 'object', additionalProperties: ref } },
    ])
  })

  it('leaves what is written twice, or is short, where it stands', () => {
    const catalogue = catalogueOf({ a: { properties: { colour: COLOURS, on: { type: 'boolean' } } }, b: { properties: { colour: COLOURS, on: { type: 'boolean' } } }, c: { properties: { on: { type: 'boolean' } } } })

    expect(shortCatalogue(catalogue, {})).toEqual({ ...catalogue, $defs: {}, childGroups: {} })
  })

  it('writes the outer of two shapes, so a shape never names another', () => {
    const { $defs, blocks } = shortCatalogue(catalogueOf({ a: { properties: { picture: PICTURE } }, b: { properties: { picture: PICTURE } }, c: { properties: { picture: PICTURE, colour: COLOURS } } }), {})

    expect(Object.values($defs)).toEqual([PICTURE])
    expect(blocks[2]!.schema.properties).toMatchObject({ colour: COLOURS })
  })

  it('takes a setting called as a keyword for the setting it is', () => {
    const properties = { items: COLOURS, properties: COLOURS, anyOf: COLOURS }
    const catalogue = catalogueOf({ a: { properties } })
    const short = shortCatalogue(catalogue, {})

    expect(Object.values(short.$defs)).toEqual([COLOURS])
    expect(fullCatalogue(short).blocks).toEqual(catalogue.blocks)
  })

  it('names a group where a block takes all of it, beside its other types, and lists it once', () => {
    const catalogue = catalogueOf({ a: { allowed: ['tab', 'card', 'badge'] }, b: { allowed: ['badge', 'card'] }, c: { allowed: ['badge'] }, d: {} })
    const short = shortCatalogue(catalogue, { element: ['card', 'badge'], unused: ['nothing'] })

    expect(short.blocks.map(({ children }) => children.allowed)).toEqual([['@element', 'tab'], ['@element'], ['badge'], []])
    expect(short.childGroups).toEqual({ element: ['badge', 'card'] })
  })

  it('refuses a group without members: every block would take all of it', () => {
    expect(() => shortCatalogue(catalogueOf({ a: {} }), { none: [], some: ['a'] })).toThrow('A group of block types holds none: none')
  })

  it('names the elements of the real blocks once', () => {
    const { childGroups, blocks } = servedCatalogue(realBlocks, 'default')
    expect(Object.keys(childGroups)).toEqual(['element'])
    expect(blocks.find(({ type }) => type === 'card')!.children.allowed).toEqual(['@element'])
  })

  it('leaves the catalogue it is given as it was', () => {
    const catalogue = catalogueOf({ a: { properties: { colour: COLOURS }, allowed: ['a'] }, b: { properties: { colour: COLOURS } }, c: { properties: { colour: COLOURS } } })
    const before = structuredClone(catalogue)
    shortCatalogue(catalogue, { all: ['a'] })

    expect(catalogue).toEqual(before)
  })
})
