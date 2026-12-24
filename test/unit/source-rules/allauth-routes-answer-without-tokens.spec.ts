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

const files = ['server/api', 'server/routes'].flatMap((dir) => {
  const from = resolve(REPO, dir)
  return (readdirSync(from, { recursive: true }) as string[])
    .filter(entry => entry.endsWith('.ts'))
    .map(entry => resolve(from, entry))
})

const routes = files
  .map(file => ({
    file: file.replaceAll('\\', '/').slice(root.length + 1),
    source: withoutComments(readFileSync(file, 'utf-8')),
  }))
  .filter(({ file, source }) => file.startsWith('server/api/_allauth/') || source.includes('_allauth/app'))

const offenders = (breaks: (source: string) => boolean) =>
  routes.filter(({ source }) => breaks(source)).map(({ file }) => file)

describe('the routes that ask allauth', () => {
  it('are found (the rule has not gone blind)', () => {
    expect(routes.length).toBeGreaterThan(50)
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
