import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { APP, readSource, vueFiles } from '../../helpers/sourceText'

/**
 * A page a mail or a payment opens (`Storefront/MessagePage`) takes only the
 * sections its template lists (`layoutAccepts('message')`), because its address
 * holds a key. The store's own sections around its header and its footer are on every
 * page, so each of those pages says it takes none (`groupSections: false`).
 */
const pages = vueFiles(resolve(APP, 'pages')).map(file => [file.slice(APP.length + 1), readSource(file)] as const)
const messages = pages.filter(([, source]) => source.includes('resolvePage(\'message-page\''))

describe('the messages of a mail or a payment', () => {
  it('are there to check', () => {
    expect(messages.length).toBeGreaterThanOrEqual(4)
  })

  it.each(messages)('%s draws no section of the store around the header and the footer', (_file, source) => {
    expect(source).toMatch(/definePageMeta\(\{[\s\S]*?\n {2}groupSections: false,/)
  })

  it('are the only pages that say so', () => {
    expect(pages.filter(([, source]) => source.includes('groupSections')).map(([file]) => file)).toEqual(messages.map(([file]) => file))
  })
})
