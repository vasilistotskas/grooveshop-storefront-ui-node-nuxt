/**
 * The grounds a band can be painted on: `default` and `muted` are the page's
 * two surfaces, `ink` the dark scheme of the store's theme on either page mode
 * (`colorSchemeClass`), `primary` a tint of its primary colour (the shade of
 * the scale that takes the page's strongest text: 400 on a light page, 900 on
 * a dark one) and `soft` a wash of it over the muted surface, whose muted text
 * is the page's toned one, since the muted one falls under 4.5:1 there. High
 * contrast paints both tints black (`--ds-band-tint`, `accessibility.css`).
 *
 * A design whose bands have a tint, card or accent of their own sets them in
 * its stylesheet, for every section at once and per scheme; one that sets none
 * is painted with its page's tokens:
 *
 * - `--ds-band-primary`: the tint of the primary colour;
 * - `--ds-band-card`: a card on a band (`BAND_CARD`);
 * - `--ds-band-accent`, `--ds-on-band-accent` and `--ds-band-accent-hover`: the
 *   accent as a fill, the text on it and the fill under the pointer (`BAND_ACCENT`), where the theme's accent has to read as text and
 *   as a focus ring too, so it cannot be a pale one.
 *
 * A store sets the two grounds of its bands in its own theme
 * (`shared/theme/settings.ts`): `--ds-theme-ground`, the muted ground of every
 * band (which `soft` washes too, and plain `muted` bands take through
 * `BAND_MUTED`), and `--ds-theme-ink`, the ink ground, by the PAGE's scheme,
 * not the band's. `accessibility.css` sets each of them for high contrast.
 */
export type BandGround = 'default' | 'muted' | 'soft' | 'ink' | 'primary'

/** The muted ground of a plain band and of a hero with no picture: the store's own, else the page's. */
export const BAND_MUTED = 'bg-(--ds-theme-ground,var(--ui-bg-muted))'

const GROUNDS: Record<BandGround, string> = {
  default: 'bg-default text-default',
  muted: `${BAND_MUTED} text-default`,
  soft: 'bg-(--ds-band-tint,color-mix(in_srgb,var(--ui-color-primary-400)_30%,var(--ds-theme-ground,var(--ui-bg-muted)))) text-default [--ui-text-muted:var(--ui-text-toned)] dark:bg-(--ds-band-tint,color-mix(in_srgb,var(--ui-color-primary-400)_12%,var(--ds-theme-ground,var(--ui-bg-muted))))',
  ink: `${colorSchemeClass('dark')} bg-(--ds-theme-ink,var(--ui-bg))`,
  primary: 'bg-(--ds-band-tint,var(--ds-band-primary,var(--ui-color-primary-400))) text-highlighted dark:bg-(--ds-band-tint,var(--ds-band-primary,var(--ui-color-primary-900)))',
}

export const bandGroundClass = (ground: BandGround) => GROUNDS[ground]

/** The ground of a card on a band. */
export const BAND_CARD = 'bg-(--ds-band-card,var(--ui-bg))'

/** The accent as a fill in a band: a dot. */
export const BAND_ACCENT = 'bg-(--ds-band-accent,var(--ui-secondary))'

/** The band's own solid accent button, over Nuxt UI's `secondary` one, whose focus ring stays the theme's accent. */
export const BAND_ACCENT_BUTTON = `${BAND_ACCENT} text-(--ds-on-band-accent,var(--ui-on-secondary)) hover:bg-(--ds-band-accent-hover,var(--ui-secondary-hover)) active:bg-(--ds-band-accent-hover,var(--ui-secondary-hover))`
