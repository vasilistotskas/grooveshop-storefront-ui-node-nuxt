import type { InjectionKey } from 'vue'

/**
 * The published document a form of the page is drawn from, which an answer
 * names (`BuilderSection.formSource`), handed from `PageSectionRenderer` to the
 * form at any depth below it, a window's included.
 */
const FORM_SOURCE: InjectionKey<() => BuilderFormSource | undefined> = Symbol('form-source')

export function provideFormSource(source: () => BuilderFormSource | undefined) {
  provide(FORM_SOURCE, source)
}

/** None on the editor's preview and on a share link: what they draw is published nowhere, so it can send nothing. */
export function useFormSource(): () => BuilderFormSource | undefined {
  return inject(FORM_SOURCE, () => undefined)
}
