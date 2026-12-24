/**
 * The grounds a band with no page surface of its own can be painted on:
 * `ink` is the dark scheme of the store's theme on either page mode
 * (`colorSchemeClass`), `primary` a tint of its primary colour (the shade of
 * the scale that takes the page's strongest text: 400 on a light page, 900 on
 * a dark one), `default` and `muted` the page's two surfaces. High contrast
 * paints the tint black (`--ds-band-tint`, `accessibility.css`).
 */
export type BandGround = 'default' | 'muted' | 'ink' | 'primary'

const GROUNDS: Record<BandGround, string> = {
  default: 'bg-default text-default',
  muted: 'bg-muted text-default',
  ink: `${colorSchemeClass('dark')} bg-default`,
  primary: 'bg-(--ds-band-tint,var(--ui-color-primary-400)) text-highlighted dark:bg-(--ds-band-tint,var(--ui-color-primary-900))',
}

export const bandGroundClass = (ground: BandGround) => GROUNDS[ground]
