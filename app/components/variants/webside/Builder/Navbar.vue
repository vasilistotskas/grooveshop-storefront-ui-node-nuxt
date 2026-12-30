<script lang="ts" setup>
defineProps({
  useToggle: {
    type: Boolean,
    default: false,
  },
  /** The store leaves the favourites out of its header. */
  hideFavourites: {
    type: Boolean,
    default: false,
  },
})

const config = useRuntimeConfig()
const { loggedIn } = useUserSession()
const { isMobileOrTablet } = useDevice()
const isScrolled = ref(false)

const tenantStore = useTenantStore()
const appTitle = computed(() => tenantStore.storeName || (config.public.appTitle as string))

// Cart chrome for shop-dark tenants — mirrors Page/Navbar's gate.
const cartEnabled = useStoreFeature('cart')
// Search lists the catalogue: no catalogue, no search page to search on.
const searchServing = useGatedRoute('/search')
// The phone's row as the board draws it: search and favourites. The cart is
// the tab bar's when the tab bar carries it (not on account pages, nor
// without a tab bar), the theme the burger menu's.
const tabBarCart = useTabBarCart()
const savedPostsServing = useGatedRoute('/account/favourites/posts')
const localePath = useLocalePath()
const { t } = useStoreI18n('components/variants/webside/Builder/Navbar')
const { partKey: languageKey, onPartHydrated: onLanguageHydrated } = useLocaleKeyUntilHydrated()

const handleScroll = () => {
  isScrolled.value = window.scrollY > 0
}

useEventListener('scroll', handleScroll, { passive: true })

onMounted(() => {
  handleScroll()
})
</script>

<template>
  <div
    class="
      top-0 z-50 w-full flex-none backdrop-blur-md
      lg:z-50
    "
    :class="{ 'border-b border-gray-200 dark:border-gray-800': isScrolled }"
  >
    <div
      id="navbar-banner"
    >
      <slot name="banner" />
    </div>
    <!-- Same frame as PageWrapper/UContainer, so the logo lines up with
         the page content underneath it. The old `max-w-main` (1194px,
         no gutters) sat 11px inside the content column on desktop and
         8px outside it on mobile. -->
    <div
      class="
        mx-auto w-full max-w-(--ui-container) px-4
        sm:px-6
        lg:px-8
      "
    >
      <div
        data-sticky-header="webside"
        class="flex min-h-(--webside-bar-height) items-center gap-2"
      >
        <div
          class="
            relative flex w-full items-center gap-4
            lg:gap-6
          "
          :class="{ 'justify-between': isMobileOrTablet }"
        >
          <MobileOrTabletOnly>
            <WebsidePageBurgerMenu />
          </MobileOrTabletOnly>
          <slot name="title">
            <!-- The logo is site chrome, never the page heading. It used
                 to render as <h1> on every route except one, taken off a
                 hardcoded allowlist that no page author could be
                 expected to maintain: pages with a real heading ended up
                 with two h1s, and pages without one advertised the store
                 name as their h1. Each page now owns its single h1
                 (PageTitle, or its own markup). -->
            <!-- Left on a phone, beside the menu button, where the board
                 puts it; the actions take the far end. -->
            <div
              class="
                grid justify-items-start
                max-lg:flex-1
              "
            >
              <Anchor
                :to="'index'"
                :aria-label="appTitle"
                class="
                  flex items-center gap-2 overflow-hidden text-base font-bold
                  md:w-auto
                "
              >
                <TenantLogo
                  :width="145"
                  :height="44"
                  priority
                  img-class="object-left"
                />
                <span class="sr-only">{{ appTitle }}</span>
              </Anchor>
            </div>
          </slot>
          <slot name="menu" />
          <MobileOrTabletOnly>
            <div
              class="
                flex items-center gap-4
                max-sm:gap-3
                lg:sr-only
              "
            >
              <LazyWebsideSearchInput
                v-if="searchServing"
                compact
              />
              <UButton
                v-if="savedPostsServing && !hideFavourites"
                :aria-label="t('favourites')"
                :to="localePath('account-favourites-posts')"
                class="
                  min-h-11 min-w-11 justify-center p-0
                  hover:bg-transparent
                "
                color="neutral"
                icon="i-heroicons-heart"
                size="xl"
                variant="ghost"
              />
              <WebsideCartButton v-if="cartEnabled && !tabBarCart" />
              <!-- The select is ~150px wide with its label and chevron: on
                   a phone that squeezed the logo to nothing and, with the
                   notifications bell of a signed-in shopper, pushed the
                   row past the viewport. Below `sm` it keeps only the
                   flag, which the aria-label names. `Suspense`: as in
                   `Page/Navbar`. -->
              <Suspense
                v-if="tenantStore.isMultilingual"
                suspensible
              >
                <LazyWebsideLanguageSwitcher
                  :key="languageKey"
                  hydrate-on-interaction
                  class="
                    max-sm:pe-3
                    max-sm:*:data-[slot=trailing]:hidden
                    max-sm:*:data-[slot=value]:hidden
                  "
                  @hydrated="onLanguageHydrated"
                />
              </Suspense>
              <ClientOnly>
                <LazyWebsideUserNotificationsBell v-if="loggedIn" />
                <template #fallback>
                  <UButton
                    v-if="loggedIn"
                    icon="i-heroicons-bell"
                    :aria-label="t('notifications')"
                    color="neutral"
                    size="xl"
                    variant="ghost"
                    class="p-0"
                    :ui="{
                      base: `
                        cursor-pointer
                        hover:bg-transparent
                      `,
                    }"
                  />
                </template>
              </ClientOnly>
            </div>
          </MobileOrTabletOnly>
        </div>
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  notifications: Ειδοποιήσεις
  favourites: Αγαπημένα
en:
  notifications: Notifications
  favourites: Favourites
</i18n>
