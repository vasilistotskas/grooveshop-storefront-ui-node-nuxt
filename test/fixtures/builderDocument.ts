import type { BuilderDocumentInvalidError, DocumentList, PublishProblem } from '~~/shared/openapi/types.gen'
import { parseBuilderDocumentKey } from '~~/shared/utils/builderEditor'

/**
 * A builder document as the editor's list serves it (`GET /api/builder/documents`,
 * `DocumentList`), valid against the generated `zDocumentList` (proved by
 * `test/unit/fixtures/builderDocument.spec.ts`).
 *
 * Defaults: the home page's template at revision 3, published once, with no
 * changes since. The kind follows the key (`group:footer` is a group), so the
 * two never disagree; an explicit override wins.
 */
export function makeBuilderDocumentRow(overrides: Partial<DocumentList> = {}): DocumentList {
  const key = overrides.key ?? 'template:home'
  return {
    key,
    kind: parseBuilderDocumentKey(key).kind,
    draftRevision: 3,
    updatedAt: '2026-11-02T10:00:00+02:00',
    updatedBy: null,
    agent: null,
    publishedVersion: 1,
    hasUnpublishedChanges: false,
    ...overrides,
  }
}

/**
 * One problem of a refused builder document (`PublishProblem`), valid against
 * the generated `zPublishProblem`.
 *
 * Defaults: Django keeping `page:summer-sale` because the header group and the
 * home template link to it (`page_in_use`, the linking keys in
 * `params.documents`). An override replaces a field.
 */
export function makeBuilderProblem(overrides: Partial<PublishProblem> = {}): PublishProblem {
  return {
    document: 'page:summer-sale',
    path: '',
    code: 'page_in_use',
    message: 'Other pages or menus link to this page.',
    params: { documents: 'group:header,template:home' },
    ...overrides,
  }
}

/**
 * Django's refusal of a builder document (`400`, `BuilderDocumentInvalidError`),
 * valid against the generated `zBuilderDocumentInvalidError`, holding
 * `errors` (by default the one `makeBuilderProblem()`).
 */
export function makeBuilderDocumentInvalidError(errors: PublishProblem[] = [makeBuilderProblem()]): BuilderDocumentInvalidError {
  return { detail: 'The document is not valid.', code: 'invalid_document', errors }
}
