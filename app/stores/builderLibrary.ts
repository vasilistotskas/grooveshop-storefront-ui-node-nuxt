/**
 * Where the editor's add-section library is open: the document and the
 * place in it a new section or block goes (`BuilderInsertPoint`), or none.
 * Every way in (the outline, the selection's toolbar, the preview) opens it
 * here, and `Builder/Library.vue` reads it.
 */
export const useBuilderLibraryStore = defineStore('builderLibrary', () => {
  const target = ref<({ documentKey: string } & BuilderInsertPoint) | null>(null)

  function open(documentKey: string, at: BuilderInsertPoint): void {
    target.value = { documentKey, ...at }
  }

  /** What was added since the editor opened (a block by its type, a ready kind of it or a ready form by its own key), the last first: what the library lists on top. Kept nowhere else. */
  const used = ref<readonly string[]>([])

  function remember(key: string): void {
    used.value = [key, ...used.value.filter(other => other !== key)]
  }

  function close(): void {
    target.value = null
  }

  /** The editor closed: the next visit starts with nothing used. */
  function reset(): void {
    close()
    used.value = []
  }

  return { target, used, open, close, remember, reset }
})
