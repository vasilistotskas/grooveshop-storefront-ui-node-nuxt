import { defineEventHandler, getQuery } from 'nuxt/server'

// Agent-built carts (grooveshop-agent-gateway) hand the shopper a link of
// the form `/cart/claim?uuid=<cart-uuid>` once they're ready to check out,
// plus `locale=<code>` when the conversation was not in the storefront's
// default locale. A server route has no path prefix, so the language comes
// with the link.
export default defineEventHandler((event) => {
  const { uuid, locale } = getQuery(event)
  return openCartLink(event, { uuid, locale })
})
