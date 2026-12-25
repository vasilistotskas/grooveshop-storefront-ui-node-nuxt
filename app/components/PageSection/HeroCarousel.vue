<script lang="ts" setup>
/**
 * The top of a page, as more than one promise.
 *
 * One ink card inside the store's measure: on a desk the copy takes the
 * left five twelfths and the photograph the rest; on a phone the
 * photograph sits on top and the copy under it, so the copy is never
 * squeezed into the artwork's box. The copy is set in the inverted
 * surface's own text tokens, so it is readable by construction on every
 * artwork and in both colour schemes.
 *
 * The FIRST slide's heading is the page's h1 (`heroCarouselHeading` in
 * `shared/pageSections.ts` is the same rule, read by the page so it
 * stands its own h1 down); the later slides' are h2s.
 *
 * The carousel follows the ten requirements Baymard's testing puts on
 * a homepage carousel (baymard.com/blog/homepage-carousel): the first
 * slide is the operator's; every slide carries its own link; the
 * controls are always visible on a desk — a chip per slide, named after
 * it, and a previous/next pair — and the badge says "1 / 3"; autoplay
 * runs only where a pointer can pause it (`hover: hover`), pauses on
 * hover and stops for good once the visitor touches a control; a phone
 * never autorotates, swipes, and reads its own crop (`mobileImage`).
 *
 * `slides` wins when present. The flat `artworks`/`mobileArtworks`/`link`
 * triple is the artwork-only carousel — wording baked into the
 * artwork, one link for the whole thing — and draws the photograph
 * alone at the chosen `aspect`.
 *
 * A slide that names a `product` carries a chip on its photograph —
 * the product's picture, name and price, linking to it — as the design
 * draws the home hero. The product arrives read (a data setting the page
 * route resolved, all the slides' in one request); a product that cannot
 * be read leaves that slide without a chip.
 *
 * This is the page's LCP, so the FIRST slide's artwork loads eagerly at
 * high priority and the rest do not.
 */
interface HeroSlide {
  /** The `image` part (`hero_slide`'s `static`). */
  image?: ImageElementProps
  nodeId?: string
  eyebrow?: string
  heading?: string
  subheading?: string
  /** The `button` parts (`hero_slide`'s `static`). */
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  product?: ResolvedRef<ProductCard>
}

interface CarouselItem {
  nodeId?: string
  picture?: ImageElement
  shown?: ResolvedAsset
  eyebrow?: string
  heading?: string
  subheading?: string
  primary?: ButtonElement
  secondary?: ButtonElement
  hasCopy: boolean
  /** Deep-link covering the photograph when a slide has no copy (an editorial slide's primary button `to`, or the flat form's `link`). */
  pictureLink?: string
  product?: ResolvedRef<ProductCard>
}

const props = withDefaults(defineProps<{
  title?: string
  /** Full editorial slides; wins over the flat props below. */
  slides?: HeroSlide[]
  artworks?: ResolvedImage[]
  /** Mobile/tablet variants (matching indices); falls back to `artworks`. */
  mobileArtworks?: ResolvedImage[]
  /** Deep-link for the flat form, where a slide carries no link of its own. */
  link?: string
  /** 0 = no autoplay. */
  autoplayMs?: number
  /** The photograph's shape; a phone gets the taller crop of each. */
  aspect?: 'wide' | 'banner' | 'square'
}>(), {
  aspect: 'wide',
})

const { isMobileOrTablet } = useDevice()
const leadsPage = useLeadsPage()
const { t, locale } = useStoreI18n('components/PageSection/HeroCarousel')
const localePath = useLocalePath()
const linkTo = useLinkTo()
const { productUrl } = useUrls()
const { formatPrice } = usePriceFormat()
const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const config = useRuntimeConfig()
const tenantStore = useTenantStore()
const appTitle = computed(() => tenantStore.storeName || (config.public.appTitle as string))

const carousel = useTemplateRef('carousel')

/**
 * One shape downstream. The flat form becomes a slide with a picture (no
 * `nodeId`) and nothing else, so the template never asks which form it was
 * given.
 */
