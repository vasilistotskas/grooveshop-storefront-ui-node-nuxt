import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/shipping/lockers/[provider].get'
import { zAcsStation } from '~~/shared/openapi/zod.gen'
import { makeBoxNowLocker } from '~~/test/fixtures/boxnow'
import type { BackendRequest } from '~~/test/helpers/nitro'
import { backend, cacheOptionsOf, callRoute, createTestEvent } from '~~/test/helpers/nitro'

/**
 * GET /api/shipping/lockers/[provider]: the checkout map's whole locker
 * catalogue for one carrier, normalised and fetched page by page. An
 * EMPTY catalogue (asked for no compartment size) is refused with a 503
 * so the hour-long cache never
 * stores a blank map.
 */

const route = '/api/shipping/lockers/:provider'

function station(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    uuid: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
    externalId: `ACS-${id}`,
    branchCode: '',
    shopKind: 1,
    name: `Locker ${id}`,
    addressLine1: 'Egnatias 1',
    city: 'Thessaloniki',
    postalCode: '54622',
    countryCode: 'GR',
    lat: '40.6401',
    lng: '22.9444',
    maxWeightKg: '20.5',
    workingHours: '',
    isActive: true,
    lastSyncedAt: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

const page = (results: unknown[], pageNumber = 1, totalPages = 1) =>
  ({ count: results.length, page: pageNumber, totalPages, results })

describe('GET /api/shipping/lockers/[provider]', () => {
  it('uses a station fixture the generated schema accepts', () => {
    expect(zAcsStation.safeParse(station(1)).success).toBe(true)
  })

  it('normalises each ACS station for the map', async () => {
    backend.reply(page([
      station(1, { lat: null, lng: '', branchCode: 'TH01', workingHours: 'Mon-Fri' }),
      station(2, { branchCode: '', workingHours: '' }),
    ]))

    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/acs' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual([{
      externalId: 'ACS-1',
      branchCode: 'TH01',
      shopKind: 1,
      name: 'Locker 1',
      addressLine1: 'Egnatias 1',
      city: 'Thessaloniki',
      postalCode: '54622',
      countryCode: 'GR',
      lat: null,
      lng: null,
      workingHours: 'Mon-Fri',
      maxWeightKg: 20.5,
    }, expect.objectContaining({ externalId: 'ACS-2', branchCode: null, workingHours: null, lat: 40.6401, lng: 22.9444 })])
  })

  it('reads every page, 100 stations at a time, for the upper-cased country', async () => {
    backend.reply((request: BackendRequest) => request.query.page === '1'
      ? page(Array.from({ length: 100 }, (_, index) => station(index + 1)), 1, 2)
      : page([station(101)], 2, 2))

    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/ACS?country=gr', headers: { 'x-forwarded-host': 'evil.example' } })

    expect(response.body).toHaveLength(101)
    expect(response.body.at(-1).externalId).toBe('ACS-101')
    expect(backend.requests.map(request => request.query)).toEqual([
      { page: '1', pageSize: '100', countryCode: 'GR' },
      { page: '2', pageSize: '100', countryCode: 'GR' },
    ])
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/shipping/acs/stations')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('reads every page Django declares, past the old ten-page cap', async () => {
    // ACS's Greek catalogue: 1,576 stations, 16 pages of 100.
    const fullPage = (pageNumber: number) => Array.from({ length: 100 }, (_, index) => station((pageNumber - 1) * 100 + index + 1))
    backend.reply((request: BackendRequest) => {
      const pageNumber = Number(request.query.page)
      return page(pageNumber < 16 ? fullPage(pageNumber) : fullPage(16).slice(0, 76), pageNumber, 16)
    })

    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/acs?country=GR' })

    expect(response.body).toHaveLength(1576)
    expect(backend.requests).toHaveLength(16)
  })

  it('stops at the first page that is not full, whatever totalPages claims', async () => {
    backend.reply((request: BackendRequest) => page([station(Number(request.query.page))], Number(request.query.page), 999))

    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/acs' })

    expect(response.body).toHaveLength(1)
    expect(backend.requests).toHaveLength(1)
  })

  it('refuses to answer (and so to cache) an empty catalogue', async () => {
    backend.reply(page([]))

    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/acs' })

    expect(response.status).toBe(503)
  })

  describe('BOX NOW', () => {
    // #204: the checkout picks BOX NOW lockers from Django's synced
    // catalogue, in the same picker as ACS's.
    it('normalises each locker for the map, by its public title', async () => {
      backend.reply(page([
        makeBoxNowLocker({ id: 1, externalId: '4', title: 'Χαλάνδρι ΟΠΑΠ Play', name: 'APM 4', note: 'Δίπλα στο περίπτερο', limitedAvailability: true }),
        makeBoxNowLocker({ id: 2, externalId: '9', title: '', name: 'APM 9', countryCode: 'CY' }),
      ]))

      const response = await callRoute(handler, { route, url: '/api/shipping/lockers/boxnow?country=gr&compartmentSize=2' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual([{
        externalId: '4',
        name: 'Χαλάνδρι ΟΠΑΠ Play',
        addressLine1: 'Λεωφ. Πεντέλης 125',
        addressLine2: '',
        postalCode: '15234',
        countryCode: 'GR',
        lat: 38.02,
        lng: 23.8,
        note: 'Δίπλα στο περίπτερο',
        limitedAvailability: true,
      }, expect.objectContaining({ externalId: '9', name: 'APM 9', countryCode: 'CY' })])
      expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/shipping/boxnow/lockers')
      // #204: Django lists only the lockers with a compartment of that size.
      expect(backend.lastRequest.query).toEqual({ page: '1', pageSize: '100', countryCode: 'GR', compartmentSize: '2' })
    })

    it('reads every page Django declares', async () => {
      backend.reply((request: BackendRequest) => request.query.page === '1'
        ? page(Array.from({ length: 100 }, (_, index) => makeBoxNowLocker({ id: index + 1, externalId: String(index + 1) })), 1, 2)
        : page([makeBoxNowLocker({ id: 101, externalId: '101' })], 2, 2))

      const response = await callRoute(handler, { route, url: '/api/shipping/lockers/boxnow?compartmentSize=1' })

      expect(response.body).toHaveLength(101)
      expect(backend.requests).toHaveLength(2)
    })

    it('refuses to answer (and so to cache) an empty catalogue', async () => {
      backend.reply(page([]))

      const response = await callRoute(handler, { route, url: '/api/shipping/lockers/boxnow' })

      expect(response.status).toBe(503)
    })

    // No locker in the country has that size: an answer, not an outage.
    it('answers an empty list of one compartment size', async () => {
      backend.reply(page([]))

      const response = await callRoute(handler, { route, url: '/api/shipping/lockers/boxnow?compartmentSize=3' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual([])
    })

    // A store on BOX NOW's stage network has no sizes: the quote names
    // none, and every locker is listed.
    it('lists every locker when asked for no size', async () => {
      backend.reply(page([makeBoxNowLocker({ id: 1, externalId: '4' })]))

      const response = await callRoute(handler, { route, url: '/api/shipping/lockers/boxnow?country=gr' })

      expect(response.status).toBe(200)
      expect(response.body).toHaveLength(1)
      expect(backend.lastRequest.query).toEqual({ page: '1', pageSize: '100', countryCode: 'GR' })
    })

    it.each([['?compartmentSize=4'], ['?compartmentSize=small']])('refuses a compartment size that is not one (%s)', async (search) => {
      const response = await callRoute(handler, { route, url: `/api/shipping/lockers/boxnow${search}` })

      expect(response.status).toBe(400)
      expect(backend.requests).toEqual([])
    })
  })

  it('answers 404 for a carrier with no bulk catalogue', async () => {
    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/elta' })

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })

  it('rejects a country that is not a two-letter code', async () => {
    const response = await callRoute(handler, { route, url: '/api/shipping/lockers/acs?country=GRC' })

    expect(response.status).toBe(400)
  })

  describe('cache', () => {
    const options = cacheOptionsOf(handler)
    const event = (url: string) => createTestEvent({ url, context: { params: { provider: 'acs' } } })

    it('keys the entry on the carrier and the country, whatever its case', async () => {
      const gr = await options.getKey!(event('/api/shipping/lockers/acs?country=gr'))

      expect(gr).toBe(await options.getKey!(event('/api/shipping/lockers/acs?country=GR')))
      expect(gr).not.toBe(await options.getKey!(event('/api/shipping/lockers/acs?country=CY')))
      expect(gr).toMatch(/^shop\.test__el__acs:GR:any_/)
    })

    it('keys each compartment size apart', async () => {
      const boxnow = (url: string) => createTestEvent({ url, context: { params: { provider: 'boxnow' } } })
      const small = await options.getKey!(boxnow('/api/shipping/lockers/boxnow?country=GR&compartmentSize=1'))

      expect(small).not.toBe(await options.getKey!(boxnow('/api/shipping/lockers/boxnow?country=GR&compartmentSize=3')))
      expect(small).toBe(await options.getKey!(boxnow('/api/shipping/lockers/boxnow?country=gr&compartmentSize=1')))
    })

    it('lets ops evict a stale catalogue with ?refresh=1', async () => {
      expect(await options.shouldInvalidateCache!(event('/api/shipping/lockers/acs?refresh=1'))).toBe(true)
      expect(await options.shouldInvalidateCache!(event('/api/shipping/lockers/acs?country=GR&refresh=1'))).toBe(true)
      expect(await options.shouldInvalidateCache!(event('/api/shipping/lockers/acs'))).toBe(false)
      expect(await options.shouldInvalidateCache!(event('/api/shipping/lockers/acs?refresh=0'))).toBe(false)
    })

    it('never bypasses the cache: Nitro answers a bypassed request from the handler and writes nothing, so it could not evict', () => {
      expect(options.shouldBypassCache).toBeUndefined()
    })
  })
})
