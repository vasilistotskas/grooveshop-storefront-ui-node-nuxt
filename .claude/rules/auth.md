---
paths:
  - "app/plugins/auth.ts"
  - "app/plugins/setup.ts"
  - "app/middleware/auth.global.ts"
  - "app/middleware/guest.ts"
  - "app/composables/useAllAuth*.ts"
  - "app/composables/useEmailCodeReauthentication.ts"
  - "app/composables/useCode*.ts"
  - "app/composables/useVerifyEmail.ts"
  - "app/composables/useLoginCodeConfirm.ts"
  - "app/composables/useTwoFactorAuthenticate.ts"
  - "app/composables/useTotpActivation.ts"
  - "app/composables/useSignedIn.ts"
  - "app/composables/useMfaMethods.ts"
  - "app/composables/useAuthFlowGuard.ts"
  - "app/composables/useAuthAddress.ts"
  - "app/composables/useAddedEmail.ts"
  - "app/composables/useEmailAddresses.ts"
  - "app/composables/useWebAuthnSignIn.ts"
  - "app/utils/auth.ts"
  - "app/stores/auth.ts"
  - "server/utils/auth.ts"
  - "server/utils/oauth.ts"
  - "server/api/_allauth/**"
  - "server/routes/auth/**"
  - "shared/auth.d.ts"
  - "server/utils/cartSession.ts"
  - "server/utils/userSession.ts"
  - "app/composables/useAuthChange.ts"
  - "app/composables/useSameShopper.ts"
  - "server/utils/error.ts"
  - "server/middleware/0.anonymous-session.ts"
  - "server/api/websocket/**"
  - "app/plugins/websocket.client.ts"
  - "app/types/global.d.ts"
---

# Authentication

Loads when you touch sign-in, session or allauth files. It says how the two tokens, the sealed session and the
`auth:change` event work, and the rules that keep a shopper's sign-in intact.

## How it works

