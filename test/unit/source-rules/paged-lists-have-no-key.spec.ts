import { describe, expect, it } from 'vitest'
import { APP, appLabel, callsIn, composableFiles, parseExpression, propertyOf, vueFiles, walkAst } from '../../helpers/sourceText'
import type { AstNode } from '../../helpers/sourceText'

/**
 * A request for one page of a list names no `key`. Nuxt's own is made of the
 * address and the query, so an answer belongs to the page it was asked for.
 * Under one key for every page, a page asked for while another was on its way
 * waited for that answer and showed it, or was never asked for (#857).
 */
const PAGE = /^(?:page|offset)$/

const KEYED: Record<string, string> = {
  'components/Builder/MediaPicker.vue': 'staff only: two pickers of one page need a key each, and show their skeleton while a page loads',
}

/** Whether the `query` option names a page: in the object, in a `computed` around it, or in the variable it is. */
function asksForAPage(query: AstNode | undefined, program: AstNode | undefined): boolean {
  if (!query) return false
  let found = false
  if (query.type === 'Identifier') {
    if (program) walkAst(program, (node) => {
      if (node.type === 'VariableDeclarator' && node.id.name === query.name) found ||= asksForAPage(node.init, undefined)
    })
    return found
  }
  walkAst(query, (node) => {
    found ||= node.type === 'ObjectProperty' && PAGE.test(node.key.name ?? node.key.value ?? '')
  })
  return found
}

const paged = [...composableFiles(), ...vueFiles(APP)].flatMap(file =>
  callsIn(file, /^use(?:Lazy)?Api$/)
    .map(({ call, parents }) => ({ file: appLabel(file), options: (call.arguments as AstNode[])[1], program: parents[0] }))
    .filter(({ options, program }) => asksForAPage(propertyOf(options, 'query'), program)))

describe('a paged list', () => {
  it.each([
    'composables/useProductListingSearch.ts',
    'composables/useBlogListing.ts',
    'composables/useMyOrdersPage.ts',
    'composables/useAccountNotifications.ts',
    'composables/useAccountAddresses.ts',
    'components/Storefront/Account/Reviews.vue',
  ])('is seen by this rule: %s', (file) => {
    expect(paged.map(list => list.file)).toContain(file)
  })

  it.each([
    ['{ page, pageSize: 10 }', true],
    ['{ \'page\': page }', true],
    ['{ "offset": offset }', true],
    ['computed(() => ({ page: page.value }))', true],
    ['{ pageSize: 10, \'ordering\': ordering }', false],
  ])('is told by its query: %s', (query, isPaged) => {
    expect(asksForAPage(parseExpression(query), undefined)).toBe(isPaged)
  })

  it('gives its request no key of its own', () => {
    expect(paged.filter(({ options }) => propertyOf(options, 'key')).map(({ file }) => file)).toEqual(Object.keys(KEYED))
  })
})
