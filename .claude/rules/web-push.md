---
paths:
  - "app/composables/useWebPush.ts"
  - "app/utils/webPush.ts"
  - "public/push-sw.js"
  - "server/api/notification/push/**"
  - "app/components/Account/Notifications/PushSettings.vue"
  - "app/components/Checkout/SuccessPushOffer.vue"
---

# Web push notices

Read this before you change push notices or how a sign-in ends. It covers order, parcel and back-in-stock
notices on a signed-in customer's browser, in every design. Django's side is its `docs/web-push.md`.

Push is offered while the store's `webPush` feature is on **and** `vapidPublicKey` is not empty. A store
without customer accounts has neither. The routes are gated on the feature except `unsubscribe`, which
Django takes while push is off too.

## One composable, two places

`useWebPush` says what a browser can do: `unavailable`, `homeScreen` (iPhone or iPad in a normal tab),
`refused`, `off`, `on`, `busy`. A component draws from that state and never reads `Notification` or
`PushManager`.

- It is drawn by two shared components: the settings card (`Account/Notifications/PushSettings`) and the
  one offer after a purchase (`Checkout/SuccessPushOffer`, below the order's news; closing it is not stored,
  and a browser that refused is not asked again).
- **What each says is sent is what the permission rests on.** The card's `lead` and `switch` and the
  offer's `lead` are locked. Titles and buttons are the store's to reword. A new kind of notice changes both
  sentences.

## Never without a press

- The browser's question is asked only by `enable` from a click, with nothing awaited before
  `Notification.requestPermission()`: Safari asks only while the press counts.
- The shopper is noted before the question, and nothing is registered for whoever signed in while it was
  open.
- No page load asks or registers the worker. The notification socket's `useWebNotification` takes
  `requestPermissions: false`, because VueUse asks by default.
- While this browser has push on, the socket shows no system notice (toast and bell stay), so one event
  never shows twice.

## Django's list decides

- A subscription Django refuses is taken back.
- The settings page (`sync`) drops the browser's subscription where Django does not list this browser as
  `current`. Sending it again would switch notices on without a press.
- A listed one made with another key than `vapidPublicKey` is dropped and made again.

## A sign-in's end takes the device with it

A sign-out this tab asks for tells Django while the session still counts (`forgetPushDevice`, at most
`PUSH_FORGET_TIMEOUT_MS`). The auth plugin calls `dropFormerShopperPush` wherever it learns nobody, or
somebody else, is signed in:

- once a page's session is read and is a guest's (a sign-in that ran out, or was ended elsewhere, has no
  `auth:change`). A session that could not be read drops nothing;
- at every end of a sign-in, before the session ends;
- on a sign-in and on an account swap, where somebody signed in keeps a subscription Django holds for their
  session.

It drops what the page read for the former shopper, closes the worker's notices and unsubscribes.

- A sign-out never waits for that clean-up. Nothing else waits longer than `PUSH_DROP_TIMEOUT_MS`, the Django ask
  (`PUSH_ASK_TIMEOUT_MS`) included.
- Until a page of the store opens in that browser, only Django can stop sending.
- A browser without notification permission is not looked at. With it, the worker registration is looked
  up, never made.
- A new way to end a session goes through `deleteSession`.

## The worker

`public/push-sw.js` is written by hand and served as it stands.

- Only `install`, `push` and `notificationclick`: no `fetch` handler, cache or import.
- It is sent `no-cache`, and `no-store` to Cloudflare (`ORIGIN_ONLY_CACHE_HEADERS`, route rule in
  `nuxt.config.ts`), so a change is found, and `skipWaiting` puts it in charge at once.
- A push it cannot read still shows a neutral line, and it opens no address of another origin.
- A press focuses a tab already at the address, else opens a window. It never sends an open tab elsewhere,
  which may be paying or editing.
- Its icon is `/favicon/**`: the store's own, or a 404.
- The private preview shows the switch off and registers nothing.

`test/browser/webPush.spec.ts` runs the production build in the whole Chromium (the headless shell shows no
notification) with the subscription stubbed.
