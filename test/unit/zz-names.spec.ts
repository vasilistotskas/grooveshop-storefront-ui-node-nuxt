import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import en from '~/builder/labels/en.json'
import { builderSettingsFields, flattenSettingsFields } from '~/utils/builderSettingsFields'
import { STYLE_CLASSES } from '~~/shared/builder/nuxt-ui/style'
import { realBlocks } from '~~/test/helpers/realBlocks'
it('lists', () => {
  const get = (o: any, k: string) => k.split('.').reduce((n, p) => n?.[p], o)
  const f = realBlocks.flatMap(b => flattenSettingsFields(builderSettingsFields(b)).map(x => ({ b: b.type, ...x })))
  const missing = [...new Set(f.map(x => x.path))].filter(p => !get(en.settings, p)?.label).map(p => `${p}<${f.filter(x => x.path === p).map(x => x.b).join(',')}>`)
  const opts = [...new Set(f.flatMap(x => x.kind === 'choice' ? x.options.map(o => `${x.path.split('.').at(-1)}.${o}`) : []))].filter(k => !get(en.options, k))
  const parts = [...new Set(f.flatMap(x => x.kind === 'style' ? x.parts : []))]
  const blocks = realBlocks.map(b => b.type).filter(t => !(en.blocks as any)[t])
  writeFileSync('/tmp/el-names.txt', [`settings ${missing.join(' ')}`, `opts ${opts.join(' ')}`, `parts ${parts.join(' ')}`, `slots ${[...new Set(realBlocks.flatMap(b => Object.keys(b.static)))].filter(s => !(en.parts as any)[s])}`, `blocks ${blocks.join(' ')}`, `scales ${JSON.stringify(Object.fromEntries(Object.entries(STYLE_CLASSES).map(([k, v]) => [k, Object.keys(v)])))}`].join('\n'))
})
