import { describe, expect, it } from 'vitest'
import plugin from '~~/server/plugins/sitemap-limits'
import { SITEMAP_RETRY_AFTER_SECONDS } from '~~/server/utils/sitemapIncomplete'
import { createRequestEvent, log, runNitroPlugin } from '~~/test/helpers/nitro'

/**
 * What becomes of a store's finished sitemap by its size: one file holds
 * 50,000 addresses and 50 MB, and a search engine takes none of a larger one.
 */

const HOST = 'acme.test'
const MB = 1024 * 1024

/** A sitemap of `addresses` addresses that is `bytes` long, its letters Greek: two bytes each. */
function sitemapOf(addresses: number, bytes = 0): string {
  const xml = `<urlset>${'<url><loc>/α</loc></url>'.repeat(addresses)}</urlset>`
  const missing = Math.max(0, bytes - Buffer.byteLength(xml))
  return xml.replace('</urlset>', `${'α'.repeat(Math.floor(missing / 2))}${' '.repeat(missing % 2)}</urlset>`)
}

async function finish(sitemap: string) {
  const nitroApp = await runNitroPlugin(plugin)
  const event = createRequestEvent({ url: '/sitemap.xml', host: HOST })
  await nitroApp.hooks.callHook('sitemap:output', { event, sitemap, sitemapName: 'sitemap' })
  return event.res
}

describe('server/plugins/sitemap-limits', () => {
  it.each([
    ['few addresses', 387, 0],
    ['just under 80% of the addresses', 39_999, 0],
    ['just under 80% of the bytes', 1, 40 * MB - 1],
  ])('says nothing of a sitemap with %s', async (_what, addresses, bytes) => {
    const response = await finish(sitemapOf(addresses, bytes))

    expect(response.status).toBe(200)
    expect(log.warn).not.toHaveBeenCalled()
    expect(log.error).not.toHaveBeenCalled()
  })

  it.each([
    ['80% of the addresses', 40_000, 0],
    ['every address a file may hold', 50_000, 0],
    ['80% of the bytes', 1, 40 * MB],
    ['every byte a file may hold', 1, 50 * MB],
  ])('serves one with %s, and warns with its size', async (_what, addresses, bytes) => {
    const sitemap = sitemapOf(addresses, bytes)

    const response = await finish(sitemap)

    expect(response.status).toBe(200)
    expect(log.error).not.toHaveBeenCalled()
    expect(log.warn).toHaveBeenCalledExactlyOnceWith({
      tag: 'sitemap-near-limit',
      message: expect.any(String),
      host: HOST,
      addresses,
      maxAddresses: 50_000,
      bytes: Buffer.byteLength(sitemap),
      maxBytes: 52_428_800,
    })
  })

  it.each([
    // 25,001 products in two languages, say: no list of the store is too long.
    ['one address', 50_001, 0],
    ['one byte', 1, 50 * MB + 1],
  ])('answers one that is %s too large as an incomplete one, with an error', async (_what, addresses, bytes) => {
    const sitemap = sitemapOf(addresses, bytes)

    const response = await finish(sitemap)

    expect(response.status).toBe(503)
    expect(response.headers.get('retry-after')).toBe(String(SITEMAP_RETRY_AFTER_SECONDS))
    expect(log.warn).not.toHaveBeenCalled()
    expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tag: 'sitemap-too-large', host: HOST, addresses, bytes: Buffer.byteLength(sitemap) }))
  })
})
