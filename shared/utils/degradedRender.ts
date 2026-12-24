/** The part of h3's event a render marks itself degraded on. */
export interface DegradableEvent {
  context: { degradedRender?: { status?: number } }
}

/**
 * Mark the render in progress as a fallback that must reach no cache:
 * Nitro's page cache, the edge and the browser. It only records the fact:
 * the status is left alone while the page renders, since Nuxt reads it
 * back to choose an error page's status. `server/plugins/edge-cache.ts`
 * acts on the mark once the status is final
 * (`shared/constants/degradedRender.ts`).
 */
export function markDegradedRender(event: DegradableEvent): void {
  event.context.degradedRender ??= {}
}
