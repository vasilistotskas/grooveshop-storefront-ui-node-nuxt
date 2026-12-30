import type { Locator, Page } from 'playwright-core'

/**
 * Once Vue has put its listeners on `control` (runtime-dom's `patchEvent`):
 * until then it takes no key and keeps no value of its own.
 */
export async function live(page: Page, control: Locator): Promise<void> {
  await page.waitForFunction(element => Object.getOwnPropertySymbols(element).some(key => key.description === '_vei'), await control.elementHandle())
}

/** Takes the other language in a language list with the keyboard alone: focus, Enter, an arrow to it, Enter. */
export async function chooseByKeyboard(page: Page, control: Locator, arrow: 'ArrowUp' | 'ArrowDown', language: RegExp): Promise<void> {
  // The focus itself wakes a control that waits for an interaction.
  await control.focus()
  await live(page, control)
  await page.keyboard.press('Enter')
  const marked = page.locator('[role="option"][data-highlighted]')
  await marked.waitFor()
  await page.keyboard.press(arrow)
  await marked.filter({ hasText: language }).waitFor()
  await page.keyboard.press('Enter')
}
