import { describe, expect, it } from 'vitest'
import { upgradeDraft, upgradeOverlay } from '~/utils/builderWorkingCopy'
import type { BuilderDocument, BuilderNode } from '~~/shared/types/builder'
import type { BuilderOverlay } from '~~/shared/types/builderEditor'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * The documents this repository holds, the designs a new page can start from
 * the seeds of a new store and the ready forms of the library, hold every block at its current version.
 *
 * After a block's new version,
 * `pnpm vitest run --project=unit test/unit/app/builder/documentVersions.spec.ts -u`
 * brings them on as the editor brings a draft on when it opens one
 * (`upgradeDraft`, `upgradeOverlay`). Review the diff.
 */
/** A document, with whatever else its file says of it. */
interface DocumentFile { document: BuilderDocument, i18n: BuilderOverlay }

const documentFiles = Object.entries(import.meta.glob<DocumentFile>(['../../../../app/builder/pages/*.json', '../../../fixtures/builder/seeds/*.json'], { eager: true, import: 'default' }))
/** A ready form is one node, brought on as the only one of a document. */
interface FormFile { node: BuilderNode, i18n: BuilderOverlay }
const formFiles = Object.entries(import.meta.glob<FormFile>('../../../../app/builder/forms/*.json', { eager: true, import: 'default' }))

describe('the documents of this repository', () => {
  const registry = new Map(realBlocks.map(block => [block.type, block]))

  it('are found', () => {
    // A canary: with no file, the check below would pass by running none.
    expect(documentFiles.length).toBeGreaterThanOrEqual(4)
    expect(formFiles.length).toBeGreaterThanOrEqual(2)
  })

  it.each(documentFiles)('%s holds every block at its current version', async (path, file) => {
    const document = upgradeDraft(file.document, registry)
    expect(document, 'a node no step reaches').toBeDefined()

    await expect(`${JSON.stringify({ ...file, document, i18n: upgradeOverlay(file.document, file.i18n, registry) }, null, 2)}\n`).toMatchFileSnapshot(path)
  })
  it.each(formFiles)('%s holds every block at its current version', async (path, file) => {
    const document = { sections: { form: file.node }, order: ['form'] }
    const draft = upgradeDraft(document, registry)
    expect(draft, 'a node no step reaches').toBeDefined()

    await expect(`${JSON.stringify({ ...file, node: draft!.sections.form, i18n: upgradeOverlay(document, file.i18n, registry) }, null, 2)}\n`).toMatchFileSnapshot(path)
  })
})
