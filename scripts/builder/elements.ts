/**
 * The builder's element blocks: Nuxt UI components a page may hold, each with
 * the allowlist of its props a merchant sets, and the builder field each one
 * becomes. Everything else a component takes stays out: `as`, `ui`, `class`,
 * events, state and whatever renders raw HTML (the research behind it:
 * storefront #552 and epic #556).
 *
 * Two tools read it: `draft-element.ts` drafts an element's
 * `app/blocks/<type>.block.ts` from the component's props, to review and
 * commit, and `test/unit/app/builder/element-drift.spec.ts` fails when a Nuxt
 * UI upgrade or the store theme changes a prop an element maps.
 */

/** What a prop becomes in the block's schema. */
export type ElementPropKind
  = | { kind: 'text', max: number } // `builderField.text`, translatable
    | { kind: 'link' } // `builderField.link`: a page, a record or an https URL, checked by Django
    | { kind: 'theme' } // one of the theme's values (`color`, `variant`, `size`), as the type lists them
    | { kind: 'icon' } // one of the builder's icons (`builderField.icon`)
    | { kind: 'boolean' }

export interface BuilderElement {
  /** The component's name in Nuxt UI without its `U`: its props type is `<component>Props`. */
  component: string
  /** The props a merchant sets, in the order the form shows them. */
  props: Readonly<Record<string, ElementPropKind>>
}

export const BUILDER_ELEMENTS: Readonly<Record<string, BuilderElement>> = {
  button: {
    component: 'Button',
    props: {
      label: { kind: 'text', max: 100 },
      to: { kind: 'link' },
      color: { kind: 'theme' },
      variant: { kind: 'theme' },
      size: { kind: 'theme' },
      icon: { kind: 'icon' },
    },
  },
}
