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
    expect(offenders(source => /\b(?:createError|handleError|sendError)\b/.test(source))).toEqual([])
  })
})
