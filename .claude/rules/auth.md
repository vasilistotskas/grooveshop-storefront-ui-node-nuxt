---
paths:
  - "app/plugins/auth.ts"
  - "app/plugins/setup.ts"
  - "app/middleware/auth.global.ts"
  - "app/composables/useAllAuth*.ts"
  - "app/composables/useEmailCodeReauthentication.ts"
  - "app/composables/useCode*.ts"
  - "app/composables/useVerifyEmail.ts"
  - "app/composables/useLoginCodeConfirm.ts"
  - "app/composables/useTwoFactorAuthenticate.ts"
  - "app/composables/useTotpActivation.ts"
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

The two-token allauth + Knox model and the rules that keep sessions intact.

## Authentication

Uses [django-allauth](https://docs.allauth.org/) headless API via `nuxt-auth-utils` session management:

- **Server proxy**: `server/api/_allauth/app/v1/` mirrors the full allauth API (auth: login/signup/session/2FA/WebAuthn/email-verify/password-reset/code-auth/provider-token; account: email/password/providers/authenticators including TOTP/recovery-codes/WebAuthn)
- **The browser never gets a token.** allauth answers its `app` client with `meta.session_token` and `meta.access_token`; the routes keep them in the sealed session and answer without them. Every route that asks allauth is defined with `defineAllAuthHandler` (`server/utils/allAuthHandler.ts`), which strips what it returns, and it answers a failure only through `handleAllAuthError` / `forwardAllAuthFlow`, which strip what they send (`test/unit/source-rules/allauth-routes-answer-without-tokens.spec.ts`). The app therefore tells a sign-in from the change of state (`determineAuthChangeEvent`: a signed-in answer for a shopper the app did not already know as signed in, `loggedIn` read before the plugin syncs it), never from a token in the answer. A sign-in made in another tab, or another shopper's session taking this one's place, is no event: the page stays.
- **Client composables**: `useAllAuthAuthentication` (login/signup/OAuth/session), `useAllAuthAccount` (email/password), `useAllAuthSessions` (session management)
- **Auth store** (`app/stores/auth.ts`): Holds config, session, authenticators (TOTP, WebAuthn, recovery codes), provides `setupConfig`/`setupSession`/etc.
- **Auth plugin** (`app/plugins/auth.ts`): Listens to `auth:change` Nuxt hook, determines auth event type (LOGGED_IN/LOGGED_OUT/REAUTHENTICATED/FLOW_UPDATED), handles navigation. Depends on nothing, runs in parallel.
- **Setup plugin** (`app/plugins/setup.ts`): Depends on `auth` plugin. SSR-critical: fetches config + session, then account + cart. Loads sessions/authenticators/notifications on the client once the page has hydrated (`onNuxtReady`): in the store any earlier, a page that draws them hydrates over markup made without them.
- **WebSocket plugin** (`app/plugins/websocket.client.ts`): Client-only, connects to Django WebSocket at `/ws/notifications/` for real-time notifications. Uses BroadcastChannel and Web Notification API.
- **Auth middleware** (`app/middleware/auth.global.ts`): Global — redirects unauthenticated users from protected routes to `account-login?next=<original-path>`; uses `isRouteProtected` and `AuthenticatedRoutes`/`AuthenticatedRoutesSet` from `app/utils/route.ts`
- **Guest middleware** (`app/middleware/guest.ts`): Prevents logged-in users from accessing login/signup pages
- **Auth flow routing**: `Flow2path` constant maps allauth flow states to page routes (login, signup, MFA, reauthenticate, WebAuthn, recovery codes). A flow with a step of its own once it is under way has a `<id>:pending` entry (`pathForFlow` reads it for a flow with `is_pending`).
- **Re-authentication**: a 401 for an authenticated user lists the ways this account can confirm it is the shopper (`flows`). `reauthenticationPath(flows)` (`app/utils/auth.ts`) picks the page: one already under way, else the password (`reauthenticate`), a second factor (`mfa_reauthenticate`), then the code mailed to a verified address (`reauthenticate_by_code`); an answer that lists none sends nowhere. Django's account deletion (a REST call, so no allauth 401) answers 403 `reauthentication_required` with the same `flows` (`ReauthenticationRequired`): its proxy sends the allauth session token (`getAllAuthHeaders`), where Django reads the reauthentication, and `useAccountPrivacy` hands the refusal to `auth:change` as allauth's own 401 (`reauthenticationRequiredFrom`), so the plugin sends the shopper to confirm, the confirmation pages' `useAuthEventGuard` lets them in, and the confirmation brings them back to the privacy page. Navigating there directly is refused by that guard (the last event is still `LOGGED_IN`). The code way is two pages, `account-reauthenticate-code` (ask) and `account-reauthenticate-code-confirm` (take the six digits, resend), both through `useEmailCodeReauthentication` (one composable, so the default and the webside design make no request of their own) and the proxies in `server/api/_allauth/app/v1/auth/reauthenticate/code/`. It mails the account's own address (`useUserSession().user.email`, always verified for a signed-in account: the 401's `recipients` is gone after a reload). `useMfaReauthenticationMethods` marks a way `current` on any of its pages, which the "other ways" list leaves out (default) or marks (webside).
- **A changed email address** (a signed-in shopper): Django runs `ACCOUNT_CHANGE_EMAIL`, so an added address takes the old one's place once verified, and the section says "Change email". Django verifies by code (`ACCOUNT_EMAIL_VERIFICATION_BY_CODE_ENABLED`) and the address is not saved until then, so adding or resending on the email addresses (`useEmailAddresses`) goes on to the code page (`account-verify-email`), and an unverified row offers "Enter code" again. The page names only the address this tab asked a code for (`useAddedEmail`, cleared on sign-out; never `useAuthAddress`, which fills the sign-in forms). `useVerifyEmail` reads `addsAddress` (signed in when the page opened). Confirming it ends the shopper's other sessions and revokes their tokens; Django answers this request with a new `meta.access_token`, which `processAllAuthSession` stores before it reads the account, so this session goes on. Making another verified address primary (`PATCH account/email`) changes the email too and answers the same way: its proxy stores the token, and `useEmailAddresses` reads the session again (`setupSession`). "Enter code" on a row names its address only when this tab asked that one's code. An answer that comes back after a sign-out or an account switch writes nothing and navigates nowhere (`useSameShopper`). A resend from the list that is refused still opens the code page where a code is pending: 403 (resends spent), or 429 (inside the cooldown) for the address this tab asked for.
- **Sending a code**: every page that takes one (email verification, sign-in code, both re-authentication codes, two-step sign-in, authenticator set-up, recovery codes) sends it through `useCodeEntry`, never its own `watch` or `@complete`. Only allauth's `incorrect_code` is a wrong code (`isWrongCodeClientError`): its other 400s (`too_many_login_attempts`, `rate_limited`) never read it, so the code stays for the button. A wrong code empties the input and, when it was `mailed`, is never sent again.
- **A step that has ended**: allauth answers 409 with no error when nothing is pending any more (a code typed after its sign-in expired). The login-code and email-verification pages show `AuthStepEnded` (`ended` of `useLoginCodeConfirm` / `useVerifyEmail`), with "Start again" to the sign-in page, which fills in the address kept in this tab's memory (`useAuthAddress`, set by every step that takes an address, cleared once signed in); for a changed address (`addingEmail`) it says to change the email again and links to the email addresses. A right code for an address another account holds is `email_taken`, not a wrong code: `AuthEmailTaken` says so and offers another address. Every other 409 that carries no error gets `handleAllAuthClientError`'s toast that the sign-in has ended, one with errors (adding a passkey before the address is verified) shows those alone; a form that owns its 409 (resend, change of address, passkey creation) handles it before calling that.
- **`<html lang dir>`**: `useHtmlLanguage` sets both; `setupPageHeader` calls it for every page and `app/error.vue`, which renders outside `app.vue`, for the error page.
- **Reading a session creates one**: `getUserSession` on a request with no session mints a new one and sets `nuxt-auth-session` (`nuxt/server` `getSession`). Every read goes through `readUserSession(event)` (`server/utils/auth.ts`), which returns an empty session for a request without one (`requestHasSession`: the cookie, or the sealed cookie a write earlier in the same request already put on the response). nuxt-auth-utils' own `GET /api/_auth/session` reads it unconditionally, so `server/middleware/0.anonymous-session.ts` answers it with `{}` for a visitor without a session. An unguarded read gives every anonymous visitor a cookie, and a response that sets a cookie is never cached at the edge.
- **Writing the session goes through `server/utils/userSession.ts`** (`writeUserSession`, `endUserSession`; ESLint's `SESSION_ACCESS` refuses nuxt-auth-utils' own writers elsewhere). The session is one sealed cookie, written whole as the request read it, and the browser keeps the answer that comes last: a slow cart that began before a sign-in signed the shopper out again, one from before a sign-out signed them back in (#874). Each session has a generation (`secure.generation`, else its id); a sign-in, a sign-out or new tokens end it, noted in the `cache` storage, and an answer of an ended generation writes nothing. `writeUserSession` with `{ starts: true }` is for what changes the shopper or their tokens. Keep what is not the shopper's identity out of the session: the cart is in its own cookie. In the page, an allauth request spreads `...authChange()` (`useAuthChange`), so an answer for the shopper before never reaches `auth:change`. `test/browser/lateAnswers.spec.ts` holds the answers back in every design
- **Session types**: `shared/auth.d.ts` augments `#auth-utils` with `User`, `UserSession`, `SecureSessionData` (sessionToken, accessToken, generation, oauthParams).
- **Global types**: `app/types/global.d.ts` declares `$authState` and `$websocket` on Vue component properties and NuxtApp, plus the `auth:change` runtime hook and `window.google` GSI types; `shared/types/request-context.d.ts` types the request context the middleware and evlog fill (`tenantHost`, `tenant`, `locale`, `cspNonce`, `log`) once, on Nuxt's `RequestEventContext`, which h3's context extends, for the server and the app's SSR plugins alike. Each Nuxt type context sees only the augmentations inside it, so a new one goes where its readers are.
