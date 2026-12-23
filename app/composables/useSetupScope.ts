/**
 * For what an async composable adds to the head after an `await`: runs it in
 * the calling component's effect scope, so it goes when the component does.
 *
 * Vue restores the component after each top-level await of `<script setup>`,
 * not inside a composable. There `useHead`, `useSeoMeta` and `useSchemaOrg`
 * find no component and no scope, and their entries are never disposed: after
 * a client navigation the next page kept the article's `og:url`. With a scope,
 * unhead's `useHead` disposes with it. Not for lifecycle hooks, which need the
 * component itself.
 *
 * Call it before the first `await`, and what it returns after. A page left
 * while it was loading adds nothing.
 */
export function useSetupScope() {
  const scope = getCurrentScope()!
  return (register: () => void) => {
    if (scope.active) scope.run(register)
  }
}
