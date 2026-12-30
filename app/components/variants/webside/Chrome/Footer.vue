<script lang="ts" setup>
/** webside's footer, by device. The parts a store leaves out are its settings (`footer_menu`); the seller's identity, the withdrawal link and `Footer/Legal`'s consent settings are none. */
defineProps<{
  hideIntro?: boolean
  hideNewsletter?: boolean
  hideSocials?: boolean
  hideHours?: boolean
  hidePayments?: boolean
}>()

// A setting of the group this design does not draw is no attribute of its markup.
defineOptions({ inheritAttrs: false })

const { isMobileOrTablet } = useDevice()
const { locale } = useI18n({ useScope: 'global' })
</script>

<template>
  <MobileOrTabletOnly>
    <div
      v-if="!hideNewsletter"
      data-footer-newsletter
      class="
        px-4 pt-6
        lg:hidden
      "
    >
      <LazyWebsideFooterNewsletter
        :key="locale"
        hydrate-on-visible
      />
    </div>
    <div
      v-if="!hideSocials"
      class="
        my-6 flex flex-wrap items-center justify-center
        lg:hidden
      "
    >
      <WebsideSocials />
    </div>
  </MobileOrTabletOnly>
  <LazyWebsideFooterMobile
    v-if="isMobileOrTablet"
    :key="`mobile-${locale}`"
    :hide-hours="hideHours"
    :hide-payments="hidePayments"
    hydrate-on-visible
  />
  <LazyWebsideFooterDesktop
    v-else
    :key="`desktop-${locale}`"
    :hide-intro="hideIntro"
    :hide-newsletter="hideNewsletter"
    :hide-socials="hideSocials"
    :hide-hours="hideHours"
    :hide-payments="hidePayments"
    hydrate-on-visible
  />
</template>
