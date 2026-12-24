/**
 * The declarations of an inline `style`, split on the semicolons that
 * end one: not those inside a string or a `url(...)`.
 */
export function splitDeclarations(style: string): string[] {
  const declarations: string[] = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let i = 0; i < style.length; i++) {
    const char = style[i]
    if (quote) {
      if (char === '\\') i++
      else if (char === quote) quote = ''
    }
    else if (char === '"' || char === '\'') quote = char
    else if (char === '(') depth++
    else if (char === ')') depth = Math.max(0, depth - 1)
    else if (char === ';' && depth === 0) {
      declarations.push(style.slice(start, i))
      start = i + 1
    }
  }
  declarations.push(style.slice(start))
  return declarations.map(declaration => declaration.trim()).filter(Boolean)
}

/** A declaration's property, lower-cased, and its value without ``!important``. */
export function readDeclaration(declaration: string): { property: string, value: string } {
  const colon = declaration.indexOf(':')
  return {
    property: declaration.slice(0, colon).trim().toLowerCase(),
    value: declaration.slice(colon + 1).replace(/!\s*important\s*$/i, '').trim().toLowerCase(),
  }
}

/**
 * `style` without its CSS comments, which a browser skips anywhere between
 * tokens (`display/**\/: none` is `display: none`). A `/*` inside a string
 * is text; an unclosed comment runs to the end, as a browser reads it.
 */
export function withoutStyleComments(style: string): string {
  if (!style.includes('/*')) return style
  let kept = ''
  let quote = ''
  for (let i = 0; i < style.length; i++) {
    const char = style[i]!
    if (quote) {
      if (char === '\\') {
        kept += style.slice(i, i + 2)
        i++
        continue
      }
      if (char === quote) quote = ''
    }
    else if (char === '"' || char === '\'') quote = char
    else if (style.startsWith('/*', i)) {
      const end = style.indexOf('*/', i + 2)
      if (end === -1) break
      i = end + 1
      continue
    }
    kept += char
  }
  return kept
}
