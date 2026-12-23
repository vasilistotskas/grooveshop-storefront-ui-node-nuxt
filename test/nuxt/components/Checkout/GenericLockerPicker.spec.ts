import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CheckoutGenericLockerPicker from '~/components/Checkout/GenericLockerPicker.vue'
import WebsideCheckoutGenericLockerPicker from '~/components/variants/webside/Checkout/GenericLockerPicker.vue'
import type { Locker, LockerQuery, ShippingCarrier } from '~~/shared/shipping/interfaces'
import { acsLockerKey } from '~~/shared/shipping/providers/acs'
import { LOCKER_LIST_LIMIT } from '~/composables/useLockerPicker'
import { trees } from '~~/test/helpers/trees'

/**
 * The carrier-agnostic locker picker (ACS today). It reads the carrier's
 * whole catalogue through the adapter's `fetchAll`, so a fake carrier is
 * the boundary here, and the browser's Geolocation and Permissions APIs
 * are the other one. The modal teleports to `body`, which is why its
 * content is read from the document.
 */

/**
 * The map is its own client-only component, rendered as
 * `<LazyCheckoutSmartpointMap>` — a direct async import no stub key
 * matches — so its module is mocked to keep MapLibre out of the run. The
 * stub shows what the picker tells the map (where to look, where the
 * shopper is), and its one button stands for the map's "show the list".
 */
vi.mock('~/components/Checkout/SmartpointMap.client.vue', () => ({
  default: {
    props: ['lockers', 'loading', 'focus', 'here'],
    emits: ['showList'],
    template: `<div data-test="map" :data-focus="JSON.stringify(focus ?? null)" :data-here="JSON.stringify(here ?? null)" :data-count="lockers.length">
      <button type="button" data-test="map-show-list" @click="$emit('showList')" />
    </div>`,
  },
}))

const t = (key: string, params: Record<string, unknown> = {}) => useNuxtApp().$i18n.t(key, params)
const tp = (key: string, params: Record<string, unknown> = {}) => t(`shipping.locker_picker.${key}`, params)

const DEBOUNCE_MS = 200

function locker(id: string, name: string, place: { city?: string, postalCode?: string, lat?: number, lng?: number, branchCode?: string } = {}): Locker {
  const branchCode = place.branchCode ?? null
  return {
    key: acsLockerKey(id, branchCode),
    id,
    branchCode,
    name,
    addressLine1: 'Φιλελλήνων 4',
    addressLine2: null,
    city: place.city ?? 'Αθήνα',
    postalCode: place.postalCode ?? '10557',
    countryCode: 'GR',
    lat: place.lat ?? 37.97,
    lng: place.lng ?? 23.73,
    workingHours: null,
    maxWeightKg: null,
    raw: {},
  }
}

const SYNTAGMA = locker('GR-1', 'Smartpoint Σύνταγμα', { postalCode: '10557', lat: 37.9755, lng: 23.7348 })
const KOLONAKI = locker('GR-2', 'Smartpoint Κολωνάκι', { city: 'Κολωνάκι', postalCode: '10673', lat: 37.9779, lng: 23.7433 })
const KIFISIA = locker('GR-3', 'Smartpoint Κηφισιά', { city: 'Κηφισιά', postalCode: '14561', lat: 38.0736, lng: 23.8114 })
const THESSALONIKI = locker('GR-4', 'Smartpoint Καμάρα', { city: 'Θεσσαλονίκη', postalCode: '54622', lat: 40.6325, lng: 22.9517 })
const CATALOGUE = [KIFISIA, THESSALONIKI, KOLONAKI, SYNTAGMA]

function fakeCarrier(overrides: Partial<ShippingCarrier> = {}): ShippingCarrier {
  return {
    code: 'acs',
    label: 'ACS Courier',
    formFieldName: 'acsStationExternalId',
    sizesLockers: false,
    fetchAll: vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve(CATALOGUE)),
    applyToFormState: vi.fn(),
    readLockerId: () => null,
    readSelectedLocker: () => null,
    ...overrides,
  }
}

// The browser's location APIs, as the test sets them per case.
const geo = vi.hoisted(() => ({
  permission: 'prompt' as PermissionState,
  getCurrentPosition: null as unknown as ReturnType<typeof vi.fn>,
}))

