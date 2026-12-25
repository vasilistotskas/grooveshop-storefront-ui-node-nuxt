import { readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'

/** What a prop's type is, once `undefined` and `null` are left out. */
export type NuxtUiShape
  = | 'string' | 'number' | 'boolean' | 'choice' | 'text-or-number' | 'icon'
    | 'function' | 'object' | 'list' | 'any' | 'mixed'

/** Where a prop is declared: Nuxt UI's own file, the Reka UI part it wraps, Nuxt's or the router's link, or the HTML element's attributes. */
export type NuxtUiSource = 'nuxt-ui' | 'reka-ui' | 'link' | 'html' | 'other'

export interface NuxtUiPropFacts {
  shape: NuxtUiShape
  required: boolean
  source: NuxtUiSource
  /** The type as TypeScript writes it, shortened. */
  type: string
  /** The strings or numbers a `choice` takes, in the type's order. */
  values?: (string | number)[]
  /** For `object` and `list`: the Nuxt UI type it holds (`ButtonProps`, `TabsItem`), when it has a name. */
  of?: string
  default?: string
  deprecated?: boolean
}

export interface NuxtUiComponentFacts {
  name: string
  /** Its folder below `components/`: '' for the root, else `prose`, `content`, `color-mode`, `locale`. */
  folder: string
  props: Record<string, NuxtUiPropFacts>
  slots: string[]
  emits: string[]
  /** The parts of its theme (`ui`), and its theme variants with their values. */
  themeSlots: string[]
  /** The item types its lists hold (`TabsItem`), each with its own props. */
  items: Record<string, Record<string, NuxtUiPropFacts>>
}

export interface NuxtUiFacts {
  version: string
  components: NuxtUiComponentFacts[]
}

const ITEM_TYPE = /(?:Item|Column|Row|Tier|Section|Feature|Link|Group|Stage|Mark)$/

function componentFiles(runtime: string): { name: string, folder: string }[] {
  const root = join(runtime, 'components')
  return readdirSync(root, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.vue'))
    .map(entry => ({ name: entry.name.slice(0, -4), folder: entry.parentPath.slice(root.length + 1) }))
    .sort((a, b) => `${a.folder}/${a.name}` < `${b.folder}/${b.name}` ? -1 : 1)
}

/**
 * Every component the installed `@nuxt/ui` ships, read by the TypeScript
 * compiler with the app's own configuration, so a theme prop's values are this
 * store's theme (`nuxt prepare` writes it). Nothing is taken from docs or memory.
 */
export function readNuxtUi(root: string): NuxtUiFacts {
  const installed = realpathSync(resolve(root, 'node_modules/@nuxt/ui'))
  const runtime = join(installed, 'dist/runtime')
  const { version } = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8')) as { version: string }
  const config = ts.getParsedCommandLineOfConfigFile(resolve(root, '.nuxt/tsconfig.app.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    },
  })
  if (!config) throw new Error('.nuxt/tsconfig.app.json is missing: run `nuxt prepare` first')

  const files = componentFiles(runtime)
  const alias = (file: { name: string, folder: string }) => `C_${file.folder.replaceAll(/\W/g, '_')}_${file.name}`
  const entry = resolve(root, `.nuxt/nuxt-ui-facts.${process.pid}.ts`)
  writeFileSync(entry, files.map(file => `import * as ${alias(file)} from '@nuxt/ui/components/${file.folder ? `${file.folder}/` : ''}${file.name}.vue'\nexport { ${alias(file)} }\n`).join(''))
  try {
    const program = ts.createProgram([entry], { ...config.options, noEmit: true, skipLibCheck: true })
    const checker = program.getTypeChecker()
    const source = program.getSourceFile(entry)!
    const facts = files.map((file, at): NuxtUiComponentFacts => {
      const statement = source.statements[at * 2] as ts.ImportDeclaration
      const symbol = checker.getSymbolAtLocation(statement.moduleSpecifier)
      if (!symbol) throw new Error(`cannot read ${file.folder}/${file.name}.vue`)
      return readComponent(checker, symbol, file)
    })
    return { version, components: facts }
  }
  finally {
    rmSync(entry)
  }
}

function readComponent(checker: ts.TypeChecker, module: ts.Symbol, file: { name: string, folder: string }): NuxtUiComponentFacts {
  const exported = new Map(checker.getExportsOfModule(module).map(symbol => [symbol.name, symbol]))
  const named = (suffix: string) => {
    const symbol = exported.get(`${file.name}${suffix}`) ?? exported.get(`Prose${file.name}${suffix}`)
    return symbol && checker.getDeclaredTypeOfSymbol(symbol)
  }
  const componentProps = () => {
    // A component with no exported props type states them in its own type only.
    const component = exported.get('default')
    const type = component && checker.getTypeOfSymbol(component)
    const instance = type && checker.getSignaturesOfType(type, ts.SignatureKind.Construct)[0]?.getReturnType()
    const props = instance?.getProperty('$props')
    return props && checker.getTypeOfSymbol(props)
  }
  const propsType = named('Props')
  const type = propsType ?? componentProps()
  const props = type ? readProps(checker, type) : {}
  const slots = named('Slots')
  const emits = named('Emits')
  const ui = type?.getProperty('ui')
  const themeSlots = ui ? checker.getNonNullableType(checker.getTypeOfSymbol(ui)).getProperties().map(symbol => symbol.name) : []
  const items: NuxtUiComponentFacts['items'] = {}
  for (const symbol of exported.values()) {
    if (!ITEM_TYPE.test(symbol.name) || symbol.name.endsWith('Props')) continue
    const itemType = checker.getDeclaredTypeOfSymbol(symbol)
    const facts = readProps(checker, itemType.isUnion() ? checker.getNonNullableType(itemType.types.at(-1)!) : itemType)
    if (Object.keys(facts).length > 0) items[symbol.name] = facts
  }
  return {
    name: file.name,
    folder: file.folder,
    props,
    slots: slots ? checker.getPropertiesOfType(slots).map(symbol => symbol.name) : [],
    emits: emits ? readEmits(checker, emits) : [],
    themeSlots,
    items,
  }
}

/** An emits type is an object of events (`{ 'update:open': [...] }`) or a set of call signatures (`(e: 'update:open', ...)`). */
function readEmits(checker: ts.TypeChecker, type: ts.Type): string[] {
  const names = checker.getPropertiesOfType(type).map(symbol => symbol.name)
  for (const signature of type.getCallSignatures()) {
    const event = signature.parameters[0] && checker.getTypeOfSymbol(signature.parameters[0])
    for (const member of event?.isUnion() ? event.types : event ? [event] : []) {
      if (member.isStringLiteral()) names.push(member.value)
    }
  }
  return [...new Set(names)]
}

function readProps(checker: ts.TypeChecker, type: ts.Type): Record<string, NuxtUiPropFacts> {
  return Object.fromEntries(checker.getPropertiesOfType(type).map(symbol => [symbol.name, readProp(checker, symbol)]))
}

function sourceOf(symbol: ts.Symbol): NuxtUiSource {
  const file = symbol.declarations?.[0]?.getSourceFile().fileName ?? ''
  if (/@nuxt\/ui\//.test(file) || /\.nuxt\/ui\//.test(file)) return /LinkBase\.|\/Link\./.test(file) ? 'link' : 'nuxt-ui'
  if (/reka-ui/.test(file)) return 'reka-ui'
  if (/vue-router|nuxt\/dist/.test(file)) return 'link'
  if (/@vue\/runtime-(?:dom|core)|typescript\/lib/.test(file)) return 'html'
  return 'other'
}

function readProp(checker: ts.TypeChecker, symbol: ts.Symbol): NuxtUiPropFacts {
  const type = checker.getNonNullableType(checker.getTypeOfSymbol(symbol))
  const tags = new Map(symbol.getJsDocTags(checker).map(tag => [tag.name, ts.displayPartsToString(tag.text)]))
  const text = checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation)
  const fallback = tags.get('defaultValue') ?? tags.get('default')
  return {
    ...shapeOf(checker, type),
    ...(tags.has('IconifyIcon') && { shape: 'icon' as const }),
    required: (symbol.flags & ts.SymbolFlags.Optional) === 0,
    source: sourceOf(symbol),
    type: text.length > 90 ? `${text.slice(0, 87)}...` : text,
    ...(fallback && { default: fallback.replaceAll(/^['`]|['`]$/g, '') }),
    ...(tags.has('deprecated') && { deprecated: true }),
  }
}

const nameOf = (type: ts.Type): string | undefined => {
  const name = (type.aliasSymbol ?? type.getSymbol())?.name
  return name && !name.startsWith('__') ? name : undefined
}

function shapeOf(checker: ts.TypeChecker, type: ts.Type): Pick<NuxtUiPropFacts, 'shape' | 'values' | 'of'> {
  if ((type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0) return { shape: 'any' }
  const parameter = type.isTypeParameter() ? checker.getBaseConstraintOfType(type) : undefined
  const members = (parameter ?? type).isUnion() ? ((parameter ?? type) as ts.UnionType).types : [parameter ?? type]
  const is = (member: ts.Type, flag: ts.TypeFlags) => (member.flags & flag) !== 0
  if (members.every(member => is(member, ts.TypeFlags.BooleanLike))) return { shape: 'boolean' }
  const solid = members.filter(member => !is(member, ts.TypeFlags.Undefined | ts.TypeFlags.Null))
  const literals = solid.filter(member => member.isStringLiteral() || member.isNumberLiteral()).map(member => (member as ts.LiteralType).value as string | number)
  const rest = solid.filter(member => !member.isStringLiteral() && !member.isNumberLiteral() && !is(member, ts.TypeFlags.BooleanLike))
  if (literals.length > 0 && rest.length === 0) return { shape: 'choice', values: literals }
  if (rest.some(member => is(member, ts.TypeFlags.StringLike))) {
    const others = rest.filter(member => !is(member, ts.TypeFlags.StringLike))
    if (others.every(member => is(member, ts.TypeFlags.NumberLike))) return others.length > 0 ? { shape: 'text-or-number' } : { shape: 'string' }
    // `string & {}`: a string the type only suggests values for.
    const object = others.find(member => !(member.isIntersection()) && !is(member, ts.TypeFlags.NumberLike))
    return object ? { shape: 'mixed', ...(nameOf(object) && { of: nameOf(object) }) } : { shape: 'string' }
  }
  if (rest.length > 0 && rest.every(member => member.isIntersection() && member.types.some(part => is(part, ts.TypeFlags.String)))) return { shape: 'string' }
  if (rest.length > 0 && rest.every(member => is(member, ts.TypeFlags.NumberLike))) return { shape: 'number' }
  const list = rest.find(member => checker.isArrayType(member) || checker.isTupleType(member))
  if (list) {
    const element = checker.getTypeArguments(list as ts.TypeReference)[0]
    const constraint = element?.isTypeParameter() ? checker.getBaseConstraintOfType(element) ?? element : element
    return { shape: 'list', ...(constraint && nameOf(constraint) && { of: nameOf(constraint) }), ...(constraint && is(constraint, ts.TypeFlags.StringLike) && { of: 'string' }) }
  }
  if (rest.length > 0 && rest.every(member => member.getCallSignatures().length > 0)) return { shape: 'function' }
  if (literals.length === 0 && rest.length > 0) {
    const object = rest[0]!
    return { shape: solid.length === rest.length && rest.length === 1 ? 'object' : 'mixed', ...(nameOf(object) && { of: nameOf(object) }) }
  }
  return { shape: 'mixed', ...(rest[0] && nameOf(rest[0]) && { of: nameOf(rest[0]) }), ...(literals.length > 0 && { values: literals }) }
}