Sign-in is [django-allauth](https://docs.allauth.org/)'s headless API, behind `nuxt-auth-utils` sessions.
Django answers with a session token and an access token. The storefront keeps both in one sealed session cookie
on the server.

| File | What it does |
|---|---|
| `server/api/_allauth/app/v1/` | Proxies allauth's API: login, signup, session, 2FA, WebAuthn, email verification, password reset, sign-in codes, provider tokens, and the account's email, password, providers and authenticators |
| `app/composables/useAllAuthAuthentication.ts`, `useAllAuthAccount.ts`, `useAllAuthSessions.ts` | The client calls |
| `app/stores/auth.ts` | Config, session and authenticators (TOTP, WebAuthn, recovery codes) |
| `app/plugins/auth.ts` | Handles the `auth:change` hook: names the event (`LOGGED_IN`, `LOGGED_OUT`, `REAUTHENTICATED`, `REAUTHENTICATION_REQUIRED`, `FLOW_UPDATED`) and navigates. Parallel, depends on nothing |
| `app/plugins/setup.ts` | After `auth`: config, session, account and cart |
| `app/plugins/websocket.client.ts` | Notifications socket (`/ws/notifications/`), `BroadcastChannel` between tabs, Web Notifications |
| `server/utils/auth.ts`, `server/utils/userSession.ts` | Read and write the session |
| `app/utils/auth.ts` | Auth events, flows and redirects |

- `setup.ts` fetches nothing user-specific in a cached render. The browser restores it once the page is live.
- Sessions, authenticators and notifications load in the browser once the page has hydrated
  (`onNuxtReady`). The cart the server read is read again then.
- The socket connects with a single-use ticket from `/api/websocket/user/ticket`. Never put the access token in
  its URL, because every proxy logs it.
- On a private page's preview (`usePrivatePreview`) the auth and socket plugins do nothing, and `setup.ts` only
  seats the sample visitor. Nobody is signed in there (`.claude/rules/private-pages.md`).

## Tokens never reach the browser

- Define every route that asks allauth with `defineAllAuthHandler` (`server/utils/allAuthHandler.ts`). It
  strips `meta.session_token` and `meta.access_token` from what it returns.
- Answer a failure only through `handleAllAuthError` or `forwardAllAuthFlow`, which strip too.
- Test: `test/unit/source-rules/allauth-routes-answer-without-tokens.spec.ts`.
- So the app detects a sign-in from a change of state, never from a token. `determineAuthChangeEvent` calls a
  signed-in answer a sign-in only when `loggedIn` was false before the plugin synced it.
- A sign-in made in another tab, or another account's session replacing this one, raises no event.

## Sign-ups are counted once

The auth plugin is the one place a sign-up is counted (GA4, Meta, TikTok).

- It counts on the answer with `meta.signed_up`, once the account exists, never when a form is sent.
- Django reports the same sign-up to Meta when the visitor allows advertising, and gives the event id as
  `meta.signed_up_event_id`. The pixel's event carries it.
- The page does not keep that id, so a reload before the code loses it.
- Test: `test/browser/signupCounted.spec.ts`.

## Reading and writing the session

**Read with `readUserSession(event)`** (`server/utils/auth.ts`).

- `getUserSession` on a request with no session creates one and sets `nuxt-auth-session`. Every visitor would
  then get a cookie, and a response that sets a cookie is never cached at the edge.
- `readUserSession` returns an empty session for such a request (`requestHasSession`).
- `server/middleware/0.anonymous-session.ts` answers nuxt-auth-utils' own `GET /api/_auth/session` with `{}`
  for the same reason.

**Write with `writeUserSession` or `endUserSession`** (`server/utils/userSession.ts`). ESLint
(`SESSION_ACCESS`) refuses nuxt-auth-utils' session functions elsewhere on the server.

- The session is one sealed cookie, written whole, and the browser keeps the answer that arrives last. A slow
  request could otherwise sign a shopper out, or back in.
- So each session has a generation (`secure.generation`, else its id). A sign-in, a sign-out or new tokens end
  it, which is noted in the `cache` storage. An answer for an ended generation writes nothing.
- Pass `{ starts: true }` when the write changes the shopper or their tokens.
- Keep what is not the shopper's identity out of the session. The cart has its own cookie.
- In the app, spread `...authChange()` (`useAuthChange`) into an allauth request, so an answer for the shopper
  before never reaches `auth:change`.
- Test: `test/browser/lateAnswers.spec.ts`.

## A token replaced while a request is out

Django refuses the old token before it has answered the change, and the browser gets the new one only with
that answer. So a 401 around a change says nothing about the sign-in.

- For a signed-in session, every allauth route that is not a `GET` notes that a change is under way
  (`whileSessionMayChange`). One note
  per session is rewritten for 10 seconds at the end and never removed, so two changes do not undo each other.
- While a change is under way, and for 10 seconds after, `handleError` answers a Django 401 with 425
  (`SESSION_REPLACED`, `sessionJudgedIn`), with `Retry-After`. It does the same just after a sign-in or new
  tokens ended the session the request began with.
- A sign-in that really ended after a refused change is therefore reported up to 10 seconds late.
- The browser repeats a read (`isReadCall`, reads sent as `POST` too) up to five times when `Retry-After`
  says (`onFailedCall`, `app/utils/api.ts`).
- A change is never sent twice: the shopper is told it failed.
- A 425 tells the app nothing about the sign-in, and nothing about whether a record exists (`wasRefused`).
- It does say that this send changed nothing. An earlier unanswered send may have (`openAfter`).
- Read notes by key. Only the operator's cache purge lists the cache's keys, because `getKeys` walks every
  store's (`test/unit/source-rules/keyspace-is-not-listed.spec.ts`).

## Guest or signed in?

A route a guest may call takes the token from `getAllAuthAccessToken`, or `getCartHeaders` /
`getCartIdentityHeaders` for the cart.

- `undefined` means a guest and nothing else. A signed-in session that lost its token is a 401 before Django is
  asked, whatever the cart cookie says.
- Never read `secure.accessToken` for it (`test/unit/source-rules/guest-or-signed-in.spec.ts`).
- A form's answer (`server/api/forms/answers.post.ts`) is the exception: it must never be lost, so it goes as a
  guest's.

## In the app, "signed in?" has three answers

A cached page is drawn for nobody, and reads the session once it is live (`ready`). Until then `loggedIn` is
false without meaning a guest.

| You are | Use |
|---|---|
| Acting on the answer (a guard, a like, a reply, a saved language) | `useSignedIn()`, which answers once it is known and retries an unreadable session once |
| Drawing it | `loggedIn` (`useSessionAfterHydration` where it hydrates lazily) |
| Moving the shopper to another page (a guard, a review link from an email) | `useSignedInAt()` |

- `useSignedInAt()` answers `undefined` once the shopper has gone elsewhere. A guard returns nothing then,
  never `false`: Vue Router would follow the redirect of a replaced navigation.
- In the browser a middleware sets a layout on `to.meta`, never with `setPageLayout`, which applies to whichever
  navigation ends next.
- Test: `test/browser/earlyPress.spec.ts`.

## Route guards

- `app/middleware/auth.global.ts` sends a guest on a protected route to `account-login?next=...`
  (`isRouteProtected`, `AuthenticatedRoutes` in `app/utils/route.ts`). A store without customer accounts
  redirects nobody.
- `next` carries the path only. Add the query with `signInReturn: 'path-and-query'` in `definePageMeta`. A page
  whose path is a one-time token sets `'nowhere'`.
- `app/middleware/guest.ts` moves a signed-in shopper off the sign-in, sign-up and reset pages. It follows
  `next` only if it is a protected page or names a place on the page (a hash), else goes to the account.
- A link that invites from a page (write a review, join the points programme) names its place with
  `authLink`'s `hash` (`PAGE_CONTENT` for the whole page).
- A link to a page of the account is that page's address for everyone. Its guard sends a guest to sign in.

## When a sign-in ends

- A 401 for a signed-in shopper means Django refuses the token: it ran out, or the password changed elsewhere.
  A route answers it as a 401, never as an empty answer.
- Take it with `endRejectedSession(error)` (`app/utils/auth.ts`), so the stores clear and the shopper is told.
  The notifications socket and every cart read and change (`whileHeld`, `app/stores/cart.ts`) call it.
- A 403 is not that: Django knows the shopper and refuses the request.
- Every "nobody is signed in" answer goes through `callAuthChangeHook`. That is the 401, allauth's 410 or 401,
  another tab's sign-out and the shopper's own. Never call the `auth:change` hook directly.
- The hook ends one sign-in once. Whoever finds out while it ends waits for it. Another account's sign-in has
  its own end (`useSameShopper`).
- Another tab's sign-out is news only to a tab that is signed in.

### What a sign-out clears

`handleLoggedOut` ends the session, then drops what the tab keeps: the stores, `ACCOUNT_DATA_KEYS` and the
shopper's `useState`.

- It drops them even when ending failed, and then does not navigate. A shopper who was signed in sees a toast
  that says they are signed out and offers a reload.
- Code that ends a shopper's session tells `auth:change` and never calls `clear()` (account deletion does so as
  the shopper's own act, `useAccountPrivacy`). `usePasskeyLogin` clears a guest's session before it signs in.
- An answer that arrives later must drop itself. Before writing to a store or `useState`, note the shopper with
  `useSameShopper()` (favourites and likes: the user store's `accountSession()`) and check again after.
- `clearNuxtData` drops a request of that key still out, so a request under a key the sign-out clears needs no
  guard.
- The assistant's conversation is cleared too (`useShopChatReset`), a streaming turn included. A guest's own 401
  runs `handleLoggedOut` and keeps it, and so does a guest signing in.

### Another account takes the tab

A tab that missed the logout broadcast gets the other session with its next allauth answer or session read.

- The auth plugin watches `user.id` and calls `reloadNuxtApp({ force: true })` when one id becomes another, never
  from or to nobody.
- Never clear state for a swap piece by piece. Stores, `useAsyncData`, forms and the socket all belong to the
  previous shopper. New per-shopper state needs nothing for a swap.
- The reload ignores `usePageHold`: an order or form under way would go on under the new session.
- The server renders for whoever the cookie names. The cart cookie stays, because Django matches `X-Cart-Id` to a
  guest's cart only.
- The page editor has its own staff session. An upload under way there is lost (drafts save on `pagehide`).

### Web push notices

This browser's notices end with the sign-in (`.claude/rules/web-push.md`).

- `deleteSession` tells Django while the session still counts (`forgetPushDevice`).
- The plugin calls `dropFormerShopperPush` when a page's session turns out to be a guest's, in
  `handleLoggedOut` before `clear()`, on a sign-in and on an account swap.

## Flows and routing

- `Flow2path` (`shared/constants/index.ts`) maps allauth flow states to routes. A flow with a step of its own once
  under way has an `<id>:pending` entry, which `pathForFlow` reads for a flow with `is_pending`.

### Re-authentication

An allauth 401 that still says `is_authenticated` asks the shopper to confirm who they are, and lists the ways
(`flows`).
`reauthenticationPath(flows)` picks the page: one already under way, else the password (`reauthenticate`), a
second factor (`mfa_reauthenticate`), then a mailed code (`reauthenticate_by_code`). No way listed sends
nowhere.

- Account deletion is a REST call, so Django answers 403 `reauthentication_required` with the same `flows`. Its
  proxy sends the allauth session token, and `reauthenticationRequiredFrom` turns the refusal into the same 401.
- The plugin then sends the shopper to confirm, `useAuthEventGuard` lets them in, and the confirmation brings
  them back. Navigating there directly is refused by that guard.
- The code way is two pages, `account-reauthenticate-code` and `account-reauthenticate-code-confirm`, both
  through `useEmailCodeReauthentication` so designs add no request of their own. The proxies are in
  `server/api/_allauth/app/v1/auth/reauthenticate/code/`.
- The code goes to `useUserSession().user.email`, which is verified. The 401's `recipients` is gone after a
  reload.
- `useMfaReauthenticationMethods` marks a way `current` on any of its pages. The default design leaves it out of
  the "other ways" list, and `webside` marks it.

### Sending a code

Every page that takes a code sends it through `useCodeEntry`, never its own `watch` or `@complete`. That covers
email verification, sign-in, re-authentication, two-step sign-in, authenticator set-up and recovery codes.

- Only allauth's `incorrect_code` is a wrong code (`isWrongCodeClientError`). Its other 400s
  (`too_many_login_attempts`, `rate_limited`) never read the code, so it stays for the button.
- A wrong code empties the input, unless it was already corrected. A wrong mailed code is never sent again.

### A step that has ended

allauth answers 409 with no error when nothing is pending, for example a code typed after its sign-in expired.

- The login-code and email-verification pages show `AuthStepEnded` (`ended` of `useLoginCodeConfirm` /
  `useVerifyEmail`). "Start again" goes to sign-in with the address filled in (`useAuthAddress`, kept in this
  tab's memory, cleared once signed in). For a changed email it links to the email addresses.
- A right code for an address another account holds is `email_taken`, not a wrong code. `AuthEmailTaken` offers
  another address.
- Any other 409 without errors gets `handleAllAuthClientError`'s "sign-in has ended" toast. One with errors, such
  as adding a passkey before the address is verified, shows only those.
- A form that owns its 409 (resend, change of address, passkey creation) handles it before calling that.

## Changing the email address

Django runs `ACCOUNT_CHANGE_EMAIL`, so a new address replaces the old one once verified, and the section says
"Change email". Django verifies by code, and the address is not saved until then.

- Adding or resending (`useEmailAddresses`) goes to the code page (`account-verify-email`), and an unverified row
  offers "Enter code".
- The page names only the address this tab asked a code for (`useAddedEmail`, cleared on sign-out). Never use
  `useAuthAddress` there: it fills the sign-in forms.
- `useVerifyEmail` reads `addsAddress` (signed in when the page opened).
- Confirming ends the shopper's other sessions and revokes their tokens. Django answers with a new
  `meta.access_token`, which `processAllAuthSession` stores before it reads the account.
- Making another verified address primary (`PATCH account/email`) answers the same way. Its proxy stores the
  token, and `useEmailAddresses` reads the session again.
- On the addresses page, an answer that arrives after a sign-out or account switch writes nothing and navigates
  nowhere (`useSameShopper`). `useVerifyEmail` has no such check yet: it still shows its toast and navigates.
- A refused resend still opens the code page while a code is pending: a 403 (resends spent), or a 429 (cooldown)
  for the address this tab asked for.

## Types

- `shared/auth.d.ts` augments `#auth-utils`: `User`, `UserSession` and `SecureSessionData` (`sessionToken`,
  `accessToken`, `generation`, `oauthParams`).
- `app/types/global.d.ts` declares `$authState`, `$websocket`, the `auth:change` hook and the `window.google`
  sign-in types.
- `shared/types/requestContext.d.ts` types what middleware and evlog put on a request, once, on Nuxt's
  `RequestEventContext`, for the server and the app's SSR plugins alike.
- Each Nuxt type context sees only its own augmentations, so put a new one where its readers are.
