import { Agent, setGlobalDispatcher } from 'undici'
import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * HTTP Agent plugin for connection pooling and keep-alive.
 *
 * This significantly reduces latency for internal API calls by reusing TCP
 * connections (`CONNECTION_POOL`). Without this, each $fetch call creates a new
 * TCP connection, adding ~50-100ms latency per request in production.
 *
 * It is the agent of the calls to another host. Undici's own response time-outs
 * are 300 s; these end one with a host that went silent. Django's calls have
 * agents of their own (`server/utils/djangoAgent.ts`).
 */
export default defineNitroPlugin((nitroApp) => {
  const agent = new Agent({ ...CONNECTION_POOL, headersTimeout: 15000, bodyTimeout: 30000 })

  // Set as global dispatcher for all $fetch calls
  setGlobalDispatcher(agent)

  // Close the agents when Nitro shuts down (including after prerender) so open
  // keep-alive sockets don't prevent the build process from exiting.
  nitroApp.hooks.hookOnce('close', async () => {
    await Promise.all([agent, pageReadAgent, djangoAgent, uploadAgent].map(each => each.close()))
  })

  log.info({ tag: 'http-agent', message: 'Connection pooling enabled', keepAlive: 30, connections: 100, pipelining: 1 })
})
