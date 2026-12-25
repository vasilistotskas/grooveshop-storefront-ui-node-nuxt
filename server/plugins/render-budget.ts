import { IncomingMessage } from 'node:http'
import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * Gives every page one time budget for all it reads
 * (`server/utils/renderBudget.ts`).
 *
 * A page asks its own `/api` in-process, as requests with events of their own,
 * and cached functions have no request at all, so the time travels with the
 * async context, as Nitro's `useEvent` does. A request from the network
 * (Node's own `IncomingMessage`) starts one; an in-process call joins the
 * one it was made in, and is answered with 504 once the page's time is up. What
 * it was doing goes on, for the cache and whoever else waits for it; h3 drops
 * a late answer to a request already answered. Nothing a visitor sends can
 * set or extend the budget.
 */
export default defineNitroPlugin((nitroApp) => {
  const { h3App } = nitroApp
  const handle = h3App.handler
  h3App.handler = (event) => {
    if (event.node.req instanceof IncomingMessage) return withRequestTime(() => handle(event))
    const answer = handle(event)
    // A write is never given up on (`WRITE_LIMIT_MS`).
    return isRead(event.method, event.path) ? withinRenderBudget(answer) : answer
  }

  // The dev server compiles a page as it first renders it, which is no waiting for Django.
  if (!import.meta.dev) nitroApp.hooks.hook('render:before', () => startRenderBudget())
})
