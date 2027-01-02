/**
 * Render snapshots of everything webside.gr renders in its own design.
 *
 * Webside is the first store with its own design: its templates live in
 * `app/components/variants/webside/`, apart from the platform defaults. The
 * look of a design must not change BY ACCIDENT (a lint auto-fix, a shared
 * refactor), so every component webside's chrome and pages are made of is
 * mounted with fixed fixtures and its HTML snapshotted. A deliberate change
 * to webside's design updates these snapshots on purpose; any other change
 * that moves them changed what a visitor sees.
 *
 * Generated ids (`v-…`, `reka-…`) and scoped-style hashes (`data-v-…`)
 * are normalised: the former change with mount order, the latter with
 * the component's FILE PATH, and neither changes what is painted.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { h, ref } from 'vue'
import type { Ref } from 'vue'
import type { Window as HappyDOMWindow } from 'happy-dom'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { makeUserDetails } from '~~/test/fixtures/user'
import { makeOrderListItem } from '~~/test/fixtures/order'
import { makeProduct, makeProductCard } from '~~/test/fixtures/product'
import { makeSummary, makeTier } from '~~/test/fixtures/loyalty'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { makeAllAuthConfig, makeSocialProvider } from '~~/test/fixtures/allauth'

import PageHeader from '~/components/variants/webside/Page/Header.vue'
import PageNavbar from '~/components/variants/webside/Page/Navbar.vue'
import AuthFrame from '~/components/variants/webside/Chrome/AuthFrame.vue'
import AnnouncementBar from '~/components/variants/webside/Chrome/AnnouncementBar.vue'
import FooterDesktop from '~/components/variants/webside/Footer/Desktop.vue'
import FooterMobile from '~/components/variants/webside/Footer/Mobile.vue'
import MobileBottomNav from '~/components/variants/webside/MobileBottomNav.vue'
import CartActionBar from '~/components/variants/webside/Cart/ActionBar.vue'
import CartButton from '~/components/variants/webside/Cart/CartButton.vue'
import PageTitle from '~/components/variants/webside/Page/Title.vue'
import PageBreadcrumb from '~/components/variants/webside/Page/Breadcrumb.vue'
import EmptyState from '~/components/variants/webside/Empty/State.vue'
import PaginationPageNumber from '~/components/variants/webside/Pagination/PageNumber.vue'
import ProductCard from '~/components/variants/webside/Product/Card.vue'
import ProductCardSkeleton from '~/components/variants/webside/Product/CardSkeleton.vue'
import BlogPostCardDesktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import BlogPostCardMobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import ErrorScreen from '~/components/variants/webside/ErrorScreen.vue'
import AccountLoginForm from '~/components/variants/webside/Account/Login/Form.vue'
import AccountProviderList from '~/components/variants/webside/Account/Provider/List.vue'
import AccountSignupForm from '~/components/variants/webside/Account/Signup/Form.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import HeroSlides from '~/components/PageSection/HeroSlides.vue'
import BlogCategories from '~/components/PageSection/BlogCategories.vue'
import BlogPostsList from '~/components/PageSection/BlogPostsList.vue'
import RecentlyViewed from '~/components/PageSection/RecentlyViewed.vue'
import { setPersonalizationConsent } from '~~/test/helpers/consent'
import ProductsGrid from '~/components/PageSection/ProductsGrid.vue'
import ProductsSlider from '~/components/PageSection/ProductsSlider.vue'
import DefaultLayout from '~/layouts/default.vue'
import AccountOverview from '~/components/variants/webside/Storefront/Account/Overview.vue'
import AccountOrders from '~/components/variants/webside/Storefront/Account/Orders.vue'
import AccountFavouriteProducts from '~/components/variants/webside/Storefront/Account/FavouriteProducts.vue'
import AccountAddresses from '~/components/variants/webside/Storefront/Account/Addresses.vue'
import AccountSettings from '~/components/variants/webside/Storefront/Account/Settings.vue'
import AccountReauthenticate from '~/components/variants/webside/Storefront/Auth/Reauthenticate.vue'
import AccountReauthenticateByCode from '~/components/variants/webside/Storefront/Auth/ReauthenticateByCode.vue'
import AccountReauthenticateByCodeConfirm from '~/components/variants/webside/Storefront/Auth/ReauthenticateByCodeConfirm.vue'
import NewsletterConfirm from '~/components/variants/webside/Storefront/NewsletterConfirm.vue'
import ProductAlertConfirm from '~/components/variants/webside/Storefront/ProductAlertConfirm.vue'
import EmailUnsubscribe from '~/components/variants/webside/Storefront/EmailUnsubscribe.vue'

// The shared setup stubs the default layout; its render is pinned here.
vi.unmock('~/layouts/default.vue')

/**
 * Every request — `$api`, and the `$fetch` that `useApi` / `useLazyApi`
 * transport through — lands on one mock that answers `{}`: the chrome
 * snapshots were captured against empty data, and they must stay that
 * way. (A `registerEndpoint` would be dead here: mocking `$fetch`
 * shadows it.) The sections that exist to show data are served theirs
 * through `api.routes` in their own test only, so no other snapshot
 * sees it.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

/**
 * The routes of a test, over the one answer that cannot be `{}`: the
 * shipping policy is a list (the footer's carriers read it), empty here.
 */
