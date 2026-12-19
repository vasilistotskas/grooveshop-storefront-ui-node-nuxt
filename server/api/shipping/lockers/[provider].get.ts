/**
 * Bulk locker-catalogue endpoint, used by the carrier-aware map
 * view in the checkout. Returns every active locker for the
 * supplied country in one normalised array — the caller (the
 * checkout's map component) doesn't paginate or know about
 * provider-specific shapes.
 *
 * Cache: 1 hour SWR via ``defineCachedRoute``. The Django
 * sync_acs_stations beat task refreshes the underlying rows once a
 * day, so customers picking a locker get a snapshot at most an
 * hour stale. ACS has 1,576 stations in Greece (2026-10-14), 16
 * pages of 100.
 *
 * Provider routing: we expose this endpoint at
 * ``/api/shipping/lockers/<code>`` and switch on the path segment
 * so each carrier owns its own bulk-fetch contract upstream: ACS's
 * stations and BOX NOW's lockers, both Django's daily-synced
 * catalogues. Adding ``elta`` / ``speedex`` / ``geniki`` later means
 * extending the ``PROVIDER_FETCHERS`` table by one entry.
 */
import type { $Fetch } from 'ofetch'
import * as z from 'zod'
import { getQuery } from 'h3'
import { createError, getRouterParam, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

const zQuery = z.object({
  country: z.string().length(2).optional(),
  // The compartment size the cart packs into (`QuoteShippingOption.compartmentSize`):
  // BOX NOW lists only the lockers with a compartment of that size, and
  // without one every locker (a store on BOX NOW's stage network has no
  // sizes; Django ignores the filter there).
  compartmentSize: z.coerce.number().pipe(zCompartmentSizeEnum).optional(),
})

/** What a fetcher is asked for: the route's query, its country upper-cased. */
interface FetchQuery {
  country: string | undefined
  compartmentSize: CompartmentSizeEnum | undefined
}

/** The largest page Django's API serves (`max_page_size`). */
const STATIONS_PAGE_SIZE = 100

/** An ACS station as the picker reads it. */
interface NormalisedStation {
  externalId: string
  branchCode: string | null
  shopKind: number
  name: string
  addressLine1: string
  city: string
  postalCode: string
  countryCode: string
  lat: number | null
  lng: number | null
  workingHours: string | null
  maxWeightKg: number | null
}

function _toNumber(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(n) ? n : null
}

/** A BOX NOW locker as the picker reads it. */
interface NormalisedBoxNowLocker {
  externalId: string
  name: string
  addressLine1: string
  addressLine2: string
  postalCode: string
  countryCode: string
  lat: number
  lng: number
  note: string
  limitedAvailability: boolean
}

type NormalisedLocker = NormalisedStation | NormalisedBoxNowLocker

function _normalize(row: AcsStation): NormalisedStation {
  return {
    externalId: row.externalId,
    branchCode: row.branchCode || null,
    shopKind: row.shopKind,
    name: row.name,
    addressLine1: row.addressLine1,
    city: row.city,
    postalCode: row.postalCode,
    countryCode: row.countryCode,
    lat: _toNumber(row.lat),
    lng: _toNumber(row.lng),
    workingHours: row.workingHours || null,
    maxWeightKg: _toNumber(row.maxWeightKg),
  }
}

async function _fetchAcsStations(
  backendFetch: $Fetch,
  apiBaseUrl: string,
  headers: Record<string, string>,
  { country }: FetchQuery,
): Promise<NormalisedLocker[]> {
  const collected: NormalisedStation[] = []
  // The walk ends on the page Django names as the last, or on the first
  // page that is not full, whichever comes first: a `totalPages` that
  // cannot be right then cannot make it endless. A fixed page cap used to
  // do that job and cut the map at 1,000 of ACS's 1,576 Greek stations.
  for (let page = 1; ; page += 1) {
    const raw = await backendFetch(
      `${apiBaseUrl}/shipping/acs/stations`,
      {
        method: 'GET',
        query: {
          page,
          pageSize: STATIONS_PAGE_SIZE,
          countryCode: country,
        },
        headers,
      },
    )
    // Runtime-validate each page with the generated paginated schema —
    // the previous bare TS generic let upstream shape drift through.
    const response = await parseDataAs(raw, zPaginatedAcsStationList)
    const rows = response.results ?? []
    for (const row of rows) {
      collected.push(_normalize(row))
    }
    if (page >= (response.totalPages ?? 1) || rows.length < STATIONS_PAGE_SIZE) break
  }
  return collected
}

async function _fetchBoxNowLockers(
  backendFetch: $Fetch,
  apiBaseUrl: string,
  headers: Record<string, string>,
  { country, compartmentSize }: FetchQuery,
): Promise<NormalisedLocker[]> {
  const collected: NormalisedBoxNowLocker[] = []
  // The same walk as the ACS stations': the last page Django names, or
  // the first page that is not full.
  for (let page = 1; ; page += 1) {
    const raw = await backendFetch(
      `${apiBaseUrl}/shipping/boxnow/lockers`,
      {
        method: 'GET',
        query: { page, pageSize: STATIONS_PAGE_SIZE, countryCode: country, compartmentSize },
        headers,
      },
    )
    const response = await parseDataAs(raw, zPaginatedBoxNowLockerList)
    const rows = response.results ?? []
    // Django lists active lockers only (``BoxNowLockerViewSet``).
    for (const row of rows) {
      collected.push({
        externalId: row.externalId,
        // ``title`` is BOX NOW's public name for the locker; ``name``
        // its internal one.
        name: row.title || row.name,
        addressLine1: row.addressLine1,
        addressLine2: row.addressLine2,
        postalCode: row.postalCode,
        countryCode: row.countryCode,
        lat: row.lat,
        lng: row.lng,
        note: row.note,
        limitedAvailability: row.limitedAvailability,
      })
    }
    if (page >= (response.totalPages ?? 1) || rows.length < STATIONS_PAGE_SIZE) break
  }
  return collected
}

const PROVIDER_FETCHERS: Record<
  string,
  (
    backendFetch: $Fetch,
    apiBaseUrl: string,
    headers: Record<string, string>,
    query: FetchQuery,
  ) => Promise<NormalisedLocker[]>
> = {
  acs: _fetchAcsStations,
  boxnow: _fetchBoxNowLockers,
}

export default defineCachedRoute(
  async (event) => {
    const provider = getRouterParam(event, 'provider', { decode: true })?.toLowerCase()
    if (!provider || !(provider in PROVIDER_FETCHERS)) {
      throw createError({
        status: 404,
        statusText: `No bulk-locker fetcher registered for provider '${provider ?? ''}'`,
      })
    }
    const config = useRuntimeConfig()
    const headers = createHeaders(event)
    try {
      const query = await getValidatedQuery(event, zQuery)
      const fetcher = PROVIDER_FETCHERS[provider]!
      const rows = await fetcher(
        useBackendFetch(event),
        config.apiBaseUrl,
        headers,
        { country: query.country?.toUpperCase(), compartmentSize: query.compartmentSize },
      )
      // Empty-poison guard: an empty upstream response (e.g. Django
      // pods came up before the AcsStation table was synced) used to
      // be cached for the full 1h+6h SWR window — leaving the picker
      // map blank long after the next sync had populated rows. Throw
      // so the Nitro cache wrapper does NOT store the empty result:
      // the picker shows its error with a retry, and the first request
      // after the sync fills the cache.
      // A list of one compartment size may be empty for real (no locker in
      // the country has that size): that is the answer, not an outage.
      if (rows.length === 0 && query.compartmentSize === undefined) {
        throw createError({
          status: 503,
          statusText: `Bulk locker catalogue for provider '${provider}' is currently empty — refusing to cache.`,
        })
      }
      return rows
    }
    catch (error) {
      return handleError(event, error)
    }
  },
  {
    maxAge: 60 * 60, // 1h fresh
    staleMaxAge: 60 * 60 * 6, // up to 6h stale-while-revalidate
    name: 'shipping.lockers',
    // ``?refresh=1`` evicts a stale entry (for example an empty one) from
    // prod without rolling the SSR replicas: Nitro marks the entry expired,
    // asks Django again and writes the answer over it. With swr on, the
    // refreshing request may itself still get the stale answer while the
    // refill runs; the next request gets the fresh one. A refill that fails
    // (the empty-catalogue guard above) leaves the entry as it was.
    // It must not be `shouldBypassCache`: Nitro answers a bypassed request
    // from the handler and neither reads nor writes the cache, so the stale
    // entry would stay until its `maxAge`.
    shouldInvalidateCache: event => getQuery(event).refresh === '1',
    getKey: (event) => {
      const provider = getRouterParam(event, 'provider', { decode: true }) ?? 'unknown'
      const url = new URL(event.node.req.url ?? '/', 'http://internal')
      const country = url.searchParams.get('country') ?? 'all'
      // Each size is its own list; a carrier that does not size its
      // lockers is asked without one.
      const size = url.searchParams.get('compartmentSize') ?? 'any'
      return tenantCacheKey(event, `${provider}:${country.toUpperCase()}:${size}`)
    },
  },
)
