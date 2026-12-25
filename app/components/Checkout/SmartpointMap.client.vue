<script lang="ts" setup>
import type { GeoJSONSource, Map as MapLibreMap, Marker, Popup } from 'maplibre-gl'

/**
 * The locker picker's map: every locker of the carrier's catalogue on
 * the platform basemap (`useMapLibre`), clustered.
 *
 * The picker steers the camera: `focus` is the box to show (the
 * search's matches, or the shopper's area), and `null` the whole
 * catalogue. `here` is the point the picker measures from (the\n * shopper's position or a searched address), drawn as a dot. A
 * focus that changes before the map can take it (its style still
 * loading, or hidden on the list tab with no size to fit) is applied as
 * soon as it can.
 *
 * Clusters and lockers are HTML `<button>` markers over a clustered
 * GeoJSON source (MapLibre's HTML-cluster pattern), so each one is in
 * the tab order with an accessible name. Enter on a cluster zooms into
 * it; Enter on a locker opens its popup with focus on "Choose", which
 * emits the locker by `key` (the lockers of one ACS area share an `id`).
 *
 * Client-only (`.client.vue`) and lazy: MapLibre needs a browser, and
 * the picker mounts this only on its map tab, so checkout pays for the
 * library only when a shopper opens the map.
 */
const props = defineProps<{
  /** Bulk locker catalogue from ``carrier.fetchAll(country)``. */
  lockers: Locker[]
  /** ``true`` while the parent is fetching the catalogue. */
  loading?: boolean
  /** The box the camera shows; `null` frames the whole catalogue. */
  focus?: LngLatBox | null
  /** The point the lockers are nearest to (the shopper's position, or
   *  an address they searched for), drawn as a dot named `label`. */
  here?: (GeoPoint & { label: string }) | null
}>()

const emit = defineEmits<{
  selected: [locker: Locker]
  /** The shopper asked for the list instead of the map. */
  showList: []
}>()

const LOCKER_SOURCE = 'lockers'
// A source draws nothing and loads no data without a layer reading it;
// this one is invisible: the markers are HTML.
const LOCKER_ANCHOR_LAYER = 'lockers-anchor'
const CLUSTER_MAX_ZOOM = 14
const CLUSTER_RADIUS = 60
// A focus on a few lockers in one street must not zoom to the doorstep.
const FOCUS_MAX_ZOOM = 15
const FIT_PADDING = 48

const { t } = useI18n()

type PlacedLocker = Locker & { lat: number, lng: number }

const lockersWithCoords = computed(() =>
  props.lockers.filter(
    (l): l is PlacedLocker => typeof l.lat === 'number' && typeof l.lng === 'number',
  ),
)
const lockersByKey = computed(() => new Map(lockersWithCoords.value.map(l => [l.key, l])))
const bounds = computed(() => boundsOf(lockersWithCoords.value))
const camera = computed(() => props.focus ?? bounds.value)

const container = useTemplateRef<HTMLElement>('container')

const { map, state } = useMapLibre(container, {
  mapOptions: () => ({
    bounds: camera.value ?? undefined,
    fitBoundsOptions: { padding: FIT_PADDING, maxZoom: FOCUS_MAX_ZOOM },
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  }),
  carry: [LOCKER_SOURCE],
  onLoad: (instance, maplibre) => {
    instance.touchZoomRotate.disableRotation()
    instance.addControl(new maplibre.NavigationControl({ showCompass: false }))
    instance.addSource(LOCKER_SOURCE, {
      type: 'geojson',
      data: lockerFeatures(),
      cluster: true,
      clusterRadius: CLUSTER_RADIUS,
      clusterMaxZoom: CLUSTER_MAX_ZOOM,
    })
    instance.addLayer({
      id: LOCKER_ANCHOR_LAYER,
      type: 'circle',
      source: LOCKER_SOURCE,
      paint: { 'circle-radius': 0, 'circle-opacity': 0 },
    })
    popup = new maplibre.Popup({ className: 'locker-popup', offset: 20, maxWidth: '18rem', focusAfterOpen: true })
    makeMarker = element => new maplibre.Marker({ element })
    drawHere()
    if (fitPending) fitCamera()
    instance.on('render', () => {
      if (instance.isSourceLoaded(LOCKER_SOURCE)) syncMarkers(instance)
    })
  },
})

