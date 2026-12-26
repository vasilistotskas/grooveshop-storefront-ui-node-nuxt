<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * The language switch of the «Εκ φύσεως Φυτειάς» header: a round button
 * per other language the store serves (one, for el + en), showing that
 * language's code and linking to the page the visitor is on, in it.
 *
 * A link, not a menu that navigates in script: it works before hydration
 * and without JavaScript, and crawlers follow it (`hreflang`). A click
 * also saves the choice on a signed-in shopper's account. Its name
 * starts with the visible code followed by the target language's own
 * name ("EN, English", "EL, Ελληνικά"), in that language (`lang`), so
 * WCAG 2.5.3 (Label in Name) holds and a screen reader pronounces it right.
 *
 * The server knows no `#part` of an address and hydration patches no `href`,
 * so the link is first drawn without one and takes it once it has mounted.
 *
 * Only the locales the store serves (`Tenant.available_locales`); a
 * Greek-only store renders nothing.
 */
const { locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const tenantStore = useTenantStore()
const { saveLanguage } = useUserLanguage()
const mounted = useMounted()

// `switchLocalePath` answers '' for a route with no page in that language.
const others = computed(() =>
  tenantStore.availableLocales
    .filter(code => code !== locale.value)
    .flatMap((code) => {
      const [entry] = toUiLocales([code])
      const path = switchLocalePath(code)
      const to = mounted.value ? path : path.split('#')[0]
      return entry && to ? [{ code, name: entry.name, to }] : []
    }),
)
</script>

<template>
  <NuxtLink
    v-for="other in others"
    :key="other.code"
    :to="other.to"
    :hreflang="other.code"
    :lang="other.code"
    :aria-label="`${other.code.toUpperCase()}, ${other.name}`"
    class="
      inline-flex size-11 items-center justify-center rounded-full border-2
      border-(--fy-text) text-sm font-bold tracking-[0.04em] text-(--fy-text)
      uppercase
      hover:bg-(--fy-chip)
      focus-visible:outline-3 focus-visible:outline-offset-2
      focus-visible:outline-(--fy-focus)
    "
    @click="saveLanguage(other.code)"
  >
    {{ other.code }}
  </NuxtLink>
</template>
