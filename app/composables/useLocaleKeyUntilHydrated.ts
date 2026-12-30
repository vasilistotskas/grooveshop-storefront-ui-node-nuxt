/**
 * The `key` of one lazily hydrated part with texts: the page's language until
 * the part is live, then that one for good.
 *
 * A part the browser has not hydrated keeps the server's markup, in the language
 * the page had then, and Vue gives up hydrating one that was updated first: a new
 * key draws it anew. A live part translates itself, and a new key would take the
 * focus or what was typed in it. Pass `onPartHydrated` to the part's `@hydrated`,
 * which also answers for a part first drawn in the browser.
 */
export function useLocaleKeyUntilHydrated() {
  const { locale } = useI18n({ useScope: 'global' })
  const hydratedIn = shallowRef<string>()

  return {
    partKey: computed(() => hydratedIn.value ?? locale.value),
    onPartHydrated: () => {
      hydratedIn.value ??= locale.value
    },
  }
}