const routes = (table: Parameters<typeof api.routes>[0]) => api.routes({ '/api/shipping/policy': [], ...table })

/**
 * Signed out for everything captured before the account area joined webside's design;
 * the account cases sign in. The full surface, because the auth plugin
 * reads it while the app boots.
 */
const session = vi.hoisted(() => ({
  loggedIn: undefined as unknown as Ref<boolean>,
  user: undefined as unknown as Ref<UserDetails | null>,
}))
mockNuxtImport('useUserSession', () => () => {
  session.loggedIn ??= ref(false)
  session.user ??= ref(null)
  return {
    loggedIn: session.loggedIn,
    user: session.user,
    session: ref({}),
    ready: ref(true),
    error: ref(null),
    fetch: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  }
})

/**
 * The default layout renders the shared (not webside's own) chat widget as the
 * `assistant` chrome, which webside maps to it. The snapshot pins its
 * not-yet-loaded wrapper (`<!---->`); left real, the widget's chunk —
 * `UDrawer` with it — loaded after the test and failed on a torn-down
 * environment under coverage. The module is mocked to a stub that renders
 * the same `<!---->`; `__esModule` lets the async chrome wrapper unwrap
 * `default` the way it does a real module.
 */
vi.mock('~/components/Chat/Widget.vue', () => ({ __esModule: true, default: { render: () => null } }))

/**
 * `UTooltip` needs `UApp`'s TooltipProvider, which a bare mount does not
 * have. The stub keeps the trigger and the tooltip's text (as `title`),
 * so a changed tooltip still changes the snapshot.
 */
mockComponent('UTooltip', { props: { text: { type: String, default: '' } }, template: '<div :title="text"><slot /></div>' })

const PRODUCT = {
  id: 2,
  uuid: 'p0000000-0000-4000-8000-000000000002',
  slug: 'mini-power-bank-5000mah',
  translations: { el: { name: 'Mini Power Bank 5000mAh', description: '<p>Μικρό και ελαφρύ.</p>' } },
  category: 2,
  variantGroup: null,
  brand: null,
  brandName: '',
  price: 14.9,
  vat: 1,
  viewCount: 12,
  stock: 25,
  lowStockThreshold: 10,
  active: true,
  weight: { unit: 'g', value: 120 },
  discountPercent: 10,
  vatPercent: 24,
  vatValue: 3.22,
  finalPrice: 16.63,
  effectivePrice: 16.63,
  priorPrice: 20,
  announcedDiscountPercent: 16,
  mainImagePath: 'media/webside/uploads/products/mini-power-bank.avif',
  reviewAverage: 8,
  reviewCount: 3,
  likesCount: 4,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  attributes: [],
} as unknown as Product

