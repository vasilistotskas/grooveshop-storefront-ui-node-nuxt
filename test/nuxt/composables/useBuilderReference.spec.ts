import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { effectScope } from 'vue'

/**
 * What the person gives as a design, checked as it is added and drawn when it
 * is sent. The browser's own work (measuring and drawing a picture) is the
 * boundary: `test/browser/designPlan.spec.ts` runs it for real.
 */
const { measure, draw } = vi.hoisted(() => ({ measure: vi.fn(), draw: vi.fn() }))
mockNuxtImport('measureReferenceImage', () => measure)
mockNuxtImport('drawReferenceTiles', () => draw)

const picture = (name: string, type = 'image/png') => new File(['x'], name, { type })
const page = (content: BlobPart, name = 'page.html') => new File([content], name, { type: 'text/html' })
const sized = (name: string, size: number) => Object.defineProperty(picture(name), 'size', { value: size })

const build = () => effectScope().run(useBuilderReference)!

beforeEach(() => {
  measure.mockResolvedValue({ width: 1000, height: 1000 })
  draw.mockImplementation(async (file: File, tiles: unknown[]) => tiles.map((_, index) => ({ mediaType: 'image/png', data: `${file.name}${index}` })))
})

describe('adding files', () => {
  it('keeps the pictures in the order they came, then the HTML, with how each is sent', async () => {
    const reference = build()
    measure.mockResolvedValueOnce({ width: 1000, height: 20000 })

    await reference.add([picture('desktop.png'), page('<h1>Γεια</h1>'), picture('phone.webp', 'image/webp')])

    expect(reference.problems.value).toEqual([])
    expect(reference.items.value).toMatchObject([
      { kind: 'image', name: 'desktop.png' },
      { kind: 'image', name: 'phone.webp', shown: 1 },
      { kind: 'html', name: 'page.html' },
    ])
    expect((reference.items.value[0] as { shown: number }).shown).toBeCloseTo(3016 / 16000)
  })

  it.each([
    ['a PDF', [new File(['%PDF'], 'page.pdf', { type: 'application/pdf' })], 'kind'],
    ['an SVG, which is a document and not a picture', [picture('logo.svg', 'image/svg+xml')], 'kind'],
    ['a fourth picture', [picture('1.png'), picture('2.png'), picture('3.png'), picture('4.png')], 'tooManyImages'],
    ['a second HTML file', [page('<p>a</p>'), page('<p>b</p>', 'other.htm')], 'oneHtml'],
    ['a picture of too many bytes', [sized('huge.png', 50 * 1024 * 1024 + 1)], 'imageTooLarge'],
    ['HTML over the gateway\'s cap', [page('x'.repeat(BUILDER_REFERENCE_CAPS.htmlBytes + 1))], 'htmlTooLarge'],
    ['HTML in another encoding', [page(new Uint8Array([0x3C, 0x70, 0x3E, 0xC3, 0xE5, 0xE9]))], 'htmlEncoding'],
    ['an empty HTML file', [page(' \n')], 'htmlEmpty'],
  ])('refuses %s, says why, and keeps the rest', async (_what, files, problem) => {
    const reference = build()

    await reference.add(files)

    expect(reference.problems.value).toEqual([{ name: files.at(-1)!.name, problem }])
    expect(reference.items.value).toHaveLength(files.length - 1)
  })

  it.each([
    ['does not open', undefined, 'imageBroken'],
    ['has too many pixels to open safely', { width: 8001, height: 8000 }, 'imageTooLarge'],
  ])('refuses a picture that %s', async (_what, size, problem) => {
    const reference = build()
    measure.mockResolvedValue(size)

    await reference.add([picture('a.png')])

    expect(reference.problems.value).toEqual([{ name: 'a.png', problem }])
    expect(reference.empty.value).toBe(true)
  })

  it('has room again once a file is taken out, and forgets what it said', async () => {
    const reference = build()
    await reference.add([picture('1.png'), picture('2.png'), picture('3.png'), picture('4.png')])

    reference.remove(reference.items.value[0]!.id)
    expect(reference.problems.value).toEqual([])
    await reference.add([picture('4.png')])

    expect(reference.items.value.map(({ name }) => name)).toEqual(['2.png', '3.png', '4.png'])
  })

  // One drop comes in two calls, the refused files first (`UFileUpload`).
  it('takes the files given while others are still looked at, and keeps what it said of those', async () => {
    const reference = build()

    const both = [reference.add([new File(['%PDF'], 'page.pdf', { type: 'application/pdf' })]), reference.add([picture('a.png')])]
    expect(reference.busy.value).toBe(true)
    await Promise.all(both)

    expect(reference.items.value.map(({ name }) => name)).toEqual(['a.png'])
    expect(reference.problems.value).toEqual([{ name: 'page.pdf', problem: 'kind' }])
    expect(reference.busy.value).toBe(false)
  })

  it('takes no picture that was still being looked at when the design was let go', async () => {
    const reference = build()
    const looked = Promise.withResolvers<{ width: number, height: number }>()
    measure.mockReturnValueOnce(looked.promise)

    const adding = reference.add([picture('late.png')])
    reference.clear()
    looked.resolve({ width: 10, height: 10 })
    await adding

    expect(reference.empty.value).toBe(true)
  })
})