const items = computed<CarouselItem[]>(() => {
  // A slide keeps its editorial copy without artwork; one with neither has nothing to show.
  if (props.slides?.length) {
    return props.slides
      .map((slide): CarouselItem => {
        const picture = imageElement(slide.image)
        const shown = imagePartShown(picture, isMobileOrTablet.value)
        const primary = buttonElement(slide.primaryButton, { color: 'neutral', variant: 'solid', size: 'md' })
        const secondary = buttonElement(slide.secondaryButton, { color: 'neutral', variant: 'outline', size: 'md' })
        return {
          nodeId: slide.nodeId,
          picture,
          shown,
          eyebrow: slide.eyebrow,
          heading: slide.heading,
          subheading: slide.subheading,
          primary,
          secondary,
          hasCopy: !!(slide.eyebrow || slide.heading?.trim() || slide.subheading || slide.primaryButton?.label || secondary),
          pictureLink: slide.primaryButton?.to,
          product: slide.product,
        }
      })
      .filter(item => Boolean(item.shown?.path) || item.hasCopy)
  }
  const flat = props.artworks ?? []
  const mobile = props.mobileArtworks ?? []
  // Paired by position BEFORE any is left out; an artwork with no image to draw is not a slide.
  return flat
    .map((image, index): CarouselItem => {
      const picture = imageElement({ image, mobileImage: mobile[index] })
      const shown = imagePartShown(picture, isMobileOrTablet.value)
      return {
        picture,
        shown,
        hasCopy: false,
        pictureLink: props.link,
      }
    })
    .filter(item => Boolean(item.shown?.path))
})

const several = computed(() => items.value.length > 1)

/** Each slide's chip, or `undefined` where it names no readable product. */
const chips = computed(() => items.value.map((slide) => {
  const product = slide.product?.status === 'ok' ? slide.product.value : undefined
  if (!product) return undefined
  const prior = productAnnouncement(product)?.priorPrice
  return {
    to: localePath({ path: productUrl(product.id, product.slug) }),
    image: product.mainImagePath,
    name: extractTranslated(product, 'name', locale.value) ?? '',
    price: formatPrice(productCurrentPrice(product)),
    prior,
  }
}))

const artwork = (item: CarouselItem) => item.shown?.path

/** The description of the image drawn, else the desk image's, else the slide's heading, else the store's name. */
const altOf = (item: CarouselItem) => imagePartAlt(item.picture, item.shown, item.heading || appTitle.value)

/** Whether any slide carries copy — the card then has a copy column. */
const editorial = computed(() => items.value.some(item => item.hasCopy))

/**
 * The photograph's box on a phone, and the crop requested to fill it —
 * one table so the two cannot drift. An artwork-only slide keeps its
 * shape on a desk too (`desk`); an editorial slide's photograph fills
 * the card's right seven twelfths instead, whatever its height, so it
 * asks for that column's shape (`EDITORIAL_DESK_CROP`). The pixel sizes
 * are the crop's SHAPE at its largest 1x width: `sizes` below makes
 * `NuxtImg` emit a width-based `srcset` from them, so a 3x phone gets a
 * sharp image and a desktop does not download pixels it never paints.
 * Classes stay literal strings so Tailwind sees them.
 */
const ASPECTS = {
  wide: { class: 'aspect-[6/5]', desk: 'lg:aspect-[16/10]', phone: [768, 640], deskCrop: [1216, 760] },
  banner: { class: 'aspect-video', desk: 'lg:aspect-[2/1]', phone: [768, 432], deskCrop: [1216, 608] },
  square: { class: 'aspect-square', desk: 'lg:aspect-square', phone: [768, 768], deskCrop: [1216, 1216] },
} as const satisfies Record<NonNullable<typeof props.aspect>, {
  class: string
  desk: string
  phone: readonly [number, number]
  deskCrop: readonly [number, number]
}>

/** The copy-beside-photograph column at the card's full 600px height. */
const EDITORIAL_DESK_CROP = [720, 600] as const

const aspect = computed(() => ASPECTS[props.aspect])

/**
 * The crop is a device-class choice for the same reason the artwork is:
 * a phone and a desk frame the photograph differently, a choice
 * `srcset` cannot express. The WIDTH within that crop is the browser's,
 * through `sizes`.
 */
const crop = (item: CarouselItem) => {
  if (isMobileOrTablet.value) return aspect.value.phone
  return item.hasCopy ? EDITORIAL_DESK_CROP : aspect.value.deskCrop
}

/**
 * How wide the photograph renders: the card's width on a phone, and
 * from `lg` the 7/12 column beside the copy — capped at the container's
 * measure, which the card reaches at 1312px.
 */
const imageSizes = (item: CarouselItem) =>
  item.hasCopy ? 'xs:100vw lg:56vw xl:710px' : 'xs:100vw xl:1216px'

