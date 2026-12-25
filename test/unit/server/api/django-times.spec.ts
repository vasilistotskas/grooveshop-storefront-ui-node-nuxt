import { beforeEach, describe, expect, it, vi } from 'vitest'
import recommendationEvent from '~~/server/api/analytics/recommendation-event.post'
import blogViewCount from '~~/server/api/blog/posts/[id]/update-view-count.post'
import mediaUpload from '~~/server/api/builder/media/index.post'
import quote from '~~/server/api/cart/quote.post'
import attachment from '~~/server/api/contact/attachment.post'
import viewContent from '~~/server/api/meta-capi/view-content.post'
import shipmentLabel from '~~/server/api/orders/[id]/shipment-label.get'
import specimen from '~~/server/api/orders/[id]/specimen.get'
import productViewCount from '~~/server/api/products/[id]/update-view-count.post'
import searchClick from '~~/server/api/search/click.post'
import shippingCart from '~~/server/api/shipping/cart.get'
import shippingOptions from '~~/server/api/shipping/options.get'
import shippingProduct from '~~/server/api/shipping/product/[product_id].get'
import dataExport from '~~/server/api/user/account/[id]/data-exports/[export_id]/download.get'
import vivaReturn from '~~/server/routes/checkout/viva-return.get'
import { uploadAgent } from '~~/server/utils/djangoAgent'
import { COUNT_LIMIT_MS, COURIER_READ_LIMIT_MS, FILE_READ_LIMIT_MS, WRITE_LIMIT_MS } from '~~/server/utils/djangoLimits'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import { storeWithFeatures, validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute, jsonResponse, serveStore, setRuntimeConfig, testSession } from '~~/test/helpers/nitro'
import { backendFetch } from '~~/test/helpers/nitro/runtime'

/**
 * The routes whose call to Django is neither a page's read nor a plain write
 * (`server/utils/djangoLimits.ts`): in some Django settles a payment or asks a
 * courier before it answers, which a read's time would cut off.
 */
const limits: number[] = []

beforeEach(() => {
  limits.length = 0
  serveStore(storeWithFeatures())
  setRuntimeConfig({ cachePurgeToken: 'shared-secret' })
  testSession.set({ user: { id: 7 }, secure: { accessToken: 'knox-1' } } as never)
  backend.reply(jsonResponse({ detail: 'x' }, 404))
  const timeout = AbortSignal.timeout.bind(AbortSignal)
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    limits.push(ms)
    return timeout(ms)
  })
})

const UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'
const CONSENTED = `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_s=Meta; ncc_e=n~ad_storage`
const post = (body?: unknown) => ({ method: 'POST' as const, body })

describe('the time a call to Django has', () => {
  it.each([
    ['settles a payment', '/checkout/viva-return', '?s=1234567890123456', vivaReturn, {}, WRITE_LIMIT_MS],
    ['prices the checkout', '/api/cart/quote', '', quote, post({}), COURIER_READ_LIMIT_MS],
    ['prices the ways of delivery', '/api/shipping/options', '?countryCode=GR&orderValueAmount=10&currency=EUR', shippingOptions, {}, COURIER_READ_LIMIT_MS],
    ['prices the delivery of a cart', '/api/shipping/cart', '', shippingCart, {}, COURIER_READ_LIMIT_MS],
    ['prices the delivery of a product', '/api/shipping/product/1', '', shippingProduct, { route: '/api/shipping/product/:product_id' }, COURIER_READ_LIMIT_MS],
    ['fetches a label', '/api/orders/1/shipment-label', '', shipmentLabel, { route: '/api/orders/:id/shipment-label' }, COURIER_READ_LIMIT_MS],
    ['draws a specimen receipt', '/api/orders/1/specimen', '', specimen, { route: '/api/orders/:id/specimen' }, FILE_READ_LIMIT_MS],
    ['reads a data export', '/api/user/account/7/data-exports/1/download', '', dataExport, { route: '/api/user/account/:id/data-exports/:export_id/download' }, FILE_READ_LIMIT_MS],
    ['counts a product view', '/api/products/1/update-view-count', '', productViewCount, { ...post(), route: '/api/products/:id/update-view-count' }, COUNT_LIMIT_MS],
    ['counts a post view', '/api/blog/posts/1/update-view-count', '', blogViewCount, { ...post(), route: '/api/blog/posts/:id/update-view-count' }, COUNT_LIMIT_MS],
    ['reports a viewed product', '/api/meta-capi/view-content', '', viewContent, { ...post({ productId: 12 }), headers: { 'cookie': CONSENTED, 'x-meta-event-id': 'b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12' }, context: { tenant: validTenantConfig('shop.test', { metaPixelId: '123' }) } }, COUNT_LIMIT_MS],
    ['reports a recommendation', '/api/analytics/recommendation-event', '', recommendationEvent, post({ impressionId: UUID, surface: 'pdp', kind: 'click', seedId: 4, items: [{ productId: 9, strategy: 'attributes', position: 0 }] }), COUNT_LIMIT_MS],
    ['reports a search click', '/api/search/click', '', searchClick, post({ searchQueryId: 1, queryId: UUID, resultId: '1', resultType: 'product', position: 1 }), COUNT_LIMIT_MS],
  ])('that %s is its own', async (_name, path, query, handler, init, limit) => {
    await callRoute(handler, { route: path, url: `${path}${query}`, ...init } as Parameters<typeof callRoute>[1])

    expect(backend.requests.length).toBeGreaterThan(0)
    expect(limits).toEqual([limit])
  })

  it.each([
    ['a contact form\'s file', attachment, '/api/contact/attachment'],
    ['a picture for the library', mediaUpload, '/api/builder/media'],
  ])('is an upload\'s for %s', async (_name, handler, route) => {
    const cookie = await signInBuilderStaff()
    backend.reply(jsonResponse({}, 201))

    await callRoute(handler, { route, method: 'POST', body: Buffer.alloc(16, 1), headers: { cookie, 'content-length': '16', 'content-type': 'multipart/form-data; boundary=x' } } as Parameters<typeof callRoute>[1])

    expect(backendFetch.mock.calls.at(-1)![1]).toHaveProperty('dispatcher', uploadAgent)
  })
})
