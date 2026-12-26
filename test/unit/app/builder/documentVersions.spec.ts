import { describe, expect, it } from 'vitest'
import { upgradeDraft, upgradeOverlay } from '~/utils/builderWorkingCopy'
import type { BuilderDocument } from '~~/shared/types/builder'
import type { BuilderOverlay } from '~~/shared/types/builderEditor'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * The documents this repository holds, the designs a new page can start from
 * and the seeds of a new store, hold every block at its current version.
 *
 * After a block's new version,
 * `pnpm vitest run --project=unit test/unit/app/builder/documentVersions.spec.ts -u`
 * brings them on as the editor brings a draft on when it opens one
 * (`upgradeDraft`, `upgradeOverlay`). Review the diff.
 */
/** A document, with whatever else its file says of it. */
interface DocumentFile { document: BuilderDocument, i18n: BuilderOverlay }

const documentFiles = Object.entries(import.meta.glob<DocumentFile>(['../../../../app/builder/pages/*.json', '../../../fixtures/builder/seeds/*.json'], { eager: true, import: 'default' }))

describe('the documents of this repository', () => {
  const registry = new Map(realBlocks.map(block => [block.type, block]))

  it('are found', () => {
    // A canary: with no file, the check below would pass by running none.
    expect(documentFiles.length).toBeGreaterThanOrEqual(4)
  })

  it.each(documentFiles)('%s holds every block at its current version', async (path, file) => {
    const document = upgradeDraft(file.document, registry)
    expect(document, 'a node no step reaches').toBeDefined()

    await expect(`${JSON.stringify({ ...file, document, i18n: upgradeOverlay(file.document, file.i18n, registry) }, null, 2)}\n`).toMatchFileSnapshot(path)
  })
})
