import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { isPrivateUrl } from '~~/shared/utils/privateUrls'
import { APP, readSource, vueFiles } from '../../helpers/sourceText'

/**
 * A page a mail or a payment opens (`Storefront/MessagePage`) takes only the
 * sections its template lists (`layoutAccepts('message')`). The store's own
 * sections around its header and its footer are on every page, so `Chrome/SectionGroup.vue`
 * leaves them off these: by the address where it holds a secret
 * (`isPrivateUrl`), else because the page says so (`groupSections: false`).
 */
const pages = vueFiles(resolve(APP, 'pages')).map(file => [file.slice(APP.length + 1), readSource(file)] as const)
const messages = pages.filter(([, source]) => source.includes('resolvePage(\'message-page\''))
/** An address the page file answers, its parameters filled. */
const addressOf = (file: string) => `/${file.replace(/^pages\//, '').replace(/\.vue$/, '').replace(/\[[^\]]+\]/g, 'x')}`

describe('the messages of a mail or a payment', () => {
  it('are there to check', () => {
    expect(messages.length).toBeGreaterThanOrEqual(4)
  })

  it.each(messages)('%s draws no section of the store around the header and the footer', (file, source) => {
    expect(isPrivateUrl(addressOf(file)) || /definePageMeta\(\{[\s\S]*?\n {2}groupSections: false,/.test(source)).toBe(true)
  })

  it('are the only pages that say so, and only those whose address does not', () => {
    expect(pages.filter(([, source]) => source.includes('groupSections')).map(([file]) => file))
      .toEqual(messages.filter(([file]) => !isPrivateUrl(addressOf(file))).map(([file]) => file))
  })
})
