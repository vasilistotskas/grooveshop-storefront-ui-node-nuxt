import type { Locator, Page } from 'playwright-core'

/** Once the page has drawn what it has been told so far: in the second frame the first one is on the screen. */
export const drawn = (page: Page) => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

export type Edge = 'upper' | 'lower'

/**
 * Presses `button` near its upper or lower edge as a hand does: down, held until the page has drawn what the press
 * did, up, wherever the page has moved the button meanwhile. Gives what was under the pointer as it went down and came up.
 */
export async function press(page: Page, button: Locator, edge: Edge = 'upper'): Promise<string> {
  await button.scrollIntoViewIfNeeded()
  const box = (await button.boundingBox())!
  const at = { x: box.x + box.width / 2, y: edge === 'upper' ? box.y + 4 : box.y + box.height - 4 }
  await page.mouse.move(at.x, at.y)
  const under = () => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 160), at)
  const before = await under()
  await page.mouse.down()
  await drawn(page)
  const after = await under()
  await page.mouse.up()
  return `pressed ${before}\nlet go of ${after}`
}
