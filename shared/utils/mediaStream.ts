import { hasProtocol, joinURL } from 'ufo'

/**
 * Derive the path portion of the Media Stream service URL (e.g.
 * ``/media_stream-image``) from a full origin+path env value such as
 * ``NUXT_PUBLIC_MEDIA_STREAM_PATH``.
 *
 * The path segment is a fixed route on the media-stream service — never
 * tenant-configurable. Only the ORIGIN varies per tenant
 * (``TenantConfig.assetsDomain``); {@link mediaStreamBaseUrl} combines the two.
 */
export function extractMediaStreamPath(
  fullUrl: string | undefined,
  fallback = '/media_stream-image',
): string {
  if (!fullUrl) return fallback
  if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
    return fullUrl || fallback
  }
  try {
    return new URL(fullUrl).pathname || fallback
  }
  catch {
    const match = fullUrl.match(/https?:\/\/[^/]+(\/.*)/)
    return match?.[1] || fallback
  }
}

/**
 * The Media Stream base URL for one store: its own ``assetsDomain`` on the
 * service's fixed path, else the configured platform URL (an infra
 * endpoint, not a merchant credential, so that fallback is intentional).
 */
export function mediaStreamBaseUrl(
  assetsDomain: string | null | undefined,
  configuredUrl: string | undefined,
): string {
  if (assetsDomain) {
    return `https://${assetsDomain}${extractMediaStreamPath(configuredUrl)}`
  }
  return configuredUrl || ''
}

/**
 * Every segment of a Media Stream image URL after the source path. The
 * service's route makes each one mandatory
 * (``…/:width/:height/:fit/:position/:background/:trimThreshold/:quality.:format``);
 * a URL without them is a 404. ``0`` for width or height leaves that axis
 * unconstrained. Numeric fields accept strings because @nuxt/image's
 * ``ImageModifiers`` types them ``number | string``; they are written as given.
 */
export interface MediaStreamVariant {
  width: number | string
  height: number | string
  fit: string
  position: string
  background: string
  trimThreshold: number | string
  quality: number | string
  format: string
}

/**
 * The product image every search surface is given: the sitemap's
 * ``<image:loc>`` and the product's structured data. It is the exact variant
 * the agent gateway puts in the Google and Meta catalogue feeds
 * (``FEED_IMAGE_URL_TEMPLATE`` in grooveshop-agent-gateway
 * ``internal/config/config.go``), because Google asks for an image to be
 * referenced consistently by one URL. Contained on white, uncropped: Google
 * prefers product photos "against a white background", 1:1 is one of its
 * recommended aspect ratios, and 1000×1000 is well above its 50K-pixel
 * minimum. Change it together with the gateway's template.
 * Write the colour with its #, which the URL encodes as %23.
 */
export const SEARCH_IMAGE_VARIANT: MediaStreamVariant = {
  width: 1000,
  height: 1000,
  fit: 'contain',
  position: 'center',
  background: '#FFFFFF',
  trimThreshold: 5,
  quality: 85,
  format: 'jpeg',
}

/**
 * The quality every AVIF image is requested at: 100, meaning "the highest
 * the service allows". Media Stream caps AVIF at its own
 * `processing.avifMaxQuality` and clamps BEFORE it hashes the request into
 * a cache entry, so any value at or above the cap names the same entry and
 * the same bytes. The cap is the one place that decides, and it can change
 * without a storefront release; a number written here or at a call site
 * would be either below it (and wrong when it rises) or above it (and
 * ignored). Only AVIF is clamped: WebP, JPEG and PNG keep the quality asked.
 */
export const MEDIA_STREAM_AVIF_QUALITY = 100

/**
 * The background segment Media Stream reads: `transparent`, or a colour as
 * upper-case `#RRGGBB` or `#RRGGBBAA` (the URL writes `#` as `%23`). The
 * service reads a colour only with its `#` and turns anything else into white
 * (grooveshop-media-stream `parseColor`, `cache-image-request.dto.ts`), so
 * `black`, `white` and a 3-, 6- or 8-digit hex, with or without `#`, are
 * written in that form, and any other value throws instead of rendering
 * white without a word.
 */
export function mediaStreamBackground(background: string): string {
  const color = background.toLowerCase()
  if (color === 'transparent') return color
  if (color === 'black') return '#000000'
  if (color === 'white') return '#FFFFFF'

  const hex = background.replace(/^#/, '').toUpperCase()
  if (!/^(?:[0-9A-F]{3}|[0-9A-F]{6}|[0-9A-F]{8})$/.test(hex)) {
    throw new Error(`Invalid Media Stream background "${background}"`)
  }

  return `#${hex.length === 3 ? hex.replace(/./g, '$&$&') : hex}`
}

/**
 * The single builder for a Media Stream image URL. An AVIF URL always
 * carries {@link MEDIA_STREAM_AVIF_QUALITY}, whatever quality the variant
 * names, and the background is written as {@link mediaStreamBackground}
 * says, whoever built the variant.
 *
 * ``src`` is the source path Django emits (``media/{schema}/uploads/…`` or
 * ``static/images/…``), joined to ``baseUrl``; an absolute ``src`` keeps
 * its own origin. Each path segment is percent-encoded once (a segment that
 * is already encoded is decoded first), so a Greek filename reaches crawlers
 * and the service as a valid URL. The origin is never touched.
 */
export function buildMediaStreamImageUrl(
  baseUrl: string,
  src: string,
  variant: MediaStreamVariant,
): string {
  const url = joinURL(
    hasProtocol(src) ? '' : baseUrl,
    src,
    String(variant.width),
    String(variant.height),
    variant.fit,
    variant.position,
    mediaStreamBackground(variant.background),
    String(variant.trimThreshold),
    `${variant.format === 'avif' ? MEDIA_STREAM_AVIF_QUALITY : variant.quality}.${variant.format}`,
  )
  const origin = url.match(/^[a-z][a-z\d+.-]*:\/\/[^/]+/i)?.[0] ?? ''
  return origin + encodePathSegments(url.slice(origin.length))
}

/** The segments `buildMediaStreamImageUrl` writes after the image's path. */
const MEDIA_STREAM_VARIANT_SEGMENTS = 7

/**
 * The image path inside a rendition URL `buildMediaStreamImageUrl` built
 * on `baseUrl`: its inverse, for asking the service for another rendition
 * of the same image. `undefined` for a URL that is not one.
 */
export function mediaStreamSourcePath(url: string, baseUrl: string): string | undefined {
  const base = baseUrl.replace(/\/$/, '')
  if (!url.startsWith(`${base}/`)) return undefined
  const segments = url.slice(base.length + 1).split('/')
  if (segments.length <= MEDIA_STREAM_VARIANT_SEGMENTS) return undefined
  return `/${segments.slice(0, -MEDIA_STREAM_VARIANT_SEGMENTS).join('/')}`
}

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment))
      }
      catch {
        return encodeURIComponent(segment)
      }
    })
    .join('/')
}
