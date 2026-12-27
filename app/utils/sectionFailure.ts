import { ErrorCodes } from 'vue'

/**
 * Where an error leaves a component undrawn: its setup, its render, the update
 * that draws a change, and its module, when that throws as it is evaluated (one
 * that could not be downloaded has stopped before: `useChunkFailureBoundary`). Vue names the place to `onErrorCaptured` in
 * these words in development and by its code in a production build
 * (`handleError`, @vue/runtime-core); `failingSection.spec.ts` holds the second.
 */
const UNDRAWN: ReadonlyArray<readonly [ErrorCodes, string]> = [
  [ErrorCodes.SETUP_FUNCTION, 'setup function'],
  [ErrorCodes.RENDER_FUNCTION, 'render function'],
  [ErrorCodes.ASYNC_COMPONENT_LOADER, 'async component loader'],
  [ErrorCodes.SCHEDULER, 'scheduler flush'],
  [ErrorCodes.COMPONENT_UPDATE, 'component update'],
]

const UNDRAWN_PLACES: ReadonlySet<string> = new Set(
  UNDRAWN.flatMap(([code, words]) => [words, `https://vuejs.org/error-reference/#runtime-${code}`]),
)

/**
 * Whether an error a component raised at `place` (the `info` of
 * `onErrorCaptured`) left it undrawn. One raised later, in a click handler, a
 * watcher or a hook, did not: what the visitor sees is still good.
 */
export function leavesUndrawn(place: string): boolean {
  return UNDRAWN_PLACES.has(place)
}

/** What a section of the page, or a part inside it, failed with. */
const sectionErrors = new WeakSet<object>()

/** Notes an error that rose from inside a section (`PageSection/Body.vue`). */
export function noteSectionError(error: unknown): void {
  if (typeof error === 'object' && error !== null) sectionErrors.add(error)
}

/**
 * Whether a script that could not be downloaded (`error`) was a section's. The
 * browser tells of the script first and Vue of whoever waited for it after, in
 * the same turn: so it is asked once that is over.
 */
export async function lostBySection(error: unknown): Promise<boolean> {
  await new Promise(resolve => setTimeout(resolve))
  return typeof error === 'object' && error !== null && sectionErrors.has(error)
}
