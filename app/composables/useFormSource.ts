import type { InjectionKey } from 'vue'

/**
 * The published document a form of the page is drawn from, which an answer
 * names (`BuilderSection.formSource`), handed from `PageSectionRenderer` to the
 * form at any depth below it. A window hands on that of the section it stands
 * in, not of the one whose button opened it (`Action/OpenWindow`).
 */
const FORM_SOURCE: InjectionKey<() => BuilderFormSource | undefined> = Symbol('form-source')

export function provideFormSource(source: () => BuilderFormSource | undefined) {
  provide(FORM_SOURCE, source)
}

/** None on the editor's preview and on a share link, which send nothing, even while what they show is the published page. */
export function useFormSource(): () => BuilderFormSource | undefined {
  const source = inject(FORM_SOURCE, () => undefined)
  return useBuilderSurface() ? () => undefined : source
}
