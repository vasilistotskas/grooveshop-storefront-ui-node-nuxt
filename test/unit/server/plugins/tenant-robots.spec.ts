/**
 * Regression guard: the plugin once consumed getTenantConfig's result
 * with the WRONG union shape, so every host — including each tenant's
 * own primary domain — served a blanket `Disallow: /`. Primary hosts
 * keep the module policy with a tenant-origin Sitemap line; alias and
 * unknown hosts get the full disallow; a failed lookup answers 503. The
 * tenant lookup is real and the backend answers it.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import plugin from '~~/server/plugins/tenant-robots'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, createRequestEvent, jsonResponse, runNitroPlugin } from '~~/test/helpers/nitro'
import type { TestNitroApp, TestRequest } from '~~/test/helpers/nitro'

const PLATFORM_POLICY
  = 'User-agent: *\nDisallow: /account\n\nSitemap: https://platform.example/sitemap.xml\n'
const DISALLOW_ALL = 'User-agent: *\nDisallow: /\n'

let nitroApp: TestNitroApp

async function answer(req: TestRequest) {
  const ctx = { e: createRequestEvent({ url: '/robots.txt', ...req }), robotsTxt: PLATFORM_POLICY }
  await nitroApp.hooks.callHook('robots:robots-txt', ctx)
  return { robotsTxt: ctx.robotsTxt, status: ctx.e.res.status, headers: ctx.e.res.headers }
}

const robotsTxt = async (req: TestRequest) => (await answer(req)).robotsTxt

describe('server/plugins/tenant-robots', () => {
  beforeEach(async () => {
    nitroApp = await runNitroPlugin(plugin)
  })

  it('keeps the platform policy and points the Sitemap at the tenant on its primary domain', async () => {
    backend.reply(validTenantConfig('acme.example'))

    expect(await robotsTxt({ host: 'acme.example' }))
      .toBe('User-agent: *\nDisallow: /account\n\nSitemap: https://acme.example/sitemap.xml\n')
  })

  it('names the news sitemap too while the store has it on', async () => {
    const config = validTenantConfig('acme.example')
    backend.reply({ ...config, preferences: { ...config.preferences, newsSitemap: true } })

    expect(await robotsTxt({ host: 'acme.example' }))
      .toBe('User-agent: *\nDisallow: /account\n\nSitemap: https://acme.example/sitemap.xml\nSitemap: https://acme.example/news-sitemap.xml\n')
  })

  it('carries the store\'s purge tags, so a switch reaches the copy Cloudflare keeps', async () => {
    backend.reply(validTenantConfig('acme.example', { schemaName: 'acme' }))

    expect((await answer({ host: 'acme.example' })).headers.get('cache-tag')).toBe('storefront-html,storefront-html-acme')
  })

  it('strips the port before comparing against primaryDomain', async () => {
    backend.reply(validTenantConfig('acme.example'))

    expect(await robotsTxt({ host: 'acme.example:3000' })).toContain('Sitemap: https://acme.example/sitemap.xml')
  })

  it('disallows everything on alias domains', async () => {
    backend.reply(validTenantConfig('acme.example'))

    expect(await robotsTxt({ host: 'alias.example' })).toBe(DISALLOW_ALL)
  })

  it('judges the Host, so a forwarded primary host cannot make an alias indexable', async () => {
    backend.reply(validTenantConfig('acme.example'))

    expect(await robotsTxt({ host: 'alias.example', headers: { 'x-forwarded-host': 'acme.example' } })).toBe(DISALLOW_ALL)
    expect(backend.lastRequest.query).toEqual({ domain: 'alias.example' })
  })

  it('disallows everything on unknown hosts', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    expect(await robotsTxt({ host: 'acme.example' })).toBe(DISALLOW_ALL)
  })

  it.each([
    ['Django fails', jsonResponse({ detail: 'down' }, 503)],
    ['Django answers what this build cannot read', { primaryDomain: 'acme.example' }],
  ])('never closes a store when %s: 503, kept by no cache, to be asked again', async (_label, reply) => {
    backend.reply(reply)

    const { robotsTxt, status, headers } = await answer({ host: 'acme.example' })

    expect({ robotsTxt, status }).toEqual({ robotsTxt: '', status: 503 })
    expect(headers.get('cache-control')).toBe('private, no-store')
    expect(headers.get('retry-after')).toBe('300')
  })

  it('treats an empty primaryDomain as primary and uses the request host', async () => {
    backend.reply(validTenantConfig('acme.example', { primaryDomain: '' }))

    const robots = await robotsTxt({ host: 'acme.example' })

    expect(robots).toContain('Disallow: /account')
    expect(robots).toContain('Sitemap: https://acme.example/sitemap.xml')
  })
})
