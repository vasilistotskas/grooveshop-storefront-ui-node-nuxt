import { describe, expect, it } from 'vitest'
import type { ZodType } from 'zod'
import { BUILDER_ELEMENTS } from '~~/scripts/builder/elements'
import { readNuxtUiProps } from '~~/scripts/builder/nuxtUiProps'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Each element block keeps the props of its Nuxt UI component it maps
 * (`scripts/builder/elements.ts`): a Nuxt UI upgrade or a theme change that
 * renames a prop, drops one or changes the values a theme prop takes fails
 * here, so the element gets a reviewed version and upgrade step instead of
 * stored pages that no longer render as saved.
 */
const props = readNuxtUiProps(process.cwd(), Object.values(BUILDER_ELEMENTS).map(({ component }) => component))
const byType = new Map(realBlocks.map(definition => [definition.type, definition]))

/** The schema of a setting without its `.optional()`. */
const unwrapped = (schema: ZodType): ZodType => (schema.def.type === 'optional' ? (schema.def as unknown as { innerType: ZodType }).innerType : schema)

describe.each(Object.entries(BUILDER_ELEMENTS))('the %s element', (type, element) => {
  const definition = byType.get(type)!
  const componentProps = props.get(element.component)!

  it('is a block, with exactly the settings it maps and those it names as the platform\'s own', () => {
    expect(definition.kinds).toEqual(['block'])
    const own = element.own ?? []
    expect(Object.keys(definition.schema.shape).filter(name => !own.includes(name))).toEqual(Object.keys(element.props))
    expect(own.filter(name => !(name in definition.schema.shape) || componentProps.has(name))).toEqual([])
  })

  const mapped = (kind: string) => Object.entries(element.props).filter(([, prop]) => prop.kind === kind).map(([name]) => name)

  it.each(Object.keys(element.props))('maps %s to a prop the component still takes', (name) => {
    expect(componentProps.get(name), `${element.component}Props.${name}`).toBeDefined()
  })

  // As a set: the block lists the values in the order a merchant reads them, the type in its own.
  it.each(mapped('choice'))('offers for %s exactly the values the component\'s type lists', (name) => {
    const setting = unwrapped(definition.schema.shape[name] as ZodType)
    const offered = setting.def.type === 'enum' ? (setting as unknown as { options: string[] }).options : []
    const listed = componentProps.get(name)?.values ?? []
    // A choice is an enum of the values the type lists: a mapping to a prop that lists none (a boolean, a text) is no choice.
    expect(listed).not.toEqual([])
    expect(offered.toSorted()).toEqual(listed.toSorted())
  })

  it.each(mapped('media'))('keeps %s a picture of the media library the component takes as an address', (name) => {
    expect([componentProps.get(name)?.acceptsString, definition.data[`/${name}`]]).toEqual([true, { field: 'ref', kind: 'media', onMissing: 'empty' }])
  })

  it.each(mapped('text'))('keeps %s a text the component takes, written per language', (name) => {
    expect([componentProps.get(name)?.acceptsString, definition.translatable.includes(`/${name}`)]).toEqual([true, true])
  })

  it.each(mapped('link'))('keeps %s a link the component takes as an address', (name) => {
    expect([componentProps.get(name)?.acceptsString, definition.linkRefs.includes(`/${name}`)]).toEqual([true, true])
  })

  it.each(mapped('boolean'))('keeps %s a yes or no', (name) => {
    expect(componentProps.get(name)?.isBoolean).toBe(true)
  })
})
