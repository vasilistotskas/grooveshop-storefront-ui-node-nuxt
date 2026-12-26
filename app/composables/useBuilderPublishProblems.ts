/** A problem in the way of a publish, with how many blocks the node it is about held when it was named. */
type NamedProblem = PublishProblem & { held?: number }

/**
 * What Django said stops the last publish, for the pane of settings to say it at
 * the setting itself (a form with no purpose, a field with no label) once the
 * publish dialog is closed. A problem goes when what it is about is changed, or
 * the next check is made: whether it is solved is Django's to say.
 */
export function useBuilderPublishProblems() {
  const problems = useState<NamedProblem[]>('builder-publish-problems', () => [])
  const store = useBuilderEditorStore()

  const holds = (documentKey: string, nodeId: string | undefined): number | undefined => {
    const document = store.opened[documentKey]
    return document && nodeId ? findBuilderNode(document.copy.draft, nodeId)?.blockOrder?.length : undefined
  }

  /** The problems of the last check, in place of the ones before. */
  function report(next: readonly PublishProblem[]): void {
    problems.value = next.map(problem => ({ ...problem, held: problem.document ? holds(problem.document, builderProblemNodeId(problem.path)) : undefined }))
  }

  /** What stands in the way in the node, still as it was: about the node itself (a form with no field), or a setting of it. */
  const of = (documentKey: string, nodeId: string): PublishProblem[] => problems.value.filter(problem =>
    problem.document === documentKey && builderProblemNodeId(problem.path) === nodeId
    && (!builderNodeProblem(problem.path, nodeId) || problem.held === holds(documentKey, nodeId)))

  /** A setting was changed: what was said of it may be so no more. */
  function changed(documentKey: string, nodeId: string, path: string): void {
    problems.value = problems.value.filter(problem => problem.document !== documentKey || builderProblemSettingPath(problem.path, nodeId) !== path)
  }

  return { report, of, changed }
}
