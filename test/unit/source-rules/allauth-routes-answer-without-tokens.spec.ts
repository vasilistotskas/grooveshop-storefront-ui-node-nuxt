import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REPO, withoutComments } from '../../helpers/sourceText'

/**
 * allauth answers its `app` client with the session and access tokens in
 * `meta`, and the storefront keeps them in the sealed session. A route that
 * passed an answer on as it came handed them to the browser. Every route
 * that asks allauth is therefore defined with `defineAllAuthHandler`, which
 * strips whatever the handler returns, and throws nothing of its own:
 * `handleAllAuthError` and `forwardAllAuthFlow` strip what they send.
 */
// An error the route throws itself (or passes on) is not stripped by the wrapper.
const THROWS_ON_ITS_OWN = /\b(?:throw|createError|handleError|sendError)\b/
const root = REPO.replaceAll('\\', '/')

// Asks allauth for the store's public sign-in providers and hands none of
// its answer on.
const NOT_A_ROUTE = 'server/utils/socialProvider.ts'

const server = resolve(REPO, 'server')

// Every file under `server/`, so a helper or a handler that asks allauth is
// seen as well as a route.
const routes = (readdirSync(server, { recursive: true }) as string[])
  .filter(entry => entry.endsWith('.ts'))
  .map(entry => resolve(server, entry))
  .map(file => ({
    file: file.replaceAll('\\', '/').slice(root.length + 1),
    source: withoutComments(readFileSync(file, 'utf-8')),
  }))
  .filter(({ file, source }) => file !== NOT_A_ROUTE && (file.startsWith('server/api/_allauth/') || source.includes('_allauth/')))

const offenders = (breaks: (source: string) => boolean) =>
  routes.filter(({ source }) => breaks(source)).map(({ file }) => file)

describe('the routes that ask allauth', () => {
  it('are found (the rule has not gone blind)', () => {
    expect(routes.length).toBeGreaterThan(50)
    expect(readFileSync(resolve(REPO, NOT_A_ROUTE), 'utf-8')).toContain('_allauth/')
  })

  it('are defined with defineAllAuthHandler', () => {
    expect(offenders(source => !source.includes('export default defineAllAuthHandler('))).toEqual([])
  })

  it('answer a failure only through the allauth error helpers', () => {
    expect(offenders(source => THROWS_ON_ITS_OWN.test(source))).toEqual([])
  })

  it.each([
    'catch (error) { throw error }',
    'throw createError({ status: 401, data: error.data })',
    'return handleError(event, error)',
  ])('counts %j as a failure answered another way', (source) => {
    expect(THROWS_ON_ITS_OWN.test(source)).toBe(true)
  })

  it('lets the allauth helpers through', () => {
    expect(THROWS_ON_ITS_OWN.test('await handleAllAuthError(event, error)\nreturn await forwardAllAuthFlow(event, error)')).toBe(false)
  })
})
