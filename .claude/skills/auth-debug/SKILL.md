---
name: auth-debug
model: sonnet
description: >
  Debug and audit the GrooveShop authentication system (django-allauth headless +
  nuxt-auth-utils). Use when the user reports auth issues, session problems, login
  failures, OAuth errors, 2FA problems, WebSocket auth failures, or asks to audit
  the auth system. Also use for "auth not working", "can't log in", "session expired",
  "401 errors", "OAuth broken", "token invalid", "WebSocket auth failed", or
  "check auth".
---

# GrooveShop Auth Debug & Audit Skill

This project uses **django-allauth headless** (app client, `/_allauth/app/v1/`) with
a **Nuxt SSR proxy** + **nuxt-auth-utils** encrypted session cookies. Auth tokens flow:

```
Browser ──(encrypted cookie)──► Nuxt SSR ──(X-Session-Token / Bearer)──► Django
                                    │
                          nuxt-auth-utils session
                          (sealed by h3, server-only)
```

**Two token types** (both created per allauth session):
- `sessionToken` — allauth headless session token (`X-Session-Token` header to Django)
- `accessToken` — Knox token (`Authorization: Bearer` to Django REST API)

`.claude/rules/auth.md` holds the rules behind every mechanism here. Read it before you change anything.

## Key Files

Nuxt paths below are relative to this repository. **Django paths are relative to
`grooveshop-django-api/`, a sibling checkout** — a session started here cannot
read them unless that directory was added with `--add-dir`, or you started from
the workspace root. Symptom triage that stays on the Nuxt side works either way.

### Django
| Purpose | File |
|---|---|
| allauth + Knox config | `src/settings/` (grep `ACCOUNT_`, `MFA_`, `REST_KNOX`) |
| Custom token strategy | `src/core/api/tokens.py` |
| MFA adapter (WebAuthn RP ID) | `src/core/adapter.py` |
| Social + account adapter | `src/user/adapter.py` |
| Password change Knox revoke | `src/user/signals.py` |
| Rate limiting middleware | `src/core/middleware/allauth_ratelimit.py` |
| WebSocket ticket auth | `src/core/middleware/channels.py` |

### Nuxt
| Purpose | File |
|---|---|
| Header creation + token storage | `server/utils/auth.ts` |
| Session writes and generations | `server/utils/userSession.ts` |
| AllAuth error handling | `server/utils/error.ts` |
| Session GET (token refresh) | `server/api/_allauth/app/v1/auth/session.get.ts` |
| Session DELETE (logout) | `server/api/_allauth/app/v1/auth/session.delete.ts` |
| OAuth Google handler | `server/routes/auth/google.get.ts` |
| OAuth Facebook handler | `server/routes/auth/facebook.get.ts` |
| OAuth params retrieval | `server/api/auth/oauth-params.get.ts` |
| WebSocket ticket endpoint | `server/api/websocket/user/ticket.get.ts` |
| Startup env validation | `server/plugins/startup-validation.ts` |
| Auth state machine | `app/utils/auth.ts` |
| Auth store (Pinia) | `app/stores/auth.ts` |
| Auth plugin (events) | `app/plugins/auth.ts` |
| Setup plugin (SSR init) | `app/plugins/setup.ts` |
| Route guards | `app/middleware/auth.global.ts`, `app/middleware/guest.ts` |
| Session type augmentation | `shared/auth.d.ts` |
| Protected routes list | `app/utils/route.ts` (AuthenticatedRoutes) |
| Flow → path mapping | `shared/constants/index.ts` (Flow2path) |

## Debugging Workflow

### 1. Identify the symptom

**"Can't log in / 401 on login"**
- Check `server/api/_allauth/app/v1/auth/login.post.ts` — is `getAllAuthHeaders()` called?
- Check Django: is `ACCOUNT_LOGIN_METHODS = {"email"}` set? Only email login works.
- Check if `NUXT_APP_SECRET` is set and ≥32 chars (startup-validation.ts will throw if not).
- Check Django rate limit: `AllAuthRateLimitMiddleware` blocks after 10 login attempts/min.

**"Session expires / 401 or 410 errors"**
- A Knox token lasts 7 days, is renewed by use, and never lives past 30 days (`REST_KNOX`, `KNOX_ABSOLUTE_MAX_AGE`). A refused token is a 401, which the app takes with `endRejectedSession`.
- allauth answers 410 when the session is gone. `handleAllAuthError` (`server/utils/error.ts`) then calls `endUserSession`.
- Either way the auth plugin fires `LOGGED_OUT` → `handleLoggedOut()` → redirect to home.
- A 425 is not a sign-out: the token was being replaced (`.claude/rules/auth.md`).
- Check: is `NUXT_APP_SECRET` the same across server restarts and pods? Changing it invalidates all sessions (the session keys are derived from it).

**"OAuth login broken"**
- Flow: browser → `/auth/google?process=login` → Google → `/auth/google?code=...` → `/account/provider/callback?provider=google&process=login`
- The `oauth_process` cookie carries `process` (login/connect) through the redirect.
- After callback: page calls `GET /api/auth/oauth-params` to get tokens from session, then `POST /api/_allauth/app/v1/auth/provider/token` with the tokens.
- Check: are `NUXT_OAUTH_GOOGLE_CLIENT_ID` / `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` set?
- Check Django: `SOCIALACCOUNT_GOOGLE_CLIENT_ID` / `SOCIALACCOUNT_GOOGLE_SECRET` (`SOCIALACCOUNT_PROVIDERS`) hold the same client.