function lockerFeatures() {
  return {
    type: 'FeatureCollection' as const,
    features: lockersWithCoords.value.map(locker => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [locker.lng, locker.lat] },
      properties: { key: locker.key },
    })),
  }
}

// Markers on screen, by `c<cluster id>` or `l<locker key>`.
const markers = new Map<string, Marker>()
let popup: Popup | null = null
let makeMarker: ((element: HTMLElement) => Marker) | null = null

const PIN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>'

const MARKER_CLASS = 'flex items-center justify-center rounded-full bg-primary text-(--ui-on-primary) ring-2 ring-(--ui-bg) shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

function clusterButton(instance: MapLibreMap, clusterId: number, count: number, lngLat: [number, number]): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `${MARKER_CLASS} size-10 text-sm font-semibold`
  button.textContent = String(count)
  button.setAttribute('aria-label', t('shipping.locker_picker.cluster_aria_label', { count }))
  button.addEventListener('click', (event) => {
    // The map would read this click as a click on the map itself.
    event.stopPropagation()
    const source = instance.getSource<GeoJSONSource>(LOCKER_SOURCE)
    source?.getClusterExpansionZoom(clusterId).then((zoom) => {
      instance.easeTo({ center: lngLat, zoom })
      // The cluster's button is gone once the map zooms in; the canvas
      // keeps keyboard focus, where arrows pan and Tab reaches the
      // lockers it split into.
      instance.once('moveend', () => instance.getCanvas().focus())
    }).catch((error: unknown) => {
      log.warn({ tag: 'maps', message: 'cluster expansion failed', error })
    })
  })
  return button
}

function lockerButton(instance: MapLibreMap, locker: PlacedLocker): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `${MARKER_CLASS} size-8`
  button.innerHTML = PIN_SVG
  button.setAttribute('aria-label', `${locker.name}, ${locker.addressLine1}, ${locker.postalCode} ${locker.city}`)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    openPopup(instance, locker)
  })
  return button
}

function openPopup(instance: MapLibreMap, locker: PlacedLocker): void {
  if (!popup) return
  const content = document.createElement('div')
  content.className = 'flex flex-col gap-0.5 text-sm'
  const line = (text: string, className: string) => {
    const element = document.createElement('span')
    element.className = className
    element.textContent = text
    content.append(element)
  }
  line(locker.name, 'font-semibold text-highlighted')
  line(locker.addressLine1, 'text-toned')
  line(`${locker.postalCode} ${locker.city}`, 'text-xs text-toned')
  if (locker.workingHours) line(locker.workingHours, 'mt-1 text-xs text-muted')
  if (locker.limitedAvailability) line(t('shipping.locker_picker.limited_availability'), 'mt-1 text-xs font-medium text-warning')
  const choose = document.createElement('button')
  choose.type = 'button'
  choose.className = 'mt-2 w-full cursor-pointer rounded-md bg-primary px-3 py-2 text-sm font-semibold text-(--ui-on-primary) hover:bg-(--ui-primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
  choose.textContent = t('shipping.locker_picker.choose', { carrier: '' }).trim()
  // By key: the lockers of one ACS area share their `id`.
  choose.addEventListener('click', () => {
    const picked = lockersByKey.value.get(locker.key)
    if (picked) emit('selected', picked)
  })
  content.append(choose)
  popup.setLngLat([locker.lng, locker.lat]).setDOMContent(content).addTo(instance)
}

function syncMarkers(instance: MapLibreMap): void {
  if (!makeMarker) return
  const seen = new Set<string>()
  for (const feature of instance.querySourceFeatures(LOCKER_SOURCE)) {
    if (feature.geometry.type !== 'Point') continue
    const [lng, lat] = feature.geometry.coordinates
    if (typeof lng !== 'number' || typeof lat !== 'number') continue
    const properties = feature.properties
    let id: string
    let build: () => HTMLElement
    if (properties.cluster) {
      const clusterId = Number(properties.cluster_id)
      const count = Number(properties.point_count)
      id = `c${clusterId}`
      build = () => clusterButton(instance, clusterId, count, [lng, lat])
    }
    else {
      const locker = lockersByKey.value.get(String(properties.key))
      if (!locker) continue
      id = `l${locker.key}`
      build = () => lockerButton(instance, locker)
    }
    // A feature can sit in two tiles at once; one marker each.
    if (seen.has(id)) continue
    seen.add(id)
    if (markers.has(id)) continue
    markers.set(id, makeMarker(build()).setLngLat([lng, lat]).addTo(instance))
  }
  for (const [id, marker] of markers) {
    if (seen.has(id)) continue
    marker.remove()
    markers.delete(id)
  }
}

