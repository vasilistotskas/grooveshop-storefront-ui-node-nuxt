import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import plan from '~~/test/fixtures/gateway/builderPlan.json'
import { BUILDER_ASSISTANT_BODY_MAX_BYTES, BUILDER_REFERENCE_CAPS } from '~~/shared/constants/builderAssistant'
import { ZodBuilderAssistantEvent, ZodBuilderAssistantPlanRequest, ZodBuilderAssistantRequest, ZodBuilderReference } from '~~/shared/schemas/builderAssistant'

/**
 * The storefront's half of the gateway's plan contract, held to the gateway's
 * own values: the lines of its `.env.example`
 * (`test/fixtures/gateway/builderReferenceCaps.txt`) and the plan of its
 * `TestAPlanTurnReadsAReferenceIntoAPlan` (`builderPlan.json`).
 */
const picture = { mediaType: 'image/png', data: 'iVBORw0KGgo=' }
const reference = { images: [picture], html: '', textsAreMine: false }
const request = { documentKey: 'page:about', mode: 'plan', message: 'Read it', references: reference, locale: 'el' }
const accepts = (references: unknown) => ZodBuilderReference.safeParse(references).success

describe('what a turn and a design may hold', () => {
  it('is what the gateway takes', () => {
    const lines = readFileSync(new URL('../../../fixtures/gateway/builderReferenceCaps.txt', import.meta.url), 'utf8').trim().split('\n')
    expect(Object.fromEntries(lines.map(line => line.split('=')).map(([name, value]) => [name, Number(value)]))).toEqual({
      BUILDER_ASSISTANT_MAX_BODY_BYTES: BUILDER_ASSISTANT_BODY_MAX_BYTES,
      BUILDER_REFERENCE_MAX_IMAGES: BUILDER_REFERENCE_CAPS.images,
      BUILDER_REFERENCE_MAX_IMAGE_BYTES: BUILDER_REFERENCE_CAPS.imageBytes,
      BUILDER_REFERENCE_MAX_IMAGE_EDGE: BUILDER_REFERENCE_CAPS.imageEdge,
      BUILDER_REFERENCE_MAX_HTML_BYTES: BUILDER_REFERENCE_CAPS.htmlBytes,
      BUILDER_REFERENCE_MAX_BODY_BYTES: BUILDER_REFERENCE_CAPS.bodyBytes,
    })
  })

  it('fits in the request at its largest: every picture at its cap, every byte of the HTML written as six', () => {
    const data = 'A'.repeat(BUILDER_REFERENCE_CAPS.imageBytes / 3 * 4)
    const largest = { ...request, references: { images: Array.from({ length: BUILDER_REFERENCE_CAPS.images }, () => ({ mediaType: 'image/jpeg', data })), html: '\u0001'.repeat(BUILDER_REFERENCE_CAPS.htmlBytes), textsAreMine: false } }

    expect(ZodBuilderAssistantPlanRequest.safeParse(largest).success).toBe(true)
    expect(Buffer.byteLength(JSON.stringify(largest))).toBeLessThan(BUILDER_REFERENCE_CAPS.bodyBytes)
  })

  it.each([
    ['a picture alone', reference, true],
    ['an HTML file alone', { ...reference, images: [], html: '<h1>Γεια</h1>' }, true],
    ['nothing', { ...reference, images: [] }, false],
    ['a picture too many', { ...reference, images: [picture, picture, picture, picture] }, false],
    ['a picture over its bytes', { ...reference, images: [{ ...picture, data: 'A'.repeat(BUILDER_REFERENCE_CAPS.imageBytes / 3 * 4 + 1) }] }, false],
    ['a WebP picture', { ...reference, images: [{ ...picture, mediaType: 'image/webp' }] }, false],
    // Two bytes a letter: the cap counts bytes, as the gateway does.
    ['Greek HTML at its bytes', { ...reference, html: 'α'.repeat(BUILDER_REFERENCE_CAPS.htmlBytes / 2) }, true],
    ['Greek HTML over its bytes', { ...reference, html: 'α'.repeat(BUILDER_REFERENCE_CAPS.htmlBytes / 2 + 1) }, false],
    ['no answer on whose the texts are', { images: [picture], html: '' }, false],
  ])('%s', (_what, given, taken) => {
    expect(accepts(given)).toBe(taken)
  })
})

describe('a plan', () => {
  const event = (data: unknown) => ZodBuilderAssistantEvent.safeParse({ event: 'plan', data })

  it('is read as the gateway streams it, whole', () => {
    expect(event(plan)).toEqual({ success: true, data: { event: 'plan', data: plan } })
  })

  it.each([
    ['a type that is no block type', { ...plan, sections: [{ ...plan.sections[0], type: '<b>hero</b>' }] }],
    ['a section without its texts', { ...plan, sections: [{ type: 'faq', intent: 'x', layoutNotes: '' }] }],
    ['no list of what no block shows', { textsAreMine: true, sections: [] }],
  ])('is refused with %s', (_what, data) => {
    expect(event(data).success).toBe(false)
  })

  it('goes back with a change, and with nothing else', () => {
    const ask = { documentKey: 'page:about', document: { draft: { sections: {}, order: [] }, i18n: {} }, nodeId: null, mode: 'change', message: 'Build it', history: [], locale: 'el', plan }

    expect(ZodBuilderAssistantRequest.safeParse(ask).data?.plan).toEqual(plan)
    expect(ZodBuilderAssistantRequest.safeParse({ ...ask, mode: 'ideas', nodeId: 'hero' }).success).toBe(false)
  })
})
