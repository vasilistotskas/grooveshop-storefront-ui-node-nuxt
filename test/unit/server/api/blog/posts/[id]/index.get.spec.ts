import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/blog/posts/[id]/index.get'
import { makeBlogPostDetail, makeBlogVideo } from '~~/test/fixtures/blog'
import { backend, callRoute, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/blog/posts/:id'

/**
 * The page writes a `VideoObject` from each of the answer's `videos` as it
 * is: Google requires its name, thumbnail and upload date, so an answer
 * without one is refused here, not patched on the page.
 */
beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('GET /api/blog/posts/:id', () => {
  const read = (id: number, video: object) => {
    backend.reply({ ...makeBlogPostDetail({ id }), videos: [video] })
    return callRoute(handler, { route, url: `/api/blog/posts/${id}` })
  }

  it('answers the post with its videos', async () => {
    const video = makeBlogVideo()

    const response = await read(3, video)

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ videos: [video] })
  })

  it.each(['name', 'thumbnailUrl', 'uploadDate'] as const)('refuses a video without its %s', async (field) => {
    const { [field]: _, ...video } = makeBlogVideo()

    const response = await read(4, video)

    expect(response.status).toBe(422)
  })
})