const POST = {
  id: 82,
  uuid: 'b0000000-0000-4000-8000-000000000082',
  slug: 'ti-einai-ta-mah',
  translations: { el: { title: 'Τι είναι τα mAh', subtitle: 'Και τι ρόλο παίζουν σε ένα powerbank', body: '<p>Κείμενο.</p>' } },
  author: 4,
  category: 1,
  tags: [],
  featured: false,
  viewCount: 40,
  likesCount: 2,
  commentsCount: 1,
  tagsCount: 0,
  mainImagePath: 'media/webside/uploads/blog/mah.avif',
  isPublished: true,
  publishedAt: '2026-09-01T09:00:00Z',
  createdAt: '2026-09-01T09:00:00Z',
  updatedAt: '2026-09-01T09:00:00Z',
  videos: [],
} as unknown as BlogPost

/**
 * Strip what differs between two identical renders, two file paths, or
 * two releases — generated ids, the scoped-style hash (derived from the
 * component's path) and the app version the footer prints, which
 * semantic-release bumps on every merge.
 */
function normalise(html: string) {
  return html
    .replace(/\b(id|for|aria-controls|aria-labelledby|aria-describedby|aria-owns)="((?:v-|reka-)[^"]*)"/g, '$1="ID"')
    .replace(/data-v-[0-9a-f]{6,10}/g, 'data-v-X')
    .replace(/\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?/g, 'VERSION')
    .replace(/\r\n/g, '\n')
}

/** A one-page list payload, as Django paginates it. */
function page<T>(results: T[], pageSize: number) {
  return {
    links: { next: null, previous: null },
    count: results.length,
    totalPages: 1,
    pageSize,
    pageTotalResults: results.length,
    page: 1,
    results,
  }
}

const BLOG_CATEGORY = {
  id: 1,
  uuid: 'c0000000-0000-4000-8000-000000000001',
  slug: 'asfaleia',
  active: true,
  parent: null,
  level: 0,
  treeId: 1,
  mainImagePath: '',
  translations: { el: { name: 'Ασφάλεια', description: '' } },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  sortOrder: 0,
  recursivePostCount: 3,
}

/** The same product as the product list serves it: a card row, not the full product. */
const PRODUCT_CARD = makeProductCard({
  id: PRODUCT.id,
  uuid: PRODUCT.uuid,
  slug: PRODUCT.slug,
  translations: PRODUCT.translations,
  category: PRODUCT.category,
  brandName: PRODUCT.brandName,
  stock: PRODUCT.stock,
  lowStockThreshold: PRODUCT.lowStockThreshold,
  finalPrice: PRODUCT.finalPrice,
  effectivePrice: PRODUCT.effectivePrice,
  priorPrice: PRODUCT.priorPrice,
  announcedDiscountPercent: PRODUCT.announcedDiscountPercent,
  mainImagePath: PRODUCT.mainImagePath,
  reviewAverage: PRODUCT.reviewAverage,
  reviewCount: PRODUCT.reviewCount,
})

/** What `useRecentlyViewed` reads from localStorage on the client. */
const RECENTLY_VIEWED_KEY = 'grooveshop:recently-viewed'
const RECENTLY_VIEWED = [{
  id: PRODUCT.id,
  slug: PRODUCT.slug,
  name: 'Mini Power Bank 5000mAh',
  mainImagePath: PRODUCT.mainImagePath,
  finalPrice: PRODUCT.finalPrice,
  addedAt: Date.parse('2026-09-01T09:00:00Z'),
}]

/**
 * Mount, wait until `ready` holds for sections whose content arrives
 * after the mount (a `useLazyApi` fetch, a `<ClientOnly>` swap, a lazy
 * chunk), and snapshot. A section that never gets there fails here
 * instead of pinning its empty state.
 */
async function expectSnapshot(
  component: unknown,
  options: Record<string, unknown> & { global?: { components?: Record<string, unknown> } } = {},
  ready?: (html: string) => void,
) {
  // The app's own RouterLink renders every link as production does, with
  // the real router's active classes and aria-current. Without one,
  // @nuxt/test-utils mounts its RouterLink stub, which marks no link active.
  const RouterLink = useNuxtApp().vueApp.component('RouterLink')
  const wrapper = await mountSuspended(component as never, {
    ...options,
    global: { ...options.global, components: { ...options.global?.components, RouterLink } },
  } as never)
  // The bound, not a delay: `waitFor` returns as soon as `ready` holds.
  // The first `LazyUCarousel` in a file is a cold Vite transform, which
  // took over the 1s default under a loaded parallel run.
  if (ready) await vi.waitFor(() => ready(wrapper.html()), { timeout: 4000 })
  expect(normalise(wrapper.html())).toMatchSnapshot()
  wrapper.unmount()
}

