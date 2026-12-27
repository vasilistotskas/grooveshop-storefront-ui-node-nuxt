/**
 * What one sitemap file may hold at most, uncompressed
 * (https://www.sitemaps.org/protocol.html): a search engine takes none of a
 * file past either.
 */
export const SITEMAP_MAX_ADDRESSES = 50_000
export const SITEMAP_MAX_BYTES = 50 * 1024 * 1024

/** The part of a limit at which a file is reported: early enough to split it before it is refused. */
const REPORTED_FROM = 0.8

export type SitemapFit = 'fits' | 'near-limit' | 'too-large'

/** How large a finished sitemap is and whether one file may be. Its addresses are counted, not the store's records: a product in two languages is two. */
export function sitemapSize(xml: string): { addresses: number, bytes: number, fit: SitemapFit } {
  const addresses = xml.match(/<url>/g)?.length ?? 0
  const bytes = Buffer.byteLength(xml)
  const used = Math.max(addresses / SITEMAP_MAX_ADDRESSES, bytes / SITEMAP_MAX_BYTES)
  return { addresses, bytes, fit: used > 1 ? 'too-large' : used >= REPORTED_FROM ? 'near-limit' : 'fits' }
}