describe('sending it', () => {
  it('draws every tile in order and sends the HTML as it was read; the texts are not the person\'s until they say so', async () => {
    const reference = build()
    measure.mockResolvedValueOnce({ width: 1000, height: 2000 })
    await reference.add([picture('a'), picture('b'), page('<h1 onclick="x()">Γεια &amp; χαρά</h1>\n')])

    expect(await reference.prepare()).toEqual({
      images: ['a0', 'a1', 'b0'].map(data => ({ mediaType: 'image/png', data })),
      html: '<h1 onclick="x()">Γεια &amp; χαρά</h1>\n',
      textsAreMine: false,
    })
    reference.textsAreMine.value = true
    expect(await reference.prepare()).toMatchObject({ textsAreMine: true })
  })

  it('sends nothing when a picture cannot be drawn, and names it', async () => {
    const reference = build()
    await reference.add([picture('a.png'), picture('b.png')])
    draw.mockResolvedValueOnce([{ mediaType: 'image/png', data: 'a' }]).mockResolvedValueOnce(undefined)

    expect(await reference.prepare()).toBeUndefined()
    expect(reference.problems.value).toEqual([{ name: 'b.png', problem: 'imageBroken' }])
    expect(reference.items.value).toHaveLength(2)
    expect(reference.busy.value).toBe(false)
  })

  it('waits for a file still being looked at', async () => {
    const reference = build()

    void reference.add([picture('a')])

    expect(await reference.prepare()).toMatchObject({ images: [{ data: 'a0' }] })
  })

  it('answers nothing and keeps the refusal when prepare waits for a batch with a broken file', async () => {
    const reference = build()
    const broken = Promise.withResolvers<{ width: number, height: number } | undefined>()
    measure.mockResolvedValueOnce({ width: 1000, height: 1000 }).mockReturnValueOnce(broken.promise)

    void reference.add([picture('good.png'), picture('broken.png')])
    const prepared = reference.prepare()
    broken.resolve(undefined)

    expect(await prepared).toBeUndefined()
    expect(reference.problems.value).toEqual([{ name: 'broken.png', problem: 'imageBroken' }])
    expect(draw).not.toHaveBeenCalled()
  })

  it('keeps a refusal already recorded in the in-flight batch, and clears it on a later prepare', async () => {
    const reference = build()
    const good = Promise.withResolvers<{ width: number, height: number }>()
    measure.mockResolvedValueOnce(undefined).mockReturnValueOnce(good.promise)

    void reference.add([picture('broken.png'), picture('good.png')])
    await vi.waitFor(() => expect(reference.problems.value).toEqual([{ name: 'broken.png', problem: 'imageBroken' }]))
    const prepared = reference.prepare()
    good.resolve({ width: 1000, height: 1000 })

    expect(await prepared).toBeUndefined()
    expect(reference.problems.value).toEqual([{ name: 'broken.png', problem: 'imageBroken' }])
    expect(draw).not.toHaveBeenCalled()

    expect(await reference.prepare()).toMatchObject({ images: [{ data: 'good.png0' }] })
    expect(reference.problems.value).toEqual([])
  })

  it('ends the drawing on request and keeps the files', async () => {
    const reference = build()
    await reference.add([picture('a.png')])
    draw.mockImplementationOnce((_file: File, _tiles: unknown, signal: AbortSignal) => new Promise(resolve => signal.addEventListener('abort', () => resolve(undefined))))

    const drawing = reference.prepare()
    await vi.waitFor(() => expect(draw).toHaveBeenCalled())
    reference.stop()

    expect(await drawing).toBeUndefined()
    expect(reference.items.value).toHaveLength(1)
    expect(await reference.prepare()).toMatchObject({ images: [{ data: 'a.png0' }] })
  })

  it('stops the drawing when the person lets it go or leaves', async () => {
    const scope = effectScope()
    const reference = scope.run(useBuilderReference)!
    draw.mockImplementation((_file: File, _tiles: unknown, signal: AbortSignal) => new Promise(resolve => signal.addEventListener('abort', () => resolve(undefined))))

    await reference.add([picture('a.png')])
    const cleared = reference.prepare()
    reference.clear()
    expect(await cleared).toBeUndefined()
    expect(reference.problems.value).toEqual([])

    await reference.add([picture('a.png')])
    const left = reference.prepare()
    scope.stop()
    expect(await left).toBeUndefined()
  })
})