/**
 * The buttons are a size down below `lg`, and the main one drops its arrow
 * there, as the design draws them. A viewport choice made in CSS, not a
 * device-class one: the server picks the device class from the user agent
 * and the browser then measures the viewport, so a desktop agent in a
 * phone-wide window (an iPad's Safari asks as a Mac) was sent the desk's
 * buttons, which wrap to two rows there, and the swap to the phone's after
 * load shortened the copy panel by 70px and moved everything under the hero
 * up (storefront #467). One markup for both, `md` with `lg`'s padding and
 * gap from `lg` up.
 */
const CTA_UI = {
  base: `
    lg:gap-2 lg:px-3 lg:py-2
  `,
  trailingIcon: 'max-lg:hidden',
}

/**
 * Autorotation is opt-in, refused under reduced motion, and only ever
 * runs where a pointer can pause it: a phone has no hover, so a slide
 * that moves on its own there changes under the reader's thumb.
 * `stopOnMouseEnter` is the pause and `stopOnInteraction` the stop for
 * a drag; a control stops it explicitly (`go`), because the controls
 * sit outside the slides Embla watches. Both media queries are
 * client-only by construction, which also keeps the plugin off the
 * server render.
 */
const reducedMotion = import.meta.client
  ? useMediaQuery('(prefers-reduced-motion: reduce)')
  : ref(false)
const canHover = import.meta.client
  ? useMediaQuery('(hover: hover) and (pointer: fine)')
  : ref(false)

const autoplay = computed(() =>
  props.autoplayMs && props.autoplayMs > 0 && !reducedMotion.value && canHover.value
    ? { delay: props.autoplayMs, stopOnMouseEnter: true, stopOnInteraction: true }
    : false,
)

const selected = ref(0)
const onSelect = (index: number) => {
  selected.value = index
}

/** Moves to a slide on the visitor's word, and stops the clock for good. */
const go = (move: 'prev' | 'next' | number) => {
  const embla = carousel.value?.emblaApi
  if (!embla) return
  embla.plugins().autoplay?.stop()
  if (move === 'prev') embla.scrollPrev()
  else if (move === 'next') embla.scrollNext()
  else embla.scrollTo(move)
}

/** What a slide's chip says: its eyebrow, or its place in the run. */
const chipLabel = (slide: CarouselItem, index: number) =>
  slide.eyebrow || String(index + 1)

const firstHeading = useHeroHeading()
const headingTag = (index: number) => (index === 0 ? firstHeading : 'h2')

const carouselUi = {
  // The card. `overflow-hidden` clips each slide to the radius, and
  // without it the document takes the widest slide. The theme spaces
  // slides with a negative start margin on the container and a start
  // padding on each item; a card-wide slide wants neither. Items
  // stretch, and each slide fills its item (`h-full`), so every slide
  // is the height of the tallest and the controls stay where they are
  // as the slides change.
  root: 'w-full overflow-hidden rounded-[1.625rem] bg-inverted text-inverted lg:rounded-[2rem]',
  container: 'ms-0 items-stretch',
  item: 'basis-full ps-0',
}

/**
 * The chips and the arrows sit on the inverted surface, so they are
 * drawn in its tokens: the current chip is the page surface on it (a
 * white pill on ink), the rest are an outline in the surface's text
 * colour. Both hold in dark mode, where the surface is light.
 */
const ON_CARD_OUTLINE = `
  bg-transparent text-inverted ring-(--ui-text-inverted)/25
  hover:bg-(--ui-text-inverted)/10 hover:ring-(--ui-text-inverted)/40
  active:bg-(--ui-text-inverted)/10
`
/** A chip that is not the current slide reads a step quieter than a button. */
const ON_CARD_CHIP = `${ON_CARD_OUTLINE} text-inverted/80`
const ON_CARD_CURRENT = 'bg-default text-highlighted hover:bg-default active:bg-default'

const promotion = usePromotionTracking(() => props.title)
</script>

