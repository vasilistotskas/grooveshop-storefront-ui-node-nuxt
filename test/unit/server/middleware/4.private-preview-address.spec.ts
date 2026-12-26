import { describe, expect, it } from 'vitest'
import { getResponseHeader, getResponseStatus } from 'h3'
import middleware from '~~/server/middleware/4.private-preview-address'
import { callHandler, createTestEvent } from '~~/test/helpers/nitro'

async function answered(url: string) {
  const event = createTestEvent({ host: 'shop.test', url })
  event.context.askedUrl = url
  await callHandler(middleware, event)
  return [getResponseStatus(event), getResponseHeader(event, 'location')]
}

describe('server/middleware/4.private-preview-address', () => {
  it.each([
    ['/_builder/template/%63art', '/_builder/template/cart'],
    ['/en/_builder%2Ftemplate%2Fsign-in?builder-canvas&x=%20', '/en/_builder/template/sign-in?builder-canvas&x=%20'],
    // Nothing of the spelling but the page and its language goes on.
    ['/_builder/template/cart%3F%0D%0Ax', '/_builder/template/cart'],
  ])('sends %s to %s', async (encoded, plain) => {
    expect(await answered(encoded)).toEqual([302, plain])
  })

  it.each([
    '/_builder/template/cart',
    '/_builder/template/%6Frders',
    '/_builder/template/%2563art',
    '/products/3/%CF%83',
    '/%E0%A4%A',
  ])('leaves %s alone', async (path) => {
    expect(await answered(path)).toEqual([200, undefined])
  })
})
