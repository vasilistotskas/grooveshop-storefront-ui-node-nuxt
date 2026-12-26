/**
 * The controls of a block's settings form, read off the same JSON Schema
 * the catalogue serves and Django validates against
 * (`blockSettingsJsonSchema`), in the schema's order. Each field names its
 * setting by path (`prompt.title`) and pointer (`/prompt/title`), and says
 * which control it needs:
 * - `text` / `textarea`: a string, a textarea once it may hold more than
 *   `BUILDER_TEXTAREA_MIN_LENGTH` characters;
 * - `choice`: one of an enum's values;
 * - `icon`: an icon by its name (`BUILDER_ICON_FORMAT`), picked from the builder's set;
 * - `number`, `boolean`;
 * - `color`, `url`, `date`, `time`: the shared formats (`BUILDER_FIELD_PATTERNS`);
 * - `link`: a link setting (`linkRefs`), `{ href } | { route } | { ref }`;
 * - `record`: an id of another record (`refs`, or a `builderField.ref` data setting);
 * - `action`: what a button does (`builderField.action`), drawn together with the
 *   link it holds instead of one (`link`, the setting the schema lets it hold
 *   only one of);
 * - `media`: an id of an image of the media library, a `record` of kind `media`;
 * - `query`: a descriptor of a list to read (`builderField.query`), which the
 *   storefront resolves when the page is read;
 * - `list`: a list of strings;
 * - `group`: an object, with fields of its own;
 * - `style`: steps of the style scales for each part of an element (`styleSetting`);
 * - `richText`: HTML (`contentMediaType: text/html`).
 */
export type BuilderSettingField
  = | BuilderTextField
    | { kind: 'choice', path: string, pointer: SettingsPointer, required: boolean, options: readonly string[] }
    | { kind: 'number', path: string, pointer: SettingsPointer, required: boolean, integer: boolean, min?: number, max?: number }
    | { kind: 'boolean' | 'color' | 'url' | 'date' | 'time' | 'icon' | 'link' | 'richText' | 'media', path: string, pointer: SettingsPointer, required: boolean }
    | { kind: 'record', path: string, pointer: SettingsPointer, required: boolean, refKind: BlockRefKind }
    | { kind: 'action', path: string, pointer: SettingsPointer, required: boolean, link?: string }
    | { kind: 'query', path: string, pointer: SettingsPointer, required: boolean, source: DataSource, maxLimit: number }
    | { kind: 'list', path: string, pointer: SettingsPointer, required: boolean, maxItems?: number }
    | { kind: 'style', path: string, pointer: SettingsPointer, required: boolean, parts: readonly string[], scales: Readonly<Record<string, readonly string[]>> }
    | { kind: 'group', path: string, pointer: SettingsPointer, required: boolean, fields: BuilderSettingField[] }

export interface BuilderTextField {
  kind: 'text' | 'textarea'
  path: string
  pointer: SettingsPointer
  required: boolean
  minLength?: number
  maxLength?: number
}

type JsonSchema = Record<string, unknown>

const isSchema = (value: unknown): value is JsonSchema => typeof value === 'object' && value !== null && !Array.isArray(value)

const numberOf = (value: unknown): number | undefined => typeof value === 'number' ? value : undefined

const FORMAT_OF_PATTERN = new Map<string, 'color' | 'url' | 'date' | 'time'>([
  [BUILDER_FIELD_PATTERNS.hexColor.source, 'color'],
  [BUILDER_FIELD_PATTERNS.httpsUrl.source, 'url'],
  [BUILDER_FIELD_PATTERNS.date.source, 'date'],
  [BUILDER_FIELD_PATTERNS.time.source, 'time'],
])

function fieldOf(
  schema: JsonSchema,
  path: string[],
  required: boolean,
  definition: Pick<BlockDefinition, 'refs' | 'linkRefs' | 'data' | 'actions'>,
): BuilderSettingField {
  const pointer = formatPointer(path) as SettingsPointer
  const base = { path: path.join('.'), pointer, required }
  const data = definition.data[pointer]
  const refKind = data?.field === 'ref' ? data.kind : definition.refs[pointer]
  if (definition.linkRefs.includes(pointer)) return { ...base, kind: 'link' }
  if (definition.actions.includes(pointer)) return { ...base, kind: 'action' }
  if (data?.field === 'query') return { ...base, kind: 'query', source: data.source, maxLimit: data.maxLimit }
  if (refKind === 'media') return { ...base, kind: 'media' }
  if (refKind) return { ...base, kind: 'record', refKind }
  if (schema.contentMediaType === 'text/html') return { ...base, kind: 'richText' }
  if (schema.format === BUILDER_ICON_FORMAT) return { ...base, kind: 'icon' }
  if (Array.isArray(schema.enum)) return { ...base, kind: 'choice', options: schema.enum.map(String) }
  if (Array.isArray(schema.anyOf) && schema.anyOf.every(option => isSchema(option) && (option.type === 'number' || option.type === 'integer'))) {
    return { ...base, kind: 'number', integer: schema.anyOf.every(option => isSchema(option) && (option.type === 'integer' || Number.isInteger(option.const))) }
  }
  switch (schema.type) {
    case 'boolean':
      return { ...base, kind: 'boolean' }
    case 'number':
    case 'integer':
      return {
        ...base,
        kind: 'number',
        integer: schema.type === 'integer',
        ...(numberOf(schema.minimum) !== undefined && { min: numberOf(schema.minimum) }),
        ...(numberOf(schema.maximum) !== undefined && { max: numberOf(schema.maximum) }),
      }
    case 'array':
      return { ...base, kind: 'list', ...(numberOf(schema.maxItems) !== undefined && { maxItems: numberOf(schema.maxItems) }) }
    case 'object': {
      // An object keyed by a closed list of names, each value of the same shape: the parts of an element and their steps.
      if (isSchema(schema.propertyNames) && Array.isArray(schema.propertyNames.enum) && isSchema(schema.additionalProperties)) {
        const scales = isSchema(schema.additionalProperties.properties) ? schema.additionalProperties.properties : {}
        return {
          ...base,
          kind: 'style',
          parts: schema.propertyNames.enum.map(String),
          scales: Object.fromEntries(Object.entries(scales).flatMap(([scale, steps]) => isSchema(steps) && Array.isArray(steps.enum) ? [[scale, steps.enum.map(String)]] : [])),
        }
      }
      const properties = isSchema(schema.properties) ? schema.properties : {}
      const requiredKeys = new Set(Array.isArray(schema.required) ? schema.required : [])
      return {
        ...base,
        kind: 'group',
        fields: Object.entries(properties).flatMap(([key, child]) =>
          isSchema(child) ? [fieldOf(child, [...path, key], requiredKeys.has(key), definition)] : []),
      }
    }
    default: {
      const format = typeof schema.pattern === 'string' ? FORMAT_OF_PATTERN.get(schema.pattern) : undefined
      if (format) return { ...base, kind: format }
      const maxLength = numberOf(schema.maxLength)
      const minLength = numberOf(schema.minLength)
      return {
        ...base,
        kind: maxLength !== undefined && maxLength >= BUILDER_TEXTAREA_MIN_LENGTH ? 'textarea' : 'text',
        ...(minLength !== undefined && { minLength }),
        ...(maxLength !== undefined && { maxLength }),
      }
    }
  }
}

