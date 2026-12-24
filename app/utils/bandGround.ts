/**
 * The grounds a band can be painted on: `default` and `muted` are the page's
 * two surfaces, `ink` the dark scheme of the store's theme on either page mode
 * (`colorSchemeClass`), `primary` a tint of its primary colour (the shade of
 * the scale that takes the page's strongest text: 400 on a light page, 900 on
 * a dark one) and `soft` a wash of it over the muted surface, whose muted text
 * is the page's toned one, since the muted one falls under 4.5:1 there. High
 * contrast paints both tints black (`--ds-band-tint`, `accessibility.css`).
 */
export type BandGround = 'default' | 'muted' | 'soft' | 'ink' | 'primary'

const GROUNDS: Record<BandGround, string> = {
  default: 'bg-default text-default',
  muted: 'bg-muted text-default',
  soft: 'bg-(--ds-band-tint,color-mix(in_srgb,var(--ui-color-primary-400)_30%,var(--ui-bg-muted))) text-default [--ui-text-muted:var(--ui-text-toned)] dark:bg-(--ds-band-tint,color-mix(in_srgb,var(--ui-color-primary-400)_12%,var(--ui-bg-muted)))',
  ink: `${colorSchemeClass('dark')} bg-default`,
  primary: 'bg-(--ds-band-tint,var(--ui-color-primary-400)) text-highlighted dark:bg-(--ds-band-tint,var(--ui-color-primary-900))',
}

export const bandGroundClass = (ground: BandGround) => GROUNDS[ground]
