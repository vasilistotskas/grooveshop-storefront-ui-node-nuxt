---
paths:
  - "server/handlers/rss-feed.ts"
  - "server/handlers/cart-restore.ts"
  - "server/utils/rssFeed.ts"
  - "server/utils/sitemap*.ts"
  - "server/utils/newsSitemap.ts"
  - "server/plugins/sitemap-*.ts"
  - "server/plugins/tenant-robots.ts"
  - "server/routes/news-sitemap.xml.ts"
  - "shared/constants/feeds.ts"
---

# Sitemaps, feeds and robots

Loads when you touch a sitemap, an RSS feed, `robots.txt` or the cart-restore link. Each file's header comment
gives the reasons. This page holds the contracts between them and with Django.

## Source files

| File | What it serves |
|---|---|
| `server/handlers/rss-feed.ts`, `server/utils/rssFeed.ts` | `/rss.xml` (posts, and products with the catalogue) and `/blog/rss.xml` |
| `server/plugins/sitemap-store-urls.ts`, `server/utils/sitemapStoreUrls.ts` | The store's URLs in `/sitemap.xml` |
| `server/plugins/sitemap-tenant-gate.ts` | Drops pages and languages the store does not serve |
| `server/plugins/sitemap-limits.ts`, `server/utils/sitemapLimits.ts` | The size limits of one sitemap file |
| `server/routes/news-sitemap.xml.ts`, `server/utils/newsSitemap.ts` | `/news-sitemap.xml` (Google News) |
| `server/plugins/tenant-robots.ts` | `robots.txt` per store |
| `server/handlers/cart-restore.ts` | The checkout reminder's `/cart/restore/<uuid>` link |

## Registering a language-prefixed route

Feeds and the cart-restore link are registered in `nuxt.config.ts` (`nitro.handlers`) as static routes under every
locale prefix (`withLocalePrefixes`). A `[locale]` route file loses to the `/en/**` page rules and answers 404.

## RSS feeds

- `/<locale>/rss.xml` is served in a language the store serves, with links in it. Any other language, or a store
  with the blog off, is a 404.
- Every cached read is a function named `rss:<what>` with `swr: false`. A stale entry would be served with no age
  limit.
- Django's `sitemap_seo` surface purges `cache:nitro:functions:rss*`, so keep the `rss:` prefix.
- The key carries the tenant-config epoch. The feed carries the store's `Cache-Tag` (`edgeCacheHeaders`), so
  Django's purge reaches Cloudflare.
- `/blog/rss.xml` opts out of the `/blog/**` page cache (`cache: false`).
- A 404 or 500 is `private, no-store`.
- `setupPageHeader` advertises the feeds with `rel="alternate"` (titles `feeds.store`, `feeds.blog`).

## Sitemap

- URLs are added by the `sitemap:sources` hook inside the `/sitemap.xml` request, not as an HTTP source. A failed
  read is then known. With an HTTP source, `@nuxtjs/sitemap` would build the sitemap without its URLs and
  answer 200.
- Each record is listed in every language the store serves and the record is written in, with alternates when there
  are two or more. A page in another language names one of these as its canonical.
- A post is listed where it has a text and a title (`listedPostLocales`, which the news sitemap uses too). One with
  no title in any language is listed where its text is, and not in the news sitemap.
- A failed read, the tenant gate failing, or a file past its limit marks the response incomplete
  (`markSitemapIncomplete`): 503 with `Retry-After`. No cache keeps the bad one. Nitro goes on serving the last
  good sitemap if it holds one, until the storage TTL, a release or a purge removes it.
- The limits are 50,000 addresses or 50 MB (a product in two languages counts twice). Past 80% it logs
  `sitemap-near-limit` as a warning, which alerts. Past the limit it logs `sitemap-too-large`. What a larger store needs
  is in `grooveshop-infrastructure/docs/sitemap-size.md`.
- `/sitemap.xml`'s route rule keeps a response fresh for `SITEMAP_SWR_TTL`, which must stay below the storage TTL
  (`CACHE_STORAGE_TTL_SECONDS`).
- Tests: `test/e2e/sitemapOutage.ts`.

## News sitemap and robots

- `/news-sitemap.xml` is a 404 unless the store's `newsSitemap` preference is on. It lists posts of the last two
  days, at most `NEWS_SITEMAP_MAX_ENTRIES`.
- Its reads are not cached. Only the route rule keeps the document (`NEWS_SITEMAP_CACHE_SECONDS`, `swr: false`,
  because a post leaves it by growing old, which no purge announces). Django's `sitemap_seo` surface purges it.
- Browsers get `no-cache` and Cloudflare `no-store` (`isNewsSitemapResponse`).
- A failed read is a 503.
- No method in the file name: h3 gives a `HEAD` on a `.get.ts` route to the page renderer.
- `tenant-robots.ts` adds its `Sitemap:` line while the preference is on, and tags `robots.txt` with the store's
  `Cache-Tag`, so a purge reaches Cloudflare's copy.
- `robots.txt` answers 503 when the store lookup fails, and disallows everything with a 200 only for an alias or an
  unknown host.
- Test: `test/e2e/newsSitemap.ts`.

## Cart restore

A guest's reminder link brings the cart back, or adds its products to the current cart, and the cart page says which
(`openCartLink`). Test: `test/e2e/cartRestore.ts`.
