<script lang="ts" setup>
import type { PropType } from 'vue'

const props = defineProps({
  product: {
    type: Object as PropType<Product>,
    required: true,
  },
  /** The name the page shows, which each photograph's alt text falls back to. */
  productName: {
    type: String,
    required: true,
  },
})

const { product } = toRefs(props)
const { t } = useStoreI18n('components/variants/webside/Product/Images')
const { isMobile } = useDevice()

const carousel = useTemplateRef('carousel')
/** The shown photograph's place in the gallery, which the zoom viewer reads and moves. */
const selectedIndex = ref(0)
const isModalOpen = ref(false)

// The zoom viewer moves `selectedIndex` too: the mobile carousel follows
// it, jumping rather than sliding, since it is under the viewer while it moves.
watch(selectedIndex, (index) => {
  const embla = carousel.value?.emblaApi
  if (embla && embla.selectedScrollSnap() !== index) embla.scrollTo(index, true)
})

const { data: images } = await useProductImages(product.value.id)
/** The main photograph first, the rest in the order the store set. */
const slides = computed(() => {
  const all = images.value ?? []
  const main = all.find(image => image.isMain)
  return main ? [main, ...all.filter(image => image !== main)] : all
})
const altOf = useProductImageAlt(slides, () => props.productName)
const selectedImage = computed(() => slides.value[selectedIndex.value])

function selectImage(index: number) {
  if (index < 0 || index >= slides.value.length) return
  selectedIndex.value = index
  carousel.value?.emblaApi?.scrollTo(index)
}

function openModal(index?: number) {
  if (slides.value.length > 0) {
    if (index !== undefined) selectImage(index)
    isModalOpen.value = true
  }
}

const hasMultipleImages = computed(() => slides.value.length > 1)
</script>

