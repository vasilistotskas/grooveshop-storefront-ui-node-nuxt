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
    | { kind: 'choice' } // one of the values the prop's type lists (`color`, `variant`, `size`, `orientation`): the theme's, as this build types them
    | { kind: 'icon' } // one of the builder's icons (`builderField.icon`)
    | { kind: 'media' } // a picture of the store's media library (`builderField.ref('media')`), resolved when the page is read
    | { kind: 'boolean' }

export interface BuilderElement {
  /** The component's name in Nuxt UI without its `U`: its props type is `<component>Props`. */
  component: string
  /** The props a merchant sets, in the order the form shows them. */
  props: Readonly<Record<string, ElementPropKind>>
  /** Settings the block has that are no prop of the component: the platform's own, written by hand. */
  own?: readonly string[]
}

export const BUILDER_ELEMENTS: Readonly<Record<string, BuilderElement>> = {
  button: {
    component: 'Button',
    props: {
      label: { kind: 'text', max: 100 },
      to: { kind: 'link' },
      color: { kind: 'choice' },
      variant: { kind: 'choice' },
      size: { kind: 'choice' },
      icon: { kind: 'icon' },
    },
    // What it does instead of following a link (`builderField.action`).
    own: ['action'],
  },
  badge: {
    component: 'Badge',
    props: {
      label: { kind: 'text', max: 100 },
      color: { kind: 'choice' },
      variant: { kind: 'choice' },
      size: { kind: 'choice' },
      icon: { kind: 'icon' },
      trailing: { kind: 'boolean' },
    },
  },
  separator: {
    component: 'Separator',
    props: {
      label: { kind: 'text', max: 100 },
      icon: { kind: 'icon' },
      color: { kind: 'choice' },
      size: { kind: 'choice' },
      type: { kind: 'choice' },
      orientation: { kind: 'choice' },
      position: { kind: 'choice' },
    },
  },
  alert: {
    component: 'Alert',
    props: {
      title: { kind: 'text', max: 100 },
      description: { kind: 'text', max: 500 },
      icon: { kind: 'icon' },
      color: { kind: 'choice' },
      variant: { kind: 'choice' },
    },
  },
  avatar: {
    component: 'Avatar',
    props: {
      src: { kind: 'media' },
      alt: { kind: 'text', max: 100 },
      icon: { kind: 'icon' },
      text: { kind: 'text', max: 10 },
      color: { kind: 'choice' },
      size: { kind: 'choice' },
    },
  },
}
