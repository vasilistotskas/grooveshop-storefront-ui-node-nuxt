---
paths:
  - "app/components/**"
  - "app/composables/**"
  - "app/error.vue"
---

# Cached pages and pages in use

Read this before a component follows the session or the cart, or before you start work that a reload would
lose. A cached page is rendered for nobody in particular, and the browser may load a page again by itself.

## The session on a cached page

Cached routes are rendered anonymously (`shared/constants/prerender.ts`), and the visitor's session arrives
after the app resolves (`app/plugins/setup.ts`). A component hydrated **lazily** (`hydrate-on-visible`, the
builder's `lazySection`) hydrates after that.

- It reads the session with `useSessionAfterHydration()` for anything that changes what it renders, never
  the raw `useUserSession()`. `loggedIn` and `user` stay a guest's until it has mounted.
- Its `Lazy…` children are async and hydrate after the parent mounted, when the session is already the
  reader's. So a `Lazy…` element names the session only in its own `v-if` or `v-else-if`, which is false on
  the first render. A state that follows the session is two such elements, not one whose props do.
- `test/unit/source-rules/session-after-hydration.spec.ts` checks the `Lazy…` rule in every component that
  uses the accessor, directly or through a composable. Nothing catches a raw `useUserSession()`.
- A component not on a lazily hydrated path may read the session directly: the account, checkout and cart
  pages are not cached, and the chrome hydrates with the page.

## What the server draws stays

A cached page says the same to everyone. The shopper's cart and session arrive in the browser and change
words in place. They never add or remove a line.

The delivery cost under the buy button is one line while the page is open, as tall from the first paint as
the taller of its two texts (`useProductAssurances`, `room`, `ProductAssuranceLine`).
`test/browser/deliveryLine.spec.ts` holds it.

## Work under way holds the page

- Call `usePageHold().holdWhile(() => …)` in whatever would be lost or done twice if the page were loaded
  again: the checkout from the press until the order is answered and paid, a gift card payment, a
  withdrawal or form being sent, the editor's unsaved work and uploads.
- Everything that loads a page again by itself asks it first, a withdrawn consent included
  (`loading-and-seo.md`, "Loading a page again").