<template>
  <div
    class="flex flex-col"
    :class="[hasMultipleImages ? `
      gap-3
      sm:gap-4
    ` : '']"
  >
    <UCard
      variant="soft"
      :ui="{
        body: `
          relative p-0
          sm:p-0
        `,
      }"
    >
      <template v-if="isMobile && hasMultipleImages">
        <UCarousel
          ref="carousel"
          v-slot="{ item, index }"
          :items="slides"
          :aria-label="t('gallery')"
          :ui="{
            container: 'ms-0',
            item: 'ps-0',
          }"
          @select="(index: number) => { selectedIndex = index }"
        >
          <UButton
            type="button"
            variant="ghost"
            color="neutral"
            :ui="{
              base: `
                group relative flex w-full overflow-hidden rounded-md p-0
                transition-all duration-200
                hover:opacity-95
              `,
            }"
            @click="openModal(index)"
          >
            <span class="sr-only">{{ t('viewFullscreen') }}</span>
            <!--
              fetchpriority: the first slide is the PDP's LCP element.
            -->
            <WebsideProductImage
              :image="item"
              :alt="altOf(item)"
              :img-loading="index === 0 ? 'eager' : 'lazy'"
              :fetchpriority="index === 0 ? 'high' : undefined"
              class="w-full rounded-md transition-transform duration-300"
            />
          </UButton>
        </UCarousel>

        <UBadge
          :label="t('photosCount', { count: slides.length })"
          color="neutral"
          variant="solid"
          size="md"
          icon="i-heroicons-photo"
          class="
            pointer-events-none absolute top-2 right-2 backdrop-blur-sm
            sm:top-3 sm:right-3
          "
        />

        <div
          data-slot="dots"
          class="absolute inset-x-0 bottom-2 z-10 flex justify-center"
        >
          <div
            class="
              flex items-center gap-1 rounded-full bg-white/80 px-2 py-1
              backdrop-blur-sm
              dark:bg-gray-900/80
            "
          >
            <button
              v-for="(image, index) in slides"
              :key="image.id"
              type="button"
              :aria-label="t('selectImage', { number: index + 1 })"
              :aria-current="selectedIndex === index ? 'true' : undefined"
              class="
                flex size-7 cursor-pointer items-center justify-center
                rounded-full
                focus-visible:outline-2 focus-visible:outline-primary
              "
              @click="selectImage(index)"
            >
              <span
                class="block h-2 rounded-full transition-all duration-200"
                :class="selectedIndex === index
                  ? `
                    w-5 bg-neutral-900
                    dark:bg-white
                  `
                  : `
                    w-2 bg-neutral-900/35
                    dark:bg-white/40
                  `"
              />
            </button>
          </div>
        </div>
      </template>

      <UTooltip v-else :text="t('viewFullscreen')" :delay-duration="500">
        <UButton
          type="button"
          variant="ghost"
          color="neutral"
          :ui="{
            base: `
              group relative flex w-full overflow-hidden rounded-md p-0
              transition-all duration-200
              hover:opacity-95
            `,
          }"
          @click="openModal()"
        >
          <!-- The button is named by its content: the picture, this action
               and the "6 images" badge, which is visible text and so part
               of the name. The hover pill repeats the action for the eye. -->
          <span class="sr-only">{{ t('viewFullscreen') }}</span>
          <!--
            fetchpriority: this is the PDP's LCP element. It's SSR'd
            into the initial HTML and eager-loaded, but browsers still
            queue it at default image priority behind render-critical
            resources — Lighthouse's LCP-discovery audit flags exactly
            this (the blog hero got the same treatment). The attr falls
            through ImgWithFallback's useAttrs() onto the <img>.
          -->
          <WebsideProductImage
            :image="selectedImage"
            :alt="altOf(selectedImage)"
            img-loading="eager"
            fetchpriority="high"
            class="w-full rounded-md transition-transform duration-300"
          />

          <div
            class="
              absolute inset-0 flex items-center justify-center bg-black/0
              opacity-0 transition-all duration-200
              group-hover:bg-black/20 group-hover:opacity-100
            "
          >
            <div
              aria-hidden="true"
              class="
                flex items-center gap-2 rounded-full bg-white/90 px-3 py-2
                text-sm font-medium text-gray-900 backdrop-blur-sm
              "
            >
              <UIcon name="i-heroicons-magnifying-glass-plus" class="size-5" />
              <span
                class="
                  hidden
                  sm:inline
                "
              >{{ t('viewFullscreen') }}</span>
            </div>
          </div>

          <UBadge
            v-if="hasMultipleImages"
            :label="t('photosCount', { count: slides.length })"
            color="neutral"
            variant="solid"
            size="md"
            icon="i-heroicons-photo"
            class="
              absolute top-2 right-2 backdrop-blur-sm
              sm:top-3 sm:right-3
            "
          />
        </UButton>
      </UTooltip>
    </UCard>

    <LazyUCarousel
      v-if="hasMultipleImages && !isMobile"
      v-slot="{ item, index }"
      :items="slides"
      :ui="{
        item: `
          basis-1/3
          sm:basis-1/4
          lg:basis-1/5
        `,
      }"
      class="overflow-hidden rounded-lg"
      arrows
      :prev="{ size: 'sm', square: true, color: 'neutral', class: 'after:absolute after:-inset-2' }"
      :next="{ size: 'sm', square: true, color: 'neutral', class: 'after:absolute after:-inset-2' }"
    >
      <UButton
        type="button"
        variant="ghost"
        color="neutral"
        :ui="{
          base: `
            relative rounded-none p-1 ring-0
            hover:bg-transparent
          `,
        }"
        :aria-label="t('selectImage', { number: index + 1 })"
        :aria-pressed="selectedIndex === index"
        @click="selectImage(index)"
        @dblclick="openModal(index)"
      >
        <WebsideProductImage
          :key="item.id"
          :image="item"
          :alt="altOf(item)"
          :width="132"
          :height="132"
          img-loading="lazy"
          :class="`
            relative w-full rounded-md object-cover
            ${selectedIndex === index ? `
              ring-1 ring-neutral-500 ring-offset-1
              dark:ring-neutral-100
            ` : ''}
          `"
        />
      </UButton>
    </LazyUCarousel>

    <LazyWebsideProductImageModal
      v-if="slides.length && isModalOpen"
      v-model="isModalOpen"
      v-model:index="selectedIndex"
      :images="slides"
      :product-name="productName"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  gallery: Φωτογραφίες προϊόντος
  viewFullscreen: Προβολή σε πλήρη οθόνη
  photosCount: '{count} εικόνες'
  imageNumber: Εικόνα {number}
  selectImage: Επιλογή εικόνας {number}
en:
  gallery: Product photos
  viewFullscreen: View full screen
  photosCount: '{count} images'
  imageNumber: Image {number}
  selectImage: Select image {number}
</i18n>

<style scoped>
/**
 * Reduced motion support for Product Images
 * Disables animations and transitions for users who prefer reduced motion
 */
@media (prefers-reduced-motion: reduce) {
  :deep(.transition-all),
  :deep(.transition-transform),
  :deep(.transition-colors),
  :deep(.transition-opacity) {
    transition: none;
  }

  /* Disable hover effects */
  :deep(.group:hover) {
    transform: none;
  }
}
</style>
