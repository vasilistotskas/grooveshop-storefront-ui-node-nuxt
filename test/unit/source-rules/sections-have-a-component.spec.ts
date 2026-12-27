import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP } from '../../helpers/sourceText'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Every section is one every store can draw: the component registry
 * (`app/utils/componentRegistry.ts`) has it by its type, beside whatever variant
 * a design has of it (`<type>@<design>`). The catalogue offers every section to
 * every store, so one with a variant alone would be accepted by Django and drawn
 * as nothing in the other designs. The menus (`groups`) are the chrome's to draw.
 */
const registry = readFileSync(resolve(APP, 'utils/componentRegistry.ts'), 'utf-8')
const drawn = new Set([...registry.matchAll(/^\s*'?([a-z_]+)'?:/gm)].map(([, type]) => type))
const sections = realBlocks.filter(block => block.kinds.includes('section') && !block.groups)

describe('every section', () => {
  // A canary: reading nothing would pass the case below.
  it('is read, and so is the registry', () => {
    expect(sections.length).toBeGreaterThanOrEqual(35)
    expect(drawn.size).toBeGreaterThanOrEqual(35)
  })

  it('has a component for every design', () => {
    expect(sections.map(({ type }) => type).filter(type => !drawn.has(type))).toEqual([])
  })
})
