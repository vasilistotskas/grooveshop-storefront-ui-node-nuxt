import { describe, expect, it } from 'vitest'
import { APP, appLabel, sfcTemplate, vueFiles, walkElements } from '../../helpers/sourceText'

/**
 * A script the visitor's connection dropped is no failure of what an error
 * boundary is about: the checkout called a lost lockers' window a payment error
 * (#969). So whatever stands in a `NuxtErrorBoundary` stands in a component that
 * stops that one error first (`useChunkFailureBoundary`).
 */
const STOPS_IT = new Set(['ChunkFailureBoundary', 'PageSectionBody'])

const boundaries = vueFiles(APP).flatMap((file) => {
  const found: { label: string, bare: string[] }[] = []
  walkElements(sfcTemplate(file), (node) => {
    if (node.tag !== 'NuxtErrorBoundary') return
    const content = node.children.filter(child => child.type === 1 && !(child.tag === 'template' && child.props.some(prop => prop.type === 7 && prop.name === 'slot' && prop.arg?.type === 4 && prop.arg.content === 'error')))
    found.push({ label: `${appLabel(file)}:${node.loc.start.line}`, bare: content.flatMap(child => child.type === 1 && !STOPS_IT.has(child.tag) ? [child.tag] : []) })
  })
  return found
})

describe('error boundaries', () => {
  it('are read', () => {
    expect(boundaries.length).toBeGreaterThan(2)
  })

  it('never hear of a script that was lost', () => {
    expect(boundaries.filter(({ bare }) => bare.length > 0)).toEqual([])
  })
})