/**
 * The fields of a block's settings form, in the order its schema declares them.
 * In a store of `design` (its tenant schema), only the settings that design's
 * own component draws, when it declares them (`editor.designSettings`); with
 * no design, or one that declares none, every setting. For a static part
 * (`part`), also narrowed to the settings its parent's slot draws
 * (`editor.partSettings`), when that slot declares them.
 */
export function builderSettingsFields(
  definition: BlockDefinition,
  design?: string | null,
  part?: BuilderStaticPartContext,
): BuilderSettingField[] {
  const schema = blockSettingsJsonSchema(definition.schema)
  const root = fieldOf(schema, [], true, definition)
  // The settings a node holds only one of (`not: { required }`): a button's link and its action.
  const exclusive = isSchema(schema.not) && Array.isArray(schema.not.required) ? schema.not.required.map(String) : []
  const drawn = design ? definition.editor.designSettings?.[design] : undefined
  const offered = part ? part.parent.editor.partSettings?.[part.slot] : undefined
  return root.kind === 'group'
    ? root.fields.map((field) => {
        const link = field.kind === 'action' && exclusive.includes(field.path) ? exclusive.find(path => path !== field.path) : undefined
        return link ? { ...field, link } : field
      }).filter(field => (drawn === undefined || drawn.includes(field.path)) && (offered === undefined || offered.includes(field.path)))
    : []
}

/**
 * Whether a store of `design` draws the static part in `slot` of a block:
 * every part, unless that design's own component declares what it draws
 * (`editor.designSettings`) and leaves the slot out.
 */
export function builderPartDrawn(definition: BlockDefinition, slot: string, design?: string | null): boolean {
  const drawn = design ? definition.editor.designSettings?.[design] : undefined
  return drawn === undefined || drawn.includes(slot)
}

/** Every field of a form, the fields of its groups included, depth first. */
export function flattenSettingsFields(fields: readonly BuilderSettingField[]): BuilderSettingField[] {
  return fields.flatMap(field => field.kind === 'group' ? [field, ...flattenSettingsFields(field.fields)] : [field])
}

/** The key of a fixed route's name in the editor's labels: `/` is `home`, `/account/login` is `account-login`. */
export function builderRouteLabelKey(route: string): string {
  return route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')
}

/**
 * The setting of `nodeId` a problem of a refused save is about, as a path
 * (`prompt.title`), from the problem's JSON pointer into what was sent:
 * the draft's (`/sections/<id>/.../settings/prompt/title`), or, with
 * `locale`, that language's translation (`/i18n/<locale>/<id>/prompt/title`).
 * `undefined` for a problem about another node, another language, or not
 * about a setting.
 */
export function builderProblemSettingPath(pointer: string, nodeId: string, locale?: string): string | undefined {
  const segments = parsePointer(pointer)
  if (segments[0] === 'i18n') {
    if (locale === undefined || segments[1] !== locale || segments[2] !== nodeId) return undefined
    // The overlay's key is itself a pointer: Django names it whole (`/title`, escaped as `~1title`) or by its segments.
    const setting = segments.slice(3).flatMap(segment => segment.startsWith('/') ? parsePointer(segment) : [segment])
    return setting.length > 0 ? setting.join('.') : undefined
  }
  const at = segments.findIndex((segment, index) => segment === nodeId && segments[index + 1] === 'settings'
    && (segments[index - 1] === 'sections' || segments[index - 1] === 'blocks'))
  const rest = at < 0 ? [] : segments.slice(at + 2)
  return rest.length ? rest.join('.') : undefined
}

/** The field of a form a setting path falls under: the deepest field whose path it is, or starts with. */
export function fieldForSettingPath(fields: readonly BuilderSettingField[], path: string): BuilderSettingField | undefined {
  return flattenSettingsFields(fields)
    .filter(field => path === field.path || path.startsWith(`${field.path}.`))
    .sort((a, b) => b.path.length - a.path.length)[0]
}
