import type { InjectionKey } from 'vue'

const LEVEL: InjectionKey<number> = Symbol('element-heading-level')
/** The deepest heading there is. */
const DEEPEST = 6

/** Says the level of the headings of the elements below: one under the heading they stand below. */
export function provideElementHeading(level: number): void {
  provide(LEVEL, Math.min(level, DEEPEST))
}

/**
 * The level of an element's own title where it stands, so the headings of a
 * page a merchant composes keep their order whatever is put in what. What it
 * holds comes one level under it when it has a title (`titled`), else at its
 * own. Outside a free section an element's title comes under its section's
 * heading.
 */
export function useElementHeading(titled: () => boolean): number {
  const level = inject(LEVEL, 3)
  if (titled()) provideElementHeading(level + 1)
  return level
}
