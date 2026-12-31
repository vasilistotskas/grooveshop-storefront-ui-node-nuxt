/// <reference types="vite/client" />
import type { EventHandler } from 'h3'
import { expect, it, vi } from 'vitest'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

// Supply the same envelope to every operation, independent of its form and
// data shape. The individual route specs exercise those contracts.
vi.mock('nuxt/server', async original => ({
  ...await original<typeof import('nuxt/server')>(),
  readValidatedBody: async () => ({}),
}))

vi.mock('~~/server/utils/parser', () => ({
  parseDataAs: async (body: unknown) => body,
}))

const routes = import.meta.glob<{ default: EventHandler }>('/server/api/_allauth/**/*.ts')

it.each(Object.entries(routes))('%s keeps a replacement and answers without it', async (file, load) => {
  const { default: handler } = await load()
  const method = file.split('.').at(-2)!.toUpperCase()
  const route = file.replace('/server', '').replace(/(\/index)?\.\w+\.ts$/, '')
  const logout = route.endsWith('/auth/session') && method === 'DELETE'
  const meta = { session_token: 'replacement' }
  testSession.set({ secure: { sessionToken: 'original', accessToken: 'access' } })
  backend.reply(logout
    ? jsonResponse({ status: 401, data: { flows: [] }, meta: { ...meta, is_authenticated: false } }, 401)
    : { status: 200, data: {}, meta })

  const response = await callRoute(handler, { route, method, body: {} })

  expect(response.status).toBe(logout ? 401 : 200)
  const answer = logout
    ? { data: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } }
    : { status: 200, data: {}, meta: {} }
  expect(response.body).toMatchObject(answer)
  expect(JSON.stringify(response.body)).not.toContain(meta.session_token)
  const generation = expect.any(String)
  const secure = logout ? undefined : { sessionToken: 'replacement', accessToken: 'access', generation }
  // The browser keeps what the answer's own cookie says.
  expect(response.headers.getSetCookie().filter(cookie => cookie.startsWith('nuxt-auth-session=')))
    .toEqual([expect.stringMatching(logout ? /^nuxt-auth-session=;/ : /^nuxt-auth-session=sealed;/)])
  expect(testSession.data.secure).toEqual(secure)
})
