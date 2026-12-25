/** A slide of the hero carousel as its section receives it (`hero_slide`, `sectionProps`). */
export interface HeroSlide {
  /** The `image` part (`hero_slide`'s `static`). */
  image?: ImageElementProps
  nodeId?: string
  eyebrow?: string
  heading?: string
  subheading?: string
  /** The `button` parts (`hero_slide`'s `static`). The first one's link, without a label, is where a slide of a picture alone goes. */
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  product?: ResolvedRef<ProductCard>
}

/** What the hero carousel hands whichever component draws it. */
export interface HeroSlidesInput {
  /** The operator's section title: names the promotion where a slide has no words. */
  title?: string
  slides: HeroSlide[]
  /** 0 = no autoplay. */
  autoplayMs?: number
  /** The photograph's shape; a phone gets the taller crop of each. */
  aspect?: 'wide' | 'banner' | 'square'
}

/** Whether a slide has words or a button of its own beside its picture. */
export const heroSlideHasCopy = (slide: HeroSlide): boolean =>
  !!(slide.eyebrow || slide.heading?.trim() || slide.subheading || slide.primaryButton?.label || (slide.secondaryButton?.label && slide.secondaryButton.to))

/** Whether every slide is a picture alone, its words in the artwork: no copy, no button, no product. */
export const heroSlidesArePictures = (slides: readonly HeroSlide[]): boolean =>
  slides.every(slide => !heroSlideHasCopy(slide) && !slide.product)
