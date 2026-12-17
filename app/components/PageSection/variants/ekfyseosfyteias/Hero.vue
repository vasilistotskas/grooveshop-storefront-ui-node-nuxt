<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * «Εκ φύσεως Φυτειάς» hero banner: one section type, three
 * presentations, chosen from props the section already has.
 *
 * - `seal` (artwork, `theme` not `dark`): the sage band with the huge
 *   faint φ, the pill eyebrow, and the photo in a dashed ring. The page's
 *   h1.
 * - `overlap` (artwork, `theme` = `dark`): the full-bleed photograph with
 *   a paper card pulled up over its lower edge. Text never sits on the
 *   photo. It is a band in the middle of a page, so its heading is an h2:
 *   the page already has its h1.
 * - `page` (no artwork): the typographic page hero. The page's h1.
 *
 * The overlap card is pulled up by exactly its own padding, so the photo's
 * lower edge never crosses a line of its text. Axe reads the elements
 * under each line of a paragraph and cannot determine what the text is
 * painted on when one line has the photo behind it and the next does not.
 *
 * `stats` (value and label) are a dashed-ruled row of facts under the lead
 * of the seal hero only; the other two presentations have no place for them.
 *
 * The φ is the co-op's logo letter, drawn as decoration. It overhangs the
 * band on purpose, so the band clips it. It is the band's own `::before`,
 * not an element with a text node: a glyph element sits in the stacking
 * order under part of the band's text, and axe cannot tell what the text
 * is painted on once one line is over it and the next is not.
 */
// The section row hands over every prop its type admits. The ones this
// band does not read must not fall through onto it as DOM attributes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  heading?: string
  subheading?: string
  eyebrow?: string
  /** The `image` part (`hero_banner`'s `static`). */
  image?: ImageElementProps
  /** The `button` parts (`hero_banner`'s `static`). */
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  stats?: Array<{ value: string, label: string, nodeId?: string }>
  decor?: 'none' | 'orbs' | 'gradient'
  theme?: 'light' | 'dark' | 'auto'
}>()

const leadsPage = useLeadsPage()
const { isMobileOrTablet } = useDevice()
const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, isMobileOrTablet.value))

/** The picture's description, else the heading. */
const alt = computed(() => imagePartAlt(picture.value, shown.value, props.heading || ''))

const presentation = computed(() => {
  if (!shown.value) return 'page'
  return props.theme === 'dark' ? 'overlap' : 'seal'
})

const hasContent = computed(
  () => !!shown.value || !!props.heading || !!props.subheading,
)

const primary = computed(() => buttonElement(
  props.primaryButton,
  presentation.value === 'overlap'
    ? { color: 'neutral', variant: 'link', size: 'md' }
    : { color: 'neutral', variant: 'solid', size: 'xl' },
))
const secondary = computed(() => buttonElement(props.secondaryButton, { color: 'neutral', variant: 'outline', size: 'xl' }))

/** The tenant's own link: the merchant chose neither colour, style, size nor icon. */
const ownLink = (button: ButtonElement) => button.ownLook && button.ownSize && !button.icon

const promotion = usePromotionTracking(() => props.heading || props.subheading || alt.value)
</script>