**"2FA / WebAuthn not working"**
- TOTP: `MFA_TOTP_PERIOD=30`, `MFA_TOTP_DIGITS=6` — standard RFC 6238.
- WebAuthn RP ID: per tenant (`_webauthn_rp_id()` in `src/core/adapter.py`, the request's tenant's primary domain); `APP_MAIN_HOST_NAME` is only the platform fallback.
- `MFA_WEBAUTHN_ALLOW_INSECURE_ORIGIN = DEBUG` — must be False in production.
- WebAuthn credential creation: `GET /_allauth/app/v1/account/authenticators/webauthn` → `POST`.

**"WebSocket auth fails"**
- URL: `wss://<tenant apiDomain>/ws/notifications/?ticket=<single-use ticket>` from `GET /api/websocket/user/ticket` (requires a valid Nuxt session; 60 s, consumed on first read by `src/core/middleware/channels.py`).
- Ticket rejected → check it was minted under the same tenant and used once.

**"Flow navigation broken (stuck after signup/email verify)"**
- `onAllAuthResponse` fires `auth:change` hook for ALL 200 responses.
- `determineAuthChangeEvent` in `app/utils/auth.ts` maps to `FLOW_UPDATED`.
- `navigateToPendingFlow` reads `Flow2path` from `shared/constants/index.ts`.
- Check: is the flow ID in the `zAllAuthFlow` `id` enum? Is it in `Flow2path`?

**"Password change doesn't log out other sessions"**
- `ACCOUNT_LOGOUT_ON_PASSWORD_CHANGE = True` (allauth sessions).
- `revoke_knox_tokens_on_password_change` signal (Knox tokens).
- Both should fire. Check `src/user/signals.py` — is the `password_changed` receiver imported?

### 2. Check allauth response structure

Allauth headless responses follow this pattern:
```json
{
  "status": 200,
  "data": {
    "user": { "id": 1, "email": "...", "has_usable_password": true },
    "methods": [{ "method": "password", "at": 1234567890, "email": "..." }],
    "flows": [{ "id": "verify_email", "is_pending": true }]
  },
  "meta": {
    "is_authenticated": false,
    "session_token": "...",
    "access_token": "..."
  }
}
```

Error responses (401, 410, 403, 404, 409):
```json
{ "status": 401, "data": { ... }, "meta": { "is_authenticated": false, "session_token": "..." } }
```

### 3. Common configuration checks

```bash
# Django — verify auth settings (from grooveshop-django-api/)
grep -rE --include="*.py" "ACCOUNT_|SOCIALACCOUNT_|MFA_|HEADLESS_|REST_KNOX" src/settings/

# Nuxt — verify env vars are set (names only; never print the values)
grep -oE "^(NUXT_APP_SECRET|NUXT_OAUTH_[A-Z_]+)=" .env

# Check allauth rate limit isn't blocking (look for 429s)
# AllAuthRateLimitMiddleware is disabled when DEBUG=True or DISABLE_CACHE=True
```

### 4. Session token flow trace

```
1. User POSTs to /api/_allauth/app/v1/auth/login
2. Nuxt: login.post.ts → getAllAuthHeaders() → useBackendFetch(event) to Django
3. Django: allauth creates session, Knox creates token
4. Django response: { meta: { session_token: "...", access_token: "..." } }
5. Nuxt: processAllAuthSession() → writeUserSession() → encrypted cookie
   (the answer to the browser carries no token: defineAllAuthHandler strips them)
6. Client: onAllAuthResponse() → callAuthChangeHook() → auth:change event
7. Plugin: determineAuthChangeEvent() → LOGGED_IN (a signed-in answer for a shopper the
   app did not already know as signed in) → handleLoggedIn() → navigate
8. Setup watcher: loggedIn=true → setupSession() + setupAccount() + etc.
```

### 5. Fix checklist

- [ ] `NUXT_APP_SECRET` ≥ 32 chars and consistent across restarts
- [ ] Each tenant's primary domain is set (WebAuthn RP ID, `_webauthn_rp_id()` in `src/core/adapter.py`; `APP_MAIN_HOST_NAME` is only the platform fallback)
- [ ] `DEBUG=False` in production. (`ALLOWED_HOSTS` is `["*"]` on purpose: django-tenants validates the domain.)
- [ ] `MFA_WEBAUTHN_ALLOW_INSECURE_ORIGIN=False` in production
- [ ] OAuth client IDs/secrets match between Django and Nuxt env vars
- [ ] Knox: a token lasts 7 days from its last renewal and 30 days at most, so a daily visitor signs in monthly

## Auth Event State Machine

```
Not logged in
    │
    ├─ login/signup/OAuth ──► LOGGED_IN ──► redirect to /account
    │                              │
    │                              ├─ 401 with is_authenticated ──► REAUTHENTICATION_REQUIRED
    │                              │                                      │
    │                              │                              ──► the first way the 401 lists:
    │                              │                                  /account/reauthenticate (password),
    │                              │                                  a second factor, or
    │                              │                                  /account/reauthenticate/code (mailed code)
    │                              │
    │                              └─ 410 session expired ──► LOGGED_OUT ──► /
    │
    └─ flow pending ──► FLOW_UPDATED ──► navigate to pending flow path
```