const HERE_CLASS = 'block size-4 rounded-full bg-secondary ring-4 ring-(--ui-secondary)/25 shadow-md'
let hereMarker: Marker | null = null

// The shopper's dot: no button, nothing to choose, so out of the tab
// order, but named for a screen reader that reads the map's markers.
function drawHere(): void {
  const instance = map.value
  hereMarker?.remove()
  hereMarker = null
  if (!instance || !makeMarker || !props.here) return
  const dot = document.createElement('span')
  dot.className = HERE_CLASS
  dot.setAttribute('role', 'img')
  dot.setAttribute('aria-label', props.here.label)
  hereMarker = makeMarker(dot).setLngLat([props.here.lng, props.here.lat]).addTo(instance)
}

let fitPending = false

// A camera the map cannot take yet (its style still loading, or hidden
// on the list tab with no size to fit) is taken when it can.
function fitCamera(): void {
  const instance = map.value
  if (!camera.value) return
  if (!instance || state.value !== 'ready') {
    fitPending = true
    return
  }
  const canvas = instance.getContainer()
  if (canvas.clientWidth === 0 || canvas.clientHeight === 0) {
    fitPending = true
    return
  }
  fitPending = false
  instance.fitBounds(camera.value, { padding: FIT_PADDING, maxZoom: FOCUS_MAX_ZOOM })
}

watch(camera, fitCamera)
watch(() => props.here, drawHere)

useResizeObserver(container, ([entry]) => {
  if (!fitPending || !entry || entry.contentRect.width === 0 || entry.contentRect.height === 0) return
  map.value?.resize()
  fitCamera()
})

function clearMarkers(): void {
  for (const marker of markers.values()) marker.remove()
  markers.clear()
}

// A new catalogue (another country, a refresh) replaces the data, and
// the markers rebuild from the new clusters; `camera` follows it.
watch(lockersWithCoords, () => {
  const instance = map.value
  if (!instance || state.value !== 'ready') return
  popup?.remove()
  clearMarkers()
  instance.getSource<GeoJSONSource>(LOCKER_SOURCE)?.setData(lockerFeatures())
})
</script>

<template>
  <div class="relative size-full">
    <div
      v-if="state === 'unavailable'"
      role="status"
      class="
        flex size-full flex-col items-center justify-center gap-3 p-4
        text-center
      "
    >
      <UIcon name="i-lucide-map-pin-off" class="size-10 text-muted" />
      <p class="text-sm font-medium text-toned">
        {{ t('shipping.locker_picker.map_unavailable') }}
      </p>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-list"
        :label="t('shipping.locker_picker.show_list')"
        @click="() => emit('showList')"
      />
    </div>

    <USkeleton v-else-if="loading" class="size-full" />

    <div
      v-else-if="lockersWithCoords.length === 0"
      role="status"
      class="
        flex size-full flex-col items-center justify-center gap-2 p-4
        text-center
      "
    >
      <UIcon name="i-lucide-map-pin-off" class="size-10 text-muted" />
      <p class="text-sm font-medium text-toned">
        {{ t('shipping.locker_picker.no_results_in_area') }}
      </p>
    </div>

    <template v-else>
      <!-- First in the tab order: the same lockers as a list, for a
           shopper who would rather not use the map. -->
      <UButton
        class="
          sr-only
          focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2
          focus-visible:left-2 focus-visible:z-10
        "
        color="neutral"
        variant="solid"
        size="sm"
        icon="i-lucide-list"
        :label="t('shipping.locker_picker.show_list')"
        @click="() => emit('showList')"
      />
      <div ref="container" class="size-full" />
    </template>
  </div>
</template>

<style>
.locker-popup .maplibregl-popup-content {
  background: var(--ui-bg);
  color: var(--ui-text);
  border-radius: var(--ui-radius);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
}

.locker-popup .maplibregl-popup-tip {
  display: none;
}

.locker-popup .maplibregl-popup-close-button {
  color: var(--ui-text-muted);
}
</style>
