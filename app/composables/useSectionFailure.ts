/**
 * What a section that fails while the server draws a page leaves behind: one
 * error line on the request's wide event, which carries the store, and a page
 * no cache keeps, as one whose sections could not be read. In the browser the
 * boundary hands the error to `vue:error`, which is reported already
 * (`plugins/error-reporting.client.ts`).
 */
export function useSectionFailure(section: () => Pick<BuilderSection, 'id' | 'componentType'>): (error: unknown) => void {
  if (import.meta.client) return () => undefined
  const event = useRequestEvent()!
  return (error) => {
    event.context.log?.error(error instanceof Error ? error : String(error), {
      action: 'builder:section_failed',
      section: section().id,
      type: section().componentType,
    })
    markDegradedRender(event)
  }
}