/**
 * Render at a phone's width. `useDevice` is `useMediaQuery`, which reads
 * happy-dom's `matchMedia`, and that follows the window's viewport.
 */
async function atViewportWidth(width: number, run: () => Promise<void>) {
  // The nuxt environment's `window` IS a happy-dom Window (@nuxt/test-utils
  // builds it with `domEnvironment: 'happy-dom'`); lib.dom's `Window`
  // does not declare happy-dom's control API, hence the re-typing.
  const { happyDOM } = window as unknown as HappyDOMWindow
  const before = window.innerWidth
  const height = window.innerHeight
  happyDOM.setViewport({ width, height })
  try {
    await run()
  }
  finally {
    happyDOM.setViewport({ width: before, height })
  }
}

describe('webside design render', () => {
  beforeEach(async () => {
    // `useApi` caches by key on the shared app: without this a section
    // would render whatever an earlier test's mount left behind.
    clearNuxtData()
    routes({})
    setPersonalizationConsent(true)
    clearNuxtState('recently-viewed:items')
    localStorage.removeItem(RECENTLY_VIEWED_KEY)
    useShopYear().value = '2026'
    // `app.vue` seeds this on every real render; the harness mounts a
    // component without it, and the blog list reads it in setup.
    useState<CursorState>('cursor-state').value = generateInitialCursorState()
    if (session.loggedIn) {
      session.loggedIn.value = false
      session.user.value = null
    }
    const tenant = useTenantStore()
    tenant.setConfig(validTenantConfig('webside.gr', {
      schemaName: 'webside',
      name: 'Webside',
      storeName: 'Webside',
      isPlatformStorefront: true,
      blogEnabled: true,
      loyaltyEnabled: true,
      recommendationsEnabled: true,
      agentCommerceEnabled: true,
      // The real webside runs Google and Meta; its banner and footer entry
      // are drawn only for a store with an optional service.
      gaTrackingId: 'G-TEST',
      metaPixelId: '123',
      // What Django resolves for this fixture: the blog plan flag is on;
      // loyalty is plan AND `LOYALTY_ENABLED`, and no spec here serves
      // that setting (the account overview below does, for its own
      // check), so the feature is off.
      features: { ...validTenantConfig('webside.gr').features, blog: true, loyalty: false },
    }) as TenantConfig)
    // What the setup plugin does on every page of a store with customer
    // accounts: it reads the `tenant` state, then loads the sign-in config
    // the auth forms wait for.
    useTenant().value = tenant.config
    await useAuthStore().setupConfig()
  })

  it('header shell', async () => {
    await expectSnapshot(PageHeader, { slots: { default: () => h('nav', 'nav') } })
  })

  it('navbar', async () => {
    await expectSnapshot(PageNavbar)
  })

  it('announcement bar with a promo code', async () => {
    routes({
      '/api/settings/public': {
        settings: {},
        announcementBar: {
          enabled: true,
          id: 'spring',
          text: 'Δωρεάν αποστολή από 50 €',
          shortText: 'Δωρεάν αποστολή 50 €',
          code: 'WELCOME10',
          link: '/offers',
          i18n: {},
        },
      },
    })

    await expectSnapshot(AnnouncementBar, {}, (html) => {
      expect(html).toContain('WELCOME10')
    })
  })

  it('mobile navbar keeps only the flag of the language switcher', async () => {
    // Issue 168: the select (flag, language name, chevron) measured ~152px
    // and, beside a signed-in shopper's bell, pushed the header past a
    // 360px viewport. happy-dom lays nothing out, so the width cannot be
    // measured here: the classes that collapse it below `sm` ARE the
    // contract (checked at 360, 375, 390 and 414px in a real browser).
    // A store that serves two languages: the switcher is hidden otherwise.
    useTenantStore().setConfig(validTenantConfig('webside.gr', {
      schemaName: 'webside',
      storeName: 'Webside',
      availableLocales: ['el', 'en'],
    }) as TenantConfig)
    await atViewportWidth(375, async () => {
      const wrapper = await mountSuspended(PageNavbar)
      // The desktop nav, hidden below `lg`, renders its own switcher too:
      // the phone's is the one that carries the collapse classes.
      await vi.waitFor(() => {
        expect(wrapper.findAll('button[aria-haspopup="listbox"]').length).toBeGreaterThanOrEqual(2)
      }, { timeout: 4000 })
      const collapsed = wrapper.findAll('button[aria-haspopup="listbox"]')
        .filter(button => button.classes().includes('max-sm:pe-3'))
      expect(collapsed).toHaveLength(1)
      expect(collapsed[0]!.classes()).toEqual(expect.arrayContaining([
        'max-sm:*:data-[slot=trailing]:hidden',
        'max-sm:*:data-[slot=value]:hidden',
      ]))
      wrapper.unmount()
    })
  })

  it('footer desktop', async () => {
    await expectSnapshot(FooterDesktop)
  })

  it('footer mobile', async () => {
    await expectSnapshot(FooterMobile)
  })

  it('mobile bottom nav', async () => {
    // It only exists below the `lg` breakpoint (`MobileOrTabletOnly`).
    await atViewportWidth(375, () => expectSnapshot(MobileBottomNav, {}, (html) => {
      expect(html).toContain('aria-label="Γρήγορη πλοήγηση"')
    }))
  })

  it('cart button', async () => {
    await expectSnapshot(CartButton)
  })

  it('cart checkout bar', async () => {
    await expectSnapshot(CartActionBar, { props: { total: 102.66, blocked: false } })
  })

  it('cart checkout bar with stock problems', async () => {
    await expectSnapshot(CartActionBar, { props: { total: 102.66, blocked: true } })
  })

  it('page title', async () => {
    await expectSnapshot(PageTitle, { props: { text: 'Προϊόντα' } })
  })

  it('page breadcrumb', async () => {
    await expectSnapshot(PageBreadcrumb, { props: { routeName: 'products' } })
  })

  it('empty state', async () => {
    await expectSnapshot(EmptyState, { props: { title: 'Δεν υπάρχουν προϊόντα', description: 'Δοκίμασε άλλα φίλτρα.' } })
  })

  it('pagination page number', async () => {
    await expectSnapshot(PaginationPageNumber, { props: { count: 50, pageSize: 10, page: 2 } })
  })

  it('product card', async () => {
    await expectSnapshot(ProductCard, { props: { product: PRODUCT_CARD } })
  })

  // Design A (owner, 2026-11-22): sold out, the restock alert is the buy
  // button's twin, a bell and a short label (the fixture store sends alerts).
  it('product card, sold out', async () => {
    await expectSnapshot(ProductCard, { props: { product: { ...PRODUCT_CARD, stock: 0 } } }, (html) => {
      expect(html).toContain('aria-label="Ειδοποίηση όταν γίνει διαθέσιμο"')
    })
  })

  it('product card skeleton', async () => {
    await expectSnapshot(ProductCardSkeleton)
  })

  it('blog post card desktop', async () => {
    await expectSnapshot(BlogPostCardDesktop, { props: { post: POST } })
  })

  it('blog post card mobile', async () => {
    await expectSnapshot(BlogPostCardMobile, { props: { post: POST } })
  })

  it('error screen 404', async () => {
    await expectSnapshot(ErrorScreen, { props: { error: { status: 404, statusText: 'Not Found', message: 'Not Found' } } })
  })

  it('error screen 500', async () => {
    await expectSnapshot(ErrorScreen, { props: { error: { status: 500, statusText: 'Server Error', message: 'Server Error' } } })
  })

  it('login form', async () => {
    await expectSnapshot(AccountLoginForm)
  })

  // The phone's hero is an <img> in the server's HTML, high priority, so the
  // browser finds it before any script runs (it was a CSS background set
  // from a computed URL: undiscoverable, LCP on every sign-in page).
  it('login form on a phone draws its hero as an image', async () => {
    await atViewportWidth(375, () => expectSnapshot(AccountLoginForm, {}, (html) => {
      expect(html).toContain('login-background.png')
    }))
  })

  it('signup form on a phone draws its hero as an image', async () => {
    await atViewportWidth(375, () => expectSnapshot(AccountSignupForm, {}, (html) => {
      expect(html).toContain('login-background.png')
    }))
  })

  // Google's colour "G" sits on Google's own fill and stroke, not a brand
  // colour (Sign in with Google branding guidelines); the other providers keep
  // their solid buttons.
  it('social sign-in buttons', async () => {
    const auth = useAuthStore()
    const before = auth.config
    auth.config = makeAllAuthConfig({
      socialaccount: {
        providers: [
          makeSocialProvider(),
          makeSocialProvider({ id: 'facebook', name: 'Facebook', client_id: 'facebook-client-id' }),
        ],
      },
    }).data
    try {
      await expectSnapshot(AccountProviderList)
    }
    finally {
      auth.config = before
    }
  })

  it('signup form', async () => {
    await expectSnapshot(AccountSignupForm)
  })

  it('section hero_carousel', async () => {
    const slide = {
      image: { image: makeResolvedImage('media/webside/uploads/builder/main-banner.png'), mobileImage: makeResolvedImage('media/webside/uploads/builder/main-banner-mobile.png') },
      primaryButton: { to: '/products/2/mini-power-bank-5000mah' },
    }

    await expectSnapshot(HeroSlides, { props: { slides: [slide] } }, (html) => {
      expect(html).toContain('main-banner')
    })
  })

  it('section blog_categories', async () => {
    const categories = { status: 'ok', items: [BLOG_CATEGORY], descriptor: { limit: 10 } }

    await expectSnapshot(BlogCategories, { props: { categories } }, (html) => {
      expect(html).toContain('Ασφάλεια')
    })
  })

  it('section blog_posts_list', async () => {
    const posts = { status: 'ok', items: [POST], descriptor: { mode: 'filter', ordering: 'newest', limit: 9 } }

    await expectSnapshot(BlogPostsList, { props: { posts } }, (html) => {
      expect(html).toContain('Τι είναι τα mAh')
    })
  })

  it('section products_grid', async () => {
    const products = { status: 'ok', items: [PRODUCT_CARD], total: 1, descriptor: { mode: 'filter', ordering: 'newest', limit: 8 } }

    // As every stored section reaches the band since its "see all" became a
    // part: the part, empty (the band's own wording and listing).
    await expectSnapshot(ProductsGrid, { props: { products, seeAllButton: {} } }, (html) => {
      expect(html).toContain('product-card')
    })
  })

  it('section products_slider', async () => {
    const products = { status: 'ok', items: [PRODUCT_CARD], total: 1, descriptor: { mode: 'filter', ordering: 'newest', limit: 8 } }

    await expectSnapshot(ProductsSlider, { props: { products, seeAllButton: {} } }, (html) => {
      expect(html).toContain('product-card')
    })
  })

  it('section recently_viewed', async () => {
    routes({ '/api/settings/public': { settings: { RECENTLY_VIEWED_ENABLED: 'true' } } })
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(RECENTLY_VIEWED))

    await expectSnapshot(RecentlyViewed, {}, (html) => {
      expect(html).toContain('Mini Power Bank 5000mAh')
    })
  })

  describe('auth frame', () => {
    const AUTH_PANEL = {
      settings: {},
      authPanel: { imageUrl: 'media/webside/uploads/hero.jpg', tagline: 'Ό,τι χρειάζεσαι, σε ένα μέρος.', i18n: {} },
    }

    it('shows the photo and line the store set beside the page', async () => {
      routes({ '/api/settings/public': AUTH_PANEL })

      await expectSnapshot(AuthFrame, { slots: { default: () => h('p', 'page') } }, (html) => {
        expect(html).toContain('Ό,τι χρειάζεσαι')
      })
    })

    it('leaves the page alone for a store with no photo', async () => {
      await expectSnapshot(AuthFrame, { slots: { default: () => h('p', 'page') } })
    })

    it('is what the default layout draws around a sign-in page', async () => {
      routes({ '/api/settings/public': AUTH_PANEL })

      await expectSnapshot(DefaultLayout, { route: '/account/login', slots: { default: () => h('p', 'page') } }, (html) => {
        expect(html).toContain('Ό,τι χρειάζεσαι')
      })
    })
  })

  it('default layout with the webside schema', async () => {
    await expectSnapshot(DefaultLayout, { slots: { default: () => h('p', 'page') } })
  })

  /**
   * The account area, the re-auth pages and the newsletter confirmation
   * were captured BEFORE they moved behind `@webside` page keys: until
   * then webside rendered the platform defaults there, so these pin what
   * a signed-in webside shopper sees today.
   */
  describe('signed in', () => {
    const USER = makeUserDetails({ id: 1, firstName: 'Μαρία', lastName: 'Παπαδοπούλου', email: 'maria@webside.test' })
    const FAVOURITE: ProductFavourite = {
      id: 1,
      userId: USER.id,
      userUsername: USER.username ?? '',
      product: { ...makeProduct({ id: 2, lowStockThreshold: 10, translations: { el: { name: 'Mini Power Bank 5000mAh' } } }), priceDropAlertsEnabled: false },
      createdAt: '2026-09-01T09:00:00Z',
      uuid: 'f0000000-0000-4000-8000-000000000001',
    }

    beforeEach(() => {
      session.loggedIn.value = true
      session.user.value = USER
    })

    it('account chrome', async () => {
      await expectSnapshot(DefaultLayout, { route: '/account', slots: { default: () => h('p', 'page') } }, (html) => {
        expect(html).toContain('Μαρία')
      })
    })

    it('account overview', async () => {
      // The store runs the programme: the feature is on.
      const tenant = useTenantStore()
      tenant.setConfig({ ...tenant.config!, features: { ...tenant.config!.features, loyalty: true } })
      routes({
        '/api/settings/public': { settings: {}, values: makePublicValues() },
        '/api/loyalty/summary': makeSummary(),
        '/api/loyalty/tiers': [makeTier()],
      })

      await expectSnapshot(AccountOverview, { route: '/account' })
    })

    it('account orders', async () => {
      routes({ '/api/orders/my-orders': page([makeOrderListItem({ id: 7 })], 10) })

      await expectSnapshot(AccountOrders, { route: '/account/orders' })
    })

    it('account favourite products', async () => {
      routes({
        '/api/user/account/1/favourite-products': page([FAVOURITE], 10),
        '/api/products/favourites/favourites-by-products': [],
      })

      await expectSnapshot(AccountFavouriteProducts, { route: '/account/favourites/products' }, (html) => {
        expect(html).toContain('Mini Power Bank 5000mAh')
      })
    })

    it('account addresses', async () => {
      routes({ '/api/user/addresses': page([], 10) })

      await expectSnapshot(AccountAddresses, { route: '/account/addresses' })
    })

    it('account settings', async () => {
      routes({ '/api/user/account/1': USER })

      await expectSnapshot(AccountSettings, { route: '/account/settings' })
    })

    it('re-authenticate', async () => {
      await expectSnapshot(AccountReauthenticate, { route: '/account/reauthenticate' })
    })

    it('re-authenticate with a code: asking for it', async () => {
      await expectSnapshot(AccountReauthenticateByCode, { route: '/account/reauthenticate/code' })
    })

    it('re-authenticate with a code: taking it', async () => {
      await expectSnapshot(AccountReauthenticateByCodeConfirm, { route: '/account/reauthenticate/code/confirm' })
    })
  })

  it('newsletter confirmation', async () => {
    await expectSnapshot(NewsletterConfirm, { route: '/newsletter/confirm/abc' })
  })

  it('product alert confirmation', async () => {
    await expectSnapshot(ProductAlertConfirm, { route: '/alerts/confirm/abc' })
  })

  it('email unsubscribe', async () => {
    await expectSnapshot(EmailUnsubscribe, { route: '/email/unsubscribe/abc' })
  })
})
