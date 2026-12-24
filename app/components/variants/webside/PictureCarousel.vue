<script lang="ts" setup>
import { joinURL } from 'ufo'

/**
 * webside's carousel of pictures alone (`picture_carousel`, the part
 * `PageSection/HeroSlides` asks for when no slide has words): plain banners in
 * the page's measure, each a link where its slide has one, a phone's own crops
 * instead of the desk's.
 */
const props = withDefaults(defineProps<HeroSlidesInput>(), {
  aspect: 'wide',
})

const { isMobileOrTablet } = useDevice()
const leadsPage = useLeadsPage()
const { t } = useStoreI18n('components/variants/webside/PictureCarousel')
const linkTo = useLinkTo()
const imageElement = useImageElement()
const mark = useBuilderMark()

const config = useRuntimeConfig()
const tenantStore = useTenantStore()
const appTitle = computed(() => tenantStore.storeName || (config.public.appTitle as string))

const mediaStreamBaseUrl = useMediaStreamBaseUrl()

/**
 * The slides that have a picture to draw: a gone one would hide those after it
 * and keep its link. Every picture is a library image
 * (`media/<schema>/uploads/...`), absolutized against the store's own origin
 * (`useMediaStreamBaseUrl`) so the preload names the URL the image uses.
 */
const items = computed(() => props.slides.flatMap((slide) => {
  const picture = imageElement(slide.image)
  const shown = imagePartShown(picture, isMobileOrTablet.value)
  return shown?.path
    ? [{
        nodeId: slide.nodeId,
        mark: picture?.mark,
        src: joinURL(mediaStreamBaseUrl.value, shown.path),
        alt: imagePartAlt(picture, shown, ''),
        link: slide.primaryButton?.to ? linkTo(slide.primaryButton.to) : undefined,
      }]
    : []
}))

/** Each shape's crop, on a desk and on a phone. */
const CROPS = {
  wide: { desk: [1194, 418], phone: [510, 638] },
  banner: { desk: [1194, 597], phone: [510, 287] },
  square: { desk: [1194, 1194], phone: [510, 510] },
} as const

const crop = computed(() => CROPS[props.aspect][isMobileOrTablet.value ? 'phone' : 'desk'])

const autoplay = useCarouselAutoplay(() => props.autoplayMs)

const promotion = usePromotionTracking(() => props.title)
</script>

<template>
  <UCarousel
    v-if="items.length"
    v-slot="{ item, index }"
    :items="items"
    :ui="{ item: 'basis-full place-items-center justify-center' }"
    :aria-label="t('carousel.banner')"
    :autoplay="autoplay"
    class="
      w-full
      md:p-0!
    "
    indicators
  >
    <NuxtLink
      v-if="item.link"
      v-bind="{ ...mark(item), ...promotion(index, item.alt) }"
      :to="item.link"
      :aria-label="t('carousel.bannerLink')"
      class="block"
    >
      <NuxtImg
        v-bind="item.mark"
        :alt="item.alt || appTitle"
        :src="item.src"
        provider="mediaStream"
        :height="crop[1]"
        :width="crop[0]"
        densities="x1"
        fit="cover"
        quality="80"
        format="webp"
        class="rounded-lg"
        style="object-fit: contain; content-visibility: auto;"
        :loading="leadsPage ? 'eager' : 'lazy'"
        :fetchpriority="leadsPage ? 'high' : undefined"
        decoding="async"
        :preload="leadsPage ? { fetchPriority: 'high' } : false"
      />
    </NuxtLink>
    <NuxtImg
      v-else
      v-bind="{ ...mark(item), ...promotion(index, item.alt), ...item.mark }"
      :alt="item.alt || appTitle"
      :src="item.src"
      provider="mediaStream"
      :height="crop[1]"
      :width="crop[0]"
      densities="x1"
      fit="cover"
      quality="80"
      format="webp"
      class="rounded-lg"
      style="object-fit: contain; content-visibility: auto;"
      :loading="leadsPage ? 'eager' : 'lazy'"
      :fetchpriority="leadsPage ? 'high' : undefined"
      decoding="async"
      :preload="leadsPage ? { fetchPriority: 'high' } : false"
    />
  </UCarousel>
</template>

<i18n lang="yaml">
el:
  carousel:
    banner: Κύριο banner
    bannerLink: Άνοιγμα συνδέσμου banner
en:
  carousel:
    banner: Main banner
    bannerLink: Open banner link
</i18n>