<template>
  <section
    v-if="hasContent && presentation === 'seal'"
    v-bind="promotion()"
    class="
      hero-glyph relative isolate overflow-hidden bg-(--fy-sage)
      text-(--fy-text)
    "
  >
    <div
      class="
        mx-auto grid w-full max-w-[1280px]
        grid-cols-[repeat(auto-fit,minmax(min(500px,100%),1fr))] items-center
        gap-14 px-6 pt-[clamp(48px,6vw,88px)] pb-[clamp(64px,7vw,104px)]
      "
    >
      <div class="flex flex-col items-start gap-7">
        <p
          v-if="eyebrow"
          class="
            inline-flex items-center gap-2.5 rounded-full border-[1.5px]
            border-dashed border-(--fy-text) px-4 py-2 text-[13.5px]
            font-semibold tracking-[0.02em]
          "
        >
          <span
            aria-hidden="true"
            class="block size-[9px] rounded-full bg-(--fy-text)"
          />
          <span>{{ eyebrow }}</span>
        </p>

        <h1
          v-if="heading"
          class="
            font-display text-[clamp(50px,6.6vw,96px)] leading-[0.98]
            font-extrabold tracking-[-0.02em] text-balance
          "
        >
          {{ heading }}
        </h1>

        <p
          v-if="subheading"
          class="
            max-w-[32em] text-[clamp(18px,1.5vw,21px)] leading-[1.6] text-pretty
          "
        >
          {{ subheading }}
        </p>

        <dl
          v-if="stats?.length"
          class="
            grid w-full grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))]
            gap-x-6 gap-y-4 border-t-[1.5px] border-dashed border-(--fy-text)
            pt-[18px]
          "
        >
          <div
            v-for="stat in stats"
            :key="stat.label"
            v-bind="mark(stat)"
            class="flex flex-col gap-1"
          >
            <dt
              class="
                text-[13px] font-bold tracking-[0.12em]
                text-(--fy-eyebrow-on-sage) uppercase
              "
            >
              {{ stat.label }}
            </dt>
            <dd
              class="
                font-display text-2xl font-bold
                [font-variant-numeric:lining-nums]
              "
            >
              {{ stat.value }}
            </dd>
          </div>
        </dl>

        <div
          v-if="primary || secondary"
          class="flex flex-wrap gap-3"
        >
          <PageSectionVariantsEkfyseosfyteiasLink
            v-if="primary && ownLink(primary)"
            v-bind="primary.mark"
            :to="primary.to"
            look="ink"
            arrow
          >
            {{ primary.label }}
          </PageSectionVariantsEkfyseosfyteiasLink>
          <UButton
            v-else-if="primary"
            v-bind="primary.mark"
            :to="primary.to"
            :label="primary.label"
            :color="primary.color"
            :variant="primary.variant"
            :size="primary.size"
            :icon="primary.icon"
          />
          <PageSectionVariantsEkfyseosfyteiasLink
            v-if="secondary && ownLink(secondary)"
            v-bind="secondary.mark"
            :to="secondary.to"
            look="outline"
          >
            {{ secondary.label }}
          </PageSectionVariantsEkfyseosfyteiasLink>
          <UButton
            v-else-if="secondary"
            v-bind="secondary.mark"
            :to="secondary.to"
            :label="secondary.label"
            :color="secondary.color"
            :variant="secondary.variant"
            :size="secondary.size"
            :icon="secondary.icon"
          />
        </div>
      </div>

      <div class="flex justify-center py-2">
        <div
          class="
            relative aspect-square w-[min(540px,100%)] rounded-full border-2
            border-dashed border-(--fy-text) p-3.5
          "
        >
          <ImgWithFallback
            v-bind="picture?.mark"
            :src="shown?.path"
            :alt="alt"
            :width="1080"
            :height="1080"
            sizes="xs:90vw sm:90vw md:540px"
            class="block size-full rounded-full object-cover"
            fit="cover"
            densities="x1 x2"
            :loading="leadsPage ? 'eager' : 'lazy'"
            :fetchpriority="leadsPage ? 'high' : undefined"
            :preload="leadsPage"
          />
          <template v-if="decor === 'orbs'">
            <span
              aria-hidden="true"
              class="
                absolute top-[18px] right-[34px] block size-[22px] rounded-full
                bg-(--fy-accent)
              "
            />
            <span
              aria-hidden="true"
              class="
                absolute top-[52px] right-1.5 block size-[15px] rounded-full
                bg-(--fy-accent)
              "
            />
            <span
              aria-hidden="true"
              class="
                absolute -top-1 right-[74px] block size-3 rounded-full
                bg-(--fy-accent)
              "
            />
          </template>
        </div>
      </div>
    </div>
  </section>

  <section
    v-else-if="hasContent && presentation === 'overlap'"
    v-bind="promotion()"
    class="relative bg-(--fy-ground) pb-[clamp(48px,5vw,72px)]"
    data-fy-surface="ground"
  >
    <!-- The band's ratio runs from near-square on a phone to 2.4:1 on a
         desk, so the files keep the photograph's own ratio (no height)
         and `object-cover` crops in the browser. Each `sizes` entry is the
         width the photograph is DRAWN at: on a phone the 360px-tall band
         covers ~800px of it, from a tablet on the full viewport. -->
    <ImgWithFallback
      v-bind="picture?.mark"
      :src="shown?.path"
      :alt="alt"
      sizes="xs:800px md:100vw lg:100vw xl:100vw xxl:100vw"
      class="block h-[clamp(360px,42vw,600px)] w-full object-cover"
      fit="cover"
      densities="x1 x2"
      loading="lazy"
    />
    <div class="mx-auto w-full max-w-[1280px] px-6">
      <div
        class="
          relative -mt-(--card-pad) flex max-w-[560px] flex-col items-start
          gap-4 rounded-[28px] bg-(--fy-ground) p-(--card-pad)
          shadow-[0_24px_60px_-30px_rgb(28_26_23/50%)]
          [--card-pad:clamp(28px,3.5vw,44px)]
        "
      >
        <p
          v-if="eyebrow"
          class="
            text-[13px] font-bold tracking-[0.16em] text-(--fy-eyebrow)
            uppercase
          "
        >
          {{ eyebrow }}
        </p>
        <h2
          v-if="heading"
          class="
            font-display text-[clamp(32px,3.4vw,48px)] leading-[1.05]
            font-extrabold tracking-[-0.01em] text-(--fy-text)
          "
        >
          {{ heading }}
        </h2>
        <p
          v-if="subheading"
          class="text-[17px] leading-[1.7] text-(--fy-text-muted)"
        >
          {{ subheading }}
        </p>
        <PageSectionVariantsEkfyseosfyteiasLink
          v-if="primary && ownLink(primary)"
          v-bind="primary.mark"
          :to="primary.to"
          arrow
        >
          {{ primary.label }}
        </PageSectionVariantsEkfyseosfyteiasLink>
        <UButton
          v-else-if="primary"
          v-bind="primary.mark"
          :to="primary.to"
          :label="primary.label"
          :color="primary.color"
          :variant="primary.variant"
          :size="primary.size"
          :icon="primary.icon"
        />
      </div>
    </div>
  </section>

  <section
    v-else-if="hasContent"
    v-bind="promotion()"
    class="bg-(--fy-ground) text-(--fy-text)"
  >
    <div
      class="
        mx-auto flex w-full max-w-[1280px] flex-col items-start gap-[18px] px-6
        pt-[clamp(40px,5vw,72px)] pb-[clamp(24px,3vw,40px)]
      "
    >
      <p
        v-if="eyebrow"
        class="
          text-[13px] font-bold tracking-[0.16em] text-(--fy-eyebrow) uppercase
        "
      >
        {{ eyebrow }}
      </p>
      <!-- wrap-anywhere + hyphens-auto: «Χρηματοδότηση» alone is wider than
           a 320px phone at 40px, and pushed the page sideways. -->
      <h1
        v-if="heading"
        class="
          max-w-[860px] font-display text-[clamp(40px,5vw,72px)] leading-none
          font-extrabold tracking-[-0.02em] text-balance wrap-anywhere
          hyphens-auto
        "
      >
        {{ heading }}
      </h1>
      <p
        v-if="subheading"
        class="
          max-w-[860px] text-[19px] leading-[1.65] text-pretty
          text-(--fy-text-muted)
        "
      >
        {{ subheading }}
      </p>
      <div
        v-if="primary || secondary"
        class="flex flex-wrap gap-3"
      >
        <PageSectionVariantsEkfyseosfyteiasLink
          v-if="primary && ownLink(primary)"
          v-bind="primary.mark"
          :to="primary.to"
          look="ink"
          arrow
        >
          {{ primary.label }}
        </PageSectionVariantsEkfyseosfyteiasLink>
        <UButton
          v-else-if="primary"
          v-bind="primary.mark"
          :to="primary.to"
          :label="primary.label"
          :color="primary.color"
          :variant="primary.variant"
          :size="primary.size"
          :icon="primary.icon"
        />
        <PageSectionVariantsEkfyseosfyteiasLink
          v-if="secondary && ownLink(secondary)"
          v-bind="secondary.mark"
          :to="secondary.to"
          look="outline"
        >
          {{ secondary.label }}
        </PageSectionVariantsEkfyseosfyteiasLink>
        <UButton
          v-else-if="secondary"
          v-bind="secondary.mark"
          :to="secondary.to"
          :label="secondary.label"
          :color="secondary.color"
          :variant="secondary.variant"
          :size="secondary.size"
          :icon="secondary.icon"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The alternative text after the slash (empty) keeps the letter out of
   the accessibility tree, like the aria-hidden span it replaces. */
.hero-glyph::before {
  content: 'φ' / '';
  position: absolute;
  bottom: -330px;
  left: -90px;
  z-index: -10;
  font-family: var(--font-display);
  font-size: 980px;
  font-weight: 900;
  line-height: 1;
  color: var(--fy-sage-glyph);
  pointer-events: none;
  user-select: none;
}
</style>
