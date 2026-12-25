import { describe, expect, it } from 'vitest'
import { classify, elementsOf } from '~~/scripts/builder/nuxt-ui/generate'
import { readNuxtUi } from '~~/scripts/builder/nuxt-ui/read'
import committed from '~~/shared/builder/nuxt-ui/elements.json'
import { nuxtUiBlocks, PLACEABLE } from '~~/shared/builder/nuxt-ui/blocks'

const facts = readNuxtUi(process.cwd())

describe('the generated Nuxt UI elements', () => {
  it('are what the installed Nuxt UI gives, every component and property decided', () => {
    expect(committed.version).toBe(facts.version)
    expect(committed.elements).toEqual(JSON.parse(JSON.stringify(elementsOf(classify(facts)))))
  })

  it('stop on a property no decision covers', () => {
    const [accordion] = facts.components
    const changed = { ...facts, components: [{ ...accordion!, props: { ...accordion!.props, brandNew: { shape: 'object' as const, required: false, source: 'nuxt-ui' as const, type: 'BrandNew' } } }] }
    expect(() => classify(changed)).toThrow('Accordion.brandNew: BrandNew')
  })

  it('stop on a component no decision covers', () => {
    expect(() => classify({ ...facts, components: [{ ...facts.components[0]!, name: 'BrandNew' }] })).toThrow('component BrandNew')
  })

  it('are blocks, one of each type, whose children all exist', () => {
    const types = nuxtUiBlocks.map(({ type }) => type)
    expect(new Set(types).size).toBe(types.length)
    const known = new Set([...types, 'alert', 'avatar', 'badge', 'button', 'image', 'separator'])
    expect(nuxtUiBlocks.flatMap(({ children, static: parts }) => [...children.allowed, ...Object.values(parts)]).filter(type => !known.has(type))).toEqual([])
    expect(PLACEABLE.every(type => known.has(type))).toBe(true)
  })
})