<template>
  <div
    v-if="items.length"
    class="
      pt-4 pb-2
      lg:pt-6
    "
  >
    <UContainer>
      <div class="relative">
        <UCarousel
          ref="carousel"
          v-slot="{ item, index }"
          :items="items"
          :ui="carouselUi"
          :aria-label="t('carousel.banner')"
          :autoplay="autoplay"
          :loop="several"
          @select="onSelect"
        >
          <div
            v-bind="{ ...mark(item), ...promotion(index, item.heading || item.eyebrow || imagePartAlt(item.picture, item.shown, title || '')) }"
            :class="[
              'grid size-full grid-rows-[auto_1fr]',
              item.hasCopy && artwork(item) && `
                lg:min-h-150 lg:grid-cols-[5fr_7fr] lg:grid-rows-1
              `,
            ]"
          >
            <div
              v-if="artwork(item)"
              :class="[
                'relative overflow-hidden bg-elevated',
                aspect.class,
                item.hasCopy ? 'lg:order-2 lg:aspect-auto' : aspect.desk,
              ]"
            >
              <ImgWithFallback
                v-bind="item.picture?.mark"
                :src="artwork(item)"
                :alt="altOf(item)"
                :width="crop(item)[0]"
                :height="crop(item)[1]"
                :sizes="imageSizes(item)"
                class="absolute inset-0 size-full object-cover"
                fit="cover"
                densities="x1 x2"
                :loading="index === 0 && leadsPage ? 'eager' : 'lazy'"
                :fetchpriority="index === 0 && leadsPage ? 'high' : 'auto'"
                :preload="index === 0 && leadsPage"
              />

              <!-- A slide with no copy has no button column, so its link
                   (an editorial slide's primary button `to`, or the flat form's
                   `link`) covers the photograph. -->
              <NuxtLink
                v-if="!item.hasCopy && item.pictureLink"
                v-bind="item.picture?.mark"
                :to="linkTo(item.pictureLink)"
                :aria-label="t('carousel.bannerLink')"
                class="absolute inset-0"
              />

              <NuxtLink
                v-if="chips[index]"
                :to="chips[index]!.to"
                class="
                  absolute inset-s-3 bottom-3 flex items-center gap-3.5
                  rounded-[1.125rem] bg-default p-2.5 pe-4.5 shadow-lg
                  lg:inset-s-7 lg:bottom-7
                "
              >
                <ImgWithFallback
                  :src="chips[index]!.image"
                  alt=""
                  :width="128"
                  :height="128"
                  fit="cover"
                  class="
                    size-16 shrink-0 rounded-[0.875rem] bg-elevated object-cover
                  "
                />
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="text-sm font-bold text-highlighted">{{ chips[index]!.name }}</span>
                  <span class="flex flex-wrap items-baseline gap-2">
                    <span
                      class="
                        font-mono text-base font-bold text-highlighted
                        tabular-nums
                      "
                    >{{ chips[index]!.price }}</span>
                    <ProductPriorPrice
                      v-if="chips[index]!.prior"
                      :price="chips[index]!.prior!"
                      class="font-mono text-xs text-muted tabular-nums"
                    />
                  </span>
                </span>
              </NuxtLink>
            </div>

            <div
              v-if="item.hasCopy"
              class="
                flex flex-col px-5.5 pt-6 pb-6.5
                lg:px-14 lg:py-16
              "
            >
              <div
                class="
                  flex flex-col items-start gap-3.5
                  lg:gap-5.5
                "
              >
                <UBadge
                  v-if="item.eyebrow || several"
                  size="md"
                  color="neutral"
                  class="bg-volt text-on-volt"
                  :class="!item.eyebrow && 'max-lg:hidden'"
                >
                  <span v-if="item.eyebrow">{{ item.eyebrow }}</span>
                  <!-- The counter is the desk's: a phone swipes, and its
                       dots say the same thing. Read aloud as words, by
                       the line after the badge. The badge's own gap
                       spaces the parts. -->
                  <template v-if="several">
                    <span
                      v-if="item.eyebrow"
                      aria-hidden="true"
                      class="
                        hidden
                        lg:inline
                      "
                    >·</span>
                    <span
                      aria-hidden="true"
                      class="
                        hidden tabular-nums
                        lg:inline
                      "
                    >{{ index + 1 }} / {{ items.length }}</span>
                  </template>
                </UBadge>
                <span
                  v-if="several"
                  class="sr-only"
                >{{ t('carousel.position', { current: index + 1, total: items.length }) }}</span>

                <component
                  :is="headingTag(index)"
                  v-if="item.heading?.trim()"
                  class="
                    font-display text-[2.375rem]/[1.02] font-bold
                    tracking-[-0.03em] text-balance
                    sm:text-5xl/[1]
                    xl:text-[4.75rem]/[0.98] xl:tracking-[-0.035em]
                  "
                >
                  {{ item.heading }}
                </component>

                <p
                  v-if="item.subheading"
                  class="
                    max-w-105 text-[0.9375rem] text-pretty text-inverted/80
                    lg:text-[1.1875rem]
                  "
                >
                  {{ item.subheading }}
                </p>

                <div
                  v-if="item.primary || item.secondary"
                  class="
                    flex flex-wrap items-center gap-2.5
                    lg:gap-3 lg:pt-1.5
                  "
                >
                  <UButton
                    v-if="item.primary"
                    v-bind="item.primary.mark"
                    :to="item.primary.to"
                    :label="item.primary.label"
                    :size="item.primary.size"
                    :color="item.primary.color"
                    :variant="item.primary.variant"
                    :icon="item.primary.icon"
                    :trailing-icon="item.primary.ownLook ? 'i-heroicons-arrow-right' : undefined"
                    :ui="item.primary.ownSize ? CTA_UI : item.primary.ownLook ? { trailingIcon: CTA_UI.trailingIcon } : undefined"
                    :class="item.primary.ownLook && `
                      bg-volt text-on-volt
                      hover:bg-volt/90
                      active:bg-volt/90
                    `"
                  />
                  <UButton
                    v-if="item.secondary"
                    v-bind="item.secondary.mark"
                    :to="item.secondary.to"
                    :label="item.secondary.label"
                    :size="item.secondary.size"
                    :color="item.secondary.color"
                    :variant="item.secondary.variant"
                    :icon="item.secondary.icon"
                    :ui="item.secondary.ownSize ? CTA_UI : undefined"
                    :class="item.secondary.ownLook && ON_CARD_OUTLINE"
                  />
                </div>
              </div>

              <!-- The bottom row of every panel. On a desk it is room for
                   the controls laid over it below (one set for the whole
                   carousel, so it does not slide away with its slide):
                   their 36px row under a 40px gap from the copy. On a
                   phone it carries this slide's place as dots. Kept for
                   a single slide too, so a hero that grows a second one
                   does not jump. -->
              <div
                class="
                  mt-auto flex items-center gap-1.5 pt-4.5
                  lg:h-19 lg:pt-0
                "
                aria-hidden="true"
              >
                <template v-if="several">
                  <span
                    v-for="dot in items.length"
                    :key="dot"
                    :class="[
                      `
                        h-1.5 rounded-full
                        lg:hidden
                      `,
                      dot - 1 === index ? 'w-5.5 bg-volt' : `
                        w-1.5 bg-(--ui-text-inverted)/30
                      `,
                    ]"
                  />
                </template>
              </div>
            </div>
          </div>
        </UCarousel>

        <!-- The desk's controls, laid over the copy column's bottom row:
             a chip per slide, named after it, then the previous/next
             pair. Outside the slides, so they stay put while the slides
             move; `go` stops the autoplay, which cannot see them. -->
        <div
          v-if="several"
          :class="[
            `
              absolute z-10 hidden items-center gap-3
              lg:flex
            `,
            editorial
              ? `
                inset-s-14 bottom-16 w-[calc((100%*5/12)-7rem)] justify-between
              `
              : 'inset-e-6 bottom-6',
          ]"
        >
          <div
            v-if="editorial"
            role="group"
            :aria-label="t('carousel.slides')"
            class="flex min-w-0 flex-wrap gap-2"
          >
            <UButton
              v-for="(slide, index) in items"
              :key="index"
              :label="chipLabel(slide, index)"
              size="sm"
              color="neutral"
              :variant="selected === index ? 'solid' : 'outline'"
              :aria-current="selected === index ? 'true' : undefined"
              :class="selected === index ? ON_CARD_CURRENT : ON_CARD_CHIP"
              @click="() => go(index)"
            />
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <UButton
              icon="i-heroicons-arrow-left"
              size="sm"
              color="neutral"
              variant="outline"
              square
              :aria-label="t('carousel.prev')"
              :class="ON_CARD_OUTLINE"
              @click="() => go('prev')"
            />
            <UButton
              icon="i-heroicons-arrow-right"
              size="sm"
              color="neutral"
              variant="outline"
              square
              :aria-label="t('carousel.next')"
              :class="ON_CARD_OUTLINE"
              @click="() => go('next')"
            />
          </div>
        </div>
      </div>
    </UContainer>
  </div>
</template>

<i18n lang="yaml">
el:
  carousel:
    banner: Κύριο banner
    bannerLink: Άνοιγμα συνδέσμου banner
    position: Διαφάνεια {current} από {total}
    slides: Επιλογή διαφάνειας
    prev: Προηγούμενη διαφάνεια
    next: Επόμενη διαφάνεια
en:
  carousel:
    banner: Main banner
    bannerLink: Open banner link
    position: Slide {current} of {total}
    slides: Choose a slide
    prev: Previous slide
    next: Next slide
</i18n>
