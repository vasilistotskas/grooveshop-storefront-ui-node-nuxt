---
paths:
  - "shared/**"
  - "openapi/**"
  - "scripts/**"
  - "openapi-ts.config.ts"
---

# OpenAPI types and `shared/`

Loads when you touch `shared/`, `openapi/`, `scripts/` or `openapi-ts.config.ts`. It says how the types and Zod
schemas are generated from Django, and what belongs in `shared/`. The `openapi-sync` skill runs the steps.

## Regenerate

1. `pnpm generate:schema` fetches `openapi/schema.json` from Django (`scripts/fetch-schema.mjs`).
2. `pnpm openapi-ts` generates `shared/openapi/types.gen.ts` and `zod.gen.ts`.
3. `pnpm sync:schema` writes `openapi/schema.yml` and the root `schema.yml` from the JSON. It is required: CI's
   schema freshness job fails on a diff.

- Step 1 reads `NUXT_DJANGO_URL` (default `http://localhost:8000`). Point it at a local Django, never production:
  production's schema is a subset of local, and regenerating from it deletes components the app uses.
- `DJANGO_API_TOKEN`, when set, is sent as a bearer token. A local Django with `DEBUG=True` needs none.
- Do not copy Django's `spectacular` YAML over: its formatting differs and the freshness check fails.

## The allauth document

allauth's headless API (`/_allauth/app/v1`) is a second input. Django commits it as `allauth-schema.yml`
(`docs/allauth-schema.md` there).

- `pnpm sync:allauth-schema` copies it byte for byte to `openapi/allauth-schema.yml`, which the infrastructure's
  deploy gate reads. `pnpm openapi-ts` then generates `shared/openapi-allauth/`.
- Every name there is prefixed (`AllAuth...`, `zAllAuth...`, operations
  `z<Method>AllauthAppV1<Path>Body|Response|Headers`) by the naming hook in `openapi-ts.config.ts`, so nothing
  collides in the auto-imported `shared/` names.
- A route under `server/api/_allauth/` validates with the operation's generated schema. An operation with no 2xx
  (logout, login-code request, password change, passkey signup start) has no success branch.
- Error bodies have generated Zod only for component schemas. `shared/utils/allAuthErrorGuards.ts` classifies them
  with those, and by status for the 404 (TOTP setup) and 429. Composed names are in `shared/types/allAuth.ts`.
- Fix a gap between the document and a real answer in Django's document, never by loosening or extending the generated
  schema here.

## Commit together

`openapi/schema.json`, both `schema.yml` files, `openapi/allauth-schema.yml`, `shared/openapi/` and
`shared/openapi-allauth/`.

A removed field is the dangerous direction. The committed Zod still requires it, so `parseDataAs` rejects the
answer with a 422, and only on the flow that returns that nested object. See `AGENTS.md`, "The API contract check".

## `shared/`

Its exports are auto-imported in the app and the server, except the generated Zod in the app (below).

| Folder | Holds |
|---|---|
| `types/` | Hand-written types by domain |
| `schemas/` | Hand-written Zod for what no generated schema describes |
| `openapi/`, `openapi-allauth/` | Generated `types.gen.ts` and `zod.gen.ts` |
| `constants/`, `utils/` | Shared constants and helpers |

- Never import Vue or Nuxt UI (`#ui/types`) in `shared/`. Nuxt forbids it, and typed `$fetch` would pull the
  app's type graph into the shared context. UI-only types live in `app/types/`.
- `zod.gen.ts` is auto-imported on the server only, so its many schemas are not added to Vue's component types.
  App and shared code import the ones they need from `~~/shared/openapi/zod.gen` or `openapi-allauth/zod.gen`.
