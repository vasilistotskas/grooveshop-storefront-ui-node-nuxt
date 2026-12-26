<script lang="ts" setup>
defineSlots<{
  default(props: object): any
  header(props: object): any
  footer(props: object): any
}>()

const { t } = useI18n()
const tenantStore = useTenantStore()

// On the editor's preview the chrome marks the nodes of the store's menus, so
// a click picks them there (`useBuilderMark`): the links and columns in the
// chrome's own components, and the header and the footer menus here, where the
// chrome is placed: the footer on its wrapper, the header in an element of its
// own on the preview, `contents` with no box (as a section's in
// `PageSection/Renderer`), since a design's header may be more than one
// element. The mobile menu is a panel the preview does not open.
// The menus' nodes come from the preview itself (`useBuilderCanvasPreview`),
// not from `useNavigation`: a reader of that request would make this layout
// wait for it, which renumbers every generated id of every page.
const onCanvas = useBuilderSurface() === 'canvas'
if (onCanvas) provideBuilderMark()
const preview = useBuilderCanvasPreview()
const menuMark = (slot: NavigationSlot) => {
  const node = preview.value?.navigation.nodes?.[slot]
  return onCanvas && node ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node } : {}
}

// Per-tenant chrome. Resolved by schema, exactly as the page builder
// resolves section variants; the platform's own for every tenant
// without a variant (see app/utils/variantRegistry.ts).
const navbar = computed(() =>
  resolveChrome('navbar', tenantStore.schemaName),
)
const footer = computed(() =>
  resolveChrome('footer', tenantStore.schemaName),
)
const mobileNav = computed(() =>
  resolveChrome('mobile_nav', tenantStore.schemaName),
)
// The shopping assistant, per tenant like the rest of the chrome.
const assistant = computed(() =>
  resolveChrome('assistant', tenantStore.schemaName),
)
// The signed-in account area's frame (banner + sidebar), per tenant
// like the rest of the chrome.
const accountShell = computed(() =>
  resolveChrome('account_shell', tenantStore.schemaName),
)
// What a design draws around the sign-in, sign-up and re-authentication pages.
const authFrame = computed(() =>
  resolveChrome('auth_frame', tenantStore.schemaName),
)
const { $routeBaseName } = useNuxtApp()
const route = useRoute()
const { user, loggedIn } = useUserSession()
// Merchant UI toggle — fails OPEN: core navigation must never vanish
// because the settings endpoint hiccuped.
const mobileBottomNavEnabled = useStorePreference('mobileBottomNav')

const routeName = computed(() => $routeBaseName(route))

// Account pages get the user-area chrome (account info banner + sidebar
// on lg+). Single layout, route-aware — replaces the old user.vue.
const isAccountRoute = computed(() => isAccountRouteName(routeName.value))
// Whether the tab bar draws the Cart tab here: the one answer a design's
// header reads too, so it draws its own cart button when the tab bar does not.
const tabBarCart = useTabBarCart()

// Auth-flow pages (login, signup, OAuth callback, password reset, MFA
// challenge) live under /account/* but must NOT render the user chrome
// even if the user is logged in — otherwise a stale loggedIn state
// during a guest-redirect race would wrap the login form in the user's
// account sidebar.
const onAuthFlowRoute = computed(() => {
  const name = routeName.value
  return typeof name === 'string' && isAuthFlowRoute(name)
})

const onAuthPageRoute = computed(() => {
  const name = routeName.value
  return typeof name === 'string' && isAuthPageRoute(name)
})

const showUserChrome = computed(
  () => isAccountRoute.value && !onAuthFlowRoute.value && loggedIn.value && user.value,
)

// The webside design's tab bar and sticky add-to-cart bar are strips
// along the screen's bottom edge, so they would cover the end of the
// footer (merchant identity + opening hours). The footer keeps clear of
// whatever the dock holds there (`--dock-*` in app/assets/css/main.css):
// the bottom inset, plus each bar's height while it is on screen. A designed storefront's footer keeps its own last line
// clear of its floating dock, so it gets no strip of ground under it.
const footerClass = computed(() =>
  resolveDesign(tenantStore.schemaName)
    ? ''
    : 'pb-[calc(var(--dock-inset)+var(--dock-tabbar)+var(--dock-bar))]',
)
</script>

<template>
  <div class="relative">
    <a
      href="#main-content"
      class="
        sr-only z-50 rounded-md bg-secondary px-4 py-2 text-sm font-medium
        text-(--ui-on-secondary)
        focus:not-sr-only focus:fixed focus:top-2 focus:left-2
      "
    >
      {{ t('a11y.skip_to_content') }}
    </a>
    <!-- The EU co-funding strip is legally the first thing on a page, so it
         sits before the header slot and stays whatever a page puts there.
         After the skip link, which has to remain the first focusable
         element. -->
    <ChromeFundingBanner />
    <slot name="header">
      <!-- A tenant whose design specifies its own header ships it as a
           chrome variant (see app/utils/variantRegistry.ts) — the same
           seam the page builder already has for sections. Everyone
           else gets the platform's. -->
      <div
        v-if="onCanvas"
        v-bind="menuMark('header')"
        class="contents"
      >
        <component :is="navbar" />
      </div>
      <component
        :is="navbar"
        v-else
      />
    </slot>
    <UMain
      id="main-content"
      tabindex="-1"
      as="main"
    >
      <component
        :is="accountShell"
        v-if="showUserChrome"
      >
        <slot />
      </component>
      <section
        v-else
        class="flex w-full flex-1 flex-col"
      >
        <component
          :is="authFrame"
          v-if="onAuthPageRoute"
        >
          <slot />
        </component>
        <slot v-else />
      </section>
    </UMain>
    <slot name="footer">
      <div
        :class="footerClass"
        v-bind="menuMark('footer')"
      >
        <!-- A tenant footer replaces the platform's WHOLE footer
             region, the mobile social row included: a variant exists
             because the tenant's design specifies its own, and the row
             would otherwise float above it unstyled. -->
        <component :is="footer" />
      </div>
    </slot>
    <component
      :is="mobileNav"
      v-if="mobileBottomNavEnabled"
      :include-cart="tabBarCart"
    />
    <!-- Every design's cart controls open the one cart drawer. -->
    <CartDrawerHost />
    <ClientOnly>
      <component :is="assistant" />
    </ClientOnly>
  </div>
</template>
