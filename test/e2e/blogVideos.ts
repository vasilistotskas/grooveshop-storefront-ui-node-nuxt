import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { makeBlogCategoryDetail, makeBlogPostDetail, makeBlogVideo } from '../fixtures/blog'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { BROWSER_ACCEPT, markupWithoutScriptsAndStyles, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Are an article's videos in the JSON-LD the server sends, in every design?
 *
 * Read from the server's HTML, the one a crawler gets: the graph is written
 * only there in production, and a video's name and description come from
 * YouTube, so from anyone, and only the server's own serialisation keeps a
 * `</script>` in them from ending the `<script>` they are written into.
 *
 * Registered by test/e2e/storefront.spec.ts, on the dev server every e2e
 * suite shares; the harness is test/helpers/e2e.ts.
 */

const CATEGORY = makeBlogCategoryDetail()
const DESIGNS = [
  ['the default design', 'blog-videos-default.localhost', 'test'],
  ['webside\'s design', 'blog-videos-webside.localhost', 'webside'],
  ['ekfyseosfyteias\'s design', 'blog-videos-fyteia.localhost', 'ekfyseosfyteias'],
] as const

const HOSTILE = makeBlogVideo({
  videoId: 'AAAAAAAAAAA',
  name: '"Quoted" </script><script>alert(1)</script> <!-- name',
  description: 'Line one\nΓραμμή δύο \\ </SCRIPT >',
})
/** Two without a text on YouTube, in one article: each says what it is itself. */
const SECOND = makeBlogVideo({ videoId: 'BBBBBBBBBBB', name: 'Δεύτερο βίντεο', description: '' })
const THIRD = makeBlogVideo({ videoId: 'FFFFFFFFFFF', name: 'Τρίτο βίντεο', description: '' })
const IN_MARKER = makeBlogVideo({ videoId: 'CCCCCCCCCCC' })
const NOT_IN_BODY = makeBlogVideo({ videoId: 'DDDDDDDDDDD' })
/** Made For Kids: the page links it to YouTube and declares no video for it. */
const KIDS = makeBlogVideo({ videoId: 'EEEEEEEEEEE' })
/** What Django knows of each video a body embeds: only one not Made For Kids has a player. */
const statuses = (videos: ReadonlyArray<{ videoId: string }>) =>
  videos.map(({ videoId }) => ({ videoId, madeForKids: videoId === KIDS.videoId }))
const frame = (id: string) => `<iframe src="https://www.youtube.com/embed/${id}"></iframe>`

/** The posts the fake Django serves, by id: their body and the videos Django lists for it. */
const POSTS = {
  41: { body: `<p>x</p>${frame(HOSTILE.videoId)}`, videos: [HOSTILE] },
  42: {
    body: [
      frame(HOSTILE.videoId),
      frame(SECOND.videoId),
      frame(THIRD.videoId),
      frame(HOSTILE.videoId),
      `<div data-builder-slot="blog-post-middle">${frame(IN_MARKER.videoId)}</div>`,
      frame(KIDS.videoId),
    ].join('<p>x</p>'),
    videos: [HOSTILE, SECOND, THIRD, IN_MARKER, NOT_IN_BODY, KIDS],
  },
  43: { body: '<p>Κείμενο</p>', videos: [] },
}

/** The stores' upstream: a tenant with the blog on and the posts above; everything else falls through to the page-render stub. */
export function blogVideosUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const domain = url.searchParams.get('domain') ?? ''
  const host = req.headers['x-forwarded-host']
  const design = DESIGNS.find(([, designHost]) => designHost === (domain || host))
  if (!design) return false

  if (url.pathname.endsWith('/tenant/resolve')) {
    const config = validTenantConfig(domain)
    sendJson(res, validTenantConfig(domain, {
      blogEnabled: true,
      schemaName: design[2],
      features: { ...config.features, blog: true },
    }))
    return true
  }
  const post = Object.entries(POSTS).find(([id]) => url.pathname === `/api/v1/blog/post/${id}`)
  if (post) {
    const [id, { body, videos }] = post
    sendJson(res, makeBlogPostDetail({
      id: Number(id),
      translations: { el: { title: 'Άρθρο', subtitle: '', body } },
      category: CATEGORY,
      videos,
      embeddedVideos: statuses(videos),
    }))
    return true
  }
  if (url.pathname === `/api/v1/blog/category/${CATEGORY.id}`) {
    sendJson(res, CATEGORY)
    return true
  }
  return false
}

/** The page of post `id` as the server sends it, its structured data parsed. */
async function render(host: string, id: keyof typeof POSTS) {
  const page = await requestWithHost(`/blog/post/${id}/post-${id}`, host, BROWSER_ACCEPT)
  expect(page.statusCode, page.body.slice(0, 1500)).toBe(200)
  const graph = [...page.body.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script/gi)]
    .flatMap(([, json]) => JSON.parse(json!)['@graph'] as Array<Record<string, unknown>>)
  const canonical = /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/.exec(page.body)![1]!
  return {
    html: page.body,
    videos: graph.filter(node => node['@type'] === 'VideoObject'),
    article: graph.find(node => node['@type'] === 'Article')!,
    id: (videoId: string) => `${canonical}#/schema/video/${videoId}`,
  }
}

/** The node the page declares for `video`; one without a text on YouTube is described by its title and the article's own description. */
const node = ({ id, article }: Awaited<ReturnType<typeof render>>, { videoId, description, ...video }: ReturnType<typeof makeBlogVideo>) => ({
  '@id': id(videoId),
  '@type': 'VideoObject',
  'description': description || `${video.name}. ${article.description}`,
  'name': video.name,
  'thumbnailUrl': video.thumbnailUrl,
  'uploadDate': video.uploadDate,
  'duration': video.duration,
  'embedUrl': video.embedUrl,
})

export function describeBlogVideos(): void {
  describe.each(DESIGNS)('the videos of an article in %s', (_name, host) => {
    it('are in the JSON-LD, their text unable to end the script, the Article naming them', async () => {
      const page = await render(host, 41)

      expect(page.videos).toEqual([node(page, HOSTILE)])
      expect(page.article.video).toEqual({ '@id': page.id(HOSTILE.videoId) })
      expect(page.html).not.toContain('<script>alert(1)')
      // The player stays behind its button: nothing on the page loads it.
      expect(markupWithoutScriptsAndStyles(page.html)).not.toContain('<iframe')
    }, 120000)

    it('are declared once each, only for a video the page plays, each with a description of its own', async () => {
      const page = await render(host, 42)

      // The Made For Kids one is drawn as a link to YouTube, and not declared.
      expect(page.html).toContain(`href="https://www.youtube.com/watch?v=${KIDS.videoId}"`)

      expect(page.article.description).toBeTruthy()
      expect(page.videos).toEqual([node(page, HOSTILE), node(page, SECOND), node(page, THIRD)])
      expect(page.article.video).toEqual([{ '@id': page.id(HOSTILE.videoId) }, { '@id': page.id(SECOND.videoId) }, { '@id': page.id(THIRD.videoId) }])
    }, 120000)

    it('are not spoken of when it has none', async () => {
      const page = await render(host, 43)

      expect(page.videos).toEqual([])
      expect(page.article).not.toHaveProperty('video')
    }, 120000)
  })
}
