import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { REPO, readSource, withoutComments } from '../../helpers/sourceText'

/**
 * No request lists the cache's keys. unstorage's Redis driver walks the whole
 * keyspace for `getKeys`, whatever the prefix: every store's entries, more with
 * each store. A note a request needs is read by its key.
 */
const MAY_LIST = [
  // An operator's purge, which is of the whole cache.
  'server/api/admin/cache/purge.post.ts',
  // The driver itself.
  'server/plugins/storage.ts',
]

it('the keys of the cache are listed by the purge and the storage plugin alone', () => {
  const listing = (readdirSync(resolve(REPO, 'server'), { recursive: true }) as string[])
    .map(entry => `server/${entry.replaceAll('\\', '/')}`)
    .filter(file => file.endsWith('.ts') && /\bgetKeys\b/.test(withoutComments(readSource(resolve(REPO, file)))))

  expect(listing).toContain(MAY_LIST[0])
  expect(listing.filter(file => !MAY_LIST.includes(file))).toEqual([])
})
