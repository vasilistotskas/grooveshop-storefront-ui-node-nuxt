import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REPO, readSource, withoutComments } from '../../helpers/sourceText'

/**
 * Whether who asks is a guest or signed in is said in one place:
 * `getAllAuthAccessToken`, or `requireAllAuthAccessToken` where a guest may not
 * ask. A route that reads the session's token itself takes a sign-in that lost
 * it for a guest, and Django answers with a guest's empty cart.
 *
 * What it cannot see is a route that names nobody to Django at all: the public
 * ones do not, and rightly so.
 */
const READS_THE_TOKEN = /secure\??\.accessToken|\bgetAllAuthHeaders\(/
const TAKES_THE_RULE = /\b(?:getAllAuthAccessToken|getCartHeaders|getCartIdentityHeaders|claimCart)\(/

const TESTED_IN = 'test/unit/server/api/guest-or-signed-in.spec.ts'

const files = (readdirSync(resolve(REPO, 'server'), { recursive: true }) as string[])
  .map(entry => `server/${entry.replaceAll('\\', '/')}`)
  // allauth's own routes carry the session's tokens whoever asks.
  .filter(file => file.endsWith('.ts') && !file.startsWith('server/api/_allauth/'))
const matching = (pattern: RegExp) =>
  files.filter(file => pattern.test(withoutComments(readSource(resolve(REPO, file))))).sort()

describe('a guest or a signed-in shopper', () => {
  it('is told apart by nobody who reads the token themselves', () => {
    expect(matching(READS_THE_TOKEN)).toEqual([
      // An answer to a form is never lost: it goes as a guest's.
      'server/api/forms/answers.post.ts',
      // Requires the token first; Django reads the reauthentication in the session beside it.
      'server/api/user/account/[id]/delete-account.post.ts',
      // The rule itself, and the session it reads.
      'server/utils/auth.ts',
      'server/utils/userSession.ts',
    ])
  })

  it('is tried without a token on every route that takes either', () => {
    const tested = readSource(resolve(REPO, TESTED_IN))
    const routes = matching(TAKES_THE_RULE).filter(file => file.startsWith('server/api/'))

    expect(routes.length).toBeGreaterThan(20)
    expect(routes.filter(file => !tested.includes(`'~~/${file.replace(/\.ts$/, '')}'`))).toEqual([])
  })
})
