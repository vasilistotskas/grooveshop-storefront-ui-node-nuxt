import type { ImageModifiers } from '@nuxt/image'
import { defineProvider } from '@nuxt/image/runtime'
import { hasProtocol } from 'ufo'
// Explicit, not auto-imported: @nuxt/image's generated providers.d.ts
// pulls this file into the shared and node type contexts too, which have
// no app auto-imports and no `~~` alias.
import { buildMediaStreamImageUrl } from '../../shared/utils/mediaStream.js'

/** The quality of a WebP, JPEG or PNG a caller names none for. */
const DEFAULT_QUALITY = 80

/**
 * Media Stream service modifiers — the standard {@link ImageModifiers} plus the
 * two service-specific knobs encoded in the URL path (`position`, `trimThreshold`).
 */
export interface MediaStreamModifiers extends ImageModifiers {
  position: string
  trimThreshold: number | string
}

/**
 * Provider options supplied via `image.providers.mediaStream.options` in
 * `nuxt.config.ts`. `baseURL` points at the Media Stream service origin/path.
 */
export interface MediaStreamOptions {
  baseURL: string
  modifiers: Partial<MediaStreamModifiers>
}

/**
 * Custom Nuxt Image provider for the Media Stream service.
 *
 * Generates optimised image URLs with the following structure:
 * /{src}/{width}/{height}/{fit}/{position}/{background}/{trimThreshold}/{quality}.{format}
 *
 * The tenant schema segment is already part of `src` because Django's
 * model helpers (e.g. ``image_to_media_path`` / ``Product.main_image_path``)
 * emit ``media/{schemaName}/uploads/{path}`` paths derived from
 * ``connection.schema_name``. The provider just appends the Sharp
 * parameters and lets the media service resolve the tenant from the URL
 * via its ``UPLOADED_MEDIA`` route pattern
 * (``media/:tenantSchema/uploads/:imagePath+``).
 *
 * Example:
 *   src = 'media/webside/uploads/blog/image.jpg'
 *   → /media/webside/uploads/blog/image.jpg/440/247/cover/attention/transparent/5/80.webp
 *
 * @see https://image.nuxt.com/advanced/custom-provider
 */
export default defineProvider<Partial<MediaStreamOptions>>({
  getImage(src, { modifiers, baseURL }) {
    // Callers that need a per-tenant origin (``useMediaStreamImage``,
    // ``ImgWithFallback``) pre-absolutize ``src`` against
    // ``TenantConfig.assetsDomain`` before it reaches this provider — the
    // provider's own ``baseURL`` option is static (baked from
    // ``NUXT_PUBLIC_MEDIA_STREAM_PATH`` at build time) and has no
    // per-request hook. Skip it whenever ``src`` already carries a
    // protocol so it never gets double-prefixed.
    const effectiveBaseURL = hasProtocol(src) ? '' : (baseURL ?? '')

    if (!effectiveBaseURL && !hasProtocol(src)) {
      throw new Error('Media Stream base URL is not configured. Set NUXT_PUBLIC_MEDIA_STREAM_PATH in your environment.')
    }

    // Defaults applied when a modifier is not supplied per-image.
    const width = modifiers.width || 100
    const height = modifiers.height || 100
    const fit = modifiers.fit || 'contain'
    const position = normalizePosition(modifiers.position)
    const background = normalizeBackground(modifiers.background)
    // 0 = no trim. Trim forces the media service to decode the source at full
    // resolution (Sharp disables shrink-on-load for it), and against the
    // default transparent background it never removed anything from an opaque
    // photo anyway. Opt in per image where a real background colour is set.
    const trimThreshold = modifiers.trimThreshold ?? 0
    // WebP, JPEG and PNG: the quality asked, else this. AVIF's is not
    // chosen here (`MEDIA_STREAM_AVIF_QUALITY`, applied by the URL builder).
    const quality = modifiers.quality || DEFAULT_QUALITY
    const format = modifiers.format || 'avif'

    return {
      url: buildMediaStreamImageUrl(effectiveBaseURL, src, {
        width,
        height,
        fit,
        position,
        background,
        trimThreshold,
        quality,
        format,
      }),
    }
  },
})

/**
 * Normalize position values to match backend expectations
 */
function normalizePosition(position: string | undefined): string {
  const positionMap: Record<string, string> = {
    centre: 'center',
    center: 'center',
    left: 'left',
    right: 'right',
    top: 'top',
    bottom: 'bottom',
    west: 'west',
    east: 'east',
    north: 'north',
    south: 'south',
    northwest: 'northwest',
    northeast: 'northeast',
    southwest: 'southwest',
    southeast: 'southeast',
    entropy: 'entropy',
    attention: 'attention',
  }

  return positionMap[position || 'entropy'] || 'entropy'
}

/**
 * Normalize background values to hex colors
 */
function normalizeBackground(background = 'transparent'): string {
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