function answerWith(outcome: { at: { lat: number, lng: number } } | { error: number }): void {
  geo.getCurrentPosition.mockImplementation((ok: PositionCallback, fail: PositionErrorCallback) => {
    if ('at' in outcome) {
      ok({ coords: { latitude: outcome.at.lat, longitude: outcome.at.lng } } as GeolocationPosition)
      return
    }
    fail({ code: outcome.error, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError)
  })
}

function installLocation(): void {
  geo.getCurrentPosition = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: geo.getCurrentPosition },
  })
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: () => Promise.resolve(Object.assign(new EventTarget(), { state: geo.permission })) },
  })
}

function removeLocation(): void {
  Reflect.deleteProperty(navigator, 'geolocation')
  Reflect.deleteProperty(navigator, 'permissions')
}

const body = () => new DOMWrapper(document.body)
const inBody = (text: string) => document.body.textContent?.includes(text) ?? false
const searchInput = () => body().find(`input[aria-label="${tp('search_label')}"]`)
const locationButton = () => body().findAll('button').find(b => b.attributes('aria-label') === tp('use_location'))
const tab = (label: string) => body().findAll('[role="tab"]').find(item => item.text().includes(label))!
const mapStub = () => body().find('[data-test="map"]')
const rowNames = () => body().findAll('#locker-list li button .font-semibold').map(row => row.text())
const rowButton = (name: string) => body().findAll('#locker-list button').find(b => b.text().includes(name))

