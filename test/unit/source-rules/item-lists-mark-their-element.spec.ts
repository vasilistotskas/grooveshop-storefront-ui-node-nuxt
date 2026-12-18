import { describe, expect, it, beforeAll } from 'vitest'
import { appLabel, callsIn, COMPONENTS, sfcTemplate, vueFiles, walkElements } from '../../helpers/sourceText'

/**
 * A component that tracks a product list marks the element GA4 watches.
 *
 * `useItemListTracking` reads the element through
 * `useTemplateRef('listElement')`: a list whose template lost its
 * `ref="listElement"` sends no `view_item_list`, and nothing else
 * fails. Read off the parsed templates, so a comment cannot trip it.
 */
let lists: Array<{ file: string, marked: boolean }>

beforeAll(() => {
  lists = vueFiles(COMPONENTS)
    .filter(file => callsIn(file, /^useItemListTracking$/).length)
    .map((file) => {
      let marked = false
      walkElements(sfcTemplate(file), (node) => {
        if (node.props.some(prop => prop.type === 6 && prop.name === 'ref' && prop.value?.content === 'listElement')) marked = true
      })
      return { file: appLabel(file), marked }
    })
})

describe('tracked product lists', () => {
  it('reads every list that tracks', () => {
    // A guard on the guard: a moved folder must not empty the scan.
    expect(lists.length).toBeGreaterThan(11)
  })

  it('mark the element GA4 watches', () => {
    expect(lists.filter(list => !list.marked).map(list => list.file)).toEqual([])
  })
})
