/** What a `hero_showcase` section is given: its settings and static parts, resolved. */
export interface HeroShowcaseInput {
  eyebrow?: string
  heading?: string
  headingAccent?: string
  subheading?: string
  /** The `image` part (`hero_showcase`'s `static`). */
  image?: ImageElementProps
  /** The `search` part (`hero_showcase`'s `static`). */
  search?: SearchElementProps
  /** The `button` parts (`hero_showcase`'s `static`). */
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  /** The `element_group` part (`hero_showcase`'s `static`): the elements a merchant added. */
  extras?: ElementGroupProps
  product?: ResolvedRef<ProductCard>
}

/**
 * The parts a `hero_showcase` draws, whatever its look (`PageSection/HeroShowcase`
 * and its bold look, `PageSection/HeroShowcaseBold`): the picture shown on this
 * device and what names it, the product it sells, the search, the buttons, and
 * whether there is anything to draw at all. One reading of the settings, so the
 * two looks never disagree on what a hero holds.
 *
 * A store without a catalogue gets no search and no product.
 */
export function useHeroShowcase(props: HeroShowcaseInput) {
  const groupElements = useElementGroup()
  const imageElement = useImageElement()
  const searchElement = useSearchElement()
  const buttonElement = useButtonElement()
  const { isMobileOrTablet } = useDevice()
  const catalogueEnabled = useStoreFeature('catalogue')

  const picture = computed(() => imageElement(props.image))

  /** The picture a hero shows on this device, with the size a media asset carries, so its box is reserved before it loads. */
  const shown = computed(() => {
    const asset = imagePartShown(picture.value, isMobileOrTablet.value)
    return asset?.width && asset.height ? { ...asset, width: asset.width, height: asset.height } : undefined
  })

  const headingText = computed(() => [props.heading, props.headingAccent].filter(Boolean).join(' '))

  const alt = computed(() => imagePartAlt(picture.value, shown.value, headingText.value))

  /**
   * What the picture's link is called: the picture's description, else the
   * heading, decorative or not. A decorative picture keeps `alt=""` and names
   * its link with `aria-label` instead. With neither a description nor a
   * heading the link would have no name (WCAG 2.4.4, 4.1.2), so the picture is
   * then not a link.
   */
  const linkName = computed(() => shown.value?.alt || picture.value?.image?.alt || headingText.value)
  const pictureLink = computed(() => (picture.value?.link && linkName.value ? picture.value.link : undefined))

  const spotlight = computed(() =>
    catalogueEnabled.value && props.product?.status === 'ok' ? props.product.value : undefined,
  )

  const search = computed(() => (catalogueEnabled.value ? searchElement(props.search) : undefined))

  /** The main button solid and the second outlined, both in the secondary colour at the largest size, unless the merchant chose otherwise. */
  const buttons = computed(() => ([
    ['primaryButton', buttonElement(props.primaryButton, { color: 'secondary', variant: 'solid', size: 'xl' })],
    ['secondaryButton', buttonElement(props.secondaryButton, { color: 'secondary', variant: 'outline', size: 'xl' })],
  ] as const).flatMap(([slot, button]) => button ? [{ ...button, slot }] : []))

  const hasHeading = computed(() => !!(props.heading || props.headingAccent))
  const hasCopy = computed(() => hasHeading.value || !!props.eyebrow || !!props.subheading)

  /** Whether the slot holds an element that draws something. */
  const hasExtras = computed(() => groupElements(props.extras).length > 0)

  /** The right-hand column exists only when it holds something. */
  const twoColumns = computed(() => !!shown.value || !!spotlight.value)

  /** A hero with nothing to show is not a band. */
  const hasContent = computed(() => hasCopy.value || twoColumns.value || !!search.value || buttons.value.length > 0 || hasExtras.value)

  return { picture, shown, alt, linkName, pictureLink, spotlight, search, buttons, hasHeading, hasCopy, twoColumns, hasContent }
}