describe.each(trees(CheckoutGenericLockerPicker, WebsideCheckoutGenericLockerPicker))('$tree Checkout/GenericLockerPicker', ({ C }) => {
  beforeEach(() => {
    geo.permission = 'prompt'
    installLocation()
  })

  afterEach(() => {
    vi.useRealTimers()
    removeLocation()
  })

  /** Mounted closed, then opened: the catalogue loads on the open transition. */
  async function openPicker(carrier: ShippingCarrier, props: Record<string, unknown> = {}): Promise<VueWrapper> {
    const wrapper = await mountSuspended(C, {
      route: false,
      props: { open: false, carrier, countryCode: 'GR', ...props },
    })
    await wrapper.setProps({ open: true })
    await flushPromises()
    return wrapper
  }

  async function showList(): Promise<void> {
    await tab(tp('tab_list')).trigger('mousedown', { button: 0 })
    await tab(tp('tab_list')).trigger('click')
    await flushPromises()
  }

  async function search(text: string): Promise<void> {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await searchInput().setValue(text)
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    vi.useRealTimers()
    await flushPromises()
  }

  it('is a dialog named after the carrier', async () => {
    await openPicker(fakeCarrier())

    const name = document.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')
    expect(document.getElementById(name ?? '')?.textContent?.trim()).toBe(tp('modal_title', { carrier: 'ACS Courier' }))
  })

  it('opens on the map with the search above it, loading the catalogue once for the country', async () => {
    const carrier = fakeCarrier()

    await openPicker(carrier, { countryCode: 'cy' })

    expect(tab(tp('tab_map')).attributes('aria-selected')).toBe('true')
    expect(searchInput().exists()).toBe(true)
    expect(carrier.fetchAll).toHaveBeenCalledTimes(1)
    expect(carrier.fetchAll).toHaveBeenCalledWith({ country: 'CY', compartmentSize: null }, expect.any(AbortSignal))
    await vi.waitFor(() => expect(mapStub().attributes('data-count')).toBe(String(CATALOGUE.length)))
  })

  // The picker is mounted, closed, with the selected-locker card on
  // every shipping step; only an open picker may pay for the catalogue.
  it('loads nothing and asks for no position while it is closed', async () => {
    geo.permission = 'granted'
    const carrier = fakeCarrier()

    await mountSuspended(C, { route: false, props: { open: false, carrier, countryCode: 'GR' } })
    await flushPromises()

    expect(carrier.fetchAll).not.toHaveBeenCalled()
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('loads the catalogue again after a close cut the first load short', async () => {
    const fetchAll = vi.fn((_query: LockerQuery, signal?: AbortSignal) => new Promise<Locker[]>((resolve, reject) => {
      if (fetchAll.mock.calls.length > 1) return resolve(CATALOGUE)
      signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))
    const wrapper = await openPicker(fakeCarrier({ fetchAll }))

    await wrapper.setProps({ open: false })
    await flushPromises()
    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(fetchAll).toHaveBeenCalledTimes(2)
  })

  it('finds lockers by what the shopper types, whatever its case and accents', async () => {
    await openPicker(fakeCarrier())
    await showList()

    await search('ΚΟΛΩΝΑΚΙ')
    expect(rowNames()).toEqual([KOLONAKI.name])

    await search('θεσσαλονικη')
    expect(rowNames()).toEqual([THESSALONIKI.name])

    await search('105')
    expect(rowNames()).toEqual([SYNTAGMA.name])
  })

  it('moves the map to the matching lockers', async () => {
    await openPicker(fakeCarrier())
    await vi.waitFor(() => expect(mapStub().exists()).toBe(true))
    expect(JSON.parse(mapStub().attributes('data-focus')!)).toBeNull()

    await search('Κηφισιά')

    expect(JSON.parse(mapStub().attributes('data-focus')!)).toEqual([KIFISIA.lng, KIFISIA.lat, KIFISIA.lng, KIFISIA.lat])
  })

  it('says so when nothing matches', async () => {
    await openPicker(fakeCarrier())
    await showList()

    await search('Πάτρα')

    expect(rowNames()).toEqual([])
    expect(inBody(tp('empty_title'))).toBe(true)
  })

  it('starts from the checkout postcode: the nearest lockers first, and the map around them', async () => {
    await openPicker(fakeCarrier(), { initialPostalCode: '10557' })
    await showList()

    expect(inBody(tp('nearest_to_postcode', { postalCode: '10557' }))).toBe(true)
    expect(rowNames()).toEqual([SYNTAGMA.name, KOLONAKI.name, KIFISIA.name, THESSALONIKI.name])
    const [west, south, east, north] = JSON.parse(mapStub().attributes('data-focus')!) as number[]
    expect(south).toBeCloseTo(SYNTAGMA.lat!, 6)
    expect(north).toBeCloseTo(THESSALONIKI.lat!, 6)
    expect(west).toBeCloseTo(THESSALONIKI.lng!, 6)
    expect(east).toBeCloseTo(KIFISIA.lng!, 6)
    // A postcode is an area, not the shopper: no "you are here" dot.
    expect(JSON.parse(mapStub().attributes('data-here')!)).toBeNull()
  })

  it('opens again on the postcode view at once, not on the previous search', async () => {
    const wrapper = await openPicker(fakeCarrier(), { initialPostalCode: '10557' })
    await showList()
    await search('κηφισια')
    expect(rowNames()).toEqual([KIFISIA.name])

    // The debounce stands still: nothing may wait for it.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await wrapper.setProps({ open: false })
    await flushPromises()
    await wrapper.setProps({ open: true })
    await flushPromises()
    await showList()

    expect(inBody(tp('nearest_to_postcode', { postalCode: '10557' }))).toBe(true)
    expect(rowNames()).toEqual([SYNTAGMA.name, KOLONAKI.name, KIFISIA.name, THESSALONIKI.name])
  })

  it('asks the shopper to search when it has nothing to start from', async () => {
    await openPicker(fakeCarrier())
    await showList()

    expect(rowNames()).toEqual([])
    expect(inBody(tp('search_prompt_title'))).toBe(true)
  })

  it('says how many it left out when a search matches more than the list shows', async () => {
    const many = Array.from({ length: LOCKER_LIST_LIMIT + 5 }, (_, i) => locker('ATH', `Smartpoint Αθήνα ${i}`, { branchCode: String(i) }))
    await openPicker(fakeCarrier({ fetchAll: vi.fn(() => Promise.resolve(many)) }))
    await showList()

    await search('αθηνα')

    expect(rowNames()).toHaveLength(LOCKER_LIST_LIMIT)
    expect(inBody(tp('results_more', { shown: LOCKER_LIST_LIMIT, total: many.length }))).toBe(true)
  })

  it('hands back the locker the shopper picks and closes, among lockers of one ACS area', async () => {
    const sameArea = [
      locker('ATH', 'Smartpoint Σύνταγμα', { branchCode: '001' }),
      locker('ATH', 'Smartpoint Μοναστηράκι', { branchCode: '002' }),
    ]
    const wrapper = await openPicker(fakeCarrier({ fetchAll: vi.fn(() => Promise.resolve(sameArea)) }))
    await showList()
    await search('smartpoint')

    await rowButton('Smartpoint Μοναστηράκι')!.trigger('click')

    expect(wrapper.emitted('selected')).toEqual([[sameArea[1]]])
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('shows the error with a retry that loads the catalogue again', async () => {
    const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) =>
      fetchAll.mock.calls.length === 1 ? Promise.reject(new Error('503')) : Promise.resolve(CATALOGUE))
    await openPicker(fakeCarrier({ fetchAll }))
    expect(inBody(tp('error'))).toBe(true)

    await body().findAll('button').find(b => b.text() === tp('retry'))!.trigger('click')
    await flushPromises()

    expect(fetchAll).toHaveBeenCalledTimes(2)
    expect(inBody(tp('error'))).toBe(false)
  })

  it('drops another country\'s lockers when the new country\'s catalogue fails to load', async () => {
    const fetchAll = vi.fn(({ country }: LockerQuery, _signal?: AbortSignal) =>
      country === 'GR' ? Promise.resolve(CATALOGUE) : Promise.reject(new Error('503')))
    const wrapper = await openPicker(fakeCarrier({ fetchAll }))
    await wrapper.setProps({ open: false })
    await flushPromises()

    await wrapper.setProps({ countryCode: 'CY' })
    await wrapper.setProps({ open: true })
    await flushPromises()
    await showList()
    await search('smartpoint')

    expect(fetchAll).toHaveBeenLastCalledWith({ country: 'CY', compartmentSize: null }, expect.any(AbortSignal))
    expect(inBody(tp('error'))).toBe(true)
    expect(rowNames()).toEqual([])
    expect(mapStub().attributes('data-count')).toBe('0')
  })

  it('follows a country change while it is open, and an older answer cannot bring the old lockers back', async () => {
    let answerGreece: (rows: Locker[]) => void = () => {}
    const cyprus = [locker('CY-1', 'Smartpoint Λευκωσία', { city: 'Λευκωσία', postalCode: '1010', lat: 35.17, lng: 33.36 })]
    const fetchAll = vi.fn(({ country }: LockerQuery, _signal?: AbortSignal) =>
      country === 'GR' ? new Promise<Locker[]>((resolve) => { answerGreece = resolve }) : Promise.resolve(cyprus))
    const wrapper = await openPicker(fakeCarrier({ fetchAll }))

    await wrapper.setProps({ countryCode: 'CY' })
    await flushPromises()
    answerGreece(CATALOGUE)
    await flushPromises()
    await showList()
    await search('smartpoint')

    expect(fetchAll).toHaveBeenLastCalledWith({ country: 'CY', compartmentSize: null }, expect.any(AbortSignal))
    expect(rowNames()).toEqual(['Smartpoint Λευκωσία'])
  })

  // #204: a carrier that sizes its lockers (BOX NOW) lists only the ones
  // with a compartment of the cart's size, which the quote names.
  describe('a carrier that sizes its lockers', () => {
    const sized = (fetchAll: ShippingCarrier['fetchAll']) => fakeCarrier({ sizesLockers: true, fetchAll })

    it('asks for the lockers of the cart\'s size', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve(CATALOGUE))

      await openPicker(sized(fetchAll), { compartmentSize: 2 })

      expect(fetchAll).toHaveBeenCalledWith({ country: 'GR', compartmentSize: 2 }, expect.any(AbortSignal))
    })

    it('waits, loading, for the quote to name the size, then asks', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve(CATALOGUE))
      const wrapper = await openPicker(sized(fetchAll), { compartmentSize: null, awaitingSize: true })

      expect(fetchAll).not.toHaveBeenCalled()
      expect(inBody(tp('error'))).toBe(false)

      await wrapper.setProps({ compartmentSize: 1, awaitingSize: false })
      await flushPromises()

      expect(fetchAll).toHaveBeenCalledExactlyOnceWith({ country: 'GR', compartmentSize: 1 }, expect.any(AbortSignal))
      await vi.waitFor(() => expect(mapStub().attributes('data-count')).toBe(String(CATALOGUE.length)))
    })

    // On BOX NOW's stage network the quote names no size: every locker.
    it('lists every locker when the quote names no size', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve(CATALOGUE))

      await openPicker(sized(fetchAll), { compartmentSize: null, awaitingSize: false })

      expect(fetchAll).toHaveBeenCalledExactlyOnceWith({ country: 'GR', compartmentSize: null }, expect.any(AbortSignal))
      await vi.waitFor(() => expect(mapStub().attributes('data-count')).toBe(String(CATALOGUE.length)))
    })

    it('says no locker fits when none has a compartment of the cart\'s size', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve([] as Locker[]))
      await openPicker(sized(fetchAll), { compartmentSize: 3 })
      await showList()

      await vi.waitFor(() => expect(inBody(tp('none_fit_title'))).toBe(true))
      expect(inBody(tp('error'))).toBe(false)
    })

    it('asks again when the cart\'s size changes, and drops the other size\'s lockers', async () => {
      const large = [locker('L-1', 'Locker μεγάλο', { lat: 37.98, lng: 23.73 })]
      const fetchAll = vi.fn(({ compartmentSize }: LockerQuery, _signal?: AbortSignal) =>
        Promise.resolve(compartmentSize === 3 ? large : CATALOGUE))
      const wrapper = await openPicker(sized(fetchAll), { compartmentSize: 1 })

      await wrapper.setProps({ compartmentSize: 3 })
      await flushPromises()

      expect(fetchAll).toHaveBeenLastCalledWith({ country: 'GR', compartmentSize: 3 }, expect.any(AbortSignal))
      await vi.waitFor(() => expect(mapStub().attributes('data-count')).toBe('1'))
    })

    // A UModal's `dismissible` is the contract here: whether a click
    // outside or Escape may close the picker.
    const dismissible = (wrapper: VueWrapper) => wrapper.findComponent({ name: 'UModal' }).props('dismissible')

    it('may be closed while it waits for the quote to name the size, not while lockers load', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => new Promise<Locker[]>(() => {}))
      const wrapper = await openPicker(sized(fetchAll), { compartmentSize: null, awaitingSize: true })

      expect(dismissible(wrapper)).toBe(true)

      await wrapper.setProps({ compartmentSize: 2, awaitingSize: false })
      await flushPromises()

      expect(fetchAll).toHaveBeenCalledOnce()
      expect(dismissible(wrapper)).toBe(false)
    })

    it('never leaves another carrier\'s lockers choosable', async () => {
      const wrapper = await openPicker(fakeCarrier())
      await vi.waitFor(() => expect(mapStub().attributes('data-count')).toBe(String(CATALOGUE.length)))
      await wrapper.setProps({ open: false })

      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve(CATALOGUE))
      await wrapper.setProps({ carrier: fakeCarrier({ code: 'boxnow', sizesLockers: true, fetchAll }), compartmentSize: null, awaitingSize: true })
      await wrapper.setProps({ open: true })
      await flushPromises()

      expect(fetchAll).not.toHaveBeenCalled()
      expect(mapStub().attributes('data-count')).toBe('0')
    })

    it('says which lockers have few free compartments', async () => {
      const fetchAll = vi.fn((_query: LockerQuery, _signal?: AbortSignal) => Promise.resolve([
        { ...KIFISIA, limitedAvailability: true },
        THESSALONIKI,
      ]))
      await openPicker(sized(fetchAll), { compartmentSize: 1 })
      await showList()
      await search('smartpoint')

      const limited = useNuxtApp().$i18n.t('shipping.locker_picker.limited_availability')
      expect(rowButton(KIFISIA.name)!.text()).toContain(limited)
      expect(rowButton(THESSALONIKI.name)!.text()).not.toContain(limited)
    })
  })

  it('shows the server\'s reason when it refuses the catalogue', async () => {
    const refusal = Object.assign(new Error('429'), { status: 429, data: { detail: 'Δοκιμάστε ξανά σε 30 δευτερόλεπτα.' } })
    await openPicker(fakeCarrier({ fetchAll: vi.fn(() => Promise.reject(refusal)) }))

    expect(inBody('Δοκιμάστε ξανά σε 30 δευτερόλεπτα.')).toBe(true)
  })

  it('closes from its close button', async () => {
    const wrapper = await openPicker(fakeCarrier())

    // The component's own `close` label.
    const close = body().findAll('button[aria-label="Κλείσιμο"]')
    expect(close).toHaveLength(1)
    await close[0]!.trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('switches to the list when the map asks for it', async () => {
    await openPicker(fakeCarrier())
    expect(tab(tp('tab_list')).attributes('aria-selected')).toBe('false')

    await vi.waitFor(() => expect(body().find('[data-test="map-show-list"]').exists()).toBe(true))
    await body().find('[data-test="map-show-list"]').trigger('click')
    await flushPromises()

    expect(tab(tp('tab_list')).attributes('aria-selected')).toBe('true')
  })

  describe('an address that names no locker', () => {
    const GEOCODE_WAIT_MS = 700
    const KALAMA = { lat: 38.00785, lng: 23.71865, label: 'ΚΑΛΑΜΑ 25, ΑΘΗΝΑ' }

    async function searchAddress(text: string): Promise<void> {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await searchInput().setValue(text)
      await vi.advanceTimersByTimeAsync(GEOCODE_WAIT_MS)
      vi.useRealTimers()
      await flushPromises()
    }

    it('is placed by the carrier, with the checkout city when it needs one, and lists the lockers nearest it', async () => {
      const geocode = vi.fn((address: string, _signal?: AbortSignal) =>
        Promise.resolve(address.endsWith('Αθήνα') ? KALAMA : null))
      await openPicker(fakeCarrier({ geocode }), { initialPostalCode: '54622', initialCity: 'Αθήνα' })
      await showList()

      await searchAddress('kalama 25')

      expect(geocode.mock.calls.map(([address]) => address)).toEqual(['kalama 25', 'kalama 25 Αθήνα'])
      expect(inBody(tp('nearest_to_address', { address: KALAMA.label }))).toBe(true)
      expect(rowNames()).toEqual([SYNTAGMA.name, KOLONAKI.name, KIFISIA.name, THESSALONIKI.name])
      expect(JSON.parse(mapStub().attributes('data-here')!)).toEqual({ lat: KALAMA.lat, lng: KALAMA.lng, label: KALAMA.label })
    })

    it('stops a lookup the moment the text changes, before its retry with the city', async () => {
      const signals: AbortSignal[] = []
      const geocode = vi.fn((_address: string, signal?: AbortSignal) => {
        signals.push(signal!)
        return new Promise<null>((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted, as ofetch wraps it')))
        })
      })
      await openPicker(fakeCarrier({ geocode }), { initialCity: 'Αθήνα' })
      await searchAddress('kalama 25')
      expect(geocode).toHaveBeenCalledTimes(1)

      await searchInput().setValue('kalama 2')
      await flushPromises()

      expect(signals[0]!.aborted).toBe(true)
      expect(geocode).toHaveBeenCalledTimes(1)
    })

    it('asks nothing once the picker is closed, even for text typed just before', async () => {
      const geocode = vi.fn(() => Promise.resolve(KALAMA))
      const wrapper = await openPicker(fakeCarrier({ geocode }))
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await searchInput().setValue('kalama 25')

      await wrapper.setProps({ open: false })
      await vi.advanceTimersByTimeAsync(GEOCODE_WAIT_MS)

      expect(geocode).not.toHaveBeenCalled()
    })

    it('asks once per text: a miss is remembered for the opening', async () => {
      const geocode = vi.fn((_address: string, _signal?: AbortSignal) => Promise.resolve(null))
      await openPicker(fakeCarrier({ geocode }))

      await searchAddress('αβγδε 99')
      await searchAddress('αβγδε 9')
      await searchAddress('αβγδε 99')

      expect(geocode.mock.calls.map(([address]) => address)).toEqual(['αβγδε 99', 'αβγδε 9'])
    })

    it('waits for the lookup instead of saying nothing was found', async () => {
      await openPicker(fakeCarrier({ geocode: vi.fn(() => new Promise<null>(() => {})) }))
      await showList()

      await search('kalama 25')

      expect(inBody(tp('empty_title'))).toBe(false)
    })

    it('is not looked up while the search names lockers', async () => {
      const geocode = vi.fn(() => Promise.resolve(KALAMA))
      await openPicker(fakeCarrier({ geocode }))
      await showList()

      await searchAddress('κολωνακι')

      expect(geocode).not.toHaveBeenCalled()
      expect(rowNames()).toEqual([KOLONAKI.name])
    })

    it('keeps the map where it was when nothing is found', async () => {
      await openPicker(fakeCarrier({ geocode: vi.fn(() => Promise.resolve(null)) }), { initialPostalCode: '10557' })
      await vi.waitFor(() => expect(mapStub().exists()).toBe(true))
      const before = mapStub().attributes('data-focus')
      expect(JSON.parse(before!)).not.toBeNull()

      await searchAddress('αβγδε 99')

      expect(mapStub().attributes('data-focus')).toBe(before)
      await showList()
      expect(inBody(tp('empty_title'))).toBe(true)
    })

    it('keeps the map on the last search when nothing is found and there is nothing to start from', async () => {
      await openPicker(fakeCarrier({ geocode: vi.fn(() => Promise.resolve(null)) }))
      await vi.waitFor(() => expect(mapStub().exists()).toBe(true))
      await searchAddress('κηφισια')
      const onKifisia = mapStub().attributes('data-focus')
      expect(JSON.parse(onKifisia!)).toEqual([KIFISIA.lng, KIFISIA.lat, KIFISIA.lng, KIFISIA.lat])

      await searchAddress('αβγδε 99')

      expect(mapStub().attributes('data-focus')).toBe(onKifisia)
    })
  })

  describe('the shopper\'s location', () => {
    it('replaces the search: the map and the list follow the shopper', async () => {
      answerWith({ at: { lat: 38.07, lng: 23.81 } })
      await openPicker(fakeCarrier())
      await showList()
      await search('θεσσαλονικη')
      expect(rowNames()).toEqual([THESSALONIKI.name])

      await locationButton()!.trigger('click')
      await flushPromises()

      expect((searchInput().element as HTMLInputElement).value).toBe('')
      expect(inBody(tp('nearest_to_you'))).toBe(true)
      expect(rowNames()[0]).toBe(KIFISIA.name)
    })

    const NEAR_KIFISIA = { lat: 38.07, lng: 23.81 }

    it('asks for it only on the shopper\'s click, then shows the nearest lockers around them', async () => {
      answerWith({ at: NEAR_KIFISIA })
      await openPicker(fakeCarrier(), { initialPostalCode: '10557' })
      expect(geo.getCurrentPosition).not.toHaveBeenCalled()

      await locationButton()!.trigger('click')
      await flushPromises()
      await showList()

      expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1)
      expect(inBody(tp('nearest_to_you'))).toBe(true)
      expect(rowNames()[0]).toBe(KIFISIA.name)
      expect(JSON.parse(mapStub().attributes('data-here')!)).toEqual({ ...NEAR_KIFISIA, label: tp('your_location') })
    })

    it('centres on its own when the shopper already allowed it', async () => {
      geo.permission = 'granted'
      answerWith({ at: NEAR_KIFISIA })

      await openPicker(fakeCarrier())
      await vi.waitFor(() => expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1))
      await flushPromises()

      expect(JSON.parse(mapStub().attributes('data-here')!)).toEqual({ ...NEAR_KIFISIA, label: tp('your_location') })
    })

    it.each([
      ['denied', 1, 'location_denied'],
      ['unavailable', 2, 'location_unavailable'],
      ['timed out', 3, 'location_unavailable'],
    ])('explains a location that was %s and keeps the search working', async (_case, code, message) => {
      answerWith({ error: code })
      await openPicker(fakeCarrier())

      await locationButton()!.trigger('click')
      await flushPromises()

      expect(inBody(tp(message))).toBe(true)
      await showList()
      await search('κολωνακι')
      expect(rowNames()).toEqual([KOLONAKI.name])
    })

    it('offers no location button in a browser without geolocation, and the search still works', async () => {
      removeLocation()
      await openPicker(fakeCarrier())

      expect(locationButton()).toBeUndefined()
      await showList()
      await search('κολωνακι')
      expect(rowNames()).toEqual([KOLONAKI.name])
    })
  })
})
